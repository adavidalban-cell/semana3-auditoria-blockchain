import { ABI_SOLICITUD, denegar, enteroDecimal, mismaDireccion, contieneSecretos,
  hashRegistro, claveEvento } from './utilidades.mjs';

/** T4. Evalúa precios preparados: activo, reloj, spot, fuentes, quórum, desacuerdo y desviación. */
export function evaluarOraculo(lote, politica, ahora) {
  if (!lote || typeof lote !== 'object' || lote.activo !== politica.activo || !Array.isArray(lote.fuentes)) return denegar('ACTIVO');
  if (!Number.isSafeInteger(ahora) || ahora <= 0) return denegar('TIEMPO');
  let spot;
  try { spot = enteroDecimal(lote.spot); } catch { return denegar('PRECIO'); }
  if (spot <= 0n) return denegar('PRECIO');

  const vistas = new Set();
  const grupos = new Set();
  const precios = [];
  for (const f of lote.fuentes) {
    if (!f || typeof f !== 'object' || typeof f.id !== 'string'
      || !Object.hasOwn(politica.fuentes, f.id) || vistas.has(f.id)) return denegar('FUENTE');
    vistas.add(f.id);
    if (f.decimales !== politica.decimales) return denegar('DECIMALES');
    const t = f.actualizado;
    if (!Number.isSafeInteger(t) || t <= 0 || t > ahora || ahora - t > politica.edadMaxima) return denegar('VIGENCIA');
    let precio;
    try { precio = enteroDecimal(f.precio); } catch { return denegar('PRECIO'); }
    if (precio <= 0n) return denegar('PRECIO');
    precios.push(precio);
    grupos.add(politica.fuentes[f.id]); // la independencia la fija la política, no la fuente
  }
  if (grupos.size < Math.max(2, politica.minimoFuentes ?? 2)) return denegar('QUORUM');

  const bps = BigInt(politica.desviacionBps);
  const menor = precios.reduce((a, b) => (b < a ? b : a));
  const mayor = precios.reduce((a, b) => (b > a ? b : a));
  if ((mayor - menor) * 10000n > menor * bps) return denegar('DESACUERDO');

  const referencia = precios.reduce((a, b) => a + b, 0n) / BigInt(precios.length);
  const dif = spot > referencia ? spot - referencia : referencia - spot;
  if (dif * 10000n > referencia * bps) return denegar('DESVIACION');
  return { permitido: true, codigo: 'OK', precioReferencia: referencia.toString() };
}

/** T5. Decodifica la solicitud y la contrasta con el contexto y la intención visible. */
export function validarSolicitud(solicitud, politica, ahora) {
  if (!solicitud || typeof solicitud !== 'object' || Array.isArray(solicitud)) return denegar('ESTRUCTURA');
  if (contieneSecretos(solicitud)) return denegar('SECRETOS');
  if (solicitud.origen !== politica.origen) return denegar('ORIGEN');
  if (solicitud.chainId !== politica.chainId) return denegar('RED');
  if (!mismaDireccion(solicitud.cuenta, politica.cuenta)) return denegar('CUENTA');
  if (!Number.isSafeInteger(solicitud.vence) || solicitud.vence <= ahora) return denegar('VENCIDA');
  if (typeof solicitud.nonce !== 'string' || solicitud.nonce === ''
    || (politica.noncesUsados ?? []).includes(solicitud.nonce)) return denegar('NONCE');
  // Nota: la función es pura; una app real persistiría el nonce y lo revalidaría justo antes de firmar.
  const esBoveda = mismaDireccion(solicitud.destino, politica.boveda);
  const esToken = mismaDireccion(solicitud.destino, politica.token);
  if (!esBoveda && !esToken) return denegar('DESTINO');

  let valor, parsed;
  try {
    valor = enteroDecimal(solicitud.valor);
    if (typeof solicitud.datos !== 'string') throw new Error('datos');
    parsed = ABI_SOLICITUD.parseTransaction({ data: solicitud.datos });
    if (!parsed) throw new Error('selector');
    const nuevo = ABI_SOLICITUD.encodeFunctionData(parsed.fragment, parsed.args);
    if (nuevo.toLowerCase() !== solicitud.datos.toLowerCase()) throw new Error('bytes sobrantes');
  } catch { return denegar('DATOS'); }

  const accion = parsed.name;
  let cantidad, spender = null;
  if (accion === 'depositar' || accion === 'retirarTodo') {
    if (!esBoveda) return denegar('ACCION');
    if (accion === 'depositar') {
      if (valor <= 0n || valor > enteroDecimal(politica.maximoDeposito)) return denegar('VALOR');
      cantidad = valor;
    } else {
      if (valor !== 0n) return denegar('VALOR');
      cantidad = 0n;
    }
  } else if (accion === 'approve') {
    if (!esToken) return denegar('ACCION');
    if (valor !== 0n) return denegar('VALOR');
    spender = parsed.args[0];
    if (!mismaDireccion(spender, politica.spender)) return denegar('SPENDER');
    cantidad = parsed.args[1];
    if (cantidad <= 0n || cantidad > enteroDecimal(politica.maximoAprobacion)) return denegar('APROBACION');
  } else return denegar('DATOS');

  const i = solicitud.intencion;
  if (!i || typeof i !== 'object' || i.accion !== accion || i.cantidad !== cantidad.toString()) return denegar('INTENCION');
  if (accion === 'approve' && !mismaDireccion(i.spender, spender)) return denegar('INTENCION');
  return {
    permitido: true, codigo: 'OK',
    resumen: {
      red: solicitud.chainId, cuenta: solicitud.cuenta, destino: solicitud.destino, accion,
      valorWei: valor.toString(), cantidad: cantidad.toString(), spender: accion === 'approve' ? spender : null,
    },
  };
}

/** T6. Clasifica eventos confirmados, deduplica y correlaciona señales críticas. */
export function clasificarEventos(eventos, politica) {
  const lista = [...eventos].sort((a, b) => a.bloque - b.bloque || a.logIndex - b.logIndex);
  const vistos = new Set();
  const validos = [];
  for (const e of lista) {
    if (e.chainId !== politica.chainId || !mismaDireccion(e.contrato, politica.contrato)) continue;
    if (e.removed) continue;
    if (e.bloque > politica.cabeza) continue;
    if (politica.cabeza - e.bloque + 1 < politica.confirmaciones) continue;
    const k = claveEvento(e);
    if (vistos.has(k)) continue;
    vistos.add(k);
    validos.push(e);
  }
  const alertas = [];
  const crear = (e, codigo, severidad) => ({
    clave: claveEvento(e), codigo, severidad, bloque: e.bloque, contrato: e.contrato,
    responsable: 'Equipo de respuesta', procedimiento: 'docs/RESPUESTA.md',
  });
  for (const e of validos) {
    if (e.tipo === 'Pausa') {
      alertas.push(mismaDireccion(e.actor, politica.pausador) ? crear(e, 'PAUSA', 'MEDIA') : crear(e, 'PAUSA_NO_AUTORIZADA', 'CRITICA'));
    } else if (e.tipo === 'Actualizacion') {
      const aprobado = (politica.cambios ?? []).some(c => mismaDireccion(c.actor, e.actor)
        && String(c.txHash).toLowerCase() === String(e.txHash).toLowerCase()
        && e.bloque >= c.desde && e.bloque <= c.hasta);
      if (!aprobado) alertas.push(crear(e, 'ACTUALIZACION_NO_APROBADA', 'CRITICA'));
    } else if (e.tipo === 'RolConcedido') {
      if (e.rol === 'ADMIN' && !mismaDireccion(e.actor, politica.administrador)) alertas.push(crear(e, 'ESCALAMIENTO', 'CRITICA'));
    } else if (e.tipo === 'Transferencia') {
      let alto = false;
      try { alto = enteroDecimal(e.cantidad) > enteroDecimal(politica.umbralTransferencia); } catch { alto = false; }
      if (alto) alertas.push(crear(e, 'TRANSFERENCIA_ALTA', 'ALTA'));
    }
  }
  const incidentes = [];
  const bloquePorClave = new Map(validos.map(e => [claveEvento(e), e.bloque]));
  const escalamientos = alertas.filter(x => x.codigo === 'ESCALAMIENTO');
  for (const u of alertas.filter(x => x.codigo === 'ACTUALIZACION_NO_APROBADA')) {
    const par = escalamientos.find(x => Math.abs(bloquePorClave.get(x.clave) - bloquePorClave.get(u.clave)) <= politica.ventanaBloques);
    if (par) incidentes.push({
      codigo: 'INCIDENTE_CORRELACIONADO', severidad: 'CRITICA', evidencias: [u.clave, par.clave],
      accion: 'Preservar evidencia y solicitar pausa autorizada',
      responsable: 'Equipo de respuesta', procedimiento: 'docs/RESPUESTA.md',
    });
  }
  return { procesados: validos.length, alertas, incidentes };
}

/** T7. Verifica la secuencia de hashes y el cierre contra el checkpoint externo. */
export function verificarBitacora(registros, checkpoint) {
  if (!Array.isArray(registros) || registros.length !== checkpoint.cantidad) return { valida: false, codigo: 'LONGITUD' };
  let anterior = '0'.repeat(64);
  for (let i = 0; i < registros.length; i++) {
    const r = registros[i];
    if (!r || r.indice !== i || r.anterior !== anterior || r.hash !== hashRegistro(i, anterior, r.evento)) return { valida: false, codigo: 'CADENA' };
    anterior = r.hash;
  }
  if (anterior !== checkpoint.ultimoHash) return { valida: false, codigo: 'CHECKPOINT' };
  return { valida: true, codigo: 'OK' };
}
