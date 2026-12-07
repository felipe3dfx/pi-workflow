# Informe de síntesis: avisos de runtime dentro del tramo de trabajo y expansión global

- Rol: informe de síntesis técnica (to-spec) que consolida la crítica funcional del paquete.
- Paquete: `transcript-notices-global-expand/definition-1`.
- Especificación: [transcript-notices-global-expand.md](transcript-notices-global-expand.md), identidad `transcript-notices-global-expand/specification-2` (reinicio desde `to-tickets`, 2026-12-07; reemplaza `transcript-notices-global-expand/specification-1`).
- Brief de feature: [docs/features/transcript-notices-global-expand.md](../features/transcript-notices-global-expand.md) (decisiones D1–D29 y la fila sin número de compactación; D6 sustituida por D12; D12 refinada por D24; D13 refinada por D21; D21 refinada por D29), sha256 final `d146315375f1c8d6fca80e0179be1ab7f3a3c0ef41cc4994f3906d1f2076825d` (tras D29; la captura anterior de esta síntesis era `b184b3264fd8cbfaf2bde70bec0a7a03cd426045b5735df25edb5eeb0a7fc639`).
- Revisión funcional: [docs/features/transcript-notices-global-expand-review.md](../features/transcript-notices-global-expand-review.md) (feature-critic, cuatro corridas con tres lentes más una reverificación editorial de Q1 con un solo hijo, handoff `transcript-notices-global-expand/feature-review-4`).
- Prototipos: commit `d47cfe24e04fda5ed71a5c7437590d8512e3290c` (registro de trabajo G1, G5, G7, G10; v2 «Deferred» F-B y «Risks» C15) y spike `bad4d080222c1615cef973dd4939ca5b3c3ba253` en `prototype/notices-key-spike`, ambos con disposición `reference-only`.
- Tracker: issue padre #436. Relacionados: #431, entregado en #434; #435 (F-A).

## Estado

- Veredicto funcional preservado: **READY WITH WARNINGS** (2026-12-07); los warnings sin corregir son R1–R8, con `risk accepted` del desarrollador (R8 añadido en `to-spec`).
- Especificación: sintetizada; no implementada. Reiniciada desde `to-tickets` el 2026-12-07 (ver [Reinicio desde to-tickets](#reinicio-desde-to-tickets-2026-12-07)).
- Artefactos de `domain-modeling` aprobados por el desarrollador (2026-12-07): ADR 0033, las líneas de `Status` de los ADR 0006 y 0023, y tres entradas del glosario.
- Publicación y lecturas de vuelta: pertenecen al handoff de publicación.
- `npm run check` de implementación y QA de comportamiento: no ejecutados.

Este informe consolida la crítica funcional vigente y la síntesis. No es una revisión independiente de implementación ni declara validación de comportamiento.

## Readiness

El brief identifica el problema, el resultado esperado, el alcance y lo excluido, catorce escenarios con estados, acciones y errores, las decisiones con resolutor, fuente y estado, las supersesiones, las capacidades compartidas con sus invariantes, las dependencias, las desviaciones, los riesgos R1–R7 y las brechas de evidencia. No quedan supuestos ni preguntas abiertas. Los dos prototipos tienen disposición explícita: solo referencia. La revisión funcional cubre el paquete actual y no conserva blockers ni warnings sin disposición.

- Autoridad semántica: `GLOSSARY.md`, estado `present (root-selected)`. No se suministró Domain Authority Handoff; la ausencia es admisible porque las decisiones funcionales y semánticas están cerradas, y queda como brecha de evidencia.
- ADR aplicables: 0006 (su cláusula de expansión global queda sustituida por el ADR 0033, D20), 0007 con la enmienda del 0032 (parches y notas de origen; las filas de tool van por `registerToolRenderer`), 0028 y 0029 (disparadores sin cambios; la frase «no custom renderer» del 0029:15 es solo de presentación y queda sustituida por el ADR 0034 tras el reinicio), 0023 (piso de Pi del host, enmendado por el ADR 0033) y 0031 (footer).

La síntesis no repitió el descubrimiento ni cambió el producto aprobado.

## Preguntas de la síntesis y decisiones del desarrollador

Tres ambigüedades materiales impedían sintetizar con exactitud. El desarrollador las decidió el 2026-12-07 («to-spec question 1»):

| Pregunta | Decisión | Registro |
|---|---|---|
| Texto exacto del gesto local | Ítem abierto: `(click to collapse)`; filas de tool: `... (N more lines, click to expand)` | D27 en el brief |
| Delta de la pista del advisor | La tarjeta del advisor expandida sigue sin pista (regla del escenario 10); el delta se limita a la redacción del gesto en `advisor-verdict-card.md:116` y `:61,113-119` | D28 en el brief; corrección editorial de la línea de supersesiones del brief, que listaba `:154` y `:281` de más |
| ADR que sincroniza el piso de Pi del host (ADR 0023:46) | El ADR 0033 también registra «Amends: ADR-0023, only its statement of the host Pi floor», y el `Status` del ADR 0023 recibe una línea «Amended by ADR 0033», como hizo el ADR 0024 | TS1 en la especificación |

El desarrollador también aceptó tres lecturas de la síntesis: un `!command` abierto muestra `(<tecla>)`, solo la tecla (TS2); sin ítems elegibles, el `ctrl+o` del harness no cambia nada y nunca llama al toggle nativo de Pi (TS3); con el autocompletado abierto, la acción del harness corre, como hoy el toggle nativo (caso 4d del spike, TS4).

D27 y D28 resuelven ambigüedades sin cambiar el comportamiento aprobado. Si se las considera un cambio material de la definición, el skill `to-spec` exige devolver el paquete a `feature-critic`; esa decisión corresponde al padre.

## Reinicio desde to-tickets (2026-12-07)

Al redactar los tickets, `to-tickets` recomendó reiniciar la síntesis por cuatro inquietudes. El desarrollador las decidió el 2026-12-07 (resolutor: desarrollador; fuente: «to-tickets restart, 2026-12-07»). La identidad de la especificación pasa a `transcript-notices-global-expand/specification-2`. Ninguna otra decisión funcional cambia.

| Inquietud de `to-tickets` | Decisión del desarrollador | Registro |
|---|---|---|
| Elegibilidad de la tarjeta de pregunta de hijo: «tiene un cuerpo que mostrar» (D21) no decía cuándo una tarjeta de pregunta, cuyo cuerpo ya se ve cerrada, tiene algo que expandir | Es elegible cuando al abrirla aparece alguna fila que no se veía cerrada (por ejemplo el texto de la tarea o la instrucción `alt+a  open in subagents view`); si al abrirla no aparece nada nuevo, no es elegible. Evidencia: `extensions/child-result-card.ts:329-348` | D29 en el brief (tabla de decisiones y escenario 8) y en la especificación (tabla de decisiones, texto de elegibilidad y pruebas de la tarjeta de pregunta) |
| Cláusula de presentación del ADR 0029 («with no custom renderer», ADR 0029:15): la especificación dejaba sin resolver el mecanismo de supersesión | Un ADR nuevo, el [ADR 0034](../adr/0034-context-backstop-presented-by-its-card.md), sustituye solo esa frase: el aviso Context se presenta con su propia tarjeta (desde `d48fc59`) y, desde #436, como línea de aviso. Disparadores, umbral, arbitraje y steering del ADR 0029 no cambian | ADR 0034; línea de `Status` del ADR 0029 «Superseded by ADR 0034 … only», como en los ADR 0006 y 0033, sin tocar su cuerpo; fila de supersesiones de la especificación |
| Orden de entrega: el slice 4 se declaraba independiente | El slice 4 (líneas de aviso) depende del slice 2 (estado abierto único y pistas del gesto local) y sigue independiente del slice 3 | «Delivery slices» de la especificación |
| Texto histórico de #436, anterior al spike | No requiere cambio en la especificación | — |

Decisión del padre, por delegación del desarrollador (2026-12-07), con criterio de simplicidad: D29 no devuelve el paquete a `feature-critic`. Precisa el «cuerpo que mostrar» de D21 sin cambiar ningún comportamiento aprobado; con el código actual, la tarjeta de pregunta abierta siempre revela la instrucción `alt+a  open in subagents view` (`extensions/child-result-card.ts:347-348`), así que es elegible.

## Hallazgos de la crítica y disposiciones

Resumen consolidado; la tabla completa, con la disposición final de cada hallazgo de la corrida 1, está en la revisión funcional.

| Corrida | Captura | Blockers | Warnings | Informativos | Disposición |
|---|---|---|---|---|---|
| 1 | `7c8a92ba…` | 9 (C1–C9) | 5 (C10–C14) | 5 (S1–S5) | C1, C2, C5–C10, C12–C14 cerrados en la corrida 2; C3, C4, C11 en la corrida 3; S1–S5 aceptados |
| 2 | `911cdfaf…` | 6 (N1–N3, N5, N8, N9) | 5 (N4, N6, N7, N10, N11) | — | corregidos o decididos (D21–D24); N9 cerrado en la corrida 4 vía P2; R1–R5 aceptados (R2-3) |
| 3 | `09265bf8…` | 2 (P1, P2) | 2 (P3, P4) | — | D25, D26; R6 y R7 aceptados (R3-2) |
| 4 | `bd0fa628…` | 1 (Q1) | 0 | — | P1–P4 cerrados; repetición independiente del spike 15/15; Q1 corregido editorialmente (conserva D25) |
| Q1 | `84acd009…` | 0 | 0 | — | reverificado por un solo hijo `verify` en nombre de las tres lentes, corrección editorial aprobada por el desarrollador |

Captura final del brief tras las correcciones editoriales de esta síntesis: `b184b326…` (identidades del paquete, D12 y D13 marcadas como refinadas, D27, D28, la línea de supersesiones del advisor y R8). Las capturas intermedias `45953a8a…` y `69e590a9…` quedaron reemplazadas.

Riesgos aceptados: R1–R8. Complejidad justificada: anotación de aviso no contada con fallback suelto (G1); expansión global de un nivel independiente del detalle de filas (G5, C15); apertura selectiva por instancia (G7, G10, C4); línea angosta con `›` y acción alcanzable al abrir.

## Verificación de líneas citadas

Durante la síntesis se comprobó cada línea citada en el árbol de trabajo de la rama `436` (`7157c59`):

- Pi 1.8.0 adicional (verificación): `compaction-summary-message.js:50-53`, `branch-summary-message.js:50-52`, `skill-invocation-message.js:51-54`, `bash-execution.js:149`, `keybinding-hints.js:19-25`; `docs/specs/transcript-work-runs.md:81`.
- Código: `extensions/chrome-editor.ts:117-154`, `:136-154`; `extensions/chrome-groups.ts:415-439`, `:453-616`, `:465-490`; `extensions/runtime-notice-card.ts:51`, `:80`, `:83-85`, `:113-175`, `:161-164`; `extensions/child-result-card.ts:48`, `:200-208`, `:289-291`; `extensions/exploration-budget-card.ts:22-36`; `extensions/context-backstop-card.ts:15-54`; `extensions/compact-tools.ts:265-269`, `:397-405`; `extensions/chrome-messages.ts:813-826`; `extensions/children-view.ts:1322-1323`; `package.json:48`, `:62-66`; `package-lock.json:24-29`; `README.md:92`; Pi 1.8.0 `interactive-mode.js:2400-2452` (`:2450`), `tool-execution.js:6`, `:102-114`, `bash-execution.js:146` (leídos del `node_modules` de este árbol).
- Documentos: `docs/specs/transcript-work-runs.md:45`, `:55-56`, `:59`, `:69`, `:81`, `:104-109`, `:131`, `:203`, `:228`, `:230`, `:259`, `:269`; `docs/specs/advisor-verdict-card.md:61`, `:113-119`, `:116`, `:118`, `:154`, `:201`, `:281`, `:314`; `docs/specs/advisor.md:221`; `docs/specs/narrow-screens.md:71`, `:75`, `:209`, `:296`; `docs/adr/0006-harness-owns-compact-tool-rendering.md:9`; `docs/adr/0007-patch-pi-tui-internals-for-chrome.md:31`; `docs/adr/0023-children-run-as-rpc-processes.md:46`; ADR 0029:15 y `:17`; `.agents/skills/code-review/references/standards.md:14`.

## Hallazgos de la síntesis

- **Estado abierto único.** Hoy `RuntimeNoticeCard` y `ResultCard` calculan `open()` como el OR del `expanded` de Pi y de su mapa local `opened`, así que `setExpanded(false)` no cierra una tarjeta abierta con clic (comportamiento 3 del spike). D14 obliga a un solo estado; SD3 lo vuelve obligatorio.
- **Cursor.** Ninguna variante del caso 5 del spike coincide con D17: 5a pierde el cursor y 5b convierte la tecla en un toggle local. SD9 mapea la tecla a la expansión global sin salir del cursor; queda como prueba nueva obligatoria.
- **Filas con `renderCall` y sin `renderResult`.** `usesFallback` las deja hoy en el fallback de Pi, que imprime `ctrl+o to expand`. SD8 hace que toda fila que el harness envuelve tenga renderer de resultado, también cuando el de la herramienta lanza; la lógica copiada de la vista previa lleva nota de origen (ADR 0032, SD8a).
- **`!command` abierto.** La pista neutral se cambia dentro del envoltorio de render existente de `BashExecutionComponent`, sin nuevo objetivo de parche (SD7a, recomendación).
- **Piso de Pi.** No existe hoy aserción del rango de peers en el paquete empaquetado; SD11a la exige y SD11b recomienda `scripts/validate-packed-distribution.mjs`. La nota de release va en la sección «Required sync» que valida `scripts/validate-release.mjs` (SD11d).
- **Supersesiones derivadas.** Además de las del brief, la especificación marca como «synthesis» `transcript-work-runs.md:55-56`, `:228` y `:230`, `advisor-verdict-card.md:201` y ADR 0023:46. Esta síntesis no edita esas especificaciones: solo crea la especificación, este informe y los artefactos de `domain-modeling`.
- **Archivos de prueba.** `test/child-result-card.test.mjs` (1062 líneas) no puede crecer; `test/chrome-groups-layout.test.mjs` (829) se divide antes de pasar de 900 (SD12).

## Decisiones estructurales

| ID | Decisión | Etiqueta y fuente |
|---|---|---|
| SD1 | Toma de `app.tools.expand` en el mapa `actionHandlers` de `ChromeEditor`, con el handler nativo apartado | Obligatoria: D5; spike `bad4d08` |
| SD1a | Subclase pequeña de `Map`, un mapa nuevo por instalación | Recomendación |
| SD2 | Elegibilidad y estado leídos de la proyección actual en cada pulsación, también fuera de pantalla; escrituras por instancia; nunca el flag de Pi | Obligatoria: D12, D14, D18, D24; caso 9 del spike |
| SD2b | Un módulo de expansión global con una sola llamada | Recomendación |
| SD2a | Un adaptador por familia de ítems en la seam interna del módulo | Recomendación |
| SD3 | Un solo estado abierto por tarjeta del harness; gana la última escritura | Obligatoria: D14; crítica C5 |
| SD3a | Estado guardado por mensaje; `setExpanded` escribe ese mismo estado | Recomendación |
| SD4 | El adaptador del tramo escribe el estado existente por (primer miembro, ordinal) | Obligatoria: D1, D2; invariante del brief |
| SD5 | La anotación ocurre en la proyección `renderChat`; líneas, objetivos de ratón y paradas del cursor se mueven juntos; sin parche nuevo | Obligatoria: D1, D8, D9, D23; invariante del brief |
| SD5a | Reconocer el aviso por la marca de `RuntimeNoticeCard`, no por el tipo de mensaje | Recomendación |
| SD6 | `RuntimeNoticeCard` dibuja la línea de aviso ancha y angosta | Obligatoria: D10, D11 |
| SD6a | Reglas de ajuste dentro de `RuntimeNoticeCard` | Recomendación |
| SD7 | Textos de pista del escenario 10 | Obligatoria: D22, D26, D27, D28 |
| SD7a | Pista del `!command` abierto en el envoltorio existente de `BashExecutionComponent` | Recomendación |
| SD8 | Pistas de filas por `compactToolRenderers`, también con renderer que lanza | Obligatoria: D7, D27; ADR 0007 |
| SD8a | Nota de origen junto a la lógica copiada de la vista previa | Obligatoria: ADR 0032 |
| SD9 | `navigate()` mapea la tecla de expansión a la acción global sin salir del cursor | Obligatoria: D17 |
| SD9a | Conservar el argumento `keybindings` como campo | Recomendación |
| SD10 | `ctrl+t`, Fleet view y teclas de navegación sin cambios | Obligatoria: D16; invariantes del brief |
| SD11 | Tres peers a `>=1.8.0` y raíz del lockfile sincronizada | Obligatoria: D19 |
| SD11a | Aserción del rango de peers en el paquete empaquetado | Obligatoria: D19; Dependencies del brief |
| SD11b | Esa aserción en `scripts/validate-packed-distribution.mjs` | Recomendación |
| SD11c | `README.md:92`, `transcript-work-runs.md:269`, `advisor-verdict-card.md:314` y ADR 0023 vía ADR 0033 | Obligatoria: D19, TS1 |
| SD11d | Nota de release en «Required sync» | Obligatoria: D19; Dependencies del brief |
| SD12 | Ningún archivo pasa de 900 líneas ni crece si ya las supera | Obligatoria: `.agents/skills/code-review/references/standards.md:14` |
| SD12a | Ubicación propuesta de las pruebas nuevas | Recomendación |
| SD13 | Ayudante de prueba que instala `ChromeEditor` con el cableado real de Pi | Recomendación |

## Artefactos de domain-modeling

- ADR nuevo: [`docs/adr/0033-harness-owns-the-global-expand.md`](../adr/0033-harness-owns-the-global-expand.md). Sustituye solo la cláusula de expansión global del ADR 0006 (D5, D7, D13, D20) y enmienda solo la declaración del piso de Pi del host del ADR 0023 (TS1). Cita el spike `bad4d08`.
- Líneas de `Status` según la convención del repositorio (como 0007 frente a 0032 y 0023 frente a 0024): ADR 0006 «Superseded by ADR 0033 … only», ADR 0023 «Amended by ADR 0033». El cuerpo aceptado de ambos ADR no cambia.
- Glosario (`GLOSSARY.md`, después de **Breaker**): **Runtime notice**, **Notice line** y **Global expand**. Hacen falta porque la especificación, las pruebas y los tickets nombran esos conceptos de forma repetida, y **Work run**, **Run line** y **Breaker** ya están en el glosario con el mismo nivel de presentación. **Breaker** no cambia: su definición no enumera tipos de ítems.
- El desarrollador aprobó los tres tal como se redactaron (2026-12-07).
- Reinicio desde `to-tickets` (2026-12-07): ADR nuevo [`docs/adr/0034-context-backstop-presented-by-its-card.md`](../adr/0034-context-backstop-presented-by-its-card.md), que sustituye solo la frase «with no custom renderer» del ADR 0029, y una línea de `Status` en el ADR 0029 «Superseded by ADR 0034 … only. The rest stays in force.». El cuerpo aceptado del ADR 0029 no cambia. La aprobación de los bytes exactos corresponde al padre.

## Verificación independiente de la síntesis (2026-12-07)

Un hijo `verify` independiente devolvió FAIL sobre la primera versión. Correcciones editoriales aplicadas, sin decisiones funcionales nuevas:

- Falsificador 9 y prueba de pistas en estados mezclados: reescritos con las excepciones aprobadas (pistas solo donde la tarjeta las muestra hoy; `!command` abierto con `(<tecla>)`; advisor expandido, tarjetas nativas abiertas de compactación, branch summary y skill, y líneas de aviso angostas sin texto de colapso) y un fixture acotado a 100 y 59 columnas.
- Regla de la tecla sin asignar: limitada a las pistas que dibuja el harness. Pi 1.8.0 sigue dibujando `( to expand)` en compactación, branch summary, skill y `!command` cerrados (`compaction-summary-message.js:50-53`, `keybinding-hints.js:19-25`). Se registró como desviación en la especificación y en el brief; el desarrollador la aceptó como R8 con `risk accepted` (desarrollador, 2026-12-07, to-spec).
- SD2: queda obligatorio solo lo que exige la evidencia (estado fresco de la proyección, escrituras por instancia); el módulo de una sola llamada pasa a recomendación (SD2b).
- SD12: la regla de tamaño de archivos es obligatoria (`standards.md:14`); la ubicación de las pruebas queda como recomendación (SD12a).
- Glosario: **Runtime notice** ya no afirma que todo aviso anota un tramo y nunca es Breaker (un aviso rechazado sigue siendo Breaker, D23); **Notice line** describe el caso suelto como un tramo entre breakers sin miembro todavía.
- Cita corregida: los breakers de aviso están en `transcript-work-runs.md:81`, no en `:80`.

Una segunda verificación cerró F2–F5 y dejó abierto F1: el fixture de estados mezclados abría la línea de aviso y aun así esperaba su pista de cerrada antes de la primera pulsación, y la prueba estaba asignada al corte 2, antes de que existan la expansión global y las líneas de aviso. Corrección editorial: el estado inicial espera `(click to collapse)` en la línea de aviso y la tarjeta de hijo abiertas, el estado tras la segunda pulsación se enumera completo, y la prueba pasa a ser aceptación del último de los cortes 3 y 4.

## Riesgos aceptados, desviaciones y brechas

- Riesgos aceptados: R1–R8 (R1–R5 en la corrida 2, R2-3; R6 y R7 en la corrida 3, R3-2; R8 en `to-spec`, desarrollador, 2026-12-07).
- Desviaciones aprobadas: D7 (caminos nativos fuera del editor), D21 (entradas de otras extensiones fuera), el texto de `/hotkeys`, las secciones de recursos al arrancar y la cláusula del ADR 0006 sustituida.
- Desviación aceptada como R8 con `risk accepted` (desarrollador, 2026-12-07, to-spec): pistas nativas cerradas de compactación, branch summary, skill y `!command` con la tecla sin asignar (`( to expand)`).
- Riesgo con mitigación: subir el piso deja fuera los hosts con Pi 1.6.x y 1.7.x (nota de release y README).
- Brechas: sin Domain Authority Handoff; sin ejecución en TUI real ni pty; Pi 1.7.x y versiones posteriores a 1.8.0 sin verificar; los comportamientos nunca ejecutados quedan sin evidencia hasta que existan sus pruebas.

## Pruebas y límites de evidencia

La especificación convierte en pruebas obligatorias cada comportamiento nunca ejecutado: `ctrl+o` global con el cursor retenido (D17), expansión de la tarjeta de pregunta de hijo, pista del fallback con renderer que lanza, los dos casos de aceptación del `!command` en el dock, pistas en estados mezclados, elegibilidad fuera de pantalla, aviso anotado, suelto y en fallback, y ajuste angosto en 59 y 60 columnas. Además exige la prueba de regresión de la toma (R1), la tabla de elegibilidad por familia, «gana la última escritura» y la aserción del piso empaquetado. Esta síntesis no ejecutó pruebas; el gate sigue siendo `npm run check` en el commit exacto de cada implementación.

## Veredicto

Crítica funcional: **READY WITH WARNINGS**, R1–R8 con `risk accepted`. Síntesis `to-spec`: lista para publicación. No hay blockers ni warnings sin disposición. D27, D28 y R8 son adiciones editoriales o de disposición que no devuelven el paquete a `feature-critic` (desarrollador, 2026-12-07).

## Publicación y handoff

Roles bajo el mismo paquete: el brief y la revisión funcional (`feature-critic`), y la especificación final con este informe (`to-spec`). El issue padre #436 pertenece al paso de publicación. Tras la publicación verificada se entrega a `to-tickets` la especificación, este informe, D1–D29, TS1–TS4, SD1–SD13, las invariantes, los riesgos aceptados R1–R8, las desviaciones y la propuesta de entrega en cuatro slices: piso de Pi 1.8.0 (SD11–SD11d); pistas del gesto local (SD3, SD3a, SD7, SD7a, SD8, SD8a); expansión global del harness (SD1–SD2b, SD4, SD9, SD9a, SD10, SD13), después de los slices 1 y 2; y líneas de aviso dentro del tramo (SD5–SD6a), después del slice 2 e independiente del slice 3 (reinicio desde `to-tickets`, 2026-12-07).
