# Advisor Verdict Card

Status: approved specification, READY; not implemented. Tracker state is authoritative. Specification identity: `advisor-verdict-card/specification-1`. Definition package: `advisor-verdict-card/definition-1`, the approved brief [`docs/features/advisor-verdict-card.md`](../features/advisor-verdict-card.md). Feature-critic handoff: `advisor-verdict-card/feature-review-4`, [`advisor-verdict-card-review.md`](../features/advisor-verdict-card-review.md), verdict READY. Prototype: commit `d47cfe24e04fda5ed71a5c7437590d8512e3290c`, disposition `reference-only`. Parent: #435. Consolidated specification review: [`advisor-verdict-card-review.md`](advisor-verdict-card-review.md).

This specification adds no functional decision. Its structural decisions are labelled **Mandatory** (with source and necessity) or **Recommendation**.

## Problem

The operator reading the transcript cannot tell at a glance what the advisor concluded. Today's card reads `◇ Advisor[ <state word>]  <elapsed> · <model> (<thinking>)`: the word `Advisor` in gray, the elapsed time, and the model fill the head, and the conclusion sits in the body, often behind `… N more lines` (`extensions/advisor-card.ts:146-165`, `:200-209`; `docs/specs/advisor.md:133-134`). The advisor's instructions ask for no conclusion line (`extensions/advisor.ts:54-62`), so the card has nothing to lead with. Source: #435; working log G8 (developer, 2026-12-03).

## Solution

The advisor starts every answer with one verdict line, `Verdict: proceed|conditions|stop — <short verdict>`. The card parses that line into its head, `◆ Advisor · <short verdict>`, with the elapsed time right-aligned. The glyph, the short verdict, and a `▌` bar along the body share one tone color. The model and thinking level move to a row that appears only when the card is expanded. When the line is missing or malformed, the card falls back to `◆ Advisor` in `accent` with the whole answer as its body. The parent still receives the whole answer, and the verdict gates nothing.

## User stories

- As the operator, I read the advisor's conclusion in the card's head without expanding it.
- As the operator, I tell `proceed`, `conditions`, and `stop` apart by color and by the words of the short verdict.
- As the operator, I see which model and thinking level answered by expanding any finished card that carries a model, including a failed, stopped, or refused one.
- As the operator on a narrow screen, I get the same head, the same bar on visible body rows, and the same `›` affordance.
- As the parent session, I receive the whole answer as today, verdict line included, and I am told the line is advice, not a Specialist Verdict.

## Authority and terminology

- Resolver of every functional decision: the developer, through the brief's decision record (D1–D20), its assumptions (A1–A3), and the critique dispositions of runs 1–4 (2026-12-04). This specification preserves each decision's resolver, source, status, and supersession below.
- Domain authority: `GLOSSARY.md`, state `present (root-selected)` per `docs/agents/domain.md`. No Domain Authority Handoff was supplied. The absence is admissible because the functional and semantic decisions are closed (D5); it is recorded as an evidence gap.
- **Advisor verdict** (`GLOSSARY.md` `### Advisor verdict`, added for D5): the advisor's one-line conclusion, proceed, proceed with conditions, or stop, with a short reason. It is advice the parent may set aside, not a Specialist's **Verdict** (`GLOSSARY.md` `### Verdict`, unchanged). The glossary says to avoid unqualified "verdict"; this specification uses "Advisor verdict" for the concept and these technical terms for its parts:
  - **verdict line**: the model-facing wire text `Verdict: <tone> — <short verdict>` (D5). The label `Verdict:` is wire text, not the glossary term.
  - **tone**: the wire token, exactly `proceed`, `conditions`, or `stop`. The token `conditions` stands for the glossary's "proceed with conditions".
  - **short verdict**: the text after the separator, shown in the head.
- Card terms: **head** (the card's first row), **body rows** (every row below the head except the hint row), **hint row** (the wide expand hint's own row on a collapsed done card, when the hint does not fit beside the head; not a body row, so it has no bar), **bar** (`▌` plus one space at the start of each body row), **metadata row** (`<model> (<thinking>)`, the first body row of an expanded card), **slot** (the head position after `Advisor · `, holding the short verdict or a state word).
- Code identifiers keep their names (`AdvisorCard`, `frame`, `paintCard`, `pointAt`).
- Binding decisions: ADR 0030 (advisor capability and seats; out of scope here). ADR 0006 ties the thick left bar to an open compact tool row (`docs/adr/0006-harness-owns-compact-tool-rendering.md:9`); the advisor card is not a compact tool row, and its `▌` bar along visible body rows is an authorized divergence (D3, D21), not a conflict. ADR 0009 places visual language in the Shell (`docs/adr/0009-guided-configure.md:29`); rails are defined in their own modules today, and the `▌` bar follows that practice (critique I3 withdrawn, N11).

## Decisions

"Supersedes" names the replaced current behavior or earlier decision.

| ID | Decision | Resolver | Source | Status | Supersedes |
|---|---|---|---|---|---|
| D1 | The advisor keeps its full card outside the work run (G6) | developer | working log G6, 2026-12-03 | accepted | `↳ Advisor` one-liner |
| D2 | Verdict-first head, tone colors, model and thinking only when expanded (G8) | developer | working log G8, 2026-12-03 | accepted | `docs/features/advisor.md:30` scenario 9; `docs/specs/advisor.md:133` |
| D3 | The `▌` bar runs along the whole body in the head's tone color (G9, amends G8.2) | developer | working log G9, 2026-12-03 | accepted; amended by D21 (the bar runs only along visible body rows) | `frame`'s two-column body indent for the advisor |
| D4 | Output contract `Verdict: proceed\|conditions\|stop — <short verdict>` as the first line of every answer, parsed into the head | developer | #435 (proposed); brief approval 2026-12-04 | accepted | amends `docs/features/advisor.md:49` (D6, fixed instructions) |
| D5 | The concept is named **Advisor verdict**, its own glossary term with values proceed, conditions, stop; the Specialist `Verdict` is unchanged. The `Verdict:` line is model-facing wire text | developer | grill 2026-12-04, Q1 | accepted | — |
| D6 | One head rule at every width; NS-20's short head and always-visible model line are replaced | developer | grill 2026-12-04, Q2 | accepted | NS-20 (`docs/specs/narrow-screens.md:69`, `:152`) head and model line |
| D7 | Tolerant parser on the first non-empty line: case-insensitive, optional Markdown emphasis, `—`, `–`, or `-` as separator; the tone must be exactly one of the three values and the short verdict non-empty, otherwise fallback. A verdict longer than 60 characters is not rejected; the head cuts it | developer | grill 2026-12-04, Q3; critique W6; critique S5 declined | accepted | prototype point 1 (60-character limit) |
| D8 | An answer that is only the verdict line is valid advice; `empty` stays for answers with no text. A clarification, not a carve-out: `empty` fires only on trimmed-empty text (`extensions/advisor.ts:180-182`, `:208`) | developer | grill 2026-12-04, Q3; critique S4 | accepted | — |
| D9 | The parent receives the whole answer, verdict line included; the verdict is presentational and gates nothing; `tool.description` must state that the verdict line is advice, not a Specialist Verdict (`extensions/child-projection.ts:118-121` already sends `Verdict:` lines from child results) | developer | grill 2026-12-04, Q4; critique W5 | accepted | — |
| D10 | Fallback per prototype point 8 | developer | grill 2026-12-04, Q3 | accepted; amended by D21 (a collapsed fallback card's slot holds the first non-empty rendered body line) | — |
| D11 | Every card that carries a model is expandable in every finished state and shows the metadata row when expanded; a running card does not expand | developer | critique W1, RW1, 2026-12-04 | accepted | `expandable()` limited to done cards with hidden lines |
| D12 | The narrow tail counts the metadata row as a hidden row | developer | critique W2, 2026-12-04 | superseded by D19 | — |
| D13 | State words stay per width as today; D6 governs only the head's composition | developer | critique W3, 2026-12-04 | accepted | — |
| D14 | `plain()` keeps today's content, including the model and the verdict line | developer | critique W4, 2026-12-04 | accepted; amended by D21 (a collapsed done card is the head text alone) | — |
| D15 | The elapsed time is never dropped; the verdict is cut first, then the family's head truncation applies (replaces prototype point 7's 8-column rule) | developer | critique S1, 2026-12-04 | superseded by D18 | — |
| D16 | The expand hint sits only on the `… N more lines` row (replaces prototype point 6's last-row placement) | developer | critique S2, 2026-12-04 | superseded by D21 | hint on the head (`docs/specs/advisor.md:133`); prototype point 6 |
| D17 | Remove the `◇` match from `chrome-groups.ts:240` and `:617`; nothing produces `◇` after this feature | developer | critique S6, 2026-12-04 | accepted; supersedes A3 | `docs/specs/advisor.md:137`, `:182`, D10 row `:252` |
| D18 | The advisor head truncates in its own order: verdict with `…`, then verdict and ` · `, then elapsed time, then `Advisor` with `…`; the glyph is never cut; `frame` gains no ellipsis parameter | developer | critique RW2, S10, 2026-12-04 | superseded by D20 | D15 |
| D19 | The tail counts hidden body lines only, at every width; no tail when only the metadata row is hidden | developer | critique S9, 2026-12-04 | accepted; supersedes D12; its tail superseded by D21 | D12 |
| D20 | The advisor head cuts the verdict or state word first with `…`, then applies one right-hand cut with `…`; the narrow `›` is pinned; `frame` gains no ellipsis parameter | developer | critique S12, N16, N17, 2026-12-04 | accepted; supersedes D15, D18 | D15, D18; prototype point 7 |
| D21 | A collapsed done card is its head alone: no body preview, no `… N more lines` row, no narrow tail, no bar. The wide expand hint follows the elapsed time on the head row, or takes its own row when it does not fit. Without a parsed verdict, the head slot holds the body's first non-empty rendered line. The bar runs only along visible body rows | developer | UX review of a cramped transcript, 2026-12-07 | accepted; supersedes D16, the D19 tail, and the done preview | D16; D19 tail; three-line done preview; D14 for a collapsed done card |
| D22 | The advisor row keeps one blank row before and after it between closed work runs, so it reads as its own block | developer | UX review of a cramped transcript, 2026-12-07 | accepted | the group compaction that dropped those rows |

### Assumptions

| ID | Assumption | Source | Status |
|---|---|---|---|
| A1 | The short verdict is written in the language the advisor answers in; the advisor instructions gain no separate language rule | prototype point 1; `extensions/advisor.ts:54-62` sets no language | confirmed by the developer, brief approval 2026-12-04 |
| A2 | Running, failed, stopped, and refused cards take the bar in the glyph's state color (G9: bar color = head glyph color) | G9 | confirmed by the developer, brief approval 2026-12-04 |
| A3 | `pointAt` needs no change; the `◇` match stays | `chrome-groups.ts:617` | superseded by D17 (critique S6) |

## Required behavior

"Today" means the rendering of `main` at `0efcb8e` (v5.3.0). Widths below 60 terminal columns are "narrow"; 60 and above are "wide".

### Output contract and parent result (D4, D5, D8, D9, A1)

- The advisor's fixed, harness-owned instructions require the first line of every answer to be `Verdict: <tone> — <short verdict>`. They name the three tones with the glossary's meanings (proceed; proceed with conditions; stop) and ask for a short verdict. Every existing instruction stays (`docs/specs/advisor.md:91-101`). No language rule is added (A1).
- The tool result the parent receives is the whole answer, verdict line included, exactly as today: the same text, `details`, failure kinds, and failure texts, including the output-limit note. The verdict blocks nothing and changes no failure path (D9).
- An answer that is only a verdict line is a done card (D8). `empty` still fires only when the trimmed text is empty.
- The tool description keeps today's content and adds that the answer starts with a verdict line that is the advisor's advice for the parent to weigh, not a Specialist Verdict (D9). The prompt snippet and the guidance (`promptGuidelines`) do not change.

### Verdict line parsing (D7, D10)

- Only a done card is parsed. Failed, stopped, refused, and running cards are never parsed and never take the fallback's `accent`.
- The parser reads the first non-empty line of the answer after it has been made terminal-safe, the same text the card renders.
- The line matches when it has the label `Verdict:`, a tone that is exactly `proceed`, `conditions`, or `stop`, a separator `—`, `–`, or `-`, and a non-empty short verdict after the separator. The label and tone are case-insensitive. Optional Markdown emphasis is tolerated and not shown; D7 does not pin its positions, so the required cases below are the minimum accepted set. No length limit applies; the head cuts a long short verdict (D20).
- On a match, the head shows the short verdict, trimmed. The body is the rest of the answer, trimmed as today's body is. The verdict line is not repeated in the body.
- Anything else falls back (D10, D21): the glyph and bar take `accent`, and the whole answer is the body. Collapsed, the head slot holds the body's first non-empty rendered line; expanded, the head shows no slot.
- Required cases. Accepted: `Verdict: proceed — Ship it`; `verdict: STOP - Do not merge`; `Verdict: conditions – Add the test first`; `**Verdict:** proceed — Ship it`; `**Verdict: proceed — Ship it**`; a verdict line preceded by blank lines; a short verdict longer than 60 characters. Fallback: `Verdict: proceed` (no separator or text); `Verdict: proceed — ` (empty text); `Verdict: maybe — x` (unknown tone); `Verdict: proceeding — x`; a first non-empty line that is not a verdict line, even when a later line is; an answer with no verdict line at all.

### Head (D2, D6, D13, D17, D21)

- At every width the head is `◆ Advisor · <slot>` on the left and the elapsed time right-aligned, with at least two spaces before it. Nothing else is in the head: no model, no thinking level. The only addition is the affordance of [Expansion and metadata](#expansion-and-metadata-d11-d21): the wide expand hint after the elapsed time on a collapsed done card, or the pinned narrow `›`.
- The slot holds the short verdict on a parsed done card; the state word otherwise: `consulting…` while running, `failed`, `stopped` (narrow: `cancelled`, `docs/specs/narrow-screens.md:178`), and `refused`. A collapsed fallback done card holds the body's first non-empty rendered line, cut like a short verdict (D21). An expanded fallback done card has an empty slot and shows no ` · `: `◆ Advisor  12s`.
- The elapsed time is absent while running, as today.
- The glyph is `◆` at every width. Nothing renders `◇`.
- Colors:
  - Parsed done card: glyph and short verdict take the tone's theme token: `proceed` → `success`, `conditions` → `warning`, `stop` → `error`.
  - Fallback done card: the glyph takes `accent`.
  - Other states: the glyph keeps today's color per width (running cyan wide and the running mark narrow; failed `error`; stopped `dim` wide and the cancelled mark narrow; refused `dim`); state words keep today's colors.
  - `Advisor` stays bold `muted`; ` · ` and the elapsed time are `dim`.
- Theme tokens are the existing `success`, `warning`, `error`, `accent`, `dim`, `muted` (`themes/pi-workflow.json:39-47`); no token is added. The short verdict's words carry the outcome, so tone is not conveyed by color alone.

### Body and bar (D3, A2, D8, D21)

- Every body row starts with `▌` followed by one space, in the glyph's color, in place of today's two-column indent. Body text starts at the same column as today.
- Running: no body rows.
- Done: collapsed, the card has no body rows and no bar (D21); its only row below the head is the hint row, when present, which keeps `frame`'s two-space pad; expanded, the body rows are the body's rendered Markdown lines.
- Failed, stopped, refused: today's text and tone (reason in `error`; stopped and refused text in `dim`), always visible, under the bar, collapsed or expanded. D21's head-only collapse applies to done cards only.
- A fenced code block inside the advice keeps today's rows (fences and indent) inside the `▌` bar, with no `▎` rail (D3).

### Expansion and metadata (D11, D21)

- A card is expandable when it is finished (done, failed, stopped, or refused) and carries a model, or when it is a done card with a body to reveal. A running card is not expandable and renders nothing extra while running. A card without a model (`no-model` failure, or a path Pi finalizes before `execute`) expands only as today.
- Gestures are today's: a click or Enter on the head, the transcript cursor, or Pi's tool expand key (`app.tools.expand`, `ctrl+o` by default) (`docs/specs/advisor.md:134`).
- Expanded: the first body row is the metadata row, `<model> (<thinking>)` in `dim`, with the model written as today's model line (without its first provider segment, `(<thinking>)` omitted when absent). The whole body, or the state text, follows. The model and thinking level appear nowhere else in the rich card.
- Wide hint (D21): an expandable collapsed done card appends `(<key> to expand)` after the elapsed time on the head row, where `<key>` is Pi's tool expand binding. When the whole uncut head, two spaces, and the hint do not fit together, the head keeps the full width and the hint takes its own row; the hint never cuts a head that fits alone. Failed, stopped, and refused cards show no wide hint; their text stays visible and the head stays the click and Enter target. An expanded card shows no hint.
- Narrow (D21): an expandable collapsed card in any finished state pins the `›` affordance at the head's end, with no tail. A collapsed done card has no body rows; failed, stopped, and refused cards keep their text rows. An expanded card shows neither `›` nor a hint.

### Truncation (D20)

- The head fits its width. When the `›` is pinned, the head fits the width minus the `›` and its space. When the wide hint sits on the head row, the head fits the width minus the hint and its two spaces, which happens only when the uncut head fits there.
- Order:
  1. A head that fits is not cut.
  2. Otherwise the slot is cut with one `…` until the head, the two-space gap, and the elapsed time fit. A cut `consulting…` ends in exactly one `…`. When no character of the slot fits before its `…`, the slot and its ` · ` are dropped. (Synthesis reading of scenario 7: "a verdict cut to nothing" means no character left before the `…`, and a state word in the slot is dropped the same way, since scenario 7 cuts "the verdict, or the state word in its place" alike.)
  3. If `◆ Advisor  <elapsed>` still does not fit, one right-hand cut with one `…` applies to the rest of the head.
- The head never holds more than one truncation `…`. An ellipsis already in the advice, such as in a fallback slot's first line, is content, not a truncation marker. The narrow `›` is never cut or dropped.
- This `…` belongs to the advisor head at every width. Child cards keep `frame`'s own head truncation (`...` wide, `…` narrow). Body rows, the metadata row included, keep `frame`'s existing row cut.
- Every line fits its width. The short verdict, body, model, and thinking level are terminal-safe; hostile input cannot reach the terminal.

### Narrow (D6, D21)

- Below 60 columns the head, colors, bar, expansion, and hint rules above apply unchanged. The bar sits in the shared two-column glyph lane (NS-05). NS-20's short head `Advisor 12s ›` and its always-visible model row are gone; the `›` affordance and the `◆` glyph stay, and the `+N lines · tap or <key>` tail is gone (D21).

### Plain fallback (D14, D21)

- When the advisor is unseated from the message stream, a past card renders the head text `Advisor[ <state word>]  <elapsed> · <model> (<thinking>)` without a glyph, then, when expanded or not done, the answer, verdict line included. That is today's plain text for the same result and expansion state, except that a collapsed done card is the head text alone (D21). No parse, tone, bar, or verdict head is applied there.

### Cursor (D17)

- The transcript cursor and hover marker replace the advisor head's `◆` with `▸` in `accent`, as for other `◆` heads. The glyph sets in `pointAt` and in the head-label strip are `◆◈` (plus `+`/`−` on run lines); `◇` is removed.
- The advisor stays a breaker by tool name (`docs/specs/transcript-work-runs.md` SD2); `toolKind('advisor')` is unchanged.

### Falsifiers

The implementation is wrong if any of these is observed:

1. A rich advisor card whose collapsed head or body shows the model or thinking level.
2. An expanded finished card with a model whose first body row is not the metadata row; a running card that expands.
3. A done card whose verdict line matches D7 but renders the fallback; a fallback card that, collapsed, does not show the body's first non-empty rendered line in its slot, or, expanded, shows a slot.
4. A body that repeats the parsed verdict line.
5. Glyph, short verdict, and bar in different colors; a fallback whose glyph or bar is not `accent`.
6. At wide widths, an expand hint on an expanded card, on a card that is not expandable, or on a failed, stopped, or refused card; a hint beside the head that cuts a head which fits alone; a collapsed expandable done card without the hint after its elapsed time or on its own row. An expand hint in the head below 60 columns.
7. A collapsed done card with a body preview, a `… N more lines` row, a `+N lines` tail, or a bar.
8. A head with two truncation `…`, a cut `›`, or a cut while the full head fits.
9. A Subagent, question, or Parent card whose bytes differ from today.
10. A parent tool result that differs from today's for the same model answer.
11. A plain fallback that differs from today's text, except that a collapsed done card is the head text alone (D21).
12. Any rendered `◇`.

## Implementation decisions

Terms follow the `codebase-design` vocabulary: module, interface, implementation, seam, adapter, depth, leverage, locality. Line numbers refer to `main` at `0efcb8e`.

| ID | Decision | Evidence | Reason and necessity | Label |
|---|---|---|---|---|
| SD1 | The output contract lives in the fixed `instructions` the advisor receives as its system prompt; one requirement is added, no other prompt changes, and no language rule | `instructions` (`extensions/advisor.ts:54-62`) is the only advisor-facing prompt; `consult` passes it as `systemPrompt` (`:333-351`); `docs/specs/advisor.md:91-101` keeps it harness-owned | D4 requires the line in every answer; A1 rules out a language rule | **Mandatory** (D4, A1; amends `docs/features/advisor.md` D6) |
| SD2 | The tool `description` gains the advisory statement about the verdict line | `description` (`extensions/advisor.ts:363-364`); child results already send `Verdict:` lines (`extensions/child-projection.ts:118-121`) | The parent model must not read `Verdict: stop` as a Specialist `Verdict: blocked` | **Mandatory** (D9, critique W5) |
| SD3 | `responseOutcome`, `details`, the failure kinds, and their texts do not change | `responseOutcome` (`extensions/advisor.ts:165-223`); `empty` only on trimmed-empty text (`:180-182`, `:208`) | D9 keeps the parent's result; D8 needs no code; `docs/specs/advisor.md` SD8 is not superseded | **Mandatory** (D8, D9) |
| SD4 | The verdict line is parsed at render time inside the advisor card, from the terminal-safe text the card already builds, and only for done cards. Parsing never writes to the tool result, `details`, or the plain text | The card cleans the result text once (`extensions/advisor-card.ts:93-98`, `clean` in `child-result-card.ts`); the result content is what the parent reads | D9 (whole answer to the parent), D14 (plain keeps the line), errors (terminal-safe), D10 (fallback only on done) | **Mandatory** (D7, D9, D10, D14) |
| SD4a | Make the parser one deep function inside `advisor-card.ts`: interface "answer text in; tone, short verdict, and remaining body out, or nothing"; the tolerance rules stay hidden behind it. Do not export it or give it its own module; test it through the card | The card is the only consumer; the highest useful existing seam is the tool's result renderer hosted in `ToolExecutionComponent`, which `test/advisor-card.test.mjs` already drives | Locality: the tolerance set and fallback change in one place. One consumer means a separate module would be a hypothetical seam | Recommendation |
| SD4b | Keep the tone-to-token mapping local to the advisor card; do not reuse `verdictTone` | `verdictTone` (`extensions/child-result-card.ts:77-81`) maps Specialist verdicts (`fail`, `blocked`, `partial`) | The values differ, and D5 keeps the two concepts apart; sharing would couple them | Recommendation |
| SD5 | Each card resolves one color from its phase and parse result and paints the glyph, the short verdict, and the bar with it: tone tokens for a parsed done card, `accent` for a fallback, today's `paint()` colors for other phases. State words keep today's `word()` | `paint()` (`extensions/advisor-card.ts:105-119`), `word()` (`:121-138`) | D2, D3, A2 tie glyph, verdict, and bar to one color; D13 keeps state words | **Mandatory** (D2, D3, D10, D13, A2) |
| SD5a | Extend `paint()` with the parsed tone rather than adding a second painter | Same evidence | One painter keeps glyph and bar from drifting | Recommendation |
| SD6 | The bar replaces `frame`'s two-column body pad on every visible advisor body row; the hint row is not a body row and keeps the two-space pad. The body's inner width does not change, and Subagent, question, and Parent cards render byte-identically | `frame` pads body rows with `indent = 2` spaces (`extensions/child-result-card.ts:49`, `:253`); `frame` callers: `advisor-card.ts:225`, `child-result-card.ts:322`, `:413`; guard `test/child-result-card.test.mjs:992` | D3 needs the bar; the brief's shared-capability invariant and out-of-scope line keep child cards byte-identical (also `docs/specs/advisor.md:181`); NS-05 keeps the body column | **Mandatory** (D3; brief invariant and out of scope; NS-05) |
| SD6a | Give `frame` one optional trailing body-prefix argument whose default is today's two spaces; the advisor passes the painted `▌ `. Do not build advisor rows outside `frame` | `frame` already owns margin, inner width, the narrow cut, and the `›` pin (`:222-259`) | The smallest interface change; rebuilding rows outside `frame` would duplicate its margin, cut, and pin logic | Recommendation |
| SD7 | The advisor head fits itself: it is computed for the card width (pinned: width − 2, as `ResultCard` does at `child-result-card.ts:326`), right-aligns the elapsed time, and applies D20. Amended by D21: the advisor computes one hint per render and passes it to `frame`; wide, it lays the head out at the width minus the hint and two spaces only when the uncut head fits there, so `spread` puts the hint right after the elapsed time; otherwise the head takes the full width and `frame` passes the hint to the body as unplaced. Either way `frame`'s own head cut does nothing. `frame` gains no ellipsis parameter | `frame` places a fitting hint with `spread`, otherwise cuts with `...` wide and passes the hint to its body callback as unplaced (`child-result-card.ts:222-259`); `pinRight` keeps the `›` and cuts the left with `…` (`extensions/visual-language.ts:206-213`) | D21 (hint after the elapsed time or on its own row, never cutting a head that fits), D20 (own cut order and `…`, no `frame` parameter) | **Mandatory** (D20, D21; originally D16) |
| SD7a | Remove the paths the new head makes obsolete: `middle` and `minModel` (`extensions/advisor-card.ts:45`, `:64-70`), the model in `head()` (`:152-163`), the narrow model row in `content()` (`:183-191`), and the `◇` branch of `glyph()` (`:43`) | Those paths only place the model in the collapsed card or produce `◇` | D2, D6, D17 leave them without a caller or a reachable branch; keeping them would leave dead code | **Mandatory** (D2, D6, D17) |
| SD7b | Cut a state word that ends in `…` by cutting the word without its own `…` and appending one | `consulting…` (`extensions/advisor-card.ts:125`) | Meets "never a second `…`" with the same cut as the short verdict | Recommendation |
| SD8 | The card chooses its own hints (amended by D21): wide, `(<key> to expand)` on an expandable collapsed done card, after the elapsed time or on its own row (SD7); narrow, the `›` through `frame`'s pinned hint on an expandable collapsed card; no `… N more lines` row and no tail. Originally (D16, D19): the wide hint on the `… N more lines` row and the narrow tail, N from body lines only | `expandHint` reads Pi's binding (`child-result-card.ts:200-208`); `frame` passes an unplaced hint to the body (`child-result-card.ts:226`, `:252`) | D21 replaces D16's placement and the D19 tail | **Mandatory** (D21; originally D16, D19) |
| SD9 | `expandable()` holds for a finished card with a model, or a done card with a body to reveal; `hint()` follows it. The metadata row renders first when an expandable finished card is expanded; a running card renders nothing extra | `expandable()` is done-only today (`extensions/advisor-card.ts:167-179`); a tool row with a result is clickable (`extensions/chrome-groups.ts:227`); Pi 1.8.0 toggles `expanded` on any left click once a result exists (`dist/modes/interactive/components/tool-execution.js:116-122`); refused results carry the model (`extensions/advisor.ts:304-307`) | D11; Pi needs no change | **Mandatory** (D11) |
| SD10 | Remove `◇` from the head-label strip and from `pointAt` | `extensions/chrome-groups.ts:240`, `:617` | D17: nothing produces `◇` | **Mandatory** (D17) |
| SD11 | `plain()` builds its own head that reproduces today's plain text; it no longer derives from `head()`. A collapsed done card is that head alone (D21) | `plain()` calls `this.head(Number.POSITIVE_INFINITY, false)` (`extensions/advisor-card.ts:238-239`), which will hold the verdict and no model | D14 keeps today's content, model included; D21 drops the collapsed done card's answer | **Mandatory** (D14, D21; critique R2-4) |
| SD12 | Put new tests where files stay within the review's size rule: frame-prefix byte-identity tests outside `test/child-result-card.test.mjs` (1062 lines, so it may not grow); parser and truncation tables in a new `test/advisor-verdict-card.test.mjs` when `test/advisor-card.test.mjs` (613 lines) would pass 900 | File lengths at `0efcb8e`; "Files stay small" (`.agents/skills/code-review/references/standards.md:14`) | Keeps the Standards review green | Recommendation |
| SD13 | Add a parsed-verdict scenario to the advisor's wide golden entries | The golden's `done` scenarios use an answer with no verdict line (`test/advisor-card.test.mjs:29-33`, `:527-534`), so regenerating them pins only the fallback head | Without it, no golden covers the verdict head's bytes | Recommendation |

## Shared-capability invariants

For implementation and ticket slicing. A ticket that touches a capability keeps its invariant; no ticket leaves an intermediate state that violates one.

| Capability | Invariant |
|---|---|
| Child-result card family (`frame`, `paintCard`) | Subagent, question, and Parent cards render byte-identically (`test/child-result-card.test.mjs:992`; `result` entries of `test/fixtures/wide-cards.json`). `frame` gains no ellipsis parameter. The advisor's head and bar are an authorized divergence (G8, G9; critique I2). |
| Parent tool result | The text, `details`, failure kinds, and failure texts the parent receives are unchanged for the same model answer. |
| Model visibility | The model and thinking level never leave the collapsed head before the expanded metadata row exists; once they leave, every finished card with a model can show them. |
| Theme tokens | Only existing tokens; glyph, short verdict, and bar share one color per card. |
| Narrow glyph lane (NS-05) and rails | The bar takes the two-column lane; body text stays at today's column. Thinking (`┃`), open tool (`┃`), and code (`▎`) rails are unchanged. |
| Transcript cursor (`pointAt`) | `◆` and `◈` heads are marked as today; `+`/`−` only on run lines; no `◇`. |
| Work runs | The advisor stays a breaker by tool name; `toolKind` unchanged; no other transcript row changes bytes. |
| Pi expansion | No change to Pi or to the `app.tools.expand` binding; click, Enter, and the expand key reach the card as today. |
| Wide goldens | Only the `advisor` entries of `test/fixtures/wide-cards.json` and the `transcript` entry of `test/fixtures/wide-render.json` are regenerated, from the implementation; `result`, `backstop`, `budget`, `status`, `header`, `stamp`, and `markdown` stay byte-identical. |

## Testing decisions

Tests assert observable output at the highest useful existing seams. Card tests host `advisorRenderers.renderResult` in Pi's `ToolExecutionComponent`, as `test/advisor-card.test.mjs` does today. Consultation tests run a real parent through `test/support/advisor-consult.mjs` and record request bodies. Transcript tests drive the chat container through `patchChat`. Tests follow `node --test test/*.test.mjs` and the helpers in `test/support/README.md`; rendering tests strip terminal sequences and measure with `visibleWidth`.

### Tests that change

- `test/advisor-card.test.mjs`: almost every head assertion uses `◇` and the model.
  - `:102` running: `◆ Advisor · consulting…`, no model, no body rows.
  - `:132` done preview: collapsed, the tone head alone with the hint after the elapsed time, no body rows and no bar (D21); expansion shows the metadata row first, then the body under the bar.
  - `:168` short advice: collapsed to its head like any done card (D21), expandable to the metadata row and the whole body.
  - `:202` failed, `:250` stopped and refused: state word in the slot, text under the bar, metadata only when expanded.
  - `:292` model shortening in the head: replaced by the D20 truncation table.
  - `:341` every line fits and hostile input: extended to hostile short verdicts.
  - `:377`, `:396`, `:421`, `:441` narrow: the new head, no model row, the `›` rule, and no tail (D21). `:396` inverts: a finished card with a model now shows `›`.
  - `:457` narrow `cancelled`: the word and its tone stay; the head literal becomes `◆ Advisor · cancelled  3.0s`, the model row goes, and the text sits under the bar.
  - `:488` glyph per width: `◆` at every width in its color.
  - `:527` wide golden: the `advisor` entries of `test/fixtures/wide-cards.json` (`running`, `collapsed`, `expanded`, `short`, `failed`), read through `test/support/wide-cards.mjs`, are regenerated from the implementation (see SD13).
  - `:551` width crossing: the intent stays; the goldens it reads are regenerated and its narrow body rows start with the bar.
  - `:566` plain fallback: its unseated plain assertions keep their bytes, except a collapsed done card, which is the head text alone (D21), and its title loses the `◇` wording; the re-seated rich head at `:604` becomes `◆ Advisor · failed  3.0s` without the model.
- `test/chrome-groups-interaction.test.mjs:167`: the cursor and hover marker on an advisor `◆` head.
- `test/chrome-groups-layout.test.mjs`: `advisorRow` (`:338`) feeds the wide transcript (`wideTranscript`, `:386-405`). The golden at `:428-431` compares against the `transcript` entry of `test/fixtures/wide-render.json`, which is regenerated for its advisor row; its default text `"Sound."` renders the fallback head. `:775` narrow lane test: the head literal at `:783` becomes the fallback head with the right-aligned elapsed time and `›`, and the model row at `:784` is gone.
- `test/chrome-groups.test.mjs:324`: asserts only that `Advisor` renders and that `toolKind('advisor')` is `tool`. Re-run, not rewritten.
- `test/advisor.test.mjs:490-495`: instruction assertions gain the verdict-line requirement.

Not changed: `test/child-result-card.test.mjs`, including the byte-identity golden at `:992`, which must pass unmodified.

### New tests

- Parser table through the card: every accepted and fallback case under [Verdict line parsing](#verdict-line-parsing-d7-d10), asserting the head slot, the color, and that the verdict line is absent from the body (accepted) or that the whole answer is the body (fallback).
- Tone: each tone paints glyph, short verdict, and bar with `success`, `warning`, or `error`; the fallback with `accent`; running, failed, stopped, and refused bars in the glyph's color at both widths.
- Verdict-only answer: a done card with no body rows collapsed, expandable to the metadata row alone; narrow `›` without a tail.
- Expansion matrix: done, failed, stopped, refused with and without a model; running never expands; the metadata row first and only when expanded.
- Hint (D21): wide hint after the elapsed time on a collapsed expandable head, or on its own row when it does not fit; none on an expanded card.
- Spacing (D22): one blank row before and after the advisor between closed work runs, and between two consecutive advisor cards.
- Truncation table at wide and narrow widths: fits; short verdict cut; short verdict dropped with its ` · `; `consulting…` cut with one `…`; the right-hand cut; the pinned `›` kept; never two truncation `…`.
- Frame prefix: a card built with the default prefix renders byte-identically to today (outside `test/child-result-card.test.mjs`).
- Consultation: the advisor request's system prompt requires the verdict line; the parent's tool result equals the advisor's whole answer, verdict line included; the parent's request lists the advisor tool with a description that calls the verdict line advice, not a Specialist Verdict.
- Gate: `npm run check` on each implementation head.

## Supersessions

On implementation, the specification lines below are edited in the change that implements the behavior they describe. Rows marked "brief" were accepted by the developer with the brief (2026-12-04); rows marked "synthesis" are editorial consequences of accepted decisions that the brief did not list.

| Source | Replaced text | Replacement | Basis |
|---|---|---|---|
| `docs/specs/advisor.md:26` (user story 7) | card "with its model" | card with its Advisor verdict; the model shows when expanded | brief |
| `docs/specs/advisor.md:112` (SD7) | "the model always shows" | scoped: `details` still carry the model; the rich card shows it only when expanded, in finished states | brief |
| `docs/specs/advisor.md:133` (card header) | `◇ Advisor[ <state word>]  <elapsed> · <model> (<thinking>)`, hint at the right | the head, colors, and truncation of this specification | brief |
| `docs/specs/advisor.md:134` (preview) | preview and hint rules | the body, bar, hint, and expansion rules here; the expand gestures stay | brief |
| `docs/specs/advisor.md:137`, `:182` (`pointAt`) | `pointAt` recognizes or gains `◇` | `pointAt` recognizes `◆◈`; `◇` removed (D17) | brief |
| `docs/specs/advisor.md:169` (card seam) | cases "running header with model", cursor on a `◇` head | the cases under [Testing decisions](#testing-decisions) | brief |
| `docs/specs/advisor.md:252` (D10 row) | "`pointAt` change for `◇`" | superseded by D17 | brief |
| `docs/specs/advisor.md:274` (SD9 row) | "plain fallback strips `◇`" | the plain fallback strips `◆` and keeps today's text (D14), except a collapsed done card, which is its head text alone (D21) | brief; D21 |
| `docs/specs/narrow-screens.md:69` (NS-20) | short head `Advisor 12s ›`, model on its own dim line | the D6 head; the `›` affordance and the `◆` glyph stay; the `+N lines · tap or ctrl+o` tail is removed (D21) | brief; D21 |
| `docs/specs/narrow-screens.md:152` (S4 exit item 6) | "the Advisor card shows `Advisor 12s ›`, the model on its own dim line" | the Advisor card shows the D6 head with `›` and no tail (D21); no model row while collapsed | brief; D21 |
| `docs/specs/narrow-screens.md:24`, `:148`, `:238` | wide layout "byte-identical to today" | except the advisor card, including the `…` in its head (child cards keep `...`) | brief |
| `docs/specs/transcript-work-runs.md:107`, `:121` (falsifier 2), `:154` (SD10), `:169` (breaker cards row) | advisor card "as today" / unchanged | scoped to the #434 delivery; the advisor card follows this specification (F-A) | brief |
| `docs/specs/advisor.md:91-101` (fixed instructions) | no verdict line | adds the verdict-line requirement | synthesis (D4, A1; the brief amends `docs/features/advisor.md` D6) |
| `docs/specs/advisor.md:139` (SD10) | — | annotate: the advisor head and bar diverge from the family by decision; child cards stay byte-identical | synthesis (critique I2) |
| `docs/specs/narrow-screens.md:161` (S4 glyph-width list) | `◐ ▸ ▎ − – ✗ ✓ ○ ⠋` | adds `▌` | synthesis (brief Dependencies assigns it to `to-spec`; critique W7) |
| `docs/specs/transcript-work-runs.md:58` (D15), `:114`, `:132` (falsifier 13), `:150` (SD7), `:167` (cursor invariant), `:205` (cursor test) | `◆◇◈` unchanged or marked as today | `◆◈`; `◇` removed by this specification (D17) | synthesis (D17) |
| `docs/specs/transcript-work-runs.md:192` (test `:544`, advisor `◇` pointer), `:229` (advisor `◇` pointer not superseded), `:273` (dependency "`◇` pointer, unchanged") | the advisor card and its `◇` pointer unchanged | scoped to the #434 delivery; the advisor card and its `◆` pointer follow this specification | synthesis (D17, brief scoping) |

Stale in feature briefs (history, not specifications; no edit required): `docs/features/advisor.md:30` (scenario 9) and `:54` (D10), replaced by D2 and D6; `:49` (D6), amended by D4; `docs/features/narrow-screens.md:91`, `:168` (D-open-1), superseded for the advisor card only. `docs/features/narrow-screens.md:99`, `:148` also describe NS-20's short head.

### Not superseded

- `docs/specs/advisor.md:220` (R5): global `ctrl+o` expands every tool row; it now also reveals every finished card's metadata row.
- `docs/specs/advisor.md` SD8 failure kinds and texts (D8 is a clarification), SD9 plain fallback (D14; a collapsed done card is head-only, D21), SD10 child cards byte-identical.
- `docs/specs/narrow-screens.md:178` (item 10, `cancelled`) (D13).

## Out of scope

- Any gating on the Advisor verdict: `stop` blocks nothing; the parent decides (D9).
- Notices inside work runs and global shortcuts (F-B: G1, G5, G7, G10).
- Child-session (Subagent and Parent) cards, which render byte-identically.
- Advisor invocation, model selection, failures and their texts (`docs/specs/advisor.md` SD8), and the capability seat (ADR 0030).
- A collapse hint on expanded cards (D21: an expanded card shows no hint), a parser length limit on the short verdict (D7), and a language rule in the instructions (A1). The instructions' exact wording is the implementer's (`docs/specs/advisor.md:93`).

## Prototype decisions

- Commit `d47cfe24e04fda5ed71a5c7437590d8512e3290c`, [working log](https://github.com/felipe3dfx/pi-workflow/blob/d47cfe24e04fda5ed71a5c7437590d8512e3290c/prototype/transcript-grouping/README.md) (G6, G8, G9, and "Advisor card" points 1–8, `README.md:107-122`) and [approved transcript grouping v2](https://github.com/felipe3dfx/pi-workflow/blob/d47cfe24e04fda5ed71a5c7437590d8512e3290c/prototype/transcript-grouping/approved-transcript-grouping-v2.md) ("Deferred" F-A only). Disposition `reference-only`: evidence, not an implementation base.
- The prototype rendered the verdict head, tone, and bar at wide widths. It did not mock the fallback, the verdict-only card, or the narrow head with a verdict.
- Prototype points replaced by decisions: point 1's 60-character limit (D7), point 6's hint on the last bar row (D16, then D21), point 7's 8-column elapsed rule (D15, then D18, then D20).

## Approved deviations

- From prototype point 1: the parser reads the first non-empty line and imposes no 60-character limit (D7).
- From prototype points 6 and 7: hint placement (D16, then D21) and head truncation (D20).
- From today's card: the wide expand hint follows the elapsed time on the head row, or takes its own row, instead of sitting at the head's right; a collapsed done card shows no preview (D21; D16 superseded).
- From the child-result card family: the advisor's head layout, tone glyph, and bar (G8, G9; critique I2).
- From the narrow-screens wide byte-identity: the advisor card only, including the `…` in its head (Supersessions).

## Risks, accepted risks and gaps

- The Advisor verdict depends on non-deterministic model output. Mitigation: the tolerant parser (D7) and the fallback (D10), each with its own tests.
- Changing `frame` for the bar can drift child cards. Mitigation: the byte-identity golden (`test/child-result-card.test.mjs:992`) passes unmodified and a default-prefix test.
- The parent model may read the `Verdict:` line as binding. Mitigation: the tool description (SD2) and the glossary entry (D5).
- Accepted trade-off (critique N14, narrowed by D21): at wide widths a failed, stopped, or refused card with a model is expandable (D11) but shows no hint; the head stays the click and Enter target. D21 gives every expandable collapsed done card the hint.
- R5 now covers every finished card: global `ctrl+o` reveals every metadata row.
- `▌` (U+258C) has ambiguous East Asian width. It joins the S4 device check (`docs/specs/narrow-screens.md:161`); until the owner confirms it renders one column on the target terminal, the risk is the same as for `▎` and `┃`.
- Gap: no Domain Authority Handoff (admissible; D5 routed the term to `domain-modeling`).
- Gap: the fallback, the verdict-only card, and the narrow head with a verdict were never mocked.
- Gap: D7 does not pin every emphasis position or the spacing around the separator; the required cases above bound the parser, and other variants may fall back.

## Dependencies and native relationships

- Parent: #435. Related: #431 (work runs core), delivered in #434; the advisor stays a breaker by tool name (`docs/specs/transcript-work-runs.md` SD2).
- `GLOSSARY.md` `### Advisor verdict` (D5), added with this package.
- Owner device check: `▌` in the S4 glyph-width list (`docs/specs/narrow-screens.md:161`).
- Pi `@earendil-works/pi-coding-agent` 1.8.0 (devDependency; peer range `>=1.6.0`; historical: [ADR 0035](../adr/0035-pi-1-10-0-is-the-single-pi-floor.md) raises the peer range to `>=1.10.0`, and [ADR 0038](../adr/0038-pi-1-11-0-is-the-single-pi-floor.md) to `>=1.11.0`): tool-row click toggling and `context.expanded`, unchanged.
- `docs/specs/advisor.md` (SD7, SD8, SD9, SD10) and `docs/specs/narrow-screens.md` (NS-05, NS-20, NS-21 pinned `›`).
- No new package dependency.

## Delivery slices (input for `to-tickets`)

Three independently verifiable vertical slices. Each ends with `npm run check` passing on its head and edits the supersession lines for the behavior it ships.

1. **Advisor verdict output contract** (SD1, SD2, SD3). The instructions require the verdict line; the tool description marks it as advice; the parent's result is unchanged. The card is untouched, so the verdict line shows as the first body row of today's card. Acceptance: the consultation tests listed above; no golden changes. Supersessions: `docs/specs/advisor.md:91-101`.
2. **Verdict-first head** (SD4–SD5a, SD7–SD11, SD13). The parser, the head and its tone, `◆` at every width with `◇` removed, the metadata row only when expanded, D11 expansion, hint placement, D20 truncation, the narrow head and tail, and `plain()` with its own head. The model leaves the head in the same slice that adds the expanded metadata row. Acceptance: the parser, tone, expansion, hint, and truncation tests; the changed tests above; regenerated `advisor` entries in `wide-cards.json` and the `transcript` entry in `wide-render.json`. Supersessions: the `advisor.md` rows (except `:91-101`), the `narrow-screens.md` rows (except `:161`), and the `transcript-work-runs.md` rows.
3. **Tone bar** (SD6, SD6a). The `▌` bar on every body row in the glyph's color, through `frame`'s body prefix. Acceptance: the bar tests, the default-prefix byte-identity test, `test/child-result-card.test.mjs:992` unmodified; the same two golden entries regenerated again. Supersessions: `docs/specs/narrow-screens.md:161`.

Slice 1 is independent. Slices 2 and 3 touch the same files and goldens; implement 2 before 3. Slice 3 alone (bar in today's glyph colors) would also be valid, but the order avoids regenerating goldens for a transient state.

## Source evidence

Inspected in the worktree of branch `435` at `0efcb8e` (v5.3.0): `extensions/advisor-card.ts`, `extensions/advisor.ts`, `extensions/child-result-card.ts`, `extensions/child-projection.ts`, `extensions/chrome-groups.ts`, `extensions/visual-language.ts`, `themes/pi-workflow.json`, `test/advisor-card.test.mjs`, `test/advisor.test.mjs`, `test/chrome-groups.test.mjs`, `test/chrome-groups-interaction.test.mjs`, `test/chrome-groups-layout.test.mjs`, `test/child-result-card.test.mjs`, `test/support/wide-cards.mjs`, `test/fixtures/wide-cards.json`, `test/fixtures/wide-render.json`, `GLOSSARY.md`, ADR 0006, ADR 0009, `.agents/skills/code-review/references/standards.md`, and the cited specification lines. Pi 1.8.0's `tool-execution.js` was read from the main checkout's `node_modules`. Every cited line number was checked against that head. No runtime or implementation validation is claimed here.

## Feature-critic report

[`docs/features/advisor-verdict-card-review.md`](../features/advisor-verdict-card-review.md): four runs, three lenses each, final verdict READY (handoff `advisor-verdict-card/feature-review-4`). Every finding is disposed by the developer: blockers B1–B3 and N11 corrected; warnings W1–W7, RW1, RW2, and N17 corrected; informative findings accepted, rejected (S5, N16), or withdrawn (S7, I3, N13). No undisposed warning remains. The consolidated specification review is [`advisor-verdict-card-review.md`](advisor-verdict-card-review.md).
