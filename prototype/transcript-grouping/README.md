# Prototype: transcript grouping

> **"v1" in this README** means the feature's first release (the core). It is distinct from the contract file versions (`approved-transcript-grouping-v1.md`, `-v2.md`): the current contract file is v2 and it specifies v1 of the feature.

> **Approved contract:** [`approved-transcript-grouping-v2.md`](approved-transcript-grouping-v2.md) is the single current contract (the core), without history. Disposition: reference-only (user-confirmed). This README is the working log; where they differ, the approved contract wins. The v1 contract file was never committed and is replaced by the v2 file.
>
> **Terms (C8, user decision 2026-12-03):** the folded sequence is a **work run** (Spanish UI copy: "tramo de trabajo") and its `+ …`/`− …` line is a **run line** ("línea de tramo"). "Group" is not the term for this concept: `GLOSSARY.md` Group (`:181`) means the children of one `codemode` call, and Run state (`:107`) is a child's state. Code identifiers such as `chrome-groups.ts`, `expandedGroups`, and `groupLabel` keep their names and implement work runs. The proposed glossary entries are in the contract's "Glossary handoff"; `domain-modeling` registers them during `to-spec`.
>
> **Scope (user decision 2026-12-03):** v1 implements the core only: work runs between breakers fold into one run line, and member rows of open work runs are cursor stops. Child result cards, runtime notice cards, the advisor card, `ctrl+o`, and `ctrl+t` keep today's behavior. G1, G5, G7, G8, G9, and G10 are deferred to the follow-up features F-A (advisor card with verdict) and F-B (notices inside the work run and global shortcuts).
>
> Checks: `prototype/transcript-grouping/checks/static.sh [index.html] [out dir]` (tag balance, `node --check` on inline scripts, headless `--dump-dom` presets) and `node prototype/transcript-grouping/checks/interact.mjs [index.html|URL] [port]` (every checklist state plus the v2 core assertions).

Static, interactive HTML prototype. Open `index.html` directly in a browser; there is no build step and no network asset.

## Question

Does folding every work run of tool calls and thinking between two breakers (assistant text, user input, cards, notices, and the other breakers listed in contract point 1) into one line reduce transcript noise while keeping progress, failures, and details reachable?

Guiding rule (user-confirmed): **inside = the agent's work; outside = what the user says, what needs the user's action, and what changes course.**

## Success criterion

The same simulated session renders, side by side or by toggle, as:

- **A**: current pi-workflow behavior.
- **B**: proposed behavior (v2 core).

B shows one run line per work run, and every state below can be observed by interacting with the page. The left panel ticks each B state when it is rendered:

| State (`data-obs`) | How to observe it |
| --- | --- |
| Collapsed run line per work run (`collapsed`) | Initial B render |
| Thought-only work run as `+ 1 thought` (`thoughtOnly`) | Initial B render, first work run |
| Two consecutive thinking blocks in one message count as one thought (`thoughtBlocks`, C7) | Initial B render, `+ 3 thoughts, 10 commands` holds four thinking blocks (`data-blocks="4"`) |
| Failure shown in the run line, work run stays closed (`failed`) | Turn 1 work run, `· 1 failed` |
| Work run expanded into today's rows, glyph `−` (`expanded`) | Click a `+` line |
| Row detail inside an open work run (`detail`) | Click a `◆` row inside an open work run |
| Running work run stays closed with `· ⠋ <active row label>`, e.g. `· ⠋ Run npm run check` (`running`, C10) | "Simular ejecución" button, or `?at=4` to `?at=9` |
| Child result as today's card, a breaker (`childCard`) | `◆ Subagent worker a1b2 done  1m 12s` |
| Child question card outside, as today (`childQuestion`) | `◆ Subagent worker a1b2 asks · question 1` |
| Work run across several assistant messages renders one run line (`multiMessage`) | Initial B render, `+ 3 thoughts, 10 commands` (three tagged messages) |
| Turn ending on a tool with no final text, closed by the next user message (`toolEnd`) | Initial B render, `+ 1 command` before `Actualiza también la spec…` |
| Advisor as today's card, a breaker, not counted (`advisor`) | The three `◇ Advisor  Ns · claude-opus-5-5 (high)` cards |
| Operator question outside, as today (`askUser`) | `◆ Asked …` / `↳ No, déjalas como están` |
| User `!command` outside, as today (`userBash`) | `$ git log --oneline -3` block |
| Runtime notices as today's cards, breakers (`noticeCard`) | `◆ Exploration budget · 14 lookups · 182 KB → …` and `◆ Context 142k / 160k …` split the edit work run into `+ 2 edits, 1 command`, `+ 1 command, 1 tool`, `+ 1 thought` |
| Native Pi notices outside (`piNotice`) | `[compaction]`, `◆ Operation aborted` |
| Keyboard cursor moves through heads (`keyCursor`) | `↓`/`j` and `↑`/`k` in the page body |
| The cursor marks a `+`/`−` head with `▸` (`pointer`, C2) | Move the cursor onto any run line |
| Keyboard reaches member rows and toggles detail (`keyDetail`) | Enter on a `+` line, `j` into its rows, Enter on a row |
| Native `ctrl+o`/`ctrl+t` never toggle a work run (`nativeKeys`) | `ctrl+o` or the "ctrl+o nativo" button: run lines stay `+`, today's cards expand; open a work run to see its rows expanded |
| Run line cut at 60 columns with a single `…`, keeping the glyph and ` · N failed` (`truncated`, C10) | "60 columnas" toggle, or `?narrow=1` |
| Rejected comparison: edits outside with diff (`editsOutside`) | "Fuera, con diff (solo comparación)" toggle |

The page also has a legend table ("Dónde queda cada elemento en B") listing every element type, today's rendering, whether B puts it inside or outside the work run, and its counting noun.

URL presets for screenshots: `?mode=a|b|both`, `&edits=outside`, `&narrow=1`, `&open=all` (every B work run open one level; row details and cards as they are), `&at=N` (applies the first N live-run steps synchronously and stops).

Each pane header reports visible lines and the number of compact rows (tool rows, thought headers, run lines, closed child result cards, closed advisor cards, and `Asked` rows, which today are compact tool rows). With the default session, measured with headless Chromium `--dump-dom` (`checks/static.sh`, 2026-12-03):

| Render | Lines (100 cols) | Compact rows | Lines (60 cols) |
| --- | --- | --- | --- |
| A (`?mode=a`) | 116 | 38 | 129 |
| B, closed (`?mode=b`) | 94 | 16 | 107 |
| B with every work run open one level (`?mode=b&open=all`) | 136 | 58 | 149 |

B removes 22 of A's 116 lines (19%) at 100 columns and 22 of 129 (17%) at 60 columns (`?mode=both&narrow=1`). The previous iteration (with G1 notice lines and G8 advisor cards) measured B 88 / 98; the v2 core gives back 6 lines at 100 columns and 9 at 60 because the runtime notices render as today's cards and split their work run into three run lines. The mock now also carries two thinking blocks in one message (C7), which changes no closed line count. The C10 truncation and running-suffix change also leaves every count unchanged (re-measured 2026-12-03).

## Mock inventory

All data is embedded mock in `index.html`. No session file, Pi runtime, or extension module is loaded.

- `baseSession()`: one session that contains at least one of each element type: user messages; assistant text; a thought-only work run; bash ok and failed; read; grep and find; ls; edit and write (with diffs); an MCP call (`mcp__linear__get_issue`); codemode; `web_search`; `mem_search`; `todo` (write and update); a `spawn_child` launch; a child question card (`asks · question 1`); a child result card; three `advisor` consultations (before the agent rewrites the test, before the edit, and after the gate); an `ask_user_choice` call with the operator's answer; a user `!git log --oneline -3`; the `Exploration budget` and `Context` runtime notices, placed with tool calls before, between, and after them so B shows them breaking the run; a Pi compaction summary; a turn that ends on a tool (`git status --short`) with no final text, closed by the next user message; an aborted turn (`Operation aborted`); an assistant text block with `# Questions`; and ten gate commands interleaved with thoughts across three assistant messages tagged with `msg` by `inMessage()` (B ignores message boundaries). The first of those thoughts holds two consecutive thinking blocks of one message (C7).
- `liveSteps`: a timed live work run (thinking, then bash, read, grep, a failing `npm run check`, thinking, then two more commands and a closing text block).
- Item shapes: `user`, `text` (minimal markdown), `thought` (`secs`, `running`, `title`, `body`, `blocks`: one thinking run, whose consecutive blocks are joined in `body` and counted in `blocks`), `tool` (`name`, `args`, `status: ok|fail|running`, `out` or `diff`; `advisor` and `ask_user_*` are tools with their own card; an `advisor` item also carries `secs`, `model`, and `thinking`), `card` (child result), `qcard` (child question), `notice` (runtime notice), `ubash` (user `!command`), `compaction`, and `pinotice` (aborted or error notice).

Mode A ports these rules verbatim from the extensions: `words`, `folding`, `toolKind`, `step`, `participates`, `spans`, and `groupLabel` (today's `◈` groups) from `extensions/chrome-groups.ts`; `toolLabel`, `verbs`, `pathTools`, and the `◆` row coloring from `extensions/compact-tools.ts`; and the `Thought for Ns` / `Thinking… · title` header from `ThinkingHeader` in `extensions/chrome-messages.ts`. Gaps follow the same rule as `renderChat`: no blank line between two compact rows. As in `rowOf`, every tool execution (advisor and `ask_user_*` included) is a `tool` segment, only child result cards are `card` segments (question cards are not marked), and everything else is a `block` breaker.

Fidelity of the other mocked renderers:

- **Advisor, A** (`extensions/advisor-card.ts`): wide head `◇ Advisor  <elapsed> · <model> (<thinking>)`, the expand hint placed with `spread` only when the card is expandable (more than four lines), three preview lines, and `… N more lines`. A renders only the answer body, because today's prompt asks for no verdict line. Ported for the wide layout only; the narrow variant (`◆` glyph, pinned `›`, `+N lines · tap`) is not mocked.
- **Advisor, B**: today's card, the same renderer as A, rendered as a breaker. The G8 card is deferred to F-A. The elapsed time (`9s`, `14s`, `11s`) and model are mock values per consultation.
- **Operator question** (`extensions/ask-user-panel.ts` `renderResult`): `◆ Asked <question>` and `↳ <answer>`, indented two columns when wide. The interactive panel itself is a separate overlay and is not mocked; only its transcript row is.
- **Child cards** (`extensions/child-result-card.ts`): result head `◆ Subagent <role> <id> <verdict>  <elapsed>`; question head `◆ Subagent <role> <id> asks · question N` in `warning` with its body always shown. `spawn_child` has no custom call renderer (`extensions/child-sessions.ts`), so its launch is today's generic compact row. B renders the same result card as A, as a breaker; consecutive result cards would not fold in B (the mock has one).
- **Runtime notices** (`extensions/runtime-notice-card.ts`, `exploration-budget-card.ts`, `context-backstop-card.ts`): in A, wide is one line (title, metric, action, status, hint when it fits); narrow is the head with `›` plus `→ action` and the status below. B renders the same card as A, as a breaker. The G1 one-liner is deferred to F-B.
- **Generic tools** (`web_search`, `mem_search`, `todo`): `compact-tools.ts` fallback, `titleCase(name)` plus the first string argument. `codemode` renders through a port of `scriptRenderers`: `Run script` plus `scriptDetail` (call names and count, or the first code line), not `toolLabel`.
- **User `!command`** (Pi `BashExecutionComponent`): approximated from the Pi 1.8.0 bundle: `bashMode` borders, bold `$ command`, muted output. `extensions/user-bash-turn.ts` only adds a hidden message that triggers the agent's reaction turn; it does not change the rendering.
- **Native Pi notices**: approximated from the Pi 1.8.0 bundle and `extensions/chrome-messages.ts`, not verified against a running Pi. Compaction (`CompactionSummaryMessageComponent`): `[compaction]` label, blank line, `Compacted from N tokens (ctrl+o to expand)` on the custom-message background. Aborted or error turns: the `chrome-messages.ts` `notice` with an `error` `◆` and muted `Operation aborted` / `Error: <message>`; only the aborted form is in the session. Model and thinking-level changes were not found to render in the chat (Pi reports them through status/notify), so they are not mocked.

**Replacement boundary:** see the contract's implementation boundary: `extensions/chrome-groups.ts` (`step`, `spans`, `groupLabel`, `renderChat`, `pointAt`, `words`, `toolKind`; the identifiers keep their names and implement work runs) and `extensions/chrome-messages.ts` (`markThought`, `ThinkingHeader`). `segments`, the compact tool rows, the thinking header, and the cards are reused unchanged as the content of an expanded work run.

Simplifications that do not affect the question: the hover pointer `▸` is not drawn; the transcript cursor is a page-level emulation (`↓`/`j` and `↑`/`k` move it through every clickable head of the active pane in order, Enter toggles the head under it, and clicking a head moves the cursor there); in pane B only, the cursor swaps the head's first glyph for `▸` as `pointAt` does (`◆◇◈`, plus `+`/`−` on run lines, C2); Pi's native `ctrl+o` (every tool row and card to one expanded state) and `ctrl+t` (every thought) are simulated for pane B only (A does not emulate Pi's native global toggles), and because browsers may reserve `ctrl+t` for a new tab, both have page buttons; and markdown is reduced to paragraphs, `# ` headings, numbered and dash lists, and inline code.

## Proposed contract for the run line (working log of the v2 core)

The approved wording, falsifiers, Supersedes, and Tests replaced are in the [v2 contract](approved-transcript-grouping-v2.md). Summary:

1. **Boundaries.** A work run is the maximal sequence of chat items between two breakers: assistant text blocks (including `# Questions`), user messages, child question and result cards, the advisor card, operator questions, the user's own `!command` turns, runtime notice cards (`Exploration budget`, `Context`), and native Pi notices (compaction summary, error, aborted turn). Model and thinking-level changes do not render in the chat and are not breakers (C11). Everything else (tool calls of any kind and thinking) belongs to the work run. A work run spans several assistant messages, and a turn that ends on a tool closes its work run at the next breaker. Every non-empty work run renders as exactly one run line; `maxVisible` does not apply.
2. **Format.** `+ <count> <noun>[, <count> <noun>]…`, nouns without verbs, first-appearance order (G3), `+ 1 thought` for a thought-only work run (G2). Nouns: `command`, `read`, `skill`, `search`, `list`, `edit`, `MCP call`, `tool search`, `subagent`, `script`, `tool`, `thought`; `web_search`, `web_fetch`, `mem_*`, `todo`, and every unlisted tool count as `tool`.
3. **Counting.** One per tool call with today's `toolKind`. One thought per thinking run: consecutive thinking blocks of one message are one `ThinkingHeader` and count once (C7). Breakers are never counted.
4. **Failure.** ` · N failed` in the `error` color; no auto-expand.
5. **Running** (C10 accepted; C16). The work run stays closed and its run line appends ` · <spinner> <label>` in cyan. `<label>` comes from one shared label function (`labelSegs` in `index.html`) that the member's compact row also uses: a tool row's own label without the glyph (`· ⠋ Run npm run check`; `codemode` reads `Run script` plus `scriptDetail`), and for a running thought only the header's bold label (`Thinking…`, or a custom `hiddenThinkingLabel`), without title, duration, or hint. The most recently started member is shown. No separate verb table. ` · N failed` comes before the running suffix (C17).
6. **Truncation** (C10 accepted; C16). One cut with a single `…` to the available width, over the whole run line; the running suffix takes the untruncated label, so a cut member row adds no second `…`. The `+`/`−` glyph and ` · N failed` are never cut. If the glyph, `…`, and the failed suffix cannot all fit, only the glyph and the failed suffix stay. No staged cut and no 20-column floor.
7. **Expansion.** Click or Enter toggles `+`/`−` (G4). Members render below, indented two columns, each toggling its own detail. Open state is keyed by the first member as (component, ordinal), so two work runs in one assistant message do not share it (C22). Member rows of an open work run are cursor stops, and the cursor marks a `+`/`−` head with `▸` (C2). Native `ctrl+o`/`ctrl+t` are unchanged and never open or close a work run; members of a closed work run stay hidden whatever their expanded state (D16, user-confirmed). The `(ctrl+t to expand)` hint goes only on the latest collapsed thought that is visible (C22). Risk C15 (native `ctrl+o` has no visible effect on rows inside closed work runs) is pending the user's disposition; see the contract's "Risks".
8. **Outside work runs.** Every breaker renders exactly as today.

## Advisor card (G8; deferred to F-A, user decision 2026-12-03)

Not part of v1: the prototype no longer renders this card, and B shows today's card. The text below is kept as starting input for F-A.

1. **Output contract.** The first line of every advisor answer is `Verdict: <tone> — <short verdict>`, where `<tone>` is exactly one of `proceed`, `conditions`, or `stop`, and `<short verdict>` is one sentence of at most 60 characters in the session's language. The card parses that line into the head and does not repeat it in the body; the rest of the answer is the body.
2. **Head.** `◆ Advisor · <short verdict>` on the left and the elapsed time right-aligned to the card width (at least two spaces of gap). The head carries nothing else: no model, no thinking level, no expand hint.
3. **Tone.** The glyph `◆` and the verdict text take the theme token of the tone (`themes/pi-workflow.json`): `proceed` → `success` (`ok`, `#9ece6a`), `conditions` → `warning` (`warn`, `#e0af68`), `stop` → `error` (`err`, `#f7768e`). `Advisor` stays bold `muted`, the ` · ` separator and the elapsed time stay `dim`. Because the verdict text itself names the outcome ("Procede…", "Detente…"), the tone is not carried by color alone.
4. **Tone bar.** Every row below the head (metadata, preview lines, `… N more lines`, and the full body when expanded) starts with `▌` in the same tone color as the head's glyph and verdict (`success`/`warning`/`error`, G9) followed by one space, in place of today's two-column body indent. The bar itself identifies the advisor against child cards (`◆ Subagent`, no bar) and notices; its color ties the whole card to the verdict.
5. **Expanded-only metadata.** Closed, the card shows the head, the first three body lines, and `… N more lines` when the body has more than four lines (as today). Expanded (click or Enter on the head, or `ctrl+o` per G7), the first bar row is `<model> (<thinking>)` in `dim` (today's `childModelLine` format), followed by the whole body. The model and thinking level appear nowhere else.
6. **Expand hint.** `(ctrl+o to expand)` / `(ctrl+o to collapse)` sits right-aligned on the last bar row when it fits there with two spaces; otherwise it is omitted and the head remains the click and Enter target. Because the metadata is always hidden while closed, every B advisor card is expandable, even when its body fits the preview.
7. **Narrow truncation.** The glyph and `Advisor · ` are never cut. When the head does not fit, the verdict is cut first, with `…`, keeping the elapsed time; the elapsed time is dropped only when keeping it would leave the verdict fewer than 8 columns. At 60 columns every mocked head keeps its elapsed time: `◆ Advisor · Procede con condiciones: cubre 11 filas y …  14s`.
8. **Fallback (not mocked).** An answer whose first line does not match the contract renders the head `◆ Advisor` in `accent` with the elapsed time, no verdict, and the whole answer as the body; with no tone, the `▌` bar takes the glyph's `accent` color (G9: bar color = head glyph color). Running, failed, refused, and stopped advisor states keep today's words (`consulting…`, `failed`, `refused`, `stopped`) in place of the verdict and are not shown in the mock.

Falsifiers: a B advisor head that shows a model or thinking level, or anything other than glyph, `Advisor`, separator, verdict, and elapsed time; a glyph or verdict whose color does not match its tone; a body row without the `▌` bar, or a bar whose color differs from the head's tone color; the verdict line repeated in the body; model or thinking level visible on a closed card; a narrow head that drops the elapsed time while the verdict still has 8 or more columns, or that cuts the glyph or `Advisor`.

**Implementation boundary.** The output contract belongs to the advisor system prompt (`instructions` in `extensions/advisor.ts`, which today asks only for concise Markdown); the description shown to the parent (`tool.description`) may mention the verdict line. The rendering belongs to `AdvisorCard` in `extensions/advisor-card.ts`: `head()` (verdict and tone instead of `elapsed · model (thinking)`, and the truncation rule), `paint()` (tone color instead of the phase color for `done`), `content()` (metadata row only when `expanded`, verdict line stripped from the body), `render()`/`frame` (the `▌` bar instead of the body indent, hint off the head), and `plain()`. The prototype does not change either file.

## Open questions

1. ~~**Edits.**~~ Decided: edits fold inside the work run (see Decisions).
2. ~~**Single-item work runs.**~~ Decided: always fold, including thought-only work runs (see Decisions).
3. ~~**Duration.**~~ Decided: no duration on the run line (see Decisions).
4. ~~**Failure placement.**~~ Decided: `· N failed` only, no command name (see Decisions).
5. ~~**Live work runs.**~~ Decided: a running work run stays closed and shows the active member's row label (C10) (see Decisions).
6. ~~**Keyboard cursor.**~~ Decided: member rows of an open work run are cursor stops (see Decisions). A `←`-closes-work-run binding is not adopted.
7. ~~**Child question cards.**~~ Decided: they stay outside the work run as today's card (see Decisions).
8. ~~**Advisor, operator questions, user `!command`, and native Pi notices.**~~ Decided: all stay outside the work run; the advisor keeps today's full card (G6, superseding the `↳ Advisor` one-liner). The G8 restyle is deferred to F-A.
9. ~~**Native Pi notice rendering.**~~ Closed: the user reports no issue with today's native notices; they stay outside and unchanged.
10. ~~**Counting nouns.**~~ Decided: `web_search`/`web_fetch`, `mem_*`, and `todo` count as `tool` (see Decisions).
11. ~~**`ctrl+o` beyond work runs.**~~ Decided (G7), then deferred to F-B (user decision 2026-12-03): in v1 `ctrl+o` keeps Pi's native behavior.
12. ~~**Runtime notice lines and `ctrl+o`.**~~ Decided (G10), then deferred to F-B with G1: in v1 runtime notices stay today's cards.
13. ~~**Native keys and closed work runs.**~~ Decided (D16, derived by the parent and confirmed by the user, 2026-12-03): native `ctrl+o`/`ctrl+t` never open or close a work run, and members of a closed work run stay hidden.
14. ~~**Pending critique items.**~~ Decided (user, 2026-12-03): C8 accepted (work run / run line; glossary registration through `domain-modeling` in `to-spec`) and C10 accepted (simple cut and the row's label).

## Decisions

- **Scope cut to the core** (user decision, this pi session, 2026-12-03): v1 implements work runs folded into one run line and member rows as cursor stops. Child result cards, runtime notices, `ctrl+o`/`ctrl+t`, and the advisor card stay as today (breakers where they are cards). G8, G9, and the advisor output contract move to F-A; G1, G5, G7, and G10 move to F-B.
- **Edits fold inside the work run** (user-confirmed). `edit`/`write` count as `edit` in the run line and their diff is reachable by expanding the work run and then the row. "Dentro del tramo" is the default; the "Fuera, con diff (solo comparación)" toggle stays only as evidence of the rejected option.
- **Every work run folds, including single-item and thought-only work runs** (user-confirmed), for uniformity: a lone thought renders as `+ 1 thought`, never as the native `Thought for Ns` header.
- **The run line carries no duration** (user-confirmed). Neither work-run wall time nor thought time appears while the work run is closed; per-item timing is reachable only by expanding.
- **A running work run stays closed** (user-confirmed): the run line shows `· ⠋ <active row label>` (C10) and is never auto-expanded or auto-collapsed, so the work run has one state and the transcript does not reflow; the operator may still expand it manually.
- **Member rows of an open work run are cursor stops** (user-confirmed): the transcript cursor (`transcriptCursor`) steps into an expanded work run's rows and Enter toggles each row's detail, so every detail is reachable without a mouse. No extra key binding is added.
- **Child question cards stay outside the work run** (user-confirmed): a child card that asks a question (`asks · question N`) is a breaker and renders as today's card, always visible, because it needs operator action.
- **Failures show only as `· N failed`** (user-confirmed), in the error color, even when N = 1. The failing item's name and output are reachable only by expanding.
- **Guiding rule** (user-confirmed): inside = the agent's work; outside = what the user says, what needs the user's action, and what changes course.
- *(Superseded by G6)* **The advisor renders outside the work run** (user-confirmed) as one line `↳ Advisor · <first line of advice>`, clickable to expand the full advice. Its tool call does not count inside `+ …`.
- **Operator questions stay outside the work run** (user-confirmed): `ask_user_choice` / `ask_user_question` (`extensions/ask-user-panel.ts`) render as today because they need operator action.
- **The user's own `!command` turns stay outside the work run** (user-confirmed), rendered as today's Pi `BashExecutionComponent` (`extensions/user-bash-turn.ts` only triggers the reaction turn).
- **Native Pi notices stay outside the work run** (user-confirmed): compaction summary, error, and aborted turn render as today. Model and thinking-level changes do not render in the chat (C11). Their exact current rendering was not verified against Pi internals; the mock approximates it (see Mock inventory and open question 9).
- **Frequent non-file tools count as `tool`** (user-confirmed): `web_search`, `web_fetch`, `mem_*`, and `todo` get no noun of their own, keeping the run line short.
- **Native Pi notices need no work** (user-confirmed): compaction, error, and aborted rows stay as today, outside the work run.
- **Native keys never open or close a work run** (D16; derived by the parent, confirmed by the user, this pi session, 2026-12-03): native `ctrl+o`/`ctrl+t` keep Pi's behavior, and members of a closed work run stay hidden.
- **Terms: work run and run line** (C8 accepted by the user, this pi session, 2026-12-03): "tramo de trabajo" and "línea de tramo" in Spanish UI copy; "group" is no longer the contract term. Glossary registration through `domain-modeling` in `to-spec`.
- **Simple truncation and the row's label** (C10 accepted by the user, this pi session, 2026-12-03): one `…` cut that never cuts the glyph or ` · N failed`; the running suffix reuses the active member's compact row label.

## Grill decisions (UX/UI review)

Recorded during the UX/UI grill (source: this pi session, 2026-12-03). G2, G3, G4, and G6 are in v1 (checklist states `thoughtOnly`, `collapsed`, `expanded`, `advisor`, `multiMessage`, `toolEnd`). G1, G5, G7, G8, G9, and G10 are deferred to F-A/F-B (user decision 2026-12-03); their checklist states and assertions were removed from the prototype.

- **G1. Passive notices do not break the work run** (user-confirmed; deferred to F-B, user decision 2026-12-03). Exploration budget and context backstop notices compact to one line (`◆ Exploration budget 78% · → explore child`) rendered directly under the run's run line, clickable to expand. Work after the notice continues the same run instead of opening a new `+ …` line. Reason: the multi-line notice cards were the largest remaining noise and fragmented a single stretch of work.
- **G2. Thought-only work runs keep `+ 1 thought`** (user-confirmed, reaffirming the earlier decision). Re-asked because half of B's work runs are thought-only; hiding them would save about 8 lines per session but remove the only click path to the reasoning.
- **G3. Categories keep first-appearance order** (user-confirmed). A fixed importance order (edits first, thoughts last) was proposed and declined; the line keeps mirroring the sequence of work, accepting that category positions vary between lines and that narrow truncation cuts whatever comes last.
- **G4. Run line glyph is `+` collapsed, `−` expanded** (user-confirmed). Matches the opencode reference and adds the missing open state; `▸/▾` and today's `◈` were declined. The diff-sign collision is accepted because the line is dimmed and never appears inside a diff.
- **G5. `ctrl+o` opens or closes every work run one level** (user-confirmed; deferred to F-B, user decision 2026-12-03): all work runs expand to today's compact rows; row details still open one by one. `ctrl+t` keeps its native thinking toggle, affects only thoughts inside open work runs, and never opens a work run. Reason: answers "what did it do" without producing the longest transcript (B fully open was 114 lines vs A's 102).
- **G6. The advisor keeps today's full card outside the work run** (user-confirmed; supersedes the earlier one-line `↳ Advisor` decision, which had been inferred from "teniendo en cuenta todo" rather than asked). The `◆ Advisor` card renders unchanged with its markdown advice visible without a click; it is a breaker and its call does not count inside `+ …`. Reason: the advice explains course changes and should be readable at a glance; the ~5 lines per consultation are accepted. G8 later restyles the card's head and body bar in B without changing its line count.

Clarifications applied with the grill (derived from contract point 1, no new decision):
- A work run spans several assistant messages when no breaker sits between them.
- A turn that ends on a tool with no final text closes its work run at the next breaker (typically the next user message).
- **G7. `ctrl+o` stays Pi's single global expand** (user-confirmed; closes open question 11; deferred to F-B, user decision 2026-12-03): it opens every work run one level and also expands the cards that respond to it today (advisor, compaction), so their `(ctrl+o to expand)` hints stay true. No second expand gesture is introduced.
- **G8. The advisor card gains prominence** (user-confirmed; deferred to F-A, user decision 2026-12-03):
  1. Verdict-first header: `◆ Advisor · <short verdict>  <elapsed>`. The glyph and verdict take a tone color: success for "proceed", warning for "proceed with conditions", error for "stop". Requires a new advisor output contract: the first line of every advisor answer is a short verdict with an explicit tone (implementation boundary: the advisor system prompt in `extensions/advisor.ts`; not part of this prototype).
  2. A left `▌` bar along the whole card body, in the verdict's tone color (as amended by G9), distinguishing it from child cards and notices.
  3. Model and thinking level move out of the header into the `ctrl+o`-expanded view; the header keeps only verdict and elapsed time.

  Applied in the prototype with the details fixed in "Advisor card": output line `Verdict: proceed|conditions|stop — <short verdict>`, tone tokens `success`/`warning`/`error`, the bar in the tone color (G9; initially `accent`), and the narrow rule "the verdict truncates before the elapsed time is dropped".
- **G9. The advisor bar takes the head's tone color** (user-confirmed; amends G8.2; deferred to F-A, user decision 2026-12-03): `▌` uses the same `success`/`warning`/`error` color as the glyph and verdict instead of a fixed `accent`.
- **G10. `ctrl+o` also opens the one-line runtime notices** (user-confirmed; closes open question 12; deferred to F-B, user decision 2026-12-03): as Pi's single global expand (G7), it opens every work run one level, the advisor and compaction cards, and the budget/context notice lines; only per-row details stay closed.
