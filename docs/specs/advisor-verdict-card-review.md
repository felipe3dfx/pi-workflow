# Informe de síntesis: tarjeta del advisor con el veredicto primero

- Rol: informe de síntesis técnica (to-spec) que consolida la crítica funcional del paquete.
- Paquete: `advisor-verdict-card/definition-1`.
- Especificación: [advisor-verdict-card.md](advisor-verdict-card.md), identidad `advisor-verdict-card/specification-1`.
- Brief de feature: [docs/features/advisor-verdict-card.md](../features/advisor-verdict-card.md) (decisiones D1–D20; D12, D15 y D18 reemplazadas).
- Revisión funcional: [docs/features/advisor-verdict-card-review.md](../features/advisor-verdict-card-review.md) (feature-critic, cuatro ejecuciones con tres lentes, handoff `advisor-verdict-card/feature-review-4`).
- Prototipo: commit `d47cfe24e04fda5ed71a5c7437590d8512e3290c`, registro de trabajo (G6, G8, G9 y la sección «Advisor card», puntos 1–8), disposición `reference-only`.
- Tracker: issue padre #435. Relacionados: #431, entregado en #434.

## Estado

- Veredicto funcional preservado: **READY** (cuarta ejecución, 2026-12-04).
- Especificación: sintetizada; no implementada.
- Publicación, fila del índice `docs/specs/README.md` y lecturas de vuelta: pertenecen al handoff de publicación.
- `npm run check` de implementación y QA de comportamiento: no ejecutados.

Este informe consolida la crítica funcional vigente y la síntesis. No es una revisión independiente de implementación ni declara validación de comportamiento.

## Readiness

El brief identifica el problema, el resultado esperado, el alcance y lo excluido, nueve escenarios con estados y errores, las decisiones D1–D20 con resolutor, fuente, estado y supersesión, los supuestos A1–A3, las supersesiones aceptadas, las capacidades compartidas con sus invariantes, las dependencias, las desviaciones, los riesgos y las brechas de evidencia. El prototipo tiene disposición explícita: solo referencia. La revisión funcional cubre el paquete actual (cuarta ejecución sobre la captura final) y no conserva blockers ni warnings sin disposición.

- Autoridad semántica: `GLOSSARY.md`, estado `present (root-selected)`. La entrada `### Advisor verdict` (D5) ya existe en el árbol de trabajo. No se suministró Domain Authority Handoff; la ausencia es admisible porque las decisiones funcionales y semánticas están cerradas, y queda como brecha de evidencia.
- ADR aplicables: 0030 (capacidad del advisor, fuera de alcance), 0006 (la barra gruesa de las filas compactas abiertas; la tarjeta del advisor no es una fila compacta y su barra `▌` es una divergencia autorizada por D3) y 0009 (el Shell es dueño del lenguaje visual, `:29`; los rieles hermanos se definen en sus propios módulos).

La síntesis no repitió el descubrimiento ni cambió el producto aprobado.

## Hallazgos de la crítica y disposiciones

Resumen consolidado; la tabla completa está en la sección «Critique dispositions» del brief.

| Ejecución | Captura | Blockers | Warnings | Informativos | Disposición |
|---|---|---|---|---|---|
| 1 | `0861e2f8…` | 3 (B1–B3) | 7 (W1–W7) | 9 | blockers y warnings corregidos; S1, S2, S4, S6 aceptados; S5 rechazado; S7 e I3 retirados; I1, I2 aceptados |
| 2 | `420d07c7…` | 1 (N11) | 2 (RW1, RW2) | 7 | corregidos o aceptados; N13 retirado |
| 3 | `fbbfe77f…` | 0 | 1 (N17) | 4 | N17 corregido; S12 aceptado (D20); N16 rechazado |
| 4 | `f50a3c0f…` | 0 | 0 | 3 | corregidos (R4-1, R4-N18, R4-S) |

Riesgos aceptados: el trade-off N14 (en ancho, una tarjeta cuyo cuerpo cabe se puede expandir pero no muestra pista). Complejidad justificada: parser tolerante (D7, el desarrollador rechazó reducirlo en S5) y fila de metadatos en todos los estados terminados (D11).

## Verificación de líneas citadas

Durante la síntesis se comprobó cada línea citada en el árbol de trabajo de la rama `435` (`0efcb8e`, v5.3.0):

- Código: `extensions/advisor-card.ts:43`, `:45`, `:48-55`, `:64-70`, `:93-98`, `:105-119`, `:121-138`, `:146-165`, `:167-179`, `:183-191`, `:200-215`, `:225`, `:238-246`; `extensions/advisor.ts:54-62`, `:165-223` (incluidas `:180-182` y `:208`), `:306`, `:333-351`, `:363-364`; `extensions/child-result-card.ts:49`, `:77-81`, `:195`, `:200-208`, `:210-220`, `:222-259`, `:322`, `:326`, `:413`; `extensions/child-projection.ts:118-121`; `extensions/chrome-groups.ts:227`, `:240`, `:617`; `extensions/visual-language.ts:206-213`; `themes/pi-workflow.json:39-47`; Pi 1.8.0 `tool-execution.js:116-122` (leído del `node_modules` del checkout principal).
- Pruebas: `test/advisor-card.test.mjs` (613 líneas; `:102`, `:132`, `:168`, `:202`, `:250`, `:292`, `:341`, `:377`, `:396`, `:421`, `:441`, `:457`, `:488`, `:527`, `:551`, `:566`, `:604`); `test/child-result-card.test.mjs:992` (1062 líneas); `test/chrome-groups-interaction.test.mjs:167`; `test/chrome-groups-layout.test.mjs:338`, `:386-405`, `:428-431`, `:775`, `:783-784`; `test/chrome-groups.test.mjs:324`; `test/advisor.test.mjs:490-495`; las claves de `test/fixtures/wide-cards.json` y `test/fixtures/wide-render.json`.
- Documentos: `docs/specs/advisor.md:26`, `:91-101`, `:112`, `:133`, `:134`, `:137`, `:139`, `:169`, `:181`, `:182`, `:220`, `:252`, `:274`; `docs/specs/narrow-screens.md:24`, `:54`, `:69`, `:148`, `:152`, `:161`, `:178`, `:238`; `docs/specs/transcript-work-runs.md:58`, `:107`, `:114`, `:121`, `:132`, `:150`, `:154`, `:167`, `:169`, `:192`, `:205`, `:229`, `:273`; `docs/features/advisor.md:30`, `:49`, `:54`; `docs/features/narrow-screens.md:91`, `:99`, `:148`, `:168`; `docs/adr/0006-harness-owns-compact-tool-rendering.md:9`; `docs/adr/0009-guided-configure.md:29`; `.agents/skills/code-review/references/standards.md:14`.

El índice de CodeGraph del checkout principal está desactualizado para `extensions/child-result-card.ts`; por eso las líneas se verificaron directamente en los archivos.

## Hallazgos de la síntesis

- **Golden del transcript ancho.** `wideTranscript` (`test/chrome-groups-layout.test.mjs:386-405`) incluye una tarjeta del advisor; el golden de `:428-431` compara con la entrada `transcript` de `test/fixtures/wide-render.json`, que se regenera. El brief citaba el rango `:338-403` sin nombrar el fixture.
- **`◇` en `transcript-work-runs.md`.** D17 deja obsoletas nueve líneas que el brief no listaba: `:58`, `:114`, `:132`, `:150`, `:167`, `:192`, `:205`, `:229` y `:273`. Es una consecuencia editorial de una decisión ya aceptada; se editan junto con la eliminación de `◇` y el conjunto pasa a `◆◈`.
- **Supersesiones derivadas.** Además del punto anterior, la tabla de supersesiones marca como «synthesis» tres filas que el brief no listaba: `docs/specs/advisor.md:91-101` (instrucciones fijas, por D4 y A1), `docs/specs/advisor.md:139` (nota de la divergencia de la familia, I2) y `docs/specs/narrow-screens.md:161` (`▌` en el chequeo S4, que las Dependencies del brief asignan a `to-spec`). Esta síntesis no edita esos archivos: solo crea la especificación y este informe.
- **Pista de colapsar.** Por la última cláusula del escenario 4, una tarjeta expandida no tiene fila `… N more lines` y, por tanto, nunca muestra `(<tecla> to collapse)`. Se registra como consecuencia derivada, no como decisión nueva.
- **Tolerancia del parser (lectura de la síntesis).** D7 no fija todas las posiciones del énfasis Markdown ni los espacios alrededor del separador. La especificación fija un conjunto mínimo de casos aceptados y de casos que caen al fallback; otras variantes pueden caer al fallback.
- **Descarte del slot (lectura de la síntesis).** El escenario 7 dice que «un veredicto cortado a nada» se descarta con su ` · `. La especificación lee «a nada» como «ningún carácter antes del `…`» y aplica la misma regla a la palabra de estado en el slot, porque el escenario corta igual «el veredicto, o la palabra de estado en su lugar».
- **Golden con veredicto.** Los escenarios `done` del golden ancho usan una respuesta sin línea de veredicto (`test/advisor-card.test.mjs:29-33`), así que al regenerarlos solo fijan la cabecera de fallback. SD13 recomienda agregar un escenario con veredicto.
- **Prueba del fallback plano.** En `test/advisor-card.test.mjs:566` las aserciones del texto plano conservan sus bytes, pero la cabecera rica que se muestra de nuevo con el advisor habilitado en `:604` cambia.
- **Tecla de expansión.** El brief escribe `ctrl+o` literal; la especificación nombra la asignación `app.tools.expand` de Pi (`ctrl+o` por defecto), como ya hacen `expandHint` y la cola angosta.
- **Archivos de prueba.** `test/child-result-card.test.mjs` supera las 900 líneas y no puede crecer (`.agents/skills/code-review/references/standards.md:14`); las pruebas nuevas van en otros archivos (SD12).
- **Rutas obsoletas.** El modelo sale de la cabecera, así que `middle`, `minModel`, la fila del modelo en angosto y la rama `◇` de `glyph()` se eliminan (SD7a).

## Decisiones estructurales

| ID | Decisión | Etiqueta y fuente |
|---|---|---|
| SD1 | El contrato de salida vive en las `instructions` fijas; sin regla de idioma | Obligatoria: D4, A1 |
| SD2 | La descripción de la herramienta declara que la línea es consejo, no un Verdict de Specialist | Obligatoria: D9, W5 |
| SD3 | `responseOutcome`, `details`, tipos y textos de falla sin cambios | Obligatoria: D8, D9 |
| SD4 | Parseo en la tarjeta, al renderizar, sobre el texto seguro para terminal, solo en tarjetas `done`; nunca altera el resultado ni el texto plano | Obligatoria: D7, D9, D10, D14 |
| SD4a | El parser es una función profunda dentro de `advisor-card.ts`, sin exportar, probada a través de la tarjeta | Recomendación |
| SD4b | Mapeo de tono local; no reutilizar `verdictTone` | Recomendación |
| SD5 | Un solo color por tarjeta para glifo, veredicto y barra | Obligatoria: D2, D3, D10, D13, A2 |
| SD5a | Extender `paint()` con el tono | Recomendación |
| SD6 | La barra reemplaza el margen de dos columnas de `frame`; tarjetas hijas byte-idénticas | Obligatoria: D3; invariante y exclusión del brief; NS-05 |
| SD6a | Un argumento opcional de prefijo en `frame`, por defecto dos espacios | Recomendación |
| SD7 | La cabecera se ajusta sola (D20); pista ancha vacía hacia `frame`; `frame` sin parámetro de elipsis | Obligatoria: D16, D20 |
| SD7a | Eliminar `middle`, `minModel`, el modelo en la cabecera, la fila angosta del modelo y la rama `◇` | Obligatoria: D2, D6, D17 |
| SD7b | Cortar `consulting…` sin su propio `…` y añadir uno | Recomendación |
| SD8 | La tarjeta ubica sus pistas: fila `… N more lines` en ancho; `›` y cola en angosto, N solo de líneas del cuerpo | Obligatoria: D16, D19 |
| SD9 | `expandable()` para toda tarjeta terminada con modelo; fila de metadatos primero al expandir | Obligatoria: D11 |
| SD10 | Quitar `◇` de `chrome-groups.ts:240` y `:617` | Obligatoria: D17 |
| SD11 | `plain()` con cabecera propia que reproduce el texto de hoy | Obligatoria: D14, R2-4 |
| SD12 | Pruebas nuevas fuera de archivos de más de 900 líneas | Recomendación |
| SD13 | Escenario con veredicto en el golden ancho del advisor | Recomendación |

## Riesgos aceptados, desviaciones y brechas

- Riesgo aceptado: trade-off N14 (D11 con D16).
- Desviaciones aprobadas: del punto 1 del prototipo (D7), de los puntos 6 y 7 (D16, D20), de la pista en la cabecera de hoy (G8), de la familia de tarjetas (G8, G9, I2) y de la identidad byte a byte en ancho de narrow-screens, solo para el advisor.
- Riesgos con mitigación: salida no determinista del modelo (parser y fallback con pruebas propias); deriva de las tarjetas hijas por el cambio en `frame` (golden `:992` sin modificar); lectura vinculante de `Verdict:` por el padre (descripción y glosario); ancho ambiguo de `▌` (chequeo S4 del dueño).
- Brechas: sin Domain Authority Handoff; el fallback, la tarjeta solo con veredicto y la cabecera angosta con veredicto nunca se maquetaron; tolerancia del parser fijada solo por casos mínimos.

## Pruebas y límites de evidencia

La especificación exige reescribir las aserciones de cabecera de `test/advisor-card.test.mjs`, ajustar `test/chrome-groups-interaction.test.mjs:167` y la prueba angosta de `test/chrome-groups-layout.test.mjs:775`, regenerar solo las entradas `advisor` de `test/fixtures/wide-cards.json` y la entrada `transcript` de `test/fixtures/wide-render.json`, mantener sin modificar `test/child-result-card.test.mjs:992`, y agregar tablas de parser, tono, expansión, pista y truncado, más las pruebas de consulta para las instrucciones, el resultado del padre y la descripción. Esta síntesis no ejecutó pruebas; el gate sigue siendo `npm run check` en el commit exacto de cada implementación.

## Veredicto

**READY.** No hay blockers ni warnings sin disposición.

## Publicación y handoff

Roles bajo el mismo paquete: el brief y la revisión funcional (`feature-critic`), y la especificación final con este informe (`to-spec`). La fila del índice de especificaciones y el issue padre #435 pertenecen al paso de publicación. Tras la publicación verificada se entrega a `to-tickets` la especificación, este informe, D1–D20, SD1–SD13, las invariantes, el riesgo aceptado N14, las desviaciones y la propuesta de entrega en tres slices: contrato de salida (SD1–SD3); cabecera con el veredicto primero (SD4–SD5a, SD7–SD11, SD13); y barra de tono (SD6, SD6a), con el slice 2 antes del 3.
