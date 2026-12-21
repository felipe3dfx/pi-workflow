# Informe de crítica funcional — Steer del padre

Estado: definición aprobada, no implementada. Paquete `parent-steer/definition-1`; informe `parent-steer/feature-review-1`. Resultado consolidado: **READY WITH WARNINGS**, por el riesgo aceptado D9. Padre: https://github.com/felipe3dfx/pi-workflow/issues/477.

## Procedencia

Tres lentes independientes de solo lectura (L1 necesidad y coherencia, L2 alcance y proporcionalidad, L3 factibilidad y coherencia transversal) criticaron el [brief](parent-steer.md) sobre `main` en `d5abe3d`. Las tres reverificaron las correcciones; L1 y L2 volvieron a comprobar los últimos ajustes de redacción sobre el texto con sha256 `e6918080205ab1175dd24a7f8fa095350d1dae3ba7e588ef803742b850c26eea`. Después de esa lectura solo cambió la línea `Status` del brief. El desarrollador, dueño del repositorio, resolvió cada disposición en una sesión de agente el 2026-12-21. Las lentes leyeron código y pruebas; no ejecutaron nada ni reprodujeron las carreras. Domain Authority Handoff: ausente; brecha admisible porque las decisiones están cerradas.

## Hallazgos y disposiciones

| ID | Fundamento | Severidad | Hallazgo | Disposición |
| --- | --- | --- | --- | --- |
| L2-S1, L2-S3 | speculative | Informativa | Mostrar el autor en Fleet y en la auditoría toca unos diez puntos en cuatro archivos sin necesidad que lo respalde | Aceptada: D4 se reduce |
| L2-S2 | substantiated risk | Advertencia | Sin distinguir los Steers del padre, el aviso de no entregados revelaría los del operador | Corregido en D4 y D5 |
| L1-N1, L3-W1, L3-N4 | substantiated risk | Advertencia | Un Steer aceptado mientras el hijo termina puede perderse sin aviso (inferencia del código) | Corregido: escenario propio; la especificación exige probar ese instante |
| L1-N2 | substantiated risk | Advertencia | `continue_child` solo sirve para hijos completados | Corregido en el escenario |
| L1-N3 | substantiated risk | Advertencia | Un hijo en `done` que no leyó la corrección no despierta al padre y cierra la tarea del Todo | **Riesgo aceptado** por el desarrollador (D9, R4) |
| L1-N4 | substantiated risk | Advertencia | El Verdict puede ser anterior al Steer; el explorador no reporta Verdict | Corregido por rol |
| L1-N5, L3-W2 | substantiated risk | Advertencia | D7 prometía un límite de archivos que el arnés no comprueba | Corregido en D7 |
| L1-N6 | substantiated risk | Advertencia | Autoridad de las acciones tras un Steer | Corregido en D10, comprobado por L3 |
| L1-N9, L3-W3 | substantiated risk | Advertencia | «Uno por turno» depende de la configuración de Pi | Corregido: solo se promete el orden |
| L1-N10, L3-W4 | substantiated risk | Advertencia | Faltaban documentos por reemplazar | Corregido en Dependencias |
| L3-W5 | substantiated risk | Advertencia | Faltaban la presentación y las métricas | Corregido |
| L3-W6 | substantiated risk | Advertencia | La evidencia con Claude Bridge es de una versión anterior | Corregido: comprobación en vivo como criterio de aceptación |
| L2-S7 | demonstrated failure | Bloqueante | Una garantía absoluta contradecía el escenario de cancelación | Corregido y reverificado |
| L2-S4 | speculative | Informativa | D6 ya se deriva del ADR 0025 | El ADR nuevo conserva una frase con su criterio, a petición de L3 |
| L2-S5, L1-N11 | speculative | Informativa | Condición redundante en el hijo que espera | Corregido |
| L2-S6, L1-N7, L3-N3, L3-N5 | speculative | Informativa | Dónde aparecen los no entregados tras una cancelación | `cancel_child` no cambia; `child_result` puede listarlos |
| L1-N8 | speculative | Informativa | `list_children` y `child_status` llevan los Steers en `details` | Sin cambio: el modelo del padre y codemode solo reciben el texto |
| L3-N1 | speculative | Informativa | La guía propia de la herramienta cubre los dos modos | Insumo de la especificación |
| L3-N2 | speculative | Informativa | Ancho de las marcas de Fleet | Sin objeto tras reducir D4 |

## Decisiones, desviaciones, riesgos aceptados y complejidad justificada

| Tipo | Razón | Evidencia | Disposición |
| --- | --- | --- | --- |
| Decisión: D1 reemplaza a D13 de `child-session-capabilities` | El padre no puede corregir un hijo sin perder su trabajo | Brief, Need and outcome | Aceptada |
| Riesgo: D9 | La alternativa, despertar al padre, modifica el ADR 0010 | `atBoundary`, `settlement` | Aceptado por el desarrollador |
| Riesgos: R1, R2 y R3 | Dependen del criterio del modelo; la guía los limita | Brief, Risks | Registrados |
| Complejidad: distinguir los Steers del padre | Pi solo devuelve texto y R10 prohíbe revelar los del operador | `queue_update`, `clearQueue` | Justificada |

No quedan bloqueantes ni advertencias sin disposición.
