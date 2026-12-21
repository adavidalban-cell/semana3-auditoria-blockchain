import test, { after } from 'node:test';
import * as actividad from '../src/actividad.mjs';
import { crearEntorno } from '../src/entorno.mjs';
import { casosDeActividad } from '../src/casos_prueba.mjs';
const e = await crearEntorno();
after(async () => e.cerrar());
for (const caso of casosDeActividad(actividad, e)) test(caso.nombre, async () => e.aislar(caso.ejecutar));
