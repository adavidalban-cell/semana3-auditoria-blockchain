import { createHash } from 'node:crypto';
import { Interface } from 'ethers';

// ABI reducida: no se confía en etiquetas proporcionadas por la interfaz web.
export const ABI_SOLICITUD = new Interface([
  'function depositar() payable', 'function retirarTodo()',
  'function approve(address spender,uint256 cantidad)',
]);
export const MAX_UINT256 = (1n << 256n) - 1n;
export const JSONpublico = v => JSON.parse(JSON.stringify(v, (_, x) => typeof x === 'bigint' ? x.toString() : x));
export const copia = v => structuredClone(v);
export const denegar = codigo => ({ permitido: false, codigo });
export const direccion = v => typeof v === 'string' && /^0x[0-9a-fA-F]{40}$/.test(v);
export const mismaDireccion = (a, b) => direccion(a) && direccion(b) && a.toLowerCase() === b.toLowerCase();

export function enteroDecimal(v) {
  if (typeof v !== 'string' || !/^(0|[1-9][0-9]*)$/.test(v)) throw new Error('Importe decimal inválido');
  const n = BigInt(v);
  if (n > MAX_UINT256) throw new Error('Importe fuera de uint256');
  return n;
}

export function contieneSecretos(v) {
  if (!v || typeof v !== 'object') return false;
  return Object.entries(v).some(([k, x]) =>
    /^(privatekey|seed|mnemonic|frasesemilla|claveprivada)$/i.test(k) || contieneSecretos(x));
}

// Serialización determinista para objetos JSON; el orden de las claves no importa.
export function canonico(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(canonico).join(',') + ']';
  return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonico(v[k])).join(',') + '}';
}
export const sha256 = v => createHash('sha256').update(v).digest('hex');
export const hashRegistro = (indice, anterior, evento) => sha256(canonico({ indice, anterior, evento }));

// Modelo didáctico: cien unidades de garantía y factor 50 %, sin emitir deuda.
// Se conserva la escala de ocho decimales hasta la división entera final.
export const creditoIlustrativo = precio =>
  (enteroDecimal(precio) * 100n * 5000n / (100000000n * 10000n)).toString();

export function crearBitacora(eventos) {
  let anterior = '0'.repeat(64);
  const registros = structuredClone(eventos).map((evento, indice) => {
    const hash = hashRegistro(indice, anterior, evento);
    const registro = { indice, anterior, evento, hash };
    anterior = hash;
    return registro;
  });
  return { registros, checkpoint: { cantidad: registros.length, ultimoHash: anterior } };
}

export function claveEvento(e) { return `${e.chainId}:${e.txHash.toLowerCase()}:${e.logIndex}`; }
