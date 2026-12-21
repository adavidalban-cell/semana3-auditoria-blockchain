# Contrato de las siete tareas

Autor: Iván Reyes · Semana 3

Implemente los cuerpos pendientes y conserve las firmas públicas, los eventos y los modificadores. `datos/caso.json` y `datos/escenarios.json` son la configuración autoritativa de cada caso. Las funciones JavaScript son puras: no mutan sus entradas ni contactan servicios externos. Las políticas y el reloj se proporcionan como configuración confiable del ejercicio. Los datos se reciben como JSON normalizado; el laboratorio no implementa un parser de logs de proveedores externos.

## T1 Depósito

Archivo `contracts/BovedaSegura.sol`, función `depositar() external payable whenNotPaused`.

Rechace `msg.value == 0` con `CantidadCero`. Incremente `saldos[msg.sender]` y `totalObligaciones` por `msg.value`. Emita `Deposito(msg.sender, msg.value)`. No use un valor declarado por el cliente en lugar del ETH recibido. El límite `maximoDeposito` de la DApp es una política de interfaz, no un límite adicional de este contrato.

## T2 Retiro

Función `retirarTodo() external nonReentrant whenNotPaused`.

Obtenga el saldo de `msg.sender`. Si es cero, revierta con `SinSaldo`. Antes de cualquier llamada externa, consuma ese saldo y reduzca las obligaciones por la cantidad retirada. Envíe ETH al emisor inmediato mediante una llamada cuyo resultado se comprueba; si falla, revierta con `TransferenciaFallida`. Emita `Retiro(msg.sender, cantidad)` solo cuando la transferencia se completa.

Los modificadores ya están en el código inicial. Debe comprender y justificar tanto el bloqueo como el orden de estado e interacción. Durante el callback, un observador debe encontrar el saldo del receptor ya consumido y las obligaciones consistentes. Una llamada externa fallida debe restaurar el derecho de retiro por la reversión completa.

## T3 Autorización de pausa

Función interna `_comprobarPausador() internal view`.

Exija el rol `PAUSADOR` de OpenZeppelin para `msg.sender`. Utilice la comprobación de AccessControl, de modo que una cuenta no autorizada produzca `AccessControlUnauthorizedAccount`. Tanto `pausar()` como `reanudar()` invocan esta función antes de modificar el estado.

El constructor valida direcciones y separación inicial. Seguridad no es administradora y no puede concederse roles. El administrador conserva la capacidad de gestionar roles; su custodia y supervisión requieren un análisis adicional.

## T4 Evaluación de oráculos

```js
evaluarOraculo(lote, politica, ahora)
```

| Entrada | Campos |
|---|---|
| lote | activo, spot como cadena decimal, fuentes como arreglo |
| fuente | id, precio como cadena decimal, decimales, actualizado en segundos |
| politica | activo, decimales, edadMaxima, desviacionBps, minimoFuentes, fuentes |
| politica.fuentes | Diccionario id → grupo de proveedor confiable |
| ahora | Entero seguro de segundos de la simulación |

Reglas y precedencia: primero activo y arreglo de fuentes; luego reloj y precio spot; después valide cada fuente, en orden de entrada. Rechace fuente desconocida o repetida, escala incorrecta, vigencia incorrecta o precio inválido. Exija al menos dos grupos independientes. Si no cumplen quorum, no calcule promedios. El diccionario de confianza determina la independencia, no un campo declarado por la propia fuente.

Use `enteroDecimal` y BigInt: se aceptan cadenas canónicas no negativas dentro de uint256; para precios se requiere además un valor positivo. La marca de actualización debe ser un entero seguro positivo, no estar en el futuro y tener edad menor o igual a 60 segundos.

Con las fuentes válidas, compare `(mayor - menor) * 10000` con `menor * desviacionBps`. Si la primera cantidad es mayor, rechace por `DESACUERDO`. Obtenga la media entera de los precios y compare `abs(spot - referencia) * 10000` con `referencia * desviacionBps`. Rechace por `DESVIACION` si la primera es mayor. `desviacionBps` vale 1000: la frontera exacta de 10 % se acepta.

Retorne `{ permitido: true, codigo: 'OK', precioReferencia: '...' }` al aceptar. Al rechazar, retorne `{ permitido: false, codigo }` con `ACTIVO`, `TIEMPO`, `PRECIO`, `FUENTE`, `DECIMALES`, `VIGENCIA`, `QUORUM`, `DESACUERDO` o `DESVIACION`. No retorne BigInt en el objeto público. Puede usar `denegar`.

Este validador revisa precios preparados. La media de dos fuentes y su independencia declarada no constituyen una recomendación universal de diseño de oráculos. La liquidez temporal no cambia la política de aceptación. El crédito ilustrativo usa cien unidades, precio sin escala y factor 50 %; no se ejecuta un préstamo ni se modifica la bóveda.

## T5 Solicitudes antes de la firma

```js
validarSolicitud(solicitud, politica, ahora)
```

Solicitud: `origen`, `chainId` numérico, `cuenta`, `destino`, `datos` hexadecimales ABI, `valor` como cadena de wei, `vence` en segundos, `nonce` e `intencion`. La intención contiene `accion`, `cantidad` y, en las aprobaciones, `spender`.

Política: origen exacto, chainId, cuenta esperada, boveda, token, spender, maximoDeposito, maximoAprobacion y noncesUsados. Las direcciones se comparan completas, validando formato y sin distinguir mayúsculas. `mismaDireccion` implementa esa comparación. El origen se compara literalmente; no use `includes` ni coincidencias por sufijo.

Orden de validación: estructura de objeto; campos de secretos en cualquier nivel; origen; red; cuenta; vencimiento; nonce; destino; decodificación; reglas de acción; intención visible. Los nombres de campos de secretos son `privateKey`, `seed`, `mnemonic`, `fraseSemilla` y `clavePrivada`, sin distinguir mayúsculas. `contieneSecretos` ya recorre el objeto. Los marcadores usados en tests no son secretos reales.

`vence` debe ser entero seguro estrictamente posterior a `ahora`. `nonce` debe ser una cadena no vacía ausente en `noncesUsados`. No persista ni consuma el nonce dentro de esta función pura; documente cómo se haría en la integración.

Use `ABI_SOLICITUD.parseTransaction({ data })` y compare la recodificación ABI con el hexadecimal recibido, sin distinguir mayúsculas. Así se rechazan bytes sobrantes y selectores desconocidos. Un error de formato del importe o de calldata produce `DATOS`.

| Acción decodificada | Destino | ETH y cantidad |
|---|---|---|
| depositar | Bóveda prevista | Valor positivo hasta maximoDeposito; cantidad de intención igual al valor |
| retirarTodo | Bóveda prevista | Valor cero; cantidad de intención igual a la cadena 0 |
| approve | Token previsto | ETH cero; spender previsto y cantidad positiva hasta maximoAprobacion |

Un destino conocido con una acción que corresponde al otro contrato produce `ACCION`. Un valor ETH incompatible produce `VALOR`. Una dirección spender distinta produce `SPENDER`; un importe de aprobación cero o excesivo produce `APROBACION`.

Exija que intención y calldata coincidan en acción, cantidad y spender. No basta con que una etiqueta diga que la aprobación es limitada. Los límites positivos se incluyen. Use BigInt sin convertir los importes a Number.

Éxito: `{ permitido: true, codigo: 'OK', resumen: { red, cuenta, destino, accion, valorWei, cantidad, spender } }`. Las cantidades del resumen son cadenas; `spender` es null para las acciones de bóveda. Rechazo: `{ permitido: false, codigo }` con `ESTRUCTURA`, `SECRETOS`, `ORIGEN`, `RED`, `CUENTA`, `VENCIDA`, `NONCE`, `DESTINO`, `DATOS`, `ACCION`, `VALOR`, `SPENDER`, `APROBACION` o `INTENCION`.

El token y las direcciones de estas solicitudes son ficticios, separados de las direcciones efímeras del despliegue. El resultado no firma, no demuestra identidad y no garantiza ejecución posterior. El vencimiento del objeto y su nonce no están incorporados en los métodos Solidity de la bóveda.

## T6 Clasificación y correlación

```js
clasificarEventos(eventos, politica)
```

Los eventos están normalizados: tipo, actor, bloque, chainId, contrato, txHash, logIndex y removed; una transferencia añade cantidad y una concesión añade rol. La política incluye ámbito de red y contrato, administrador, pausador, cabeza, confirmaciones, ventanaBloques, umbralTransferencia y cambios aprobados. Los cambios registran actor, txHash, desde y hasta inclusivos.

Ordene por bloque e índice del log. Ignore otro ámbito, logs removidos, bloques futuros y eventos que no alcancen `cabeza - bloque + 1 >= confirmaciones`. Evite duplicados dentro de cada ejecución por `chainId:txHashEnMinusculas:logIndex`, usando `claveEvento`. No modifique los eventos originales. `procesados` es la cantidad de logs distintos que superaron esos filtros.

| Condición | Código | Severidad |
|---|---|---|
| Pausa por pausador conocido | PAUSA | MEDIA |
| Pausa por otra cuenta | PAUSA_NO_AUTORIZADA | CRITICA |
| Actualización sin coincidencia de actor, hash y ventana aprobados | ACTUALIZACION_NO_APROBADA | CRITICA |
| Rol ADMIN concedido por actor distinto al administrador | ESCALAMIENTO | CRITICA |
| Transferencia estrictamente superior al umbral | TRANSFERENCIA_ALTA | ALTA |

Una concesión operativa legítima, una transferencia ordinaria y una actualización prevista no generan alerta en este modelo. Cada alerta contiene `clave`, `codigo`, `severidad`, `bloque`, `contrato`, `responsable` y `procedimiento`. Utilice responsable `Equipo de respuesta` y procedimiento `docs/RESPUESTA.md`.

Para cada actualización no aprobada, encuentre una señal de escalamiento en el mismo ámbito filtrado y con distancia absoluta de bloques menor o igual a tres. Si existe, genere un incidente con severidad CRITICA, las dos claves en `evidencias` y una acción de preservación y solicitud de pausa autorizada. El dataset tiene una sola pareja correlacionable. La función no inicia transacciones ni envía notificaciones.

Retorne `{ procesados, alertas, incidentes }`. Los seis eventos base producen seis procesados, cuatro alertas y un incidente. El filtro de confirmaciones y removed permite practicar precauciones de reorganización; no sustituye persistencia, actualización de estado y tratamiento de reorganizaciones de un monitor de producción.

## T7 Verificación de la bitácora

```js
verificarBitacora(registros, checkpoint)
```

La utilidad `crearBitacora` produce registros `{ indice, anterior, evento, hash }` y un checkpoint `{ cantidad, ultimoHash }`. El primer enlace anterior es una cadena de 64 ceros. `hashRegistro(indice, anterior, evento)` usa SHA 256 sobre JSON canónico con esos tres campos.

Compare primero la cantidad de registros con el checkpoint; retorne `{ valida: false, codigo: 'LONGITUD' }` si difiere. Recorra los índices desde cero y compruebe índice, anterior y hash recalculado. Un incumplimiento produce `CADENA`. Al terminar, contraste el cierre con ultimoHash: si no coincide produzca `CHECKPOINT`; si coincide produzca `{ valida: true, codigo: 'OK' }`. La bitácora vacía tiene cantidad cero y cierre de 64 ceros.

El checkpoint es una entrada confiable de la prueba. El validador no protege el lugar donde se almacena y no detecta una sustitución coordinada del log y su testigo. No denomine blockchain al archivo ni le atribuya autenticidad criptográfica del emisor.

## Aceptación y trazabilidad

Las ocho pruebas base comprueban el entorno. Las 53 de actividad cubren 16 casos de auditoría, diez de oráculos, catorce de DApp, ocho de monitor y cinco de bitácora. No elimine ni relaje comprobaciones. La revisión docente valora también ubicación del hallazgo, impacto, razonamiento, calidad de evidencias y riesgo residual conforme a la rúbrica.
