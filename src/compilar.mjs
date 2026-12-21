/** Compila con solc npm fijado en el lockfile; no descarga compiladores al ejecutar. */
import solc from 'solc';
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const RAIZ = fileURLToPath(new URL('../', import.meta.url));
export function compilar({ guardar = true } = {}) {
  const sources = {};
  for (const nombre of readdirSync(resolve(RAIZ, 'contracts')).filter(n => n.endsWith('.sol')))
    sources[`contracts/${nombre}`] = { content: readFileSync(resolve(RAIZ, 'contracts', nombre), 'utf8') };
  const entrada = { language: 'Solidity', sources, settings: {
    evmVersion: 'shanghai', optimizer: { enabled: true, runs: 200 },
    outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object', 'storageLayout'] } },
  } };
  const salida = JSON.parse(solc.compile(JSON.stringify(entrada), { import: ruta => {
    if (!ruta.startsWith('@openzeppelin/')) return { error: 'Importación fuera del material permitido.' };
    try { return { contents: readFileSync(resolve(RAIZ, 'node_modules', ruta), 'utf8') }; }
    catch { return { error: 'Dependencia ausente. Ejecute npm ci.' }; }
  } }));
  const errores = (salida.errors ?? []).filter(e => e.severity === 'error');
  if (errores.length) throw new Error(errores.map(e => e.formattedMessage).join('\n'));
  const artefactos = {};
  for (const [ruta, contratos] of Object.entries(salida.contracts)) {
    if (!ruta.startsWith('contracts/')) continue;
    for (const [nombre, c] of Object.entries(contratos)) artefactos[nombre] = {
      nombre, compilador: solc.version(), evmVersion: 'shanghai', abi: c.abi,
      bytecode: `0x${c.evm.bytecode.object}`, bytecodeDesplegado: `0x${c.evm.deployedBytecode.object}`,
      almacenamiento: c.storageLayout,
    };
  }
  if (guardar) {
    mkdirSync(resolve(RAIZ, 'artifacts'), { recursive: true });
    for (const [nombre, a] of Object.entries(artefactos)) writeFileSync(resolve(RAIZ, 'artifacts', `${nombre}.json`), JSON.stringify(a, null, 2));
  }
  return artefactos;
}

