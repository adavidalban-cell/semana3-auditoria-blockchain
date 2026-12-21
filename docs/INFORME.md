---
title: "Auditoría y protección integral de la bóveda de garantías de CacaoAndes"
---

**Autor:** David Nicolas Alban Angulo · **Materia:** Seguridad Blockchain y Smart Contracts (UIDE / EIG Campus) · **Caso:** CacaoAndes · **Semana 3**

## 1. Decisión propuesta

**Recomendación:** continuar el piloto **solo dentro de la EVM local** con `BovedaSegura`, y **no autorizar** ninguna operación empresarial ni con fondos reales hasta cumplir las condiciones de la sección 10. `BovedaVulnerable` queda conservada únicamente como evidencia reproducible y no es apta para operar.

| Tipo | Contenido |
|---|---|
| **Hechos comprobados** | Los tres defectos se reprodujeron en la versión vulnerable (A01–A03). La versión corregida pasa 53/53 comprobaciones de actividad y 8 pruebas base (61/61 con `node --test`). El monitor produce 4 alertas y 1 incidente; la bitácora detecta alteración, reordenación, truncamiento y rehacer de hashes. |
| **Hipótesis** | Que los controles equivalentes de oráculo, solicitud y monitor se comportarán igual con datos reales de proveedores, un frontend desplegado y un RPC real. No se probó. |
| **Riesgos pendientes** | Administrador con facultad de reasignar roles, custodia del checkpoint, persistencia de nonces, independencia real de proveedores, reorganizaciones (reorgs), gobierno (2 aprobaciones, 24 h) solo propuesto. |
| **Autoridad** | La puesta en producción la autoriza el **comité del consorcio**, tras revisión independiente y las dos aprobaciones documentadas. |

## 2. Alcance y procedencia

**Componentes analizados:** `contracts/BovedaVulnerable.sol`, `contracts/BovedaSegura.sol`, `contracts/ReceptoresDePrueba.sol` y las cuatro políticas de `src/actividad.mjs` (`evaluarOraculo`, `validarSolicitud`, `clasificarEventos`, `verificarBitacora`). Datos: `datos/caso.json` y `datos/escenarios.json`.

| Elemento | Versión / valor |
|---|---|
| Repositorio base | `lobo087/semana3-auditoria-blockchain`, commit base `c6394b2c7173b9fb0309a3d74ddc98f5662d2430` |
| Compilador | solc 0.8.30 |
| Dependencias fijadas (lockfile) | Hardhat 3.0.9 · ethers 6.15.0 · OpenZeppelin Contracts 5.4.0 |
| Entorno de ejecución de esta sesión | Node.js v26.15.1 (el proyecto exige ≥ 24), Windows 10, VS Code |
| Fecha de ejecución | 20 de diciembre de 2026 |

**Hashes SHA-256 de los fuentes revisados (versión entregada):**

| Archivo | SHA-256 |
|---|---|
| `contracts/BovedaSegura.sol` | `7769e4e74bc1357cfc31a3d4f5bab1f67dc22f9db900a2657f93b0fa60d8637a` |
| `contracts/BovedaVulnerable.sol` | `85dead18670a5929b94a37dd7529ea88e25c8e179feaf2c7cbdc280bd5fbf01c` |
| `contracts/ReceptoresDePrueba.sol` | `ee1858bb1b42ce9c2d63341c504f8235b33f2074a407def9f77b73ea4775b2b2` |
| `src/actividad.mjs` | `5663da872596df1523a20df1340ef44359058f1709dc1b08223a6ceaa7263d17` |

**Fuera de alcance:** plataforma productiva, wallet conectada, protocolo crediticio desplegado, RPC externo, frontend publicado, multifirma o timelock. Los oráculos, solicitudes y eventos del monitor son **datos preparados**; solo los recibos provienen de transacciones reales de la EVM local.

## 3. Activos, actores y fronteras de confianza

| Elemento | Descripción y capacidad |
|---|---|
| Fondos virtuales | ETH de desarrollo depositado en la bóveda; saldos por titular y `totalObligaciones`. |
| Administración (`DEFAULT_ADMIN_ROLE`) | Gestiona roles. Puede reasignar permisos: es el principal riesgo organizacional residual. |
| Seguridad (`PAUSADOR`) | Pausa y reanuda. No es administradora y no puede concederse roles (A15). |
| Usuarios / víctima | Depositan y retiran su saldo. Víctima: 3,2 ETH virtuales. |
| Receptores de prueba | Contratos con callback: uno aporta 0,8 ETH; otro rechaza ETH. |
| Dependencias | Proveedores de precio (feedA/feedB), interfaz (origen, cuenta, red), RPC, monitor. |

**Fronteras de confianza:** usuario ↔ interfaz web; interfaz ↔ wallet; wallet ↔ contrato; contrato ↔ receptor externo (llamada externa); proveedor de precios ↔ lógica de valoración; monitor ↔ almacén del checkpoint.

## 4. Hallazgos

### H1 · Reentrada en el retiro

| Campo | Análisis |
|---|---|
| Identificador y título | **H1** · Reentrada por orden incorrecto de estado e interacción |
| Archivo y función | `contracts/BovedaVulnerable.sol` · `retirarTodo()` |
| Precondiciones | Un contrato receptor con `receive()`/callback que vuelve a llamar a `retirarTodo()`; saldo de otros usuarios en la bóveda. |
| Reproducción local | La víctima deposita 3,2 ETH; el receptor aporta 0,8 y llama a `retirarTodo()`. La función lee el saldo, envía ETH (`call`) y **solo después** pone `saldos[msg.sender] = 0`. Cada llamada anidada ve el saldo aún intacto y se repite hasta vaciar la bóveda. |
| Impacto probado | El receptor recibe **4 ETH** habiendo aportado 0,8. Balance de la bóveda = 0 mientras `saldos[víctima]` = 3,2: **saldo registrado sin respaldo** (A01; `resultados.json` → A01; `demostracion.json` → `vulnerable`). |
| Severidad y fundamento | **Crítica.** Compromete el respaldo de todos los depósitos, es explotable por cualquier cuenta con un contrato simple y no requiere privilegios. Se evalúa con fondos virtuales; con valor real sería pérdida directa e irreversible. |
| Corrección aplicada | `BovedaSegura.retirarTodo()`: (1) lee el saldo y revierte con `SinSaldo` si es cero; (2) **consume** `saldos[msg.sender] = 0` y reduce `totalObligaciones` antes de interactuar; (3) llama y comprueba el resultado, revierte con `TransferenciaFallida`; (4) emite `Retiro` solo si hubo éxito. `nonReentrant` se mantiene como segunda defensa. |
| Prueba y evidencia posterior | A06 (retiro legítimo), A07 (segundo retiro → `SinSaldo`), A08 (callback que absorbe el bloqueo recupera solo 0,8; durante el callback saldo = 0 y obligaciones = 3,2), A09 (callback que propaga el fallo revierte todo), A10 (receptor que rechaza ETH conserva su derecho), A16 (12 pasos). |
| Riesgo residual | `nonReentrant` no protege otras superficies si se añaden funciones; el contrato puede recibir ETH por vías ajenas al depósito (de ahí que no se exija igualdad universal balance = obligaciones, sino suficiencia). |

### H2 · Pausa y reanudación sin autorización

| Campo | Análisis |
|---|---|
| Identificador y título | **H2** · Control de acceso ausente en pausa/reanudación |
| Archivo y función | `BovedaVulnerable.sol` · `pausar()` y `reanudar()` |
| Precondiciones | Ninguna: cualquier cuenta externa puede invocarlas. |
| Reproducción local | Una cuenta externa llama `pausar()` y `pausado` pasa a `true` (A02). |
| Impacto probado | Denegación de servicio: se bloquean depósitos y retiros de usuarios legítimos. No hay extracción de fondos. |
| Severidad y fundamento | **Media.** Afecta la disponibilidad, no la integridad ni el respaldo. Es trivial de explotar y reversible (cualquiera puede reanudar), pero permite interrumpir el servicio en el peor momento, incluso durante una respuesta a incidente. |
| Corrección aplicada | `_comprobarPausador()` usa `_checkRole(PAUSADOR, msg.sender)` de AccessControl; `pausar()` y `reanudar()` la invocan antes de cambiar el estado. |
| Prueba y evidencia posterior | A11 y A12 (cuenta externa → `AccessControlUnauthorizedAccount`), A13 (pausa legítima bloquea operaciones), A14 (reanudación permite recuperar), A15 (seguridad no puede concederse administración). Recibo "Pausa no autorizada rechazada" (status 0) en `recibos.json`. |
| Riesgo residual | El administrador puede reasignar `PAUSADOR`; la pausa de seguridad puede usarse indebidamente si se compromete esa cuenta. |

### H3 · Depósito de importe cero

| Campo | Análisis |
|---|---|
| Identificador y título | **H3** · Validación faltante de importe |
| Archivo y función | `BovedaVulnerable.sol` · `depositar()` |
| Precondiciones | Cualquier cuenta; sin ETH enviado. |
| Reproducción local | `depositar()` con `msg.value = 0` se acepta (A03). |
| Impacto probado | Registros sin actividad económica y posible ruido en eventos/monitoreo; incumple el requisito del piloto. No hay pérdida de fondos. |
| Severidad y fundamento | **Baja.** Incumplimiento de una validación de negocio sin efecto directo sobre fondos ni disponibilidad. No se asigna la categoría máxima por el solo hecho de ser un defecto. |
| Corrección aplicada | `if (msg.value == 0) revert CantidadCero();` antes de registrar saldo y obligación; el importe se toma de `msg.value`, nunca de un dato del cliente; emite `Deposito`. |
| Prueba y evidencia posterior | A04 (depósito legítimo: saldo, obligación y evento), A05 (cero revierte con `CantidadCero` sin alterar obligaciones). |
| Riesgo residual | `maximoDeposito` es política de interfaz, no límite del contrato. |

## 5. Regresión e invariantes

El comité define dos propiedades: **(I1)** `totalObligaciones` = suma de saldos de los titulares incluidos en la prueba; **(I2)** balance de la bóveda ≥ `totalObligaciones`. No se exige igualdad universal porque un contrato puede recibir fondos por vías distintas del depósito previsto.

| Caso | Estado observado | Resultado |
|---|---|---|
| A04 depósito de 3,2 | activos = total = suma = 3,2 ETH | I1 e I2 cumplidas |
| A06 retiro legítimo | activos = total = suma = 0 | I1 e I2 cumplidas |
| A08 callback tolerante | Durante el callback: saldo del receptor = 0; obligaciones = 3,2. Receptor recupera 0,8 (aporte propio) y `bloqueos` = 1. Final: activos = total = suma = 3,2 | Reentrada bloqueada; víctima íntegra |
| A09 callback propaga fallo | Estado idéntico al previo; `recibido` = 0 | Reversión completa |
| A10 receptor rechaza ETH | Saldo del receptor 0,8 conservado; activos = total = suma = 0,8 | Derecho de retiro restaurado |
| A13–A14 pausa | Con pausa: depósito → `EnforcedPause`, retiro → `EnforcedPause`. Tras reanudar, la víctima retira todo | Disponibilidad recuperada |

**A16:** secuencia determinista de 12 depósitos y retiros intercalados entre dos usuarios, verificando I1 e I2 tras cada paso. Es una **regresión determinista, no fuzzing exhaustivo**: no demuestra ausencia de fallos en otras secuencias.

## 6. Dependencias y valoración

**Política** (`datos/escenarios.json`): activo CACAO/USD, 8 decimales, antigüedad máxima 60 s, desviación 10 % (1000 bps), mínimo 2 fuentes; feedA → proveedorA, feedB → proveedorB. La independencia la define el **diccionario de confianza de la política**, no un campo declarado por la fuente (O07: dos nombres del mismo proveedor → `QUORUM`).

**Orden de validación (T4):** activo y arreglo → reloj y spot → cada fuente (desconocida/repetida → `FUENTE`, escala → `DECIMALES`, vigencia → `VIGENCIA`, precio → `PRECIO`) → quórum → desacuerdo entre fuentes → desviación del spot. Todo con BigInt y enteros de 8 decimales (250,00000000 = `25000000000`).

**Fronteras inclusivas (O09):** una antigüedad de exactamente 60 s y un spot a exactamente +10 % se aceptan; un spot +1 unidad mínima sobre esa frontera → `DESVIACION`.

**Cálculo ilustrativo** (100 unidades de garantía, factor 50 %):

| Escenario | Precio | Crédito = precio × 100 × 50 % |
|---|---|---|
| Referencia (media de las fuentes) | 250 | **12.500** |
| Spot alterado | 450 | **22.500** |

El spot alterado inflaría el crédito en 10.000 (+80 %). La política lo **bloquea** con `DESVIACION` (O08). La **liquidez temporal** (O10: `'1'` frente a `'1000000000'`) no cambia el resultado: el capital prestado es un **amplificador** de una debilidad existente (un precio manipulable), no un factor que vuelva aceptable un dato rechazado. El ejercicio no implementa un préstamo flash ni un mercado.

**En una integración real**, los controles equivalentes irían en el contrato que consuma el precio (comprobación de `updatedAt`, decimales y desviación **antes** de modificar garantías o deuda), con fuentes de agregación independientes verificables, pausa por anomalía y evidencia pública de la configuración de cada feed.

## 7. Solicitudes y permisos antes de firmar

`validarSolicitud` decodifica el calldata con la ABI suministrada, vuelve a codificarlo y lo compara con el original (rechaza selectores desconocidos y bytes sobrantes → `DATOS`), y contrasta el resultado con la **intención visible**; no confía en etiquetas del frontend. Los importes son cadenas decimales canónicas procesadas con BigInt (D10: 100000000000000001 wei se conserva sin pérdida de precisión).

| Caso | Prueba | Resultado |
|---|---|---|
| Depósito legítimo de 0,1 ETH | D01 | `OK`, resumen con acción, valor y destino |
| Aprobación acotada para spender previsto | D02 | `OK` |
| Origen parecido (`localhost.seguro-ejemplo.test`) | D03 | `ORIGEN` |
| Otra red / otra cuenta / otro destino | D04 / D05 / D06 | `RED` / `CUENTA` / `DESTINO` |
| Campo de secretos anidado | D07 | `SECRETOS` |
| Vencida en el instante límite | D08 | `VENCIDA` |
| Aprobación ilimitada (uint256 máx.) con etiqueta "limitada" | D09 | `APROBACION` |
| Nonce ya utilizado | D11 | `NONCE` |
| Intención ≠ calldata | D12 | `INTENCION` |
| Calldata desconocido o con bytes sobrantes | D13 | `DATOS` |
| Cambio de cuenta o red en la política | D14 | Contexto anterior invalidado |

**Persistencia y límites:** la función es pura: no firma ni consume nonces. Una aplicación real guardaría el nonce de forma atómica al autorizar y **revalidaría inmediatamente antes de firmar** (cuenta, red, vencimiento, nonce). Esta política **no reemplaza** la simulación/revisión en la wallet, la verificación de contrato en el explorador ni el control de vencimiento/nonce en Solidity (la bóveda no los implementa).

## 8. Alertas y evidencia del monitor

Los seis eventos son **sintéticos** (entradas preparadas, no logs de los recibos). Se exigen 3 confirmaciones desde la cabeza (120), identidad `chainId:txHash:logIndex`, ámbito de red y contrato, se ignoran removidos y duplicados.

| Bloque | Evento | Alerta | Severidad |
|---|---|---|---|
| 100 | Concesión legítima de rol (OPERADOR por admin) | — | — |
| 101 | Pausa por pausador conocido | `PAUSA` | MEDIA |
| 102 | Transferencia 250 (≤ umbral 1000) | — | — |
| 103 | Actualización por actor y hash no aprobados | `ACTUALIZACION_NO_APROBADA` | CRITICA |
| 105 | Rol ADMIN concedido por actor distinto al administrador | `ESCALAMIENTO` | CRITICA |
| 106 | Transferencia 1500 (> umbral 1000) | `TRANSFERENCIA_ALTA` | ALTA |

**Incidente:** `ACTUALIZACION_NO_APROBADA` (bloque 103) y `ESCALAMIENTO` (bloque 105) están a 2 bloques de distancia (≤ 3) en el mismo ámbito. Su correlación sugiere una actualización no autorizada seguida de escalamiento de privilegios. Acción: preservar evidencia y solicitar pausa autorizada. M03–M08 verifican que confirmaciones insuficientes, removidos, otra red o contrato y distancias > 3 bloques **no** generan incidente.

**Bitácora (T7):** cadena de hashes SHA-256 con checkpoint `{cantidad: 6, ultimoHash: 50fe2206…55ab}`. B02 (modificación), B03 (reordenación), B04 (truncamiento) y B05 (rehacer todos los hashes) se detectan frente al checkpoint original (`LONGITUD`, `CADENA` o `CHECKPOINT`).

**Limitaciones del monitor:** no persiste estado, no trata reorganizaciones profundas, no recibe logs reales de proveedores y **no ejecuta pausas**. El checkpoint es una entrada confiable de la prueba: si se guarda junto a la bitácora, un atacante que controle ambos puede reescribirlos de forma coordinada. Debe custodiarse fuera del control de quien pueda modificar el log (almacenamiento de solo escritura, firma de un tercero o anclaje externo). El archivo no es una blockchain ni tiene autenticidad criptográfica del emisor.

## 9. Respuesta y gobierno de cambios

**Cronología propuesta (hechos vs. hipótesis):**

| Fase | Acción | Responsable | Evidencia |
|---|---|---|---|
| Detección | Alerta `ACTUALIZACION_NO_APROBADA` (103) + `ESCALAMIENTO` (105) → incidente | Equipo de respuesta | `alertas.json` |
| Clasificación | Confirmar ámbito, identidad del log, confirmaciones y removed. *Hipótesis:* compromiso de una cuenta con permiso de actualización; no demuestra extracción de fondos | Auditoría | `bitacora.json`, `checkpoint.json` |
| Preservación | Copiar fuentes, versiones, parámetros, estado, saldos, recibos, alertas; calcular hashes y guardar el checkpoint en ubicación independiente | Seguridad | Hashes SHA-256, cronología |
| Contención | Pausa autorizada por **Seguridad**; verificar depósitos/retiros bloqueados. La pausa no revierte transferencias previas | Seguridad | Recibo "Contención por seguridad" |
| Revisión de roles | Revisar y, con aprobación, revocar permisos del actor sospechoso | Administración | Registro de roles y justificación |
| Recuperación | Aprobación del **comité** tras validación técnica; reanudar en la EVM; comprobar el retiro legítimo de la víctima | Comité / Seguridad | Recibos "Recuperación autorizada" y "Retiro legítimo" |
| Seguimiento | Observar nuevas operaciones, métricas y alertas; informe de cierre | Operación | Registro de verificación posterior |

**Criterios de reanudación:** causa identificada; hallazgos corregidos; 61 pruebas correctas; I1 e I2 verificadas; roles revisados; dependencia de valoración validada; evidencias preservadas; aprobación documentada.

**Gobierno propuesto:** revisión independiente, **dos aprobaciones** y **demora ordinaria de 24 horas** para cambios relevantes, con capacidad de cancelar antes de ejecutar. Se documentarían en un acta con identidad de los aprobadores, hash del código y marcas de tiempo. **Son condiciones de gobierno propuestas; no hay multifirma ni timelock desplegados.** La pausa de emergencia puede ser inmediata por Seguridad. Antes de operar deben verificarse además: integridad del frontend publicado, proveedor RPC (consistencia, disponibilidad, confirmaciones) y dependencias (npm, proveedores de precio).

**Aviso simulado (no enviado):** *"Se detectaron a las 103–105 (bloques) dos señales críticas correlacionadas en el piloto local de garantías. Se activó la pausa de seguridad y se preservó la evidencia. Hechos: actualización no aprobada y concesión ADMIN por un actor no administrador. Pendiente: confirmar la causa y si hubo impacto en saldos. Próxima revisión: tras la validación técnica y la reunión del comité."*

## 10. Reflexión, riesgos residuales y versiones

**Medidas pendientes para operar fuera del laboratorio (priorizadas):**

1. **Administración de roles:** el administrador conserva la facultad de reasignar permisos. Requiere custodia en multifirma, separación de funciones, revisión periódica y alertas por cada `RoleGranted`/`RoleRevoked`.
2. **Custodia del checkpoint:** almacenarlo fuera del alcance de quien administra la bitácora (WORM, firma de tercero o anclaje externo) para impedir la reescritura coordinada.
3. **Persistencia de nonces y reorganizaciones:** guardar el nonce de forma atómica y revalidar antes de firmar; el monitor de producción necesita estado persistente y manejo de reorgs.
4. **Revisión de dependencias y RPC:** independencia real de proveedores (dos nombres no la demuestran), fijación de versiones y verificación del frontend.
5. **Seguridad adicional del contrato:** auditoría externa, pruebas con fuzzing/invariantes, y diseño de migración que preserve los derechos de los titulares (los contratos son independientes e inmutables).

**Condiciones de aprobación del piloto:** informe y evidencias revisados por un tercero, las dos aprobaciones documentadas, la demora de 24 h cumplida, roles y checkpoint bajo custodia independiente, y decisión formal del comité.

**Limitaciones de esta ejecución:** las cuentas y los hashes de transacción de `recibos.json` y `demostracion.json` cambian en cada sesión; las evidencias entregadas corresponden a la sesión del 20 de diciembre de 2026 con Node.js v26.15.1 (diagnóstico: 8/8; recorrido: 53/53; `node --test`: 61/61). La versión LTS 24 indicada en el enunciado no se probó por separado; se usó una versión posterior compatible con `engines: >=24`.

**Versiones:** Node.js v26.15.1 (requerido ≥ 24), solc 0.8.30, Hardhat 3.0.9, ethers 6.15.0, OpenZeppelin Contracts 5.4.0.

### Matriz de evidencia

| Afirmación | Prueba | Archivo y campo | Resultado y límite |
|---|---|---|---|
| La reentrada extrae 4 ETH con aporte de 0,8 | A01 | `resultados.json` → A01; `demostracion.json` → `vulnerable` | Reproducido en EVM local; no indica que la versión sea apta |
| Cualquiera pausa la versión vulnerable | A02 | `resultados.json` → A02 | Reproducido |
| La versión vulnerable acepta depósito cero | A03 | `resultados.json` → A03 | Reproducido |
| La corrección rechaza cero y registra saldo, obligación y evento | A04, A05 | `resultados.json` → A04/A05 | Aprobado |
| El retiro consume saldo antes de transferir | A06–A10 | `resultados.json`; `demostracion.json` → `corregida` | Aprobado; no es fuzzing |
| Solo PAUSADOR pausa/reanuda; seguridad no es admin | A11–A15 | `resultados.json`; `recibos.json` (status 0 en la pausa no autorizada) | Aprobado |
| Las invariantes se mantienen en 12 pasos | A16 | `resultados.json` → A16 | Regresión determinista |
| La valoración alterada (22.500 vs 12.500) se bloquea | O08, O10 | `demostracion.json` → `oraculo`, `valoracionIlustrativa` | Datos preparados |
| La solicitud se valida contra calldata e intención | D01–D14 | `resultados.json` → D01–D14 | Función pura; no firma |
| 4 alertas y 1 incidente | M01 | `alertas.json` | **Eventos sintéticos**, no de los recibos |
| La bitácora detecta alteración, reordenación, truncamiento y rehacer hashes | B01–B05 | `bitacora.json`, `checkpoint.json` | Depende de la custodia del checkpoint |
| 61 pruebas automáticas pasan | `node --test` | `pruebas.txt` | 61 pass, 0 fail |

**Recibos de la sesión local** (`recibos.json`, EVM local, 8 transacciones; eventos sintéticos **separados** en `alertas.json`/`bitacora.json`):

| Etapa | Bloque | Status | Gas |
|---|---|---|---|
| Depósito víctima vulnerable | 3 | 1 | 67785 |
| Reentrada vulnerable | 5 | 1 | 200516 |
| Depósito víctima corregida | 6 | 1 | 69307 |
| Callback bloqueado y retiro propio permitido | 8 | 1 | 167142 |
| Pausa no autorizada rechazada | 9 | 0 (revertida) | 23721 |
| Contención por seguridad | 10 | 1 | 47021 |
| Recuperación autorizada | 11 | 1 | 25144 |
| Retiro legítimo de la víctima | 12 | 1 | 37762 |

### Referencias

- Solidity Team. *Security considerations*, v0.8.30. Reentrada y patrón Checks-Effects-Interactions. https://docs.soliditylang.org/en/v0.8.30/security-considerations.html
- OpenZeppelin. *Contracts 5.x: Utils (Pausable, ReentrancyGuard)* y *Access control*. https://docs.openzeppelin.com/contracts/5.x/
- Nomic Foundation. *Hardhat 3, Network management*. https://hardhat.org/docs/explanations/network-management
- ethers. *Documentation v6*, ABI Interface. https://docs.ethers.org/v6/single-page/
- Chainlink. *Data feeds API reference*. https://docs.chain.link/data-feeds/api-reference
- Vogelsteller, F. et al. *EIP-1193: Ethereum Provider JavaScript API*. https://eips.ethereum.org/EIPS/eip-1193
- Nelson, A., Rekhi, S., Souppaya, M. y Scarfone, K. (2025). *NIST SP 800-61 Rev. 3*. https://csrc.nist.gov/pubs/sp/800/61/r3/final
- Reyes, I. (2026). *Auditoría de Smart Contracts y Seguridad de Plataformas Blockchain*. Material docente, semana 3.
