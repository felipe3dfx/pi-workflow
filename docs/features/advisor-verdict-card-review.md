# Revisión de la definición: tarjeta del advisor con el veredicto primero

Paquete: `advisor-verdict-card/definition-1` ([brief](advisor-verdict-card.md)).
Handoff: `advisor-verdict-card/feature-review-4`.
Resultado: **READY** (2026-12-04).
Tracker: #435.
Paquete criticado: `docs/features/advisor-verdict-card.md` (sha256 final `80b07d7a…`), cuatro ejecuciones con tres lentes independientes (necesidad y coherencia, alcance y proporcionalidad, factibilidad y coherencia transversal) sobre la misma captura por ejecución.

## Resumen

| Ejecución | Captura | Blockers | Warnings | Informativos |
|---|---|---|---|---|
| 1 | `0861e2f8…` | 3 | 7 | 9 |
| 2 | `420d07c7…` | 1 | 2 | 7 |
| 3 | `fbbfe77f…` | 0 | 1 | 4 |
| 4 | `f50a3c0f…` | 0 | 0 | 3 |

Todos los hallazgos quedaron con disposición del desarrollador; las correcciones se reverificaron en la lente de origen. La tabla completa de disposiciones está en la sección «Critique dispositions» del brief.

## Capacidades compartidas (lente de factibilidad)

| Capacidad | Resultado |
|---|---|
| Familia de tarjetas `frame`/`paintCard` | divergencia autorizada (G8, G9); tarjetas de hijo byte-idénticas; `frame` sin parámetro nuevo de elipsis (D20) |
| Tokens de tema | compatible |
| Carril de glifos angosto (NS-05) y rieles | compatible; `▌` pasa al chequeo de ancho S4 (`to-spec`) |
| `pointAt` | compatible; se elimina el match muerto de `◇` (D17) |
| Expansión de Pi (`ctrl+o`, clic, Enter) | compatible; D11 factible sin cambios en Pi |
| Invariante ancho byte-idéntico (narrow-screens) | divergencia autorizada solo para el advisor (Supersessions) |
| Línea `Verdict:` del Specialist | riesgo corregido: descripción de la herramienta obligatoria (D9) y entrada de glosario (D5) |
| Fallback plano `plain()` | compatible (D14) |

## Decisions, Deviations, Accepted Risks and Justified Complexity

- Desviaciones del prototipo: parser sobre la primera línea no vacía sin límite de 60 caracteres (D7); pista solo en la fila `… N more lines` (D16); truncado de cabecera propio (D20); la pista nunca va en la cabecera (G8).
- Trade-off aceptado: en ancho, una tarjeta cuyo cuerpo cabe se puede expandir pero no muestra pista (D11, D16).
- Complejidad justificada: parser tolerante (D7, el desarrollador rechazó reducirlo en S5); fila de metadatos en todos los estados terminados (D11, para diagnosticar fallas del proveedor).

## Pendientes para los dueños

- `domain-modeling`: entrada «Advisor verdict» que nombre el traslape con la línea `Verdict:` de los Specialists.
- `to-spec`: `▌` en el chequeo de ancho S4; la cabecera del advisor pasa una pista ancha vacía a `frame`; `plain()` deja de reutilizar `head()`.
- Brecha de evidencia admisible: no hay Domain Authority Handoff para esta feature.
