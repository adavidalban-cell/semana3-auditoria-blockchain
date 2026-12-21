import { compilar } from '../src/compilar.mjs';
const artefactos = compilar();
console.log(`Compilación local completa: ${Object.keys(artefactos).join(', ')}.`);
