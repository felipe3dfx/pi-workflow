# Crítica del brief «Runtime notices inside the work run and global expand» (#436)

Paquete: `transcript-notices-global-expand/definition-1` ([brief](transcript-notices-global-expand.md)).
Handoff: `transcript-notices-global-expand/feature-review-4`.

Estado: **READY WITH WARNINGS** (2026-12-07) sobre la captura sha256 `84acd0095a1c35d9166a67f080f47a5dd06b839fcd25fb8a624244f4f2eef980`. Todos los hallazgos tienen disposición; no queda ningún blocker; los warnings sin corregir son R1–R7, con `risk accepted` del desarrollador. Veredicto final del paquete: **READY WITH WARNINGS** con R1–R8 en `risk accepted` (R8 añadido en `to-spec`, desarrollador, 2026-12-07). El sha256 final del brief, tras correcciones editoriales y la adición de D29, consta en la sección «Decisión del desarrollador en el reinicio de `to-tickets` (2026-12-07)» al final de este informe.
Captura criticada: `docs/features/transcript-notices-global-expand.md`, sha256 `7c8a92ba088d3a7186096a4cc7525ee75bc3febf0c787987b0f1226ca8cdfc6b`, sobre `main` en `7157c592e3eac30b0b880d4cb13b3a071fcb1722`.
Lentes: L1 necesidad y coherencia, L2 alcance y proporcionalidad, L3 factibilidad y coherencia transversal; tres hijos `verify` independientes de solo lectura, 2026-12-07. Domain Authority Handoff ausente: brecha de evidencia admisible.

## Procedencia del grill del 2026-12-07

Decisiones tomadas por el desarrollador en esta sesión de pi, 2026-12-07, con `ask_user_choice` (corrige L2-01 y L3-12):

| Pregunta | Opción elegida |
|---|---|
| Q1 mecanismo | `ChromeEditor` |
| Q7 semántica de `ctrl+o` | estado global único (sustituida por C5) |
| Q2 detalle de filas | solo por fila; caminos nativos sin pelear |
| Q6 posición del aviso | siempre bajo la línea de tramo |
| Q4 aviso sin tramo | línea suelta en su lugar |
| Q3 contenido | cabecera de hoy con métricas reales |
| Q5 pantalla angosta | una línea con `›`; acción en el cuerpo |

## Hallazgos consolidados

| ID | Lentes | Clase / severidad | Resumen | Disposición en la corrida 1 | Disposición final |
|---|---|---|---|---|---|
| C1 | L1-01, L2-07, L3-02 | fallo demostrado / blocker | Interceptación sin prueba ejecutada; un match antes de `super` roba rebinds compartidos (el probe confirmó que el historial gana sobre `app.tools.expand`); un handler en la factory lo sobrescribe Pi (`interactive-mode.js:2432-2451`) | desarrollador, 2026-12-07: prueba técnica ahora con un worker; abierto hasta su evidencia | cerrado en la corrida 2: spike `bad4d08` ejecutado (teclas 13/13) y D5 |
| C2 | L1-02, L2-02, L3-03 | fallo demostrado / blocker | `/settings` no cambia la expansión en Pi 1.8.0; falta precedencia entre flag nativo (`ctx.ui.setToolsExpanded`, selector de extensiones) y estado local | abierto: corrección de hecho más decisión de precedencia tras la prueba | cerrado en la corrida 2: sin `/settings`; precedencia «gana la última escritura» (D14) y caminos nativos (D7) |
| C3 | L1-03, L3-01 | fallo demostrado / blocker | Supersesiones incompletas: ADR 0006, advisor R5 (`advisor.md:221`), `advisor-verdict-card.md` (escenario 4, D16/D21), `transcript-work-runs.md:100-109,228-232` | abierto: enumerar en el delta; ADR a `domain-modeling` con autorización del desarrollador | cerrado en la corrida 3: supersesiones enumeradas (N1, N5) y ADR por D20 |
| C4 | L1-04, L2-06, L3-07 | fallo demostrado / blocker | Resultados de hijos y tarjetas nativas (branch summary, skill, `!command`) anuncian `ctrl+o` y quedarían fuera | desarrollador, 2026-12-07: `ctrl+o` abre todo lo que abre hoy salvo el detalle de filas, más los tramos; filas de tool anuncian clic o Enter. Corrección pendiente de aplicar | cerrado en la corrida 3: D13, refinada por D21 (lista cerrada con la pregunta de hijo), D22 y D25 |
| C5 | L1-05, L3-05 | fallo demostrado / blocker | Hints falsos en estados mezclados; el modelo OR de `RuntimeNoticeCard` impide cerrar localmente | desarrollador, 2026-12-07: si algo elegible está cerrado, `ctrl+o` abre todo; si todo está abierto, cierra todo; lo abierto anuncia su gesto local. Sustituye D6. Corrección pendiente de aplicar | cerrado en la corrida 2: D12 (sustituye D6) |
| C6 | L1-06, L2-04, L3-09 | fallo demostrado / blocker | Ejemplos de cabecera amplia no son los de hoy (separadores, `K`, umbral máx. 150 000, medidor contra ventana) | abierto: corrección con fixtures reales | cerrado en la corrida 2: escenario 5 con fixtures reales (D10) |
| C7 | L1-07, L2-05, L3-10 | fallo demostrado / blocker | Citas erradas: estado de tramo en `chrome-groups.ts:415-439,465-490`; el glosario no tiene lista de Breakers | abierto: corrección editorial | cerrado en la corrida 2: citas corregidas |
| C8 | L1-10, L2-03, L3-06 | fallo demostrado / blocker | `ctrl+t` cambia el estado de todos los pensamientos; solo el efecto visible se limita a tramos abiertos | abierto: corrección de redacción | cerrado en la corrida 2: D16 |
| C9 | L2-01, L3-12 | fallo demostrado / blocker | Procedencia del grill del 2026-12-07 no disponible | corregido por la sección de procedencia de este informe; pendiente de reverificación | cerrado en la corrida 2: sección de procedencia de este informe |
| C10 | L1-08, L3-11 | riesgo / warning | Aviso en tramo vivo o tras un steer: anotación no contada, identidad del primer miembro estable, proyección y hits juntos en `renderChat` | abierto: corrección | cerrado en la corrida 2: escenarios 1 y 2 (D9) |
| C11 | L1-09, L3-04 | riesgo / warning | Advisor y compactación: `setExpanded` por instancia; precedencia con flag nativo y tarjetas nuevas | abierto: tras la prueba | cerrado en la corrida 3: D14 y N8 (Pi siembra tras un expand nativo; R3 aceptado) |
| C12 | L3-08 | riesgo / warning | Consumir `ctrl+o` suprime el estado nativo «Tool output: expanded/collapsed» | desarrollador, 2026-12-07: suprimirlo a propósito; el footer no cambia | cerrado en la corrida 2: D18 |
| C13 | L1-11 | riesgo / warning | Conservar Context-reemplaza-budget | abierto: corrección | cerrado en la corrida 2: escenario 3 |
| C14 | L1-12 | riesgo / warning | Fallback plano cuando el renderer rechaza el registro | abierto: corrección | cerrado en la corrida 2: escenario 4; precisado después por D23 (N7, cerrado en la corrida 3) |

## Simplificaciones (L2, informativas)

Disposición del desarrollador, 2026-12-07: aceptadas todas.

- S1 (L2-08): sin herencia de estado para lo nuevo ni reinicio explícito; lo nuevo nace cerrado y el cierre global cierra visiblemente todo.
- S2 (L2-09): el orden de varios avisos es el del transcript.
- S3 (L2-10): D9 como regla genérica por segmento; sin caso especial.
- S4 (L2-11): sin truncado escalonado; se quita A3; no se cortan números a medias.
- S5 (L2-12): compactación sin parada de cursor ni Enter nuevos.

Cierre final: S2–S5 cerrados en la corrida 2; S1 cerrado en la corrida 3.

## Decisions, Deviations, Accepted Risks and Justified Complexity

- Complejidad justificada: anotación de aviso no contada con fallback suelto (G1); expansión global de un nivel independiente del detalle de filas (G5, C15); apertura selectiva por instancia de tarjetas (G7, G10, C4); línea angosta con `›` y acción alcanzable al abrir (NS-22, S-06 sustituidas).
- Desviación D7: caminos nativos distintos de `ctrl+o` en el editor conservan su comportamiento (pendiente de C2).
- Riesgos aceptados: ninguno todavía.

Estado final (corrección editorial): C2 se cerró en la corrida 2 y D7 quedó aceptada como desviación; los riesgos aceptados son R1–R7 del brief (R1–R5 en la corrida 2, R2-3; R6 y R7 en la corrida 3, R3-2).

## Cierre de la corrida 1 (2026-12-07)

- Prueba técnica: `bad4d08` en `prototype/notices-key-spike`, ejecutada en Pi 1.8.0 (teclas 13/13, expansión 2/2); disposición `reference-only` confirmada por el desarrollador.
- Decisiones del desarrollador tras la prueba: precedencia «gana la última escritura, sin flag global propio» (C2, C11 → D14); con el cursor del transcript activo, `ctrl+o` sigue global (D17); peer range `>=1.8.0` (D19); ADR nuevo que sustituye la cláusula de expansión global del ADR 0006, redactado por `domain-modeling` en el paquete de `to-spec` (C3 → D20).
- Correcciones aplicadas en el brief, borrador 2: C2 (sin `/settings`), C3 (supersesiones enumeradas), C4, C5, C6 (fixtures reales), C7 (citas), C8 (`ctrl+t`), C10 (anotación no contada), C11, C13, C14 y S1–S5.
- Las correcciones son cambios materiales: la corrida 2 de las tres lentes reverifica cada hallazgo sobre la nueva captura.

## Corrida 2 (captura sha256 `911cdfaf4ac9cbe4d7437dd64148a91ff33f43f30b7f8e48299a56951284093c`)

Reverificación: cerrados C1, C2, C5 (definición), C6, C7, C8, C9, C10, C12, C13, C14 y S2–S5. Siguieron abiertos C3 (citas), C4 (pregunta de hijo, `!command`), C11 y S1 (inicialización nativa).

Hallazgos nuevos consolidados y disposición (desarrollador, 2026-12-07):

| ID | Lentes | Severidad | Resumen | Disposición |
|---|---|---|---|---|
| N1 | L1-13, L3-R2-01, R2-L2-01 | blocker | Citas: D17 no lo prueba el caso 5; falsifiers en `:131`; spec de advisor `:61,113-119,154,281` | corregido en el borrador 3 |
| N2 | L1-14, L3-R2-07, R2-L2-04 | blocker | Lista elegible incompleta (pregunta de hijo, custom entries) | R2-1: lista cerrada con pregunta de hijo (D21); custom entries fuera, riesgo R5 aceptado |
| N3 | L1-15, L3-R2-03, R2-L2-03, L1-19 | blocker | Hints sin gesto local (`!command`), clave sin binding, `/hotkeys` | R2-2: excepción neutral (D22); hints solo donde existen; R4 aceptado |
| N4 | L1-16, R2-L2-06, L3-R2-04 | warning | «Visible» ambiguo; estado elegible fresco | D24: proyección del transcript; adaptador por familia en `to-spec` |
| N5 | L1-17 | blocker | ADR 0029:13 «no custom renderer» | corregido: supersesión de presentación listada |
| N6 | L1-18 | warning | Cursor tras cierre global | corregido: el cursor pasa a la línea de tramo |
| N7 | L1-20 | warning | Fallback plano: ¿breaker? | D23: conserva el breaker de hoy |
| N8 | L3-R2-02, R2-L2-02, L1-09 | blocker | Inicialización nativa y escrituras sin cambio | corregido: sin herencia del harness; Pi siembra tras expand nativo (D7); última escritura real; R3 aceptado |
| N9 | L3-R2-05 | blocker | Hints de filas fallback con renderer que lanza | corregido: escenario 9 cubre ambos caminos |
| N10 | L3-R2-06 | warning | Peer range en tres peers, lockfile, docs | corregido: dependencias y supersesiones; detalle en `to-spec` |
| N11 | R2-L2-05 | warning | Regla de ajuste en angosta | corregido: escenario 6 |

Riesgos aceptados (R2-3): R1–R5 del brief.

## Corrida 3 (captura sha256 `09265bf8464da4d555eae8bd37148a506ac4084292c0bea930c26a4702fd7cc4`)

Reverificación: cerrados C1–C12, S1–S5 y N1–N8, N10, N11. N9 siguió abierto por evidencia nueva (resolver de terceros que no delega).

| ID | Lentes | Severidad | Resumen | Disposición (desarrollador, 2026-12-07) |
|---|---|---|---|---|
| P1 | R3-L1-01, L3-R3-01 | blocker | `!command` en el dock de pendientes fuera de lo elegible | R3-1: elegible si tiene salida oculta (D25) |
| P2 | L3-R3-01 (N9) | blocker | Resolver de otra extensión que no llama `next()` | garantía acotada a filas que el harness envuelve; R6 risk accepted |
| P3 | R3-L1-02 | warning | Secciones de recursos al arrancar pierden `ctrl+o` | desviación; R7 risk accepted |
| P4 | R3-L2-01 | warning | Tarjetas nativas abiertas sin hint hoy | corregido: siguen sin hint (D26) |

## Corrida 4 (captura sha256 `bd0fa628a364fac7ed2266cad617b0a83f4d1ea78d3a7b5b5bdf9942d0dfa1cd`)

Reverificación: P1–P4 cerrados por las tres lentes. Repetición independiente del spike `bad4d08`: 15/15.

| ID | Lentes | Severidad | Resumen | Disposición (desarrollador, 2026-12-07) |
|---|---|---|---|---|
| Q1 (cerrado: reverificado sobre `84acd009…` por un solo hijo `verify` en nombre de las tres lentes, como corrección editorial aprobada por el desarrollador; Pi 1.8.0 probe OK) | L1 (nuevo), L2-R4-01, L3-R4-01 | blocker | «Con salida oculta» leído sobre el estado actual saca el `!command` abierto de lo elegible | corrección editorial que conserva D25: elegible si la vista colapsada ocultaría salida al ancho actual, sin importar el estado; mismo criterio en chat y dock; dos casos de aceptación |

## Decisiones del desarrollador durante `to-spec` (2026-12-07)

Durante la síntesis, el desarrollador resolvió dos ambigüedades sin cambiar el comportamiento aprobado («to-spec question 1»). Se registran en el brief como adiciones editoriales:

- D27: el texto del gesto local es `(click to collapse)` en un ítem abierto y `... (N more lines, click to expand)` en una fila de tool.
- D28: la tarjeta del advisor expandida sigue sin pista (escenario 10); su delta es solo la redacción del gesto (`app.tools.expand` es ahora la acción global del harness). La línea de supersesiones del brief, que listaba `advisor-verdict-card.md:154` y `:281`, se corrigió editorialmente: esas líneas siguen vigentes.

## Corrección editorial de la captura

El sha256 del brief tras estas correcciones era `b184b3264fd8cbfaf2bde70bec0a7a03cd426045b5735df25edb5eeb0a7fc639` (reemplazado tras D29; ver la sección siguiente). Es una corrección editorial de la captura `84acd009…` que esta crítica dio por READY WITH WARNINGS. Los cambios son la línea Status (identidades `transcript-notices-global-expand/definition-1` y `transcript-notices-global-expand/feature-review-4`), D12 marcada «refined by D24» y D13 «refined by D21» con el mismo significado, D27 y D28 con su reflejo en los escenarios 9 y 10, la corrección de la línea de supersesiones del advisor y, tras la verificación independiente de la síntesis, una desviación nativa con la tecla sin asignar, que el desarrollador aceptó como R8 con `risk accepted` (desarrollador, 2026-12-07, to-spec) y que figura en las listas de desviaciones y riesgos. Ninguna cambia una decisión aprobada. El desarrollador decidió (2026-12-07) que D27, D28 y R8 son adiciones editoriales o de disposición que no devuelven el paquete a `feature-critic`; la verificación independiente clasificó D27 y D28 como editoriales.

## Decisión del desarrollador en el reinicio de `to-tickets` (2026-12-07)

Al redactar los tickets, `to-tickets` recomendó reiniciar la síntesis. El desarrollador añadió una decisión al brief (resolutor: desarrollador; fuente: «to-tickets restart, 2026-12-07»):

- D29: una tarjeta de pregunta de hijo es elegible cuando al abrirla aparece alguna fila que no se veía cerrada (por ejemplo el texto de la tarea o la instrucción `alt+a  open in subagents view`); si al abrirla no aparece nada nuevo, no es elegible. Refina el «tiene un cuerpo que mostrar» de D21 para esas tarjetas. Evidencia: `extensions/child-result-card.ts:329-348`. Se reflejó en la tabla de decisiones (D21 marcada «refined by D29») y en el escenario 8.

Es una adición de decisión con corrección editorial del escenario 8; no cambia ninguna otra decisión aprobada. Decisión del padre, por delegación del desarrollador (2026-12-07), con criterio de simplicidad: D29 no devuelve el paquete a `feature-critic`. Precisa el «cuerpo que mostrar» de D21 sin cambiar ningún comportamiento aprobado; con el código actual, la tarjeta de pregunta abierta siempre revela la instrucción `alt+a  open in subagents view` (`extensions/child-result-card.ts:347-348`), así que es elegible. El sha256 del brief tras esta adición es `d146315375f1c8d6fca80e0179be1ab7f3a3c0ef41cc4994f3906d1f2076825d` y reemplaza a `b184b326…`.
