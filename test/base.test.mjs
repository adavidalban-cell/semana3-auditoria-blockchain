import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import solc from 'solc';
import { crearEntorno } from '../src/entorno.mjs';
import { ABI_SOLICITUD, canonico, crearBitacora } from '../src/utilidades.mjs';
const e = await crearEntorno();
after(async () => e.cerrar());
test('E01 compilador fijado 0.8.30', () => assert.ok(solc.version().startsWith('0.8.30+')));
test('E02 contratos generan ABI y bytecode', () => {
  for (const nombre of ['BovedaVulnerable', 'BovedaSegura', 'ReceptorDePrueba', 'ReceptorQueRechaza']) {
    assert.ok(e.artefactos[nombre].bytecode.length > 10); assert.ok(e.artefactos[nombre].abi.length > 0);
  }
});
test('E03 EVM local usa chainId 31337', async () => assert.equal(await e.rpc('eth_chainId'), '0x7a69'));
test('E04 constructor rechaza dirección cero', async () => {
  await assert.rejects(() => e.desplegar('BovedaSegura', ['0x' + '0'.repeat(40), e.direcciones[1]]));
});
test('E05 constructor exige separación inicial de roles', async () => {
  await assert.rejects(() => e.desplegar('BovedaSegura', [e.direcciones[0], e.direcciones[0]]));
});
test('E06 bytecode está presente en la dirección desplegada', async () => {
  assert.notEqual(await e.rpc('eth_getCode', [await e.segura.getAddress(), 'latest']), '0x');
});
test('E07 ABI permite codificar y decodificar el depósito', () => {
  assert.equal(ABI_SOLICITUD.parseTransaction({ data: ABI_SOLICITUD.encodeFunctionData('depositar') }).name, 'depositar');
});
test('E08 serialización estable y bitácora vacía definida', () => {
  assert.equal(canonico({ b: 2, a: 1 }), canonico({ a: 1, b: 2 }));
  assert.deepEqual(crearBitacora([]).checkpoint, { cantidad: 0, ultimoHash: '0'.repeat(64) });
});
