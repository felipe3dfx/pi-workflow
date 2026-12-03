# Informe de síntesis: tramos de trabajo en el transcript

- Rol: informe de síntesis técnica (to-spec) que consolida la crítica funcional del paquete.
- Paquete: rama `prototype/transcript-grouping`, commit `d47cfe24e04fda5ed71a5c7437590d8512e3290c` (publicado en `origin`).
- Especificación: [transcript-work-runs.md](transcript-work-runs.md), identidad `transcript-work-runs/specification-1`.
- Contrato de prototipo: [approved-transcript-grouping-v2.md](https://github.com/felipe3dfx/pi-workflow/blob/d47cfe24e04fda5ed71a5c7437590d8512e3290c/prototype/transcript-grouping/approved-transcript-grouping-v2.md), disposición `reference-only` (confirmada por el usuario).
- Registro de trabajo: [README.md](https://github.com/felipe3dfx/pi-workflow/blob/d47cfe24e04fda5ed71a5c7437590d8512e3290c/prototype/transcript-grouping/README.md).
- Revisión funcional: [critique-v1.md](https://github.com/felipe3dfx/pi-workflow/blob/d47cfe24e04fda5ed71a5c7437590d8512e3290c/prototype/transcript-grouping/critique-v1.md) (feature-critic, dos ejecuciones).
- Brief de feature: no existe; el contrato v2 y su registro de trabajo son la definición.

## Estado

- Veredicto funcional preservado: **READY WITH WARNINGS** (verificación final del 2026-12-03).
- Especificación: sintetizada; no implementada.
- Publicación, issue padre y lecturas de vuelta: pertenecen al handoff de publicación.
- `npm run check` de implementación y QA de comportamiento: no ejecutados.

Este informe consolida la crítica funcional vigente y la síntesis. No es una revisión independiente de implementación ni declara validación de comportamiento.

## Readiness

El contrato v2 identifica el problema, la regla guía, el alcance (solo el núcleo), los términos, el comportamiento confirmado, los falsificadores, el límite de implementación, las supersesiones y lo que no se reemplaza, los tests que se reemplazan, los diferidos F-A y F-B, el registro de decisiones D1–D18 con resolutor, fuente, estado y supersesión, y el riesgo aceptado C15. El prototipo tiene disposición explícita: solo referencia. La revisión funcional cubre el paquete actual (segunda ejecución sobre el contrato v2) y no conserva blockers ni warnings sin disposición.

- Autoridad semántica: `GLOSSARY.md`, estado `present (root-selected)`. No se suministró Domain Authority Handoff; la ausencia es admisible porque las decisiones funcionales y semánticas están cerradas (C8 aceptada como D18). Queda como brecha de evidencia.
- Brecha de evidencia: no hay brief de feature separado. El contrato v2 gana sobre el registro de trabajo cuando difieren.
- ADR vinculantes: 0006 (no reemplazada), 0007 enmendada por 0032.

La síntesis no repitió el descubrimiento ni cambió el producto aprobado.

## Hallazgos de la crítica y disposiciones

### Primera ejecución (contrato v1, veredicto BLOCKED)

| ID | Lente | Clase | Severidad | Resumen | Disposición |
|---|---|---|---|---|---|
| C1 | 1, 3 | Fallo demostrado | blocker | Supersedes incompleta: faltaban ADR 0006:9, `advisor.md:133-137,182,220`, NS-20, NS-22, NS-26 y S-06. | corregido (ahora en "Not superseded" y diferidos) |
| C2 | 3 | Fallo demostrado | blocker | `pointAt` solo reconoce `[◆◇◈]`, no `+`/`−`. | corregido (D15) |
| C3 | 1, 2, 3 | Riesgo sustentado | blocker (decisión abierta) | La semántica de `ctrl+o`/`ctrl+t` (G5, G7, G10) choca con el comportamiento nativo de Pi y con el ADR 0006; sin mecanismo verificado de intercepción. | fuera de alcance v1 (diferido a F-B) |
| C4 | 1, 2, 3 | Riesgo sustentado | warning | El resultado del hijo en una línea `↳` no tenía decisión ni cubría todos los estados. | fuera de alcance v1 (tarjeta de hoy) |
| C5 | 1, 2, 3 | Riesgo sustentado | warning | Avisos dentro del tramo (G1) con huecos de definición y una métrica inexistente. | fuera de alcance v1 (diferido a F-B) |
| C6 | 2 | Especulativo | informative | La tarjeta del advisor (G8, G9) responde a otra necesidad. | diferido a F-A |
| C7 | 1 | Riesgo sustentado | warning | Pensamientos consecutivos de un mensaje cuentan como 1, sin ejercitar en el mock. | corregido (D14, ejercitado) |
| C8 | 3 | Riesgo sustentado | warning | Choque de glosario con Group y Run state. | aceptado: work run / run line (D18); glosario registrado en esta síntesis |
| C9 | 3 | Riesgo sustentado | warning | Tests reemplazados no declarados. | corregido (sección "Tests replaced") |
| C10 | 2 | Especulativo | informative | Recorte en tres etapas y gramática propia del sufijo `running` sin necesidad trazable. | aceptado: recorte simple y etiqueta de la fila (D17) |
| C11 | 1 | Informativo | informative | Corte por cambio de modelo o de thinking que no existe en el chat. | corregido |
| C12 | 1, 2, 3 | Informativo | informative | Faltaban fuente y fecha de las decisiones; texto desactualizado en el README. | corregido |

### Segunda ejecución (contrato v2)

| ID | Lente | Clase | Severidad | Resumen | Disposición |
|---|---|---|---|---|---|
| C13 | 2 | Informativo | informative | La regla de menos de 60 columnas es solo una referencia a la regla de carril de NS-14. | corregido |
| C14 | 3 | Riesgo sustentado | warning | El advisor es un corte por nombre de herramienta; `toolKind` no cambia. | corregido |
| C15 | 1 | Riesgo sustentado | warning | Con D16, el `ctrl+o` nativo no tiene efecto visible en filas de herramienta dentro de tramos cerrados; la pista `Ctrl+O expand` (NS-26) solo sigue siendo cierta para tarjetas y tramos abiertos. | **riesgo aceptado** (usuario, 2026-12-03) |
| C16 | 1, 3 | Riesgo sustentado | warning | Una sola función de etiqueta compartida por la fila compacta y el sufijo en curso; un único `…` en toda la línea. | corregido |
| C17 | 1 | Informativo | informative | Orden de estados: primero ` · N failed`, luego el sufijo en curso. | corregido |
| C18 | 1 | Informativo | informative | "v1" en el README es la primera entrega, no la versión del archivo del contrato. | corregido |
| C19 | 3 | Riesgo sustentado | warning | Incluir el golden `test/chrome-groups.test.mjs:959` y la regeneración de `test/fixtures/wide-render.json`. | corregido |
| C20 | 3 | Informativo | informative | Agregar `docs/features/narrow-screens.md:39` y `docs/features/narrow-screens-review.md:57` a la nota de textos históricos. | corregido |
| C21 | 3 | Informativo | informative | Agregar "Breaker" a los términos y al traspaso de glosario. | corregido |
| C22 | 3 | Riesgo sustentado | warning | Clave del estado abierto (componente, ordinal); pista `(ctrl+t to expand)` solo en el último pensamiento plegado visible; `pointAt` recibe el tipo de encabezado. | corregido |

## Reverificación

Las tres lentes volvieron a verificar C13–C22 sobre el contrato v2: todas cerradas, sin blockers ni advertencias nuevas. Correcciones editoriales aplicadas en la reverificación: el estado de C15 en la nota de correcciones del contrato y la regeneración de `wide-render.json` para toda entrada cuyos bytes cambien.

Durante la síntesis se comprobó que cada línea citada del repositorio existe en `origin/main` (`a553ba3`) con el texto que la especificación reemplaza o conserva: `docs/specs/child-session-delegation.md:103`; `docs/specs/narrow-screens.md:54`, `:63`, `:69`, `:71`, `:75`, `:161`, `:202`, `:209`, `:245`, `:246`; `docs/adr/0006-harness-owns-compact-tool-rendering.md:9`; `docs/specs/advisor.md:133`, `:137`, `:182`, `:220`; `GLOSSARY.md:107`, `:181`; los textos históricos de `docs/features/narrow-screens.md` y `docs/features/narrow-screens-review.md`; y las líneas de prueba de `test/chrome-groups.test.mjs`, `test/chrome-messages.test.mjs` y `test/chrome.test.mjs:1097`.

## Hallazgos de la síntesis

- Orden de render de la pista `(ctrl+t to expand)` (C22): hoy `shared.latestCollapsed` se fija al construir el contenido del asistente y el encabezado lo lee al renderizarse, antes de que `renderChat` calcule los tramos. La especificación exige que la pista sea correcta en el mismo render (SD8, obligatoria por el falsificador 8) y recomienda resolverlo dentro de `renderChat` (SD8a).
- La clave del estado abierto debe seguir en el slot compartido para que una instancia recargada del módulo conserve los tramos abiertos, como hoy (test `:361`).
- Texto desactualizado en el registro de trabajo: el punto 7 de su contrato propuesto todavía describe C15 como pendiente; el contrato v2 lo registra como aceptado y gana.
- Glosario: se registran Work run, Run line y Breaker según D18 y C21. "Member" se usa con su significado común y no se registra.

## Decisiones estructurales

| ID | Decisión | Etiqueta y fuente |
|---|---|---|
| SD1 | Partición de tramos detrás del seam existente `patchChat` → `renderChat`; se eliminan `transparent`, `maxVisible`, el pliegue de tarjetas consecutivas y `folding` | Obligatoria: D1, D2, D6, D16 |
| SD2 | El advisor corta por nombre de herramienta; `toolKind` no cambia | Obligatoria: D2, C14 |
| SD2a | Un predicado de corte en `Seg`, fijado en `rowOf` | Recomendación |
| SD3 | Una función de etiqueta compartida por la fila y el sufijo en curso, transportada en `Seg` y en la marca del pensamiento | Obligatoria: D17, C16 |
| SD3a | La función vive junto a `toolRow`; `markThought` lleva la etiqueta del encabezado | Recomendación |
| SD4 | `groupLabel` construye la línea de tramo completa | Obligatoria: límite de implementación del contrato |
| SD4a | `groupLabel` como función pura probada por tabla | Recomendación |
| SD5 | Estado abierto con clave (componente, ordinal) en el slot compartido | Obligatoria: C22 |
| SD5a | Clave débil sobre el componente | Recomendación |
| SD6 | Una línea de tramo por tramo; los miembros de un tramo abierto son paradas del cursor | Obligatoria: D11, D16 |
| SD7 | `pointAt` recibe el tipo de encabezado y reconoce `+`/`−` solo en líneas de tramo | Obligatoria: D15, C22 |
| SD8 | La pista de `ctrl+t` solo entre pensamientos visibles, correcta en el mismo render | Obligatoria: C22 |
| SD8a | Resolver SD8 dentro de `renderChat` | Recomendación |
| SD9 | `ThinkingHeader` sin cambios, solo como fila miembro | Obligatoria: límite de implementación del contrato |
| SD10 | Sin cambios en las tarjetas de corte ni en los atajos nativos | Obligatoria: D12, D16 |

## Riesgos aceptados, desviaciones y brechas

- Riesgo aceptado C15 (usuario, 2026-12-03): el `ctrl+o` nativo abre el detalle de las filas de un tramo cerrado, pero siguen ocultas tras la línea de tramo. F-B redefine `ctrl+o`.
- Desviaciones aprobadas: ninguna.
- Riesgos con mitigación: una actualización de Pi puede romper el parche del contenedor del chat y sus campos privados (ADR 0007, sin guarda de versión); la dependencia de orden de la pista de `ctrl+t` se cubre con una prueba del mismo render.
- Brechas: sin brief de feature separado; sin Domain Authority Handoff; los avisos nativos de Pi del prototipo son aproximados, sin efecto en el comportamiento porque v1 no los cambia.

## Complejidad justificada

Por necesidad trazable o decisión explícita del usuario: tramos con cortes; formato de sustantivos y conteos; ` · N failed`; tramo en curso cerrado; `+`/`−`; edits dentro del tramo; filas del tramo abierto como paradas del cursor; una función de etiqueta compartida; la clave (componente, ordinal).

## Pruebas y límites de evidencia

La especificación exige reescribir los tests de `test/chrome-groups.test.mjs` que codifican reglas eliminadas, regenerar `test/fixtures/wide-render.json` solo en las entradas cuyos bytes cambien, adaptar los fixtures de los tests que conservan su intención, y agregar al menos una prueba por falsificador a través de `patchChat`. Las comprobaciones del prototipo (`checks/static.sh`, `checks/interact.mjs`) las ejecutó la etapa de prototipo; esta síntesis no las repite. El gate sigue siendo `npm run check` en el commit exacto de cada implementación.

## Veredicto

**READY WITH WARNINGS.** La única advertencia sin corregir es C15, con riesgo aceptado por el usuario el 2026-12-03. No hay blockers.

## Publicación y handoff

Roles bajo el mismo paquete: el contrato v2 y la revisión funcional (`critique-v1.md`) en la rama del prototipo, y la especificación final con este informe (to-spec). El índice de especificaciones deja el campo de tracker pendiente hasta que exista el issue padre. Tras la publicación verificada se entrega a `to-tickets` la especificación, este informe, el contrato v2, D1–D18, SD1–SD10, las invariantes, el riesgo aceptado C15 y la propuesta de entrega: un ticket para el núcleo, o dos si se separa primero la función de etiqueta compartida sin cambio observable.
