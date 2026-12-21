# Informe de crítica funcional — Continuidad del Todo

Estado: definición aprobada, no implementada. Paquete `todo-continuity/definition-5`; informe `todo-continuity/feature-review-5`. Resultado consolidado: **READY**. Padre: https://github.com/felipe3dfx/pi-workflow/issues/470.

## Procedencia y lectura de los registros

El paquete criticado es el cuerpo vigente del issue #470, versión 5 (sha256 `cd792539e03d072703c9270e312142829295a7774769e2ea4a0388346249c3b9`). Hubo cinco corridas de tres lentes (L1 necesidad y coherencia, L2 alcance y proporcionalidad, L3 factibilidad y coherencia transversal) y una revisión estratégica con Fable entre la segunda y la tercera. La quinta corrida leyó el texto previo a las últimas correcciones de redacción; el informe consolidado las reverificó sobre el texto vigente. Las lentes inspeccionaron `main` en `9aaee4e`; el código de Todo y del enlace no cambia en `15b778d`, la base del worktree de publicación. Los informes de lentes son evidencia de trabajo de la sesión y no se publican. Las cifras de uso provienen de búsquedas en sesiones locales y son aproximadas. No se ejecutó `npm run check` ni se observó el comportamiento del modelo.

Cada fila indica la base de evidencia canónica (`demonstrated failure`, `substantiated risk` o `speculative`), la severidad que dio la lente, la evidencia y la disposición. Los identificadores llevan corrida y lente (`R3-L1-F2`) para no confundirlos con las decisiones (D, S, F1, H, A). «Corregido» significa que la restricción quedó en la definición o en la especificación, no que esté implementada. El desarrollador, dueño del repositorio, resolvió cada decisión en una sesión de agente el 2026-12-21. Domain Authority Handoff: ausente; brecha de evidencia admisible porque las decisiones funcionales y semánticas están cerradas.

## Corridas

| Corrida | Paquete | Bloqueantes | Resultado |
|---|---|---|---|
| 1 | v1 | B1 (`write` reasigna ids) | S1-S3 aceptadas; decisión Y |
| 2 | v2 | B2 (etiqueta del child condicionada a in progress) | Revisión con Fable; H reemplaza a Y; S4 y S5 |
| 3 | v3 | El alcance no nombraba el schema de `write` | Rechazo ampliado a Pending result (decisión A); S7-S9 |
| 4 | v4 | Ninguno | Primer plano excluido como riesgo (F1); S10 rechazada |
| 5 | v5 | Ninguno | Redacción de la enmienda y residuos corregidos y reverificados |

## Hallazgos y disposiciones

| ID | Fundamento / clase | Severidad | Evidencia | Disposición |
|---|---|---|---|---|
| R1-L1-F1 (B1) | demonstrated failure; identidad de tareas | Bloqueante | `createTodoList().write` asigna ids nuevos; el enlace usa el id anterior; 23 cierres «Task #N no longer exists» entre 2026-10-14 y 2026-11-06 | Corregido por H: ids conservados en `write` y rechazo sobre tareas enlazadas. Reverificado en v3-v5 |
| R1-L1-F2 (W1) | substantiated risk; tarea blocked o pending sin regla | Advertencia | `finalTaskState` deja blocked o pending; 61 resultados dejaron tareas blocked | Corregido: la guía dice que el harness mueve el Task state y el schema define blocked (S8) |
| R1-L2-F1, R2-L2-F3 | substantiated risk; canal duplicado | Advertencia | Pi muestra `promptGuidelines` en el system prompt solo mientras la herramienta está visible | Corregido por S1 y S4: sin sección en el system prompt; descripción y snippet sin cambio por el disparador |
| R2-L2-F1, R2-L3-B1 (B2) | demonstrated failure; etiqueta del child | Bloqueante | Bajo Y, `todo-header.ts` solo muestra el child en una tarea in progress | Retirado al reemplazarse Y por H; la alternativa B2-A (etiqueta en cualquier estado) también se retira |
| R3-L1-F2, R3-L2-F1, R3-L3-W0 | substantiated risk; alcance incompleto | Bloqueante (L1) | El alcance decía que solo cambiaban los `promptGuidelines`, pero `write` necesita un `id` y otra descripción | Corregido en el punto 2 del alcance |
| R3-L1-F1, R3-L3-W1 | substantiated risk; ventana de Pending result | Advertencia | `settlement` aplica el Task state al consumir; el enlace sobrevive a `/reload` | Corregido por la decisión A: el rechazo cubre el Pending result |
| R3-L1-F3, R3-L3-W2 | substantiated risk; reutilización de ids | Advertencia | `restore` parte de la lista restaurada; `replayTasks` restaura vacía una lista toda done | Corregido: máximo de toda la sesión, sin campo persistido nuevo |
| R3-L1-F4, R3-L2-F6, R3-L3-I1 | speculative; semántica de ids | Advertencia (L1) | `update`, `claim` y `has` buscan por id | Corregido: id desconocido crea tarea nueva; id repetido rechaza |
| R3-L1-F5 | speculative; forma del rechazo | Informativa | `replayTasks` ignora resultados sin `details.tasks` | Recomendación en la especificación |
| R3-L3-I3 | speculative; `continue_child` sobre tarea done | Informativa | `resume` vuelve a enlazar sin `claim` | Ya en Riesgos; sin cambio |
| R3-L3-I4 | speculative; system prompt personalizado | Informativa | Un prompt personalizado de Pi suprime las guías | Rechazado: fuera del control del harness |
| R3-L1-F7, Fable §8 | speculative; un `done` de child cierra la tarea | Informativa | `finalTaskState` mapea done y pass a done | Fuera de alcance por decisión |
| R4-L1-N1, R4-L3-W5 | substantiated risk; children en primer plano | Advertencia | El camino en primer plano no entra al registro ni deja Pending result | Riesgo aceptado por el desarrollador (F1) |
| R4-L3-W6 | substantiated risk; consulta separada | Advertencia | `executors()` solo cuenta Working children; ampliarla pondría la etiqueta en children terminados | Corregido: consulta de solo lectura separada; la etiqueta no cambia |
| R4-L1-N2, R4-L2-N2, R5-L1-W1, R5-L2-I1 | substantiated risk; enmienda de `todo-child-link.md` | Advertencia | Historia 22, caso de tarea inexistente, limitación conocida y línea de fuera de alcance con dos cláusulas | Corregido y reverificado: la causa sigue para primer plano, `session_tree` y el intervalo previo al registro; solo se acota la cláusula de reescribir o vaciar |
| R4-L1-N3, R4-L1-N4 | speculative; términos | Advertencia (N3), informativa (N4) | GLOSSARY desaconseja «read result»; «latest linked child» viene de `todo-child-link.md` | Corregido |
| R4-L1-N5, R4-L3-I6 | speculative; salida del rechazo | Informativa | Un resultado puede quedar pendiente mientras trabajan otros children | Corregido: el rechazo sugiere pasar el id o esperar el Consumed result (S9) |
| R4-L2-N1 | speculative; quitar el punto 4 | Informativa | Tras la decisión A, el punto 4 protege rutas sin incidentes observados | Rechazado por el desarrollador (S10): hoy, tras `/reload` con lista vacía, los ids vuelven a 1 |
| R3-L3-W4, R4-L3-W4 | substantiated risk; pruebas a cambiar | Advertencia | Prueba que fija la descripción de `write`, `fakeCtx` sin `getEntries`, prueba del enlace perdido, `clear` con child trabajando, stub de `getEntries` | Aceptado como insumo de `to-spec`; listado en la especificación por nombre de prueba |
| R5-L1-R1 | substantiated risk; intervalo entre reserva y registro | Informativa | `todo.claim` corre antes de `prepareLaunch`; el enlace nace en `onLaunch` | Registrado en Riesgos y en la enmienda |
| R5-L2-I2, R5-L3-I7 | speculative; alcance del riesgo F1 | Informativa | Primer plano solo en print y json; codemode también lanza children en primer plano | Rechazado acotar el riesgo a print/json; F1 queda como está |

## Decisiones, desviaciones, riesgos aceptados y complejidad justificada

| Tipo / decisión o alternativa | Razón e impacto | Evidencia / artefacto | Revisión requerida | Disposición |
|---|---|---|---|---|
| Desviación: sin sección en el system prompt (S1, S4) | Las reglas viven en los `promptGuidelines`; reemplaza a D1 | `offerTool` oculta `todo` sin seat; Pi omite guías de herramientas ocultas | Texto de las tres viñetas | Aceptada |
| Y reemplazada por H | El harness aplicó unos 247 Task state y perdió 23 enlaces entre 2026-10-14 y 2026-11-06; gentle-shell deja al modelo como único escritor solo porque no enlaza child y tarea | Revisión con Fable | Transiciones de #207 y #224 intactas | Aceptada; D3 se mantiene |
| Rechazo por Pending result (decisión A) | Sin él, un `write` entre el fin del child y el consumo pierde el Task state | `settlement`, `consume` | Prueba de la ventana | Aceptada |
| Riesgo: children en primer plano fuera del rechazo (F1) | No entran al registro ni dejan Pending result; el parent espera bloqueado | Camino en primer plano de `start` | Ninguna nueva | Aceptado |
| Riesgos: `session_tree`, intervalo antes del registro, `continue_child` sobre done, guía sin garantía, lista toda done restaurada vacía tras `/reload` con un child activo | Casos excepcionales o comportamiento existente | Brief, Riesgos | Ninguna nueva | Aceptados |
| Complejidad: consulta separada de la etiqueta | La etiqueta no debe mostrar un child con Pending result | `executors()`, prueba de la etiqueta | Etiqueta sin cambios | Justificada |
| Complejidad: ids únicos en la sesión (S10 rechazada) | Bug actual tras `/reload` con lista vacía | `createTodoList().restore`, `replayTasks` | Pruebas de restauración | Justificada |
| Complejidad: rechazo por id repetido | Las búsquedas por id asumen unicidad | `update`, `claim`, `has` | Prueba de id repetido | Justificada |
| Handoff de dominio ausente | Semántica cerrada en el glosario y en `todo-child-link.md` | GLOSSARY.md | Volver a autoridad si surge conflicto | Registrada, no bloquea |

No hay advertencias abiertas ni preguntas de producto pendientes. El estado del tracker es autoritativo.
