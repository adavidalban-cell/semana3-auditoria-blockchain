import assert from 'node:assert/strict';
import { ABI_SOLICITUD, copia, crearBitacora, MAX_UINT256, creditoIlustrativo } from './utilidades.mjs';

/** Las pruebas son requisitos observables; no sustituyen el informe de auditoría. */
export function casosDeActividad(a, e) {
  const casos = [];
  const agregar = (grupo, nombre, ejecutar) => casos.push({ grupo, nombre, ejecutar });
  const { segura: s, vulnerable: v, eth, exito, rechazo, direcciones: d } = e;
  const deposito = async (c = s, cantidad = e.caso.victima, quien = e.victima) => exito(c, 'depositar', [], quien, eth(cantidad));
  const oraculo = () => copia(e.datos.oraculo);
  const evaluar = x => a.evaluarOraculo(x, e.datos.politicaOraculo, e.datos.ahora);
  const solicitar = x => a.validarSolicitud(x, e.datos.politicaDapp, e.datos.ahora);
  const esperar = (r, codigo) => { assert.equal(r.permitido, codigo === 'OK'); assert.equal(r.codigo, codigo); };
  const monitor = (eventos = e.datos.eventos, politica = e.datos.politicaMonitor) => a.clasificarEventos(eventos, politica);

  agregar('auditoria', 'A01 reentrada reproduce la pérdida local en la versión vulnerable', async () => {
    await deposito(v); const r = await e.desplegar('ReceptorDePrueba', [await v.getAddress(), false]);
    await exito(r, 'iniciar', [], e.externo, eth(e.caso.aporte));
    assert.equal(await e.balance(v), 0n);
    assert.equal(await e.balance(r), eth(e.caso.victima) + eth(e.caso.aporte));
    assert.equal(await v.saldos(d[2]), eth(e.caso.victima));
    return { balanceBoveda: '0', recibido: (await r.recibido()).toString(), saldoVictimaSinRespaldo: (await v.saldos(d[2])).toString() };
  });
  agregar('auditoria', 'A02 una cuenta externa pausa la versión vulnerable', async () => {
    await exito(v, 'pausar', [], e.externo); assert.equal(await v.pausado(), true);
  });
  agregar('auditoria', 'A03 la versión vulnerable acepta un depósito cero', async () => { await deposito(v, '0'); });
  agregar('auditoria', 'A04 depósito corregido registra saldo obligación y evento', async () => {
    const recibo = await deposito(); assert.equal(await s.saldos(d[2]), eth(e.caso.victima));
    assert.ok(recibo.logs.some(x => { try { return s.interface.parseLog(x)?.name === 'Deposito'; } catch { return false; } }));
    return e.invariante(s);
  });
  agregar('auditoria', 'A05 depósito cero corregido revierte sin alterar obligaciones', async () => {
    await rechazo(s, 'depositar', [], e.cliente, 'CantidadCero'); assert.equal(await s.totalObligaciones(), 0n);
  });
  agregar('auditoria', 'A06 retiro legítimo consume saldo y conserva respaldo', async () => {
    await deposito(); await exito(s, 'retirarTodo', [], e.victima);
    assert.equal(await s.saldos(d[2]), 0n); assert.equal(await e.balance(s), 0n); return e.invariante(s);
  });
  agregar('auditoria', 'A07 un segundo retiro se rechaza', async () => {
    await deposito(); await exito(s, 'retirarTodo', [], e.victima);
    await rechazo(s, 'retirarTodo', [], e.victima, 'SinSaldo');
  });
  agregar('auditoria', 'A08 callback tolerante recupera solo su propio aporte', async () => {
    await deposito(); const r = await e.desplegar('ReceptorDePrueba', [await s.getAddress(), true]);
    await exito(r, 'iniciar', [], e.externo, eth(e.caso.aporte));
    assert.equal(await r.recibido(), eth(e.caso.aporte)); assert.equal(await r.bloqueos(), 1n);
    assert.equal(await r.saldoDuranteCallback(), 0n);
    assert.equal(await r.obligacionesDuranteCallback(), eth(e.caso.victima));
    assert.equal(await e.balance(s), eth(e.caso.victima)); return e.invariante(s, [...d, await r.getAddress()]);
  });
  agregar('auditoria', 'A09 callback que propaga el fallo revierte toda la transacción', async () => {
    await deposito(); const r = await e.desplegar('ReceptorDePrueba', [await s.getAddress(), false]);
    const antes = await e.estado(s);
    await rechazo(r, 'iniciar', [], e.externo, 'TransferenciaFallida', eth(e.caso.aporte));
    assert.deepEqual(await e.estado(s), antes); assert.equal(await r.recibido(), 0n);
  });
  agregar('auditoria', 'A10 receptor que rechaza ETH conserva su derecho al retiro', async () => {
    const r = await e.desplegar('ReceptorQueRechaza', [await s.getAddress()]);
    await exito(r, 'depositar', [], e.cliente, eth(e.caso.aporte));
    await rechazo(r, 'retirar', [], e.cliente, 'TransferenciaFallida');
    assert.equal(await s.saldos(await r.getAddress()), eth(e.caso.aporte));
    return e.invariante(s, [...d, await r.getAddress()]);
  });
  agregar('auditoria', 'A11 cuenta externa no puede pausar la bóveda corregida', async () => {
    await rechazo(s, 'pausar', [], e.externo, 'AccessControlUnauthorizedAccount'); assert.equal(await s.paused(), false);
  });
  agregar('auditoria', 'A12 cuenta externa no puede reanudar', async () => {
    await exito(s, 'pausar', [], e.seguridad);
    await rechazo(s, 'reanudar', [], e.externo, 'AccessControlUnauthorizedAccount'); assert.equal(await s.paused(), true);
  });
  agregar('auditoria', 'A13 pausa legítima bloquea depósitos y retiros', async () => {
    await deposito(); await exito(s, 'pausar', [], e.seguridad);
    await rechazo(s, 'depositar', [], e.cliente, 'EnforcedPause', eth('1'));
    await rechazo(s, 'retirarTodo', [], e.victima, 'EnforcedPause'); return e.invariante(s);
  });
  agregar('auditoria', 'A14 reanudación legítima permite recuperar el depósito', async () => {
    await deposito(); await exito(s, 'pausar', [], e.seguridad);
    await exito(s, 'reanudar', [], e.seguridad); await exito(s, 'retirarTodo', [], e.victima);
    assert.equal(await s.totalObligaciones(), 0n);
  });
  agregar('auditoria', 'A15 rol de pausa no puede concederse administración', async () => {
    await rechazo(s, 'grantRole', [await s.DEFAULT_ADMIN_ROLE(), d[1]], e.seguridad, 'AccessControlUnauthorizedAccount');
  });
  agregar('auditoria', 'A16 secuencia de doce depósitos y retiros mantiene la invariante', async () => {
    for (let i = 1; i <= 12; i++) {
      const firmante = i % 2 ? e.cliente : e.victima;
      await deposito(s, `0.${String(i).padStart(2, '0')}`, firmante); await e.invariante(s);
      if (i % 3 === 0) { await exito(s, 'retirarTodo', [], firmante); await e.invariante(s); }
    }
    return e.invariante(s);
  });

  agregar('oraculos', 'O01 precios vigentes e independientes se aceptan', () => {
    const r = evaluar(oraculo()); esperar(r, 'OK'); assert.equal(r.precioReferencia, e.datos.oraculo.spot);
  });
  agregar('oraculos', 'O02 datos con más de sesenta segundos se rechazan', () => {
    const x = oraculo(); x.fuentes[0].actualizado = e.datos.ahora - 61; esperar(evaluar(x), 'VIGENCIA');
  });
  agregar('oraculos', 'O03 marcas futuras o cero se rechazan', () => {
    for (const t of [0, e.datos.ahora + 1]) { const x = oraculo(); x.fuentes[0].actualizado = t; esperar(evaluar(x), 'VIGENCIA'); }
  });
  agregar('oraculos', 'O04 precios cero y negativos no son válidos', () => {
    for (const n of ['0', '-1']) { const x = oraculo(); x.fuentes[0].precio = n; esperar(evaluar(x), 'PRECIO'); }
  });
  agregar('oraculos', 'O05 activo y escala decimal deben coincidir', () => {
    const x = oraculo(); x.activo = 'OTRO'; esperar(evaluar(x), 'ACTIVO');
    x.activo = e.datos.politicaOraculo.activo; x.fuentes[0].decimales = 18; esperar(evaluar(x), 'DECIMALES');
  });
  agregar('oraculos', 'O06 fuente desconocida y fuente repetida se rechazan', () => {
    const x = oraculo(); x.fuentes[1].id = 'desconocida'; esperar(evaluar(x), 'FUENTE');
    x.fuentes[1] = copia(x.fuentes[0]); esperar(evaluar(x), 'FUENTE');
  });
  agregar('oraculos', 'O07 dos nombres del mismo proveedor no satisfacen independencia', () => {
    const p = copia(e.datos.politicaOraculo); p.fuentes.feedB = p.fuentes.feedA;
    esperar(a.evaluarOraculo(oraculo(), p, e.datos.ahora), 'QUORUM');
  });
  agregar('oraculos', 'O08 spot manipulado y fuentes en desacuerdo se bloquean', () => {
    const x = oraculo(); x.spot = e.datos.spotManipulado; esperar(evaluar(x), 'DESVIACION');
    x.spot = e.datos.oraculo.spot; x.fuentes[1].precio = e.datos.spotManipulado; esperar(evaluar(x), 'DESACUERDO');
  });
  agregar('oraculos', 'O09 fronteras de antigüedad y desviación son inclusivas', () => {
    const x = oraculo(); x.fuentes[0].actualizado = e.datos.ahora - 60;
    x.spot = (BigInt(x.spot) * 110n / 100n).toString(); esperar(evaluar(x), 'OK');
    x.spot = (BigInt(x.spot) + 1n).toString(); esperar(evaluar(x), 'DESVIACION');
  });
  agregar('oraculos', 'O10 la regla conserva la decisión con liquidez temporal extrema', () => {
    const x = oraculo(); x.spot = e.datos.spotManipulado;
    const r1 = evaluar({ ...x, liquidezTemporal: '1' });
    const r2 = evaluar({ ...x, liquidezTemporal: '1000000000' });
    assert.deepEqual(r1, r2); esperar(r2, 'DESVIACION');
    const creditoIngenuo = creditoIlustrativo(x.spot);
    const creditoConReferencia = creditoIlustrativo(e.datos.oraculo.spot);
    assert.equal(creditoIngenuo, e.datos.creditoIngenuo);
    assert.equal(creditoConReferencia, e.datos.creditoConReferencia);
    return { capitalEsAmplificador: true, creditoIngenuo, creditoConReferencia };
  });

  agregar('dapp', 'D01 solicitud legítima se decodifica y resume', () => {
    const r = solicitar(copia(e.datos.solicitudDeposito)); esperar(r, 'OK'); assert.equal(r.resumen.accion, 'depositar');
    assert.equal(r.resumen.cantidad, e.datos.solicitudDeposito.valor);
  });
  agregar('dapp', 'D02 aprobación acotada para el spender previsto se acepta', () => { esperar(solicitar(copia(e.datos.solicitudAprobacion)), 'OK'); });
  agregar('dapp', 'D03 origen visualmente parecido se rechaza', () => {
    const x = copia(e.datos.solicitudDeposito); x.origen = 'http://localhost.seguro-ejemplo.test'; esperar(solicitar(x), 'ORIGEN');
  });
  agregar('dapp', 'D04 otra red se rechaza', () => { const x = copia(e.datos.solicitudDeposito); x.chainId = 1; esperar(solicitar(x), 'RED'); });
  agregar('dapp', 'D05 otra cuenta se rechaza', () => { const x = copia(e.datos.solicitudDeposito); x.cuenta = e.datos.politicaDapp.spender; esperar(solicitar(x), 'CUENTA'); });
  agregar('dapp', 'D06 otro destino se rechaza', () => { const x = copia(e.datos.solicitudDeposito); x.destino = e.datos.politicaDapp.cuenta; esperar(solicitar(x), 'DESTINO'); });
  agregar('dapp', 'D07 campos de secretos anidados se rechazan', () => {
    const x = copia(e.datos.solicitudDeposito); x.extra = { mnemonic: 'MARCADOR_DIDACTICO_SIN_SECRETO' }; esperar(solicitar(x), 'SECRETOS');
  });
  agregar('dapp', 'D08 solicitud vencida se rechaza incluso en el instante límite', () => {
    const x = copia(e.datos.solicitudDeposito); x.vence = e.datos.ahora; esperar(solicitar(x), 'VENCIDA');
  });
  agregar('dapp', 'D09 aprobación ilimitada se rechaza aunque la etiqueta diga limitada', () => {
    const x = copia(e.datos.solicitudAprobacion); x.datos = ABI_SOLICITUD.encodeFunctionData('approve', [e.datos.politicaDapp.spender, MAX_UINT256]);
    esperar(solicitar(x), 'APROBACION');
  });
  agregar('dapp', 'D10 cantidades superiores a Number seguro conservan precisión', () => {
    const x = copia(e.datos.solicitudDeposito); x.valor = '100000000000000001'; x.intencion.cantidad = x.valor;
    const r = solicitar(x); esperar(r, 'OK'); assert.equal(r.resumen.cantidad, x.valor);
  });
  agregar('dapp', 'D11 nonce ya utilizado se rechaza', () => {
    const x = copia(e.datos.solicitudDeposito); x.nonce = 'UTILIZADO-01'; esperar(solicitar(x), 'NONCE');
  });
  agregar('dapp', 'D12 intención visible distinta del calldata se rechaza', () => {
    const x = copia(e.datos.solicitudDeposito); x.datos = ABI_SOLICITUD.encodeFunctionData('retirarTodo'); x.valor = '0';
    esperar(solicitar(x), 'INTENCION');
  });
  agregar('dapp', 'D13 calldata desconocido o con bytes sobrantes se rechaza', () => {
    for (const datos of ['0xdeadbeef', e.datos.solicitudDeposito.datos + '00']) {
      const x = copia(e.datos.solicitudDeposito); x.datos = datos; esperar(solicitar(x), 'DATOS');
    }
  });
  agregar('dapp', 'D14 cambios de cuenta o red invalidan el contexto anterior', () => {
    for (const cambio of [{ cuenta: e.datos.politicaDapp.spender }, { chainId: 1 }]) {
      const p = { ...copia(e.datos.politicaDapp), ...cambio };
      assert.equal(a.validarSolicitud(copia(e.datos.solicitudDeposito), p, e.datos.ahora).permitido, false);
    }
  });

  agregar('monitor', 'M01 seis eventos producen cuatro alertas y un incidente', () => {
    const r = monitor(); assert.equal(r.procesados, 6); assert.equal(r.alertas.length, 4); assert.equal(r.incidentes.length, 1);
    assert.deepEqual(r.alertas.map(x => x.severidad), ['MEDIA', 'CRITICA', 'CRITICA', 'ALTA']);
    assert.ok(r.alertas.every(x => x.responsable && x.procedimiento)); return r;
  });
  agregar('monitor', 'M02 el mismo log recibido dos veces no duplica alertas', () => {
    const r = monitor([...e.datos.eventos, ...e.datos.eventos]); assert.equal(r.procesados, 6); assert.equal(r.alertas.length, 4); assert.equal(r.incidentes.length, 1);
  });
  agregar('monitor', 'M03 una señal sin confirmaciones no activa el incidente', () => {
    const x = copia(e.datos.eventos); x[4].bloque = e.datos.politicaMonitor.cabeza;
    assert.equal(monitor(x).incidentes.length, 0);
  });
  agregar('monitor', 'M04 un log marcado como removido se ignora', () => {
    const x = copia(e.datos.eventos); x[3].removed = true; assert.equal(monitor(x).incidentes.length, 0);
  });
  agregar('monitor', 'M05 otra red o contrato no se correlacionan', () => {
    for (const cambio of [{ chainId: 1 }, { contrato: e.datos.politicaDapp.token }]) {
      const x = copia(e.datos.eventos); Object.assign(x[4], cambio); assert.equal(monitor(x).incidentes.length, 0);
    }
  });
  agregar('monitor', 'M06 cambio aprobado dentro de su ventana no genera alerta', () => {
    const x = copia(e.datos.eventos[3]), plan = e.datos.politicaMonitor.cambios[0];
    x.actor = plan.actor; x.txHash = plan.txHash; x.bloque = plan.desde;
    assert.equal(monitor([x]).alertas.length, 0);
  });
  agregar('monitor', 'M07 actor conocido sin una ventana válida genera alerta', () => {
    const x = copia(e.datos.eventos[3]), plan = e.datos.politicaMonitor.cambios[0];
    x.actor = plan.actor; x.txHash = plan.txHash; x.bloque = plan.hasta + 1;
    assert.equal(monitor([x]).alertas[0].codigo, 'ACTUALIZACION_NO_APROBADA');
  });
  agregar('monitor', 'M08 señales separadas por más de tres bloques no se correlacionan', () => {
    const x = copia(e.datos.eventos); x[4].bloque = x[3].bloque + 4;
    assert.equal(monitor(x).incidentes.length, 0);
  });

  agregar('bitacora', 'B01 bitácora original coincide con su checkpoint', () => {
    const b = crearBitacora(e.datos.eventos); assert.deepEqual(a.verificarBitacora(b.registros, b.checkpoint), { valida: true, codigo: 'OK' });
  });
  agregar('bitacora', 'B02 modificación de un evento se detecta', () => {
    const b = crearBitacora(e.datos.eventos); b.registros[2].evento.cantidad = '999999';
    assert.equal(a.verificarBitacora(b.registros, b.checkpoint).valida, false);
  });
  agregar('bitacora', 'B03 reordenar registros se detecta', () => {
    const b = crearBitacora(e.datos.eventos); [b.registros[0], b.registros[1]] = [b.registros[1], b.registros[0]];
    assert.equal(a.verificarBitacora(b.registros, b.checkpoint).valida, false);
  });
  agregar('bitacora', 'B04 truncar el final se detecta con el checkpoint independiente', () => {
    const b = crearBitacora(e.datos.eventos); b.registros.pop(); assert.equal(a.verificarBitacora(b.registros, b.checkpoint).valida, false);
  });
  agregar('bitacora', 'B05 rehacer hashes no sustituye el checkpoint confiable', () => {
    const original = crearBitacora(copia(e.datos.eventos)); const x = copia(e.datos.eventos); x[2].cantidad = '123';
    const rehecha = crearBitacora(x); assert.equal(a.verificarBitacora(rehecha.registros, original.checkpoint).valida, false);
  });
  return casos;
}
