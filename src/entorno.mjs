import { network } from 'hardhat';
import { BrowserProvider, ContractFactory, Interface, parseEther } from 'ethers';
import { readFileSync } from 'node:fs';
import { compilar } from './compilar.mjs';
import { JSONpublico } from './utilidades.mjs';

function nombreError(error, interfaz) {
  for (const v of [error?.data, error?.info?.error?.data, error?.info?.error?.data?.data]) {
    if (typeof v === 'string') try { return interfaz.parseError(v)?.name ?? 'Reversion'; } catch {}
  }
  return 'Reversion';
}

export async function crearEntorno() {
  const caso = JSON.parse(readFileSync(new URL('../datos/caso.json', import.meta.url), 'utf8'));
  const datos = JSON.parse(readFileSync(new URL('../datos/escenarios.json', import.meta.url), 'utf8'));
  const artefactos = compilar();
  const conexion = await network.connect('aula');
  const provider = new BrowserProvider(conexion.provider, undefined, { cacheTimeout: -1 });
  provider.pollingInterval = 10;
  const cuentas = await Promise.all(Array.from({ length: 5 }, (_, i) => provider.getSigner(i)));
  const [administrador, seguridad, victima, cliente, externo] = cuentas;
  const direcciones = await Promise.all(cuentas.map(x => x.getAddress()));
  const errores = new Interface(Object.values(artefactos).flatMap(x => x.abi.filter(y => y.type === 'error')));
  async function desplegar(nombre, args = []) {
    const a = artefactos[nombre];
    const c = await new ContractFactory(a.abi, a.bytecode, administrador).deploy(...args);
    await c.waitForDeployment(); return c;
  }
  const vulnerable = await desplegar('BovedaVulnerable');
  const segura = await desplegar('BovedaSegura', direcciones.slice(0, 2));
  const rpc = (method, params = []) => conexion.provider.request({ method, params });
  const balance = async contrato => BigInt(await rpc('eth_getBalance', [await contrato.getAddress(), 'latest']));
  function fallo(error) {
    const nombre = nombreError(error, errores);
    return new Error(nombre === 'Pendiente' ? 'PENDIENTE: completar tarea Solidity.' : `Reversión inesperada: ${nombre}`);
  }
  async function exito(c, metodo, args = [], firmante = cliente, valor = 0n) {
    const f = c.connect(firmante).getFunction(metodo);
    try { await f.staticCall(...args, { value: valor }); } catch (error) { throw fallo(error); }
    const tx = await f(...args, { value: valor, gasLimit: 3000000 });
    const recibo = await tx.wait();
    if (recibo.status !== 1) throw new Error('Se esperaba una transacción aceptada.');
    return recibo;
  }
  async function rechazo(c, metodo, args = [], firmante = cliente, esperado, valor = 0n) {
    const f = c.connect(firmante).getFunction(metodo);
    let nombre = null;
    try { await f.staticCall(...args, { value: valor }); } catch (error) { nombre = nombreError(error, errores); }
    if (nombre === 'Pendiente') throw new Error('PENDIENTE: completar tarea Solidity.');
    if (nombre !== esperado) throw new Error(`Se esperaba ${esperado}; se obtuvo ${nombre ?? 'aceptación'}.`);
    const tx = await f(...args, { value: valor, gasLimit: 3000000 });
    let recibo;
    try { recibo = await tx.wait(); } catch (error) { recibo = error.receipt; }
    if (!recibo || recibo.status !== 0 || recibo.logs.length || recibo.gasUsed <= 0n)
      throw new Error('Falta evidencia de una reversión minada sin eventos.');
    return recibo;
  }
  async function aislar(fn) {
    const snapshot = await rpc('evm_snapshot');
    try { return await fn(); } finally { await rpc('evm_revert', [snapshot]); }
  }
  async function estado(c) {
    return JSONpublico({ direccion: await c.getAddress(), balance: await balance(c),
      obligaciones: await c.totalObligaciones(), saldoVictima: await c.saldos(direcciones[2]),
      saldoCliente: await c.saldos(direcciones[3]) });
  }
  async function invariante(c, titulares = direcciones) {
    const suma = (await Promise.all(titulares.map(x => c.saldos(x)))).reduce((a, b) => a + b, 0n);
    const total = await c.totalObligaciones(), activos = await balance(c);
    if (total !== suma || activos < total) throw new Error('Invariante de respaldo o contabilidad incumplida.');
    return JSONpublico({ activos, total, suma });
  }
  return { caso, datos, artefactos, conexion, provider, rpc, balance, cuentas, direcciones,
    administrador, seguridad, victima, cliente, externo, vulnerable, segura,
    desplegar, exito, rechazo, aislar, estado, invariante, eth: parseEther,
    async cerrar() { provider.destroy(); await conexion.close(); } };
}
