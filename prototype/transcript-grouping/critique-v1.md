# Crítica de la definición: agrupación de tramos del transcript (v1)

Estado de trabajo local de `feature-critic`. Paquete criticado: `approved-transcript-grouping-v1.md`, `README.md`, `index.html` y `checks/` sin commit en la rama `prototype/transcript-grouping`. Tres lentes independientes de solo lectura.

**Veredicto: BLOCKED**

## Hallazgos

| ID | Lente | Clase | Severidad | Resumen | Responsable | Recomendación | Disposición |
|---|---|---|---|---|---|---|---|
| C1 | 1, 3 | Fallo demostrado | blocker | La sección Supersedes está incompleta. Faltan: ADR 0006:9 (expansión global de Pi y pensamiento nativo); `advisor.md:133-137,182,220` (`◇`, modelo siempre visible, `pointAt`, R5); `narrow-screens.md` NS-20, NS-22, NS-26 y S-06. | feature | Agregar cada línea con lo que la reemplaza | corregido |
| C2 | 3 | Fallo demostrado | blocker | El cursor no puede marcar los encabezados nuevos: `pointAt` (`chrome-groups.ts:553`) solo reconoce `[◆◇◈]`, no `+`/`−` ni `↳`. | feature | Agregar los glifos nuevos al requisito del cursor | corregido |
| C3 | 1, 2, 3 | Riesgo sustentado | blocker (decisión abierta) | La semántica de `ctrl+o`/`ctrl+t` (G5, G7, G10) choca con el comportamiento nativo de Pi y con el ADR 0006. No hay un mecanismo verificado para interceptarlos (métodos privados o `handleInput` del editor). El comportamiento de `ctrl+t` no está definido: no se sabe si es por pensamiento o global, ni qué pasa sin grupos abiertos. | usuario | Decidir: mantener el comportamiento nativo en v1, o reemplazar el ADR 0006 con un mecanismo nombrado | fuera de alcance v1 (diferido a F-B) |
| C4 | 1, 2, 3 | Riesgo sustentado | warning | El resultado del hijo en una línea (`↳ … finished/failed`) no tiene una decisión registrada. No cubre `timed out`, `cancelled`, `blocked`, `partial`, los lotes ni la pantalla angosta (NS-21). | usuario | Mantener la tarjeta de hijo de hoy en v1, o especificar todos los estados | fuera de alcance v1 (tarjeta de hoy) |
| C5 | 1, 2, 3 | Riesgo sustentado | warning | Los avisos dentro del tramo (G1) obligan a reordenar `renderChat` y a crear un rol nuevo. Falta definir el aviso sin tramo alrededor y la pantalla angosta (NS-22, S-06). La métrica "78 %" no existe: los datos reales son lookups y bytes. | usuario | Decidir entre mantener G1 especificando los huecos, o dejar los avisos como cortes en v1 | fuera de alcance v1 (diferido a F-B) |
| C6 | 2 | Especulativo | informative | La tarjeta del advisor (G8, G9) responde a otra necesidad, darle protagonismo, y no a reducir el ruido. Agrega un contrato nuevo de salida del LLM, un parser y un fallback. | usuario | Sacarla a una feature propia | diferido a F-A |
| C7 | 1 | Riesgo sustentado | warning | La regla de que pensamientos consecutivos en un mensaje cuentan como 1 no está ejercitada en el mock. | feature | Agregar el caso al mock o quitar la regla | corregido |
| C8 | 3 | Riesgo sustentado | warning | Choque de glosario: "Group" (`GLOSSARY.md:181`) significa los hijos de una llamada a `codemode`, y "Run state" significa el estado de un hijo. | domain-modeling | Renombrar el término del chat o registrar la distinción | aceptado: work run / run line; registro en glosario vía domain-modeling en to-spec |
| C9 | 3 | Riesgo sustentado | warning | No están declarados los tests que se reemplazan (`chrome-groups.test.mjs:182-272`, glifos estrechos, `advisor-card.test.mjs:108-147`). | to-spec | Listarlos en la spec | corregido |
| C10 | 2 | Especulativo | informative | El recorte en tres etapas con piso de 20 columnas y la gramática propia del sufijo `running` no tienen una necesidad trazable. | feature | Recortar con `…` conservando el glifo y `· N failed`, y reutilizar la etiqueta compacta de la fila | aceptado: recorte simple y etiqueta de la fila |
| C11 | 1 | Informativo | informative | El contrato lista un corte por cambio de modelo o de thinking que no existe en el chat. | feature | Quitarlo | corregido |
| C12 | 1, 2, 3 | Informativo | informative | Las decisiones registran el resolutor (el usuario) pero no la fuente ni la fecha. El README tiene texto desactualizado sobre `web`/`memory`/`todo` en el sufijo `running`. | feature | Agregar la fuente (sesión y fecha) y limpiar el README | corregido |

## Decisiones, desviaciones, riesgos aceptados y complejidad justificada

Complejidad justificada por necesidad trazable o decisión explícita del usuario:
- tramos con cortes;
- formato de sustantivos y conteos;
- `· N failed`;
- tramo en curso cerrado;
- `+`/`−`;
- edits dentro del grupo;
- filas del grupo abierto como paradas del cursor.

Riesgos aceptados: ninguno todavía.

## Segunda ejecución

Paquete criticado: `approved-transcript-grouping-v2.md`, `README.md`, `index.html` y `checks/`, sin commit en la rama `prototype/transcript-grouping`. Las correcciones se derivan de decisiones ya confirmadas y no agregan filas al registro de decisiones; el contrato las lista en "Corrections from critique run 2".

| ID | Lente | Clase | Severidad | Resumen | Disposición |
|---|---|---|---|---|---|
| C13 | 2 | Informativo | informative | La regla de menos de 60 columnas debe ser solo una referencia a la regla de carril de NS-14, sin comportamiento nuevo. | corregido |
| C14 | 3 (N1) | Riesgo sustentado | warning | El asesor debe ser un corte por nombre de herramienta (`advisor`), mediante una bandera en `Seg` o un `Kind` nuevo, porque `toolKind('advisor')` devuelve `tool` y `tool` ahora es un tipo miembro. `toolKind` no cambia. Se agregan un falsificador y una nota de test. | corregido |
| C15 | 1 (N2) | Riesgo sustentado | warning | Con D16, el `ctrl+o` nativo no tiene efecto visible en las filas de herramienta dentro de tramos cerrados. La pista del pie `Ctrl+O expand` (NS-26) y las pistas de las tarjetas solo siguen siendo ciertas para tarjetas y tramos abiertos. Queda registrado en "Risks" del contrato. | riesgo aceptado (usuario, 2026-12-03) |
| C16 | 1 (N1), 3 (N2) | Riesgo sustentado | warning | La etiqueta del sufijo en curso debe salir de una sola función compartida por la fila compacta y la línea de tramo: la etiqueta propia de la fila según su renderer (en `codemode`, `Run script` más `scriptDetail` vía `scriptRenderers`, no `toolLabel`) y, para un pensamiento en curso, solo la etiqueta en negrita del encabezado (`Thinking…` o un `hiddenThinkingLabel` propio). La regla del único `…` se aplica a toda la línea, y una etiqueta de fila ya recortada no produce dos `…`. | corregido |
| C17 | 1 (N3) | Informativo | informative | Orden de los estados: primero ` · N failed` y luego ` · <spinner> <etiqueta>`. | corregido |
| C18 | 1 (N4) | Informativo | informative | En el README, "v1" significa la primera entrega de la feature, distinta de las versiones de los archivos del contrato. Se aclara una vez al inicio. | corregido |
| C19 | 3 (N3) | Riesgo sustentado | warning | "Tests replaced" debe incluir el test golden `test/chrome-groups.test.mjs:959` y la regeneración de `test/fixtures/wide-render.json`. | corregido |
| C20 | 3 (N4) | Informativo | informative | Agregar `docs/features/narrow-screens.md:39` y `docs/features/narrow-screens-review.md:57` a la nota de textos históricos desactualizados por la lista de anchos de glifo. | corregido |
| C21 | 3 (N6) | Informativo | informative | Agregar "Breaker" a Terms y al traspaso de glosario. | corregido |
| C22 | 3 (N5, N7) | Riesgo sustentado | warning | La clave del estado abierto de un tramo es (componente del asistente, ordinal) y no solo `first.child`, para que dos tramos de un mismo mensaje no compartan estado. La pista `(ctrl+t to expand)` va solo en el último pensamiento plegado visible (no dentro de un tramo cerrado). `pointAt` recibe el tipo de encabezado y reconoce `+`/`−` solo en líneas de tramo. | corregido |

Riesgos aceptados: C15, aceptado por el usuario el 2026-12-03. En la v1, el `ctrl+o` nativo no muestra las filas de herramienta dentro de tramos cerrados; F-B redefine `ctrl+o`.

## Reverificación y veredicto final

Las tres lentes volvieron a verificar C13–C22: todas cerradas, sin bloqueos ni advertencias nuevas. Correcciones editoriales aplicadas: estado de C15 en la nota de correcciones del contrato, y la regeneración de `wide-render.json` cubre toda entrada cuyos bytes cambien.

**Veredicto final: READY WITH WARNINGS.** La única advertencia sin corregir es C15, con riesgo aceptado por el usuario (2026-12-03).

