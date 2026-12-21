import { crearBitacora, JSONpublico, creditoIlustrativo } from './utilidades.mjs';

const reciboPublico = (etapa, r) => JSONpublico({ etapa, hash: r.hash, bloque: r.blockNumber,
  status: r.status, gasUsado: r.gasUsed, eventos: r.logs.length });

/** Recorrido final sin snapshots: los recibos pertenecen a esta sesión local. */
export async function demostrar(e, a) {
  const recibos = [];
  const ejecutar = async (etapa, ...args) => { const r = await e.exito(...args); recibos.push(reciboPublico(etapa, r)); return r; };
  await ejecutar('Depósito víctima vulnerable', e.vulnerable, 'depositar', [], e.victima, e.eth(e.caso.victima));
  const antesVulnerable = await e.estado(e.vulnerable);
  const r1 = await e.desplegar('ReceptorDePrueba', [await e.vulnerable.getAddress(), false]);
  await ejecutar('Reentrada vulnerable', r1, 'iniciar', [], e.externo, e.eth(e.caso.aporte));
  const despuesVulnerable = await e.estado(e.vulnerable);
  await ejecutar('Depósito víctima corregida', e.segura, 'depositar', [], e.victima, e.eth(e.caso.victima));
  const r2 = await e.desplegar('ReceptorDePrueba', [await e.segura.getAddress(), true]);
  await ejecutar('Callback bloqueado y retiro propio permitido', r2, 'iniciar', [], e.externo, e.eth(e.caso.aporte));
  const despuesCallback = await e.estado(e.segura);
  const rechazo = await e.rechazo(e.segura, 'pausar', [], e.externo, 'AccessControlUnauthorizedAccount');
  recibos.push(reciboPublico('Pausa no autorizada rechazada', rechazo));
  await ejecutar('Contención por seguridad', e.segura, 'pausar', [], e.seguridad);
  const pausa = await e.segura.paused();
  await ejecutar('Recuperación autorizada', e.segura, 'reanudar', [], e.seguridad);
  await ejecutar('Retiro legítimo de la víctima', e.segura, 'retirarTodo', [], e.victima);
  const bitacora = crearBitacora(e.datos.eventos);
  return JSONpublico({ caso: e.caso.nombre,
    vulnerable: { antes: antesVulnerable, despues: despuesVulnerable, recibidoReceptor: await r1.recibido() },
    corregida: { despuesCallback, recibidoReceptor: await r2.recibido(), bloqueos: await r2.bloqueos(),
      pausaConfirmada: pausa, final: await e.estado(e.segura), invariante: await e.invariante(e.segura, [...e.direcciones, await r2.getAddress()]) },
    oraculo: { valido: a.evaluarOraculo(e.datos.oraculo, e.datos.politicaOraculo, e.datos.ahora),
      manipulado: a.evaluarOraculo({ ...e.datos.oraculo, spot: e.datos.spotManipulado }, e.datos.politicaOraculo, e.datos.ahora) },
    valoracionIlustrativa: { garantia: '100', factorBps: 5000,
      creditoConReferencia: creditoIlustrativo(e.datos.oraculo.spot),
      creditoConSpotAlterado: creditoIlustrativo(e.datos.spotManipulado) },
    solicitud: a.validarSolicitud(e.datos.solicitudDeposito, e.datos.politicaDapp, e.datos.ahora),
    monitor: a.clasificarEventos(e.datos.eventos, e.datos.politicaMonitor),
    bitacora, verificacionBitacora: a.verificarBitacora(bitacora.registros, bitacora.checkpoint), recibos,
    alcance: 'Contratos ejecutados en EVM en memoria; oráculos, solicitudes y eventos del monitor son entradas preparadas independientes de los recibos.' });
}
