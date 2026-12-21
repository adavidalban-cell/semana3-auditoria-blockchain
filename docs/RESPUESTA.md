# Procedimiento de respuesta y recuperación

Autor: Iván Reyes · Guía de trabajo para completar en el informe

El ejercicio requiere convertir las alertas en decisiones. Este documento asigna funciones y define información mínima; el estudiante debe aplicarlo al caso, proponer tiempos objetivo y justificar sus criterios. No se envían mensajes ni se ejecutan acciones fuera de la EVM local.

## Responsabilidades

| Función | Responsabilidad | Evidencia que conserva |
|---|---|---|
| Auditoría | Validar hallazgo, causa, impacto y remediación | Código revisado, pruebas y conclusiones |
| Seguridad | Ejecutar pausa autorizada y preservar configuración | Recibo, estado y cronología |
| Administración | Revisar asignaciones y revocar permisos según aprobación | Roles, cambios y justificación |
| Comité | Aprobar recuperación y cambios relevantes | Dos aprobaciones independientes documentadas |
| Operación | Supervisar reapertura y atender anomalías | Métricas, alertas y verificación posterior |

Estas funciones son organizacionales. La EVM solo implementa administración de roles y PAUSADOR; no ejecuta votaciones ni dos firmas. Seguridad puede reanudar técnicamente, pero el procedimiento exige la revisión y aprobación previas.

## Detección y clasificación

Registre identificador, instante, origen, contrato, red y señales correlacionadas. Distinga logs preparados del monitor, recibos locales y posibles hipótesis. Confirme ámbito, identidad del log y número de confirmaciones; registre si un evento es removido. Una alerta no demuestra por sí sola extracción de fondos.

## Preservación

Antes de cambiar configuraciones, conserve fuentes, versiones, parámetros, estado, saldos, obligaciones, recibos, alertas y cronología. Calcule hashes de las copias y asigne responsable. El checkpoint debe conservarse en una ubicación independiente protegida, con procedencia documentada; el archivo de ejemplo dentro del mismo equipo no ofrece esa independencia.

## Contención

Ante exposición confirmada, seguridad pausa las funciones afectadas y conserva el recibo. Verifique que depósitos y retiros están bloqueados, y documente el efecto sobre usuarios legítimos. El monitor no dispara esa transacción automáticamente. La pausa no revierte transferencias previas ni recupera fondos de la implementación vulnerable.

Decida si además corresponde deshabilitar una interfaz, limitar integraciones, revocar un rol o rotar una credencial. Justifique cada medida según la causa y la autoridad disponible. Estas medidas externas se proponen por escrito y no se ejecutan en la práctica.

## Remediación y control del cambio

Identifique la versión corregida y sométala a revisión independiente. Conserve regresión, verificación de respaldo y comparación del comportamiento legítimo. Para cambios ordinarios se proponen dos aprobaciones y demora mínima de 24 horas, con capacidad de cancelar antes de ejecutar. Son condiciones del plan; no hay TimelockController ni multifirma desplegados.

La pausa de emergencia puede ser inmediata por seguridad, pero no debe conceder facultad arbitraria para retirar fondos o alterar código. Este ejercicio usa contratos independientes e inmutables, sin mecanismo de upgrade; cualquier migración empresarial requeriría un diseño adicional que preserve los derechos de los titulares.

## Recuperación

Defina una lista de aceptación verificable: causa identificada, hallazgos corregidos, 61 pruebas correctas, saldos y respaldo consistentes, roles revisados, dependencia de valoración validada, evidencias preservadas y aprobación documentada. Reanude en la EVM con seguridad y compruebe el retiro legítimo de la víctima. Observe nuevas operaciones y documente resultados antes del cierre.

## Comunicación y cierre

Redacte para el informe un aviso simulado que diferencie hechos e hipótesis e indique operaciones afectadas y próximo hito de revisión. No lo envíe. Conserve cronología, tiempo de detección y contención propuesto, efectos, causa, riesgo residual y acciones con responsable. El comité acepta los riesgos que permanezcan y registra las condiciones para una futura operación.
