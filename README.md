# CacaoAndes Laboratorio autónomo de auditoría y protección integral

Autor: Iván Reyes · Seguridad Blockchain y Smart Contracts · Semana 3

Esta es la práctica semanal evaluada. Aplique el procedimiento de MediRuta para auditar una bóveda de garantías de despacho, corregir tres funciones Solidity y completar cuatro políticas JavaScript. El enunciado institucional está en `docs/Caso_semana3_estudiante.docx`. El repositorio incluye todo lo necesario y no depende de las salidas de semanas anteriores.

Tiempo orientativo: tres a cuatro horas después del laboratorio guiado. La calificación utiliza la rúbrica institucional de 40 puntos. No entregue una segunda práctica por el guiado.

## Preparación

Instale Node.js 24 con npm. Descomprima el repositorio y abra una terminal en la carpeta con `package.json`.

```sh
node --version
npm --version
npm ci --ignore-scripts
node scripts/diagnostico.mjs
node scripts/ejecutar.mjs
```

La instalación inicial requiere acceso a npm. Hardhat 3.0.9, ethers 6.15.0, solc 0.8.30 y OpenZeppelin Contracts 5.4.0 están fijados en el lockfile. Después se ejecutan compilador y EVM local sin un RPC externo, wallet, fondos reales ni claves del estudiante. No necesita una segunda terminal.

El diagnóstico debe aprobar ocho pruebas base. El primer recorrido debe mostrar **4 correctas, 49 pendientes y 0 errores**. Su código de salida es 1 porque aún faltan tareas. Los contratos iniciales compilan y el resultado no significa que deba reparar el entorno.

## Situación y datos del caso

La bóveda vulnerable recibe 3,2 ETH virtuales de la víctima. Un receptor aporta 0,8 y, mediante reentrada, extrae los 4 disponibles. Otra cuenta puede pausar sin autorización y se acepta un depósito cero. La bóveda corregida deberá conservar el respaldo, impedir retiros adicionales y mantener las funciones legítimas.

Los precios preparados son 250 como referencia y 450 como spot alterado, con ocho decimales. Se aceptan hasta 60 segundos de antigüedad y 10 % de desviación, incluyendo ambas fronteras. Las fuentes deben ser conocidas, distintas y atribuidas a proveedores independientes por la política.

Las solicitudes de DApp utilizan direcciones ficticias independientes de las que genere la EVM. El origen permitido es `http://localhost:5600`, la red 31337 y el depósito de interfaz tiene un máximo de 0,8 ETH virtuales. El límite de aprobación está en `politicaDapp`. El token del ejemplo no se despliega; solo se revisa su solicitud de aprobación.

El monitor recibe seis eventos sintéticos y debe producir cuatro alertas y un incidente. Exige tres confirmaciones y una distancia máxima de tres bloques. Una política de cambios autorizados proporciona actor, transacción y ventana, además de las cuentas conocidas y el umbral de transferencia.

## Siete tareas

| Tarea | Archivo y función | Requisito observable |
|---|---|---|
| T1 | contracts/BovedaSegura.sol depositar | Rechazar cero y registrar saldo, obligación y evento |
| T2 | contracts/BovedaSegura.sol retirarTodo | Validar, consumir saldo antes del callback y revertir ante transferencia fallida |
| T3 | contracts/BovedaSegura.sol _comprobarPausador | Exigir PAUSADOR en pausa y reanudación |
| T4 | src/actividad.mjs evaluarOraculo | Validar procedencia declarada, escala, vigencia y desviaciones |
| T5 | src/actividad.mjs validarSolicitud | Decodificar calldata y contrastar contexto, permisos e intención |
| T6 | src/actividad.mjs clasificarEventos | Filtrar, deduplicar, clasificar y correlacionar eventos |
| T7 | src/actividad.mjs verificarBitacora | Comprobar cadena y checkpoint independiente |

Lea `docs/CONTRATO.md` antes de implementar: especifica entradas, reglas, retornos y códigos. Los imports y las utilidades necesarias ya se incluyen. Conserve firmas, eventos y modificadores de los contratos. No modifique las pruebas, los receptores, la versión vulnerable ni las políticas para obtener resultados correctos.

## Secuencia de trabajo

1. Delimite el alcance y lea las dos bóvedas. Ejecute A01 a A03 e identifique función, precondición, impacto y severidad. Un OK en estos casos confirma que reprodujo el fallo previsto.
2. Complete T1 a T3 tomando como referencia la estructura de MediRuta. Verifique el estado durante el callback y después de transferencias fallidas. Compruebe autorización negativa, pausa, reanudación y respaldo.
3. Complete T4 y justifique el crédito ilustrativo de 12.500 frente a 22.500 para cien unidades de garantía con factor de 50 %. Explique qué supuesto pone a prueba la liquidez temporal y dónde se aplicarían estos controles en una integración contractual.
4. Complete T5 comparando instrucciones ABI con intención visible. Mantenga importes como cadenas y BigInt. Analice aprobación ilimitada, nonce utilizado, cuenta/red cambiada y solicitudes vencidas.
5. Complete T6 y T7. Documente cuatro alertas, un incidente y las alteraciones detectadas por la bitácora. Explique por qué guardar el checkpoint junto al log no impide una sustitución coordinada.
6. Ejecute el recorrido completo y las pruebas. Redacte el informe y la propuesta de respuesta usando las plantillas. Relacione evidencia y conclusión antes de decidir la continuidad del piloto.

## Comprobaciones por grupo

```sh
node scripts/compilar.mjs
node scripts/ejecutar.mjs --grupo=auditoria
node scripts/ejecutar.mjs --grupo=oraculos
node scripts/ejecutar.mjs --grupo=dapp
node scripts/ejecutar.mjs --grupo=monitor
node scripts/ejecutar.mjs --grupo=bitacora
node scripts/ejecutar.mjs
node --test test/*.test.mjs
```

| Grupo | Comprobaciones |
|---|---:|
| auditoria | 16 |
| oraculos | 10 |
| dapp | 14 |
| monitor | 8 |
| bitacora | 5 |
| Total actividad | 53 |

La solución debe aprobar 53 comprobaciones de actividad y ocho pruebas base: 61 pruebas automáticas. Las comprobaciones se aíslan con snapshots que se revierten. El recorrido final, ejecutado después de que todas pasen, produce recibos de una sesión propia. Al terminar, la EVM en memoria se cierra.

## Entrega

Entregue el repositorio completo en ZIP sin `node_modules`, `artifacts` ni cachés; incluya el informe en PDF y una carpeta `evidencias/` con estos archivos generados:

```text
resultados.json
demostracion.json
recibos.json
alertas.json
bitacora.json
checkpoint.json
pruebas.txt
```

Los seis JSON aparecen en `salidas/` cuando completa el recorrido. Puede guardar la salida de pruebas con:

```sh
node --test --test-reporter=tap test/*.test.mjs > pruebas.txt
```

Copie esos resultados a `evidencias/`; no entregue únicamente capturas. Complete `docs/INFORME.md` y expórtelo a PDF con su editor. Mantenga en el informe las direcciones completas, versiones, alcance y limitaciones; las cuentas y hashes cambiarán en cada sesión.

La rúbrica original está en `docs/Rubrica_institucional.png`; `docs/RUBRICA.md` relaciona sus cuatro criterios con la entrega. Los tests no asignan automáticamente la calificación.

## Lectura correcta de los resultados

Una reversión minada consume gas y no conserva escrituras ni eventos de esa operación. Consulte status, balance, obligaciones y saldos junto al mensaje de consola. La víctima debe recuperar sus 3,2 ETH virtuales después de la reanudación; el receptor seguro no debe recibir más de su aporte de 0,8.

Los JSON de recibos proceden de la EVM local. Los oráculos, solicitudes y eventos del monitor son datos preparados. El monitor recomienda respuesta, pero no pausa por sí solo. El checkpoint representa un testigo confiable del ejercicio y debe protegerse independientemente en una implementación real.

La función previa a firma no consume nonces ni hace cumplir el vencimiento dentro de Solidity. La separación inicial de roles no sustituye la custodia independiente. Las dos aprobaciones y la demora de 24 horas son condiciones de gobierno propuestas, sin multifirma ni timelock desplegados. Analice estos límites en su recomendación.

## Si aparece un problema

Si el diagnóstico falla por módulos ausentes, revise la carpeta actual y ejecute `npm ci --ignore-scripts`. Use Node 24, no copie `node_modules` de otro equipo y conserve el lockfile. Si un grupo sigue pendiente, localice su tarea en `docs/CONTRATO.md`. Si aparece ERROR, revise detalle y comparación esperada en `salidas/resultados-GRUPO.json`.

No utilice `npx hardhat compile`: el compilador local ya está configurado en `node scripts/compilar.mjs`. Después de corregir, repita el grupo afectado y finalice con la ejecución completa. Consulte `docs/VERIFICACION.md` y `docs/REFERENCIAS.md` para alcance del entorno y apoyo técnico.

## Tareas completadas (estudiante: David Nicolas Alban Angulo)

| Tarea | Estado |
|---|---|
| T1 `depositar` | Completada (rechaza cero, registra saldo, obligación y evento) |
| T2 `retirarTodo` | Completada (consume saldo antes de interactuar, comprueba la llamada) |
| T3 `_comprobarPausador` | Completada (`_checkRole(PAUSADOR, msg.sender)`) |
| T4 `evaluarOraculo` | Completada |
| T5 `validarSolicitud` | Completada |
| T6 `clasificarEventos` | Completada |
| T7 `verificarBitacora` | Completada |

Resultado: 53/53 comprobaciones de actividad y 61/61 pruebas automáticas. Evidencias en `evidencias/`; informe en `docs/INFORME.md` y `docs/INFORME.pdf`.
Para reproducir desde cero: Node.js 24, `npm ci --ignore-scripts`, `node scripts/ejecutar.mjs`, `node --test --test-reporter=tap test/*.test.mjs > pruebas.txt`.
