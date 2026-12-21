# Transcript Work Runs

Status: approved specification, READY WITH WARNINGS; not implemented. Tracker state is authoritative. Specification identity: `transcript-work-runs/specification-1`. Definition package: branch `prototype/transcript-grouping`, commit `d47cfe24e04fda5ed71a5c7437590d8512e3290c`, [approved prototype contract v2](https://github.com/felipe3dfx/pi-workflow/blob/d47cfe24e04fda5ed71a5c7437590d8512e3290c/prototype/transcript-grouping/approved-transcript-grouping-v2.md) (disposition `reference-only`, user-confirmed), with its [working log](https://github.com/felipe3dfx/pi-workflow/blob/d47cfe24e04fda5ed71a5c7437590d8512e3290c/prototype/transcript-grouping/README.md) and [feature-critic report](https://github.com/felipe3dfx/pi-workflow/blob/d47cfe24e04fda5ed71a5c7437590d8512e3290c/prototype/transcript-grouping/critique-v1.md), READY WITH WARNINGS. Parent: none yet; the tracker issue is recorded in [the specification index](README.md). Consolidated specification review: [`transcript-work-runs-review.md`](transcript-work-runs-review.md).

There is no separate feature brief. The approved contract v2 and its working log are the definition; the contract wins where they differ. This is a recorded evidence gap (see [Risks, accepted risks and gaps](#risks-accepted-risks-and-gaps)). This specification adds no functional decision. It adds structural decisions labelled **mandatory** (with source and necessity) or **recommendation**.

## Problem

The chat transcript shows the agent's work as many compact rows: every command, file edit, MCP call, and thought gets its own line, and today's `◈` groups fold only read-only kinds (`folding` in `extensions/chrome-groups.ts`) and only past ten visible rows (`maxVisible`). Commands, edits, MCP calls, scripts, and other tools stay as separate rows; an expanded tool or an open or running thought escapes its group (`transparent`); consecutive child result cards fold into a `◈ Ran N subagents` row. The operator has to scroll past the agent's work to find what the user said, what needs the user's action, and what changed course.

Evidence (prototype, headless Chromium `--dump-dom`, 2026-12-03, same mock session): today's rendering (A) is 116 lines at 100 columns and 129 at 60; the core (B, every work run closed) is 94 and 107, which removes 22 lines (19% and 17%). Compact rows drop from 38 to 16.

## Solution

Fold the chat transcript into work runs. A work run is the maximal sequence of the agent's tool calls and thinking between two breakers; each work run renders as one run line, `+ <count> <noun>, …`, that opens with a click or Enter into today's compact rows and thought headers. Breakers (assistant text, user messages, child cards, the advisor card, operator questions, the user's `!command` turns, runtime notice cards, and native Pi notices) render exactly as today. Native `ctrl+o` and `ctrl+t` keep Pi's behavior and never open or close a work run.

Guiding rule (user-confirmed): **inside a work run = the agent's work; outside = what the user says, what needs the user's action, and what changes course.**

Scope is the core only (D12). The advisor card with verdict (F-A) and notices inside the work run with global shortcuts (F-B) are deferred follow-up features (D13).

## User stories

- As the operator, I see one line per stretch of agent work between the things that matter to me, so the conversation reads as messages, questions, and course changes.
- As the operator, I see at a glance what kind of work a stretch held (`+ 2 edits, 1 command`) and whether anything failed (` · 1 failed`), without expanding it.
- As the operator watching a running turn, I see which member is running (` · ⠋ Run npm run check`) while the work run stays closed and the transcript does not reflow.
- As the operator, I open a work run with one click or Enter and reach any member's output or diff with one more, by mouse or keyboard.
- As the operator, I keep `ctrl+o` and `ctrl+t` working as Pi defines them, and the `(ctrl+t to expand)` hint only appears on a thought I can see.
- As the operator, the advisor, child results and questions, operator questions, and runtime notices stay visible as today's cards, never hidden in a work run.

## Authority and terminology

- Resolver of every functional decision: the user, this pi session, 2026-12-03, through the prototype contract's decision record (D1–D18), its corrections from critique run 2 (C13–C22), and the risk acceptance C15. D14 and D15 were resolved by `feature` (derived from today's `ThinkingHeader` and from critique C2) and confirmed. D16 was derived by the parent from D1 and D6 and confirmed by the user.
- Domain authority: `GLOSSARY.md`, state `present (root-selected)` per `docs/agents/domain.md`. No Domain Authority Handoff was supplied; the absence is admissible because functional and semantic decisions are closed (C8 accepted as D18), and it is recorded as an evidence gap.
- Terms (D18): **Work run**, **Run line**, and **Breaker** are registered in `GLOSSARY.md` with this specification. A work run is not a **Group** (`GLOSSARY.md:181`, the children launched by one parent `codemode` call) and has no **Run state** (`GLOSSARY.md:107`, where a child session is in its run). **Member** (a chat item inside a work run) is used in this specification with its plain meaning and is not a glossary term. Spanish UI copy: "tramo de trabajo" and "línea de tramo".
- Code identifiers keep their names (`chrome-groups.ts`, `expandedGroups`, `groupLabel`, `header`); they implement work runs and run lines. Renaming them is not part of this feature.
- Binding decisions: ADR 0006 (harness owns compact tool rendering; not superseded), ADR 0007 as amended by ADR 0032 (Pi TUI internals are patched with source notes, no version guard).

## Decisions

Source of every row: this pi session, 2026-12-03 (prototype contract v2, "Decision record"). "Supersedes" is the replaced current behavior or earlier decision.

| ID | Decision | Resolver | Status | Supersedes |
|---|---|---|---|---|
| D1 | Every work run between breakers folds into one run line, including single-item and thought-only work runs (G2) | user | confirmed | `maxVisible` partial fold; lone thought |
| D2 | Breakers: assistant text, `# Questions`, user messages, child question and result cards, advisor card, operator questions, user `!command`, runtime notice cards, native Pi notices | user | confirmed | v1 "runtime notices are not breakers" (G1); v1 model or thinking-change breaker (C11) |
| D3 | Format `<count> <noun>`, no verbs, first-appearance order (G3) | user | confirmed | `◈` past/present-tense label |
| D4 | `+` collapsed, `−` expanded (G4) | user | confirmed | `◈` group mark (NS-14) |
| D5 | Failures only as ` · N failed`, even when N = 1 | user | confirmed | — |
| D6 | A running work run stays closed and names the active member | user | confirmed | `transparent` running thought |
| D7 | Edits fold inside the work run | user | confirmed | — |
| D8 | Thoughts are counted; a thought-only work run reads `+ 1 thought` | user | confirmed | `child-session-delegation.md:103` thinking clause |
| D9 | No duration on the run line | user | confirmed | — |
| D10 | `web_search`, `web_fetch`, `mem_*`, `todo` count as `tool` | user | confirmed | — |
| D11 | Member rows of an open work run are cursor stops; no key binding added | user | confirmed | — |
| D12 | v1 scope is the core: child result cards, runtime notices, advisor card, `ctrl+o`, `ctrl+t` stay as today | user | confirmed | v1 `↳` child line, notice lines, G5, G7, G8, G9, G10 in v1 |
| D13 | Deferred features F-A (G8, G9, output contract) and F-B (G1, G5, G7, G10) | user | confirmed | — |
| D14 | Consecutive thinking blocks in one message count as one thought | feature (derived from today's `ThinkingHeader`) | confirmed; exercised in the mock (C7) | — |
| D15 | `pointAt` recognizes `+`/`−` on run lines; `◆◈` unchanged (`◇` removed by `advisor-verdict-card`, D17) | feature (critique C2) | confirmed | — |
| D16 | The open state of a work run is independent of native `ctrl+o`/`ctrl+t`; neither opens or closes a work run; members of a closed work run stay hidden | user (derived by the parent from D1 and D6, then confirmed) | user-confirmed | `transparent` step; tests `:241`, `:305` |
| D17 | Truncation cuts the run line once with a single `…`, never cutting the glyph or ` · N failed`; the running suffix is ` · <spinner> <active member's compact row label>` (C10) | user | confirmed | staged cut, 20-column floor, present-verb table |
| D18 | The folded sequence is a "work run" and its line is a "run line"; "group" is not the contract term; code identifiers keep their names (C8) | user | confirmed; glossary registered with this specification | contract terms "group", "run", "summary line" |

Corrections C13, C14, C16, C17, C19, C20, C21, and C22 (critique run 2) derive from confirmed decisions and add no decision row; they are folded into [Required behavior](#required-behavior). C15 is an accepted risk.

## Required behavior

"Today" means the rendering of `main` at the inspected head (see [Source evidence](#source-evidence)).

### Work runs and breakers (D1, D2, D7, D12)

- A work run is the maximal sequence of chat items between two breakers. Every non-empty work run renders as exactly one run line while closed, even with a single item or only thinking. No visible-row threshold applies.
- A work run spans several assistant messages when no breaker sits between them. A turn that ends on a tool with no final text closes its work run at the next breaker, typically the next user message.
- Breakers never fold, are never counted, and render exactly as today:
  - assistant text blocks, including `# Questions`;
  - user messages;
  - child question cards (`asks · question N`);
  - child result cards, one card per result; consecutive cards do not fold;
  - the advisor card (call and result), recognized by its tool name `advisor` (C14);
  - operator questions (`ask_user_choice`, `ask_user_question`; today's `◆ Asked …` / `↳ …` rows);
  - the user's own `!command` turns;
  - runtime notice cards (`Exploration budget`, `Context`);
  - native Pi notices (compaction summary, error, aborted turn).
- Everything else is a member: tool calls of any kind (bash, read, grep/find, ls, edit/write, MCP, `tool_search`, `codemode`, `web_search`/`web_fetch`, `mem_*`, `todo`, the `spawn_child` launch, other tools) and thinking. Model and thinking-level changes do not render in the chat and are not breakers (C11).

### Run line (D3, D5, D6, D8, D9, D10, D14, D17)

- Format: `<glyph> <count> <noun>[, <count> <noun>]…`. Nouns carry no verbs and are plural when the count is not 1. Buckets appear in order of first appearance inside the work run.
- Nouns by kind: `command`, `read`, `skill`, `search`, `list`, `edit`, `MCP call`, `tool search`, `subagent`, `script`, `tool`, `thought`. Plurals add `s`, except `search` → `searches`.
- Counting is one per tool call with today's `toolKind` mapping: `find` and `grep` are `search`; a `read` of `SKILL.md` is `skill`; `spawn_child` is `subagent`; `edit`/`write` are `edit`. `web_search`, `web_fetch`, `mem_*`, `todo`, and every other unlisted tool are `tool`. The `question` noun never appears, because operator questions are breakers.
- One thought is one thinking run: consecutive thinking blocks in one assistant message render as one `ThinkingHeader` and count as one `thought` (D14). A thought-only work run reads `+ 1 thought`.
- No duration.
- **Failure.** With at least one failed call, the run line appends ` · N failed` in the `error` color, even when N = 1, and names no command. The work run does not auto-expand.
- **Running.** While a member is running, the work run stays closed and its run line appends ` · <spinner> <label>` in cyan. `<label>` comes from one shared label function that the member's compact row also uses (C16): for a tool row, the row's own label as its renderer draws it, without the glyph (for example `· ⠋ Run npm run check`); for `codemode`, `Run script` plus its script detail as the script renderer draws it, not `toolLabel`; for a running thought, only the header's bold label, `Thinking…` or the custom `hiddenThinkingLabel`, without title, duration, or hint. With several members running, the most recently started one is shown. The run line never auto-expands or auto-collapses. A running thought stays inside its work run.
- **State order.** ` · N failed` first, then ` · <spinner> <label>` (C17).
- **Truncation.** A run line that does not fit is cut once, with a single `…`, over the whole line. The running suffix takes the untruncated label, so a member row whose own label is already cut never adds a second `…`. The `+`/`−` glyph and ` · N failed` are never cut; the cut removes text from the end of everything else (the running suffix first, then the noun list). When the glyph, `…`, and the failed suffix cannot all fit, only the glyph and the failed suffix remain. A run line that fits is never cut.

### Glyphs and expansion (D4, D11)

- Glyph `+` collapsed, `−` (U+2212) expanded, both `dim`; the noun list is bold `muted`.
- A click on the run line, or Enter with the transcript cursor on it, toggles it. Nothing else opens or closes a work run.
- An open work run renders its members below the run line, indented two columns, as today's compact rows and thought headers. Each member row toggles its own detail (output, or diff with the `┃` bar) independently. Every member is reachable within two clicks or two Enters.
- The open state of a work run is keyed by its first member as (component, ordinal), so two work runs that start inside one assistant message keep separate open states (C22). It survives re-renders while the work run grows.
- Below 60 columns the run line follows NS-14's lane rule as today's `◈` group label does: its mark (`docs/specs/narrow-screens.md:63`) sits in the shared 2-column glyph lane (NS-05, `:54`). This adds no behavior (C13).

### Native keys (D16)

- `ctrl+o` and `ctrl+t` keep Pi's native behavior. `ctrl+o` toggles every tool row's detail and every card that responds to it today (advisor, child result, runtime notice, compaction) as of the #434 delivery; the advisor card follows [`docs/specs/advisor-verdict-card.md`](advisor-verdict-card.md). `ctrl+t` toggles every thought's body.
- Neither key opens or closes a work run. Members of a closed work run stay hidden behind its run line whatever their expanded state; opening the work run shows each member in the state the keys or its own click left. An expanded tool row or an open thought no longer escapes its work run.
- The `(ctrl+t to expand)` hint goes only on the latest collapsed thought that is visible. A thought inside a closed work run is not visible and does not take the hint (C22).

### Cursor (D11, D15)

- The transcript cursor steps through heads in order. While a work run is open, its member rows are cursor stops too. Enter toggles the stop under the cursor. No key binding is added.
- The cursor and hover marker replace a head's first glyph with `▸` in `accent`. The set `◆◈` is unchanged (`◇` removed by `docs/specs/advisor-verdict-card.md`, D17). On a run-line head the leading `+` or `−` is also recognized, and only there: a `+` or `−` inside other text is never replaced.

### Falsifiers

The implementation is wrong if any of these is observed (contract v2, "Falsifiers"):

1. A closed work run that renders zero or more than one run line, including one split by an assistant-message boundary.
2. A breaker hidden inside a work run or counted in a run line; a child result, runtime notice, or advisor card that renders differently from today (scoped to the #434 delivery; the advisor card follows [`docs/specs/advisor-verdict-card.md`](advisor-verdict-card.md)).
3. Two consecutive thinking blocks in one assistant message counted as two thoughts.
4. A failure missing from the closed run line; a closed run line that shows a duration.
5. A running work run that auto-expands, or whose running suffix differs from the shared label of its active member's row (a `codemode` suffix other than `Run script …`; a thought suffix carrying title, duration, or hint).
6. An advisor call counted in a run line or folded into a work run because `toolKind('advisor')` returns `tool`.
7. Two work runs in one assistant message that share one open state.
8. A `(ctrl+t to expand)` hint on a thought inside a closed work run, or missing from the latest visible collapsed thought.
9. A cut run line with more than one `…` (including one carried from a cut member row label), a cut glyph, or a cut ` · N failed`; a cut while the full run line fits.
10. A member that cannot be reached within two clicks or two Enters.
11. A closed work run whose glyph is not `+`, or an open one whose glyph is not `−`.
12. A `ctrl+o` or `ctrl+t` that opens or closes a work run, or shows a member of a closed work run.
13. A cursor on a run line that leaves its `+`/`−` unmarked; a cursor that changes how `◆` or `◈` heads are marked today.

## Implementation decisions

Terms follow the `codebase-design` vocabulary: module, interface, implementation, seam, adapter, depth, leverage, locality. The contract's "Implementation boundary" is the source for the mandatory rows; it names the modules that change and those that do not.

| ID | Decision | Evidence | Reason and necessity | Label |
|---|---|---|---|---|
| SD1 | The work-run partition lives behind the existing chat seam: `patchChat` replaces the chat container's `render` and calls `renderChat`, which partitions segments (`step`, `spans`) and renders heads. A work run is the maximal sequence of non-breaker segments; the `transparent` step, the `maxVisible` pass, the consecutive-card fold, and the `folding` set are removed | `extensions/chrome-groups.ts`: `maxVisible` (:18), `folding` (:49), `step` with `transparent` (:280–288), `spans` (:304), `renderChat` (:410), `patchChat` (:651) | D1, D2, D6, D16 change the partition rule; `renderChat` is the only module that sees chat children in order and owns today's fold. Highest useful existing seam: existing tests already drive it through `patchChat` | **Mandatory** (D1, D2, D6, D16; contract implementation boundary) |
| SD2 | The advisor is a breaker by tool name (`advisor`); `toolKind` is unchanged and keeps returning `tool` for it | `toolKind` (:99) maps unlisted tools to `tool`, now a member kind; `rowOf` (:185) builds every tool segment | Without a name check the advisor folds into the work run and is counted (falsifier 6) | **Mandatory** (D2, C14) |
| SD2a | Mark breakers among tool segments with one `Seg` predicate set in `rowOf` (the advisor by name, operator questions by their existing `question` kind), so `step` reads one flag; a new `Kind` is the contract's admissible alternative | `rowOf` already sets every `Seg` field from the tool state; `question` is an existing `Kind` | Keeps `Kind` as the noun vocabulary and the breaker rule in one place (locality). Either option preserves behavior | Recommendation |
| SD3 | One shared label function gives both a member's compact row label and the running suffix. `Seg` and the thought mark carry the untruncated label so `groupLabel` reads it; `words` no longer feeds the run line | `toolRow` (`extensions/compact-tools.ts:123`), `scriptRenderers` (:298) and `scriptDetail` (:282) draw `codemode`; `toolLabel` (:156) is not the drawn label; the thinking header label is built in `extensions/chrome-messages.ts:597–603` and `markThought` (`chrome-groups.ts:131`) carries only `{ open, running }` | Two label sources would drift and violate falsifier 5; the suffix must equal the drawn label, including `codemode` and a custom `hiddenThinkingLabel` | **Mandatory** (D17, C16) |
| SD3a | Place the tool label function in `compact-tools.ts` beside `toolRow`, which consumes it, and extend the existing `markThought` interface with the header's label | Both modules already own those labels; `markThought` is the existing seam between the message patch and the chat fold | Deepens existing modules instead of adding a seam; one implementation pays back in the row and the run line | Recommendation |
| SD4 | `groupLabel` builds the run line: nouns, first-appearance order, ` · N failed`, the running suffix, the single-`…` truncation, and the glyph, replacing the `◈` label and the tense words | `groupLabel` (:358) and `words` (:34) build today's label | D3, D4, D5, D9, D17 define one format; one builder keeps the format in one place | **Mandatory** (contract implementation boundary) |
| SD4a | Keep `groupLabel` a function of (members, width, open) that returns the styled line, testable without a container | Today it takes `(members, width)` | The format and truncation are the densest rules; a pure interface makes them table-testable | Recommendation |
| SD5 | The open state is keyed by the first member's (component, ordinal), not the component alone, and stays in the shared slot so a reloaded module instance keeps it | `expandedGroups` is a `WeakSet<object>` keyed by `first.child` (:83, :435); thought segments split one `AssistantMessageComponent`; `Head` already carries `component` and `ordinal` (:161–166); the shared slot (`slots[SHARED]`, :95) and test `:361` keep state across reloads | Falsifier 7; today two work runs in one message would share the key | **Mandatory** (C22) |
| SD5a | Keep the key weak on the component (for example a weak map from component to open ordinals) | Today's `WeakSet` releases the state with the component | Preserves today's memory behavior | Recommendation |
| SD6 | `renderChat` and the `header` component render one run line per work run, toggled by click or Enter, independent of `tool.expanded`; an open work run emits its member rows as heads (cursor stops) | `renderChat` hides `span.claimed` unless the group is open (:435); heads are emitted per row or group (`Head["kind"]`, :165) | D11, D16; members must be stops for keyboard reachability (falsifier 10) | **Mandatory** (D11, D16) |
| SD7 | `pointAt` receives the head kind and matches `+`/`−` only for run-line heads; `◆◈` unchanged | `pointAt` (:521) searches `[◆◇◈]` anywhere in the line | A bare `+`/`−` search would mark diff or text characters (D15); falsifier 13 | **Mandatory** (D15, C22) |
| SD8 | The `(ctrl+t to expand)` hint is decided among visible thoughts only, and the decision is correct within the same render, not one frame later | `shared.latestCollapsed` is set while assistant content is built (`chrome-messages.ts:604–610`) and read lazily by the header's `hint()` (:611–617) during `child.render`, which `renderChat` calls before it partitions (`chrome-groups.ts:416–423`) | Falsifier 8. The ordering means visibility is unknown when the hint renders today; the implementation must resolve the order | **Mandatory** (C22) |
| SD8a | Resolve SD8 inside `renderChat`: after partitioning, select the latest collapsed thought outside closed work runs, publish it to the shared slot the header's `hint()` reads, and re-render only a header whose hint changed, re-measuring its lines | Same evidence | Keeps the decision in the module that knows visibility; avoids a second full render | Recommendation |
| SD9 | `ThinkingHeader` keeps today's rendering and appears only as a member row of an open work run; `markThought` keeps marking one region per thinking run | `chrome-messages.ts:429`, `:630` | D8, D14; `test/chrome-messages.test.mjs` header tests stay valid | **Mandatory** (contract implementation boundary) |
| SD10 | In the #434 delivery, no change to `advisor-card.ts`, `advisor.ts`, `child-result-card.ts`, `runtime-notice-card.ts`, or the `ctrl+o`/`ctrl+t` bindings | Contract implementation boundary | D12 keeps breakers and keys as today; the advisor card follows [`docs/specs/advisor-verdict-card.md`](advisor-verdict-card.md) | **Mandatory** (D12, D16) |

## Shared-capability invariants

For implementation and ticket slicing. A ticket that touches a capability keeps its invariant; no ticket leaves an intermediate state that violates one.

| Capability | Invariant |
|---|---|
| Work-run partition (SD1, SD2) | Every closed work run has exactly one run line; breakers are never folded or counted; `toolKind` is unchanged. |
| Shared label function (SD3) | The running suffix equals the drawn label of the active member's row; no second `…`. Member rows render byte-identically to today's compact rows and thought headers. |
| Run line (SD4) | Glyph and ` · N failed` never cut; no duration; nouns from today's `toolKind` mapping. |
| Open state (SD5) | Keyed by (component, ordinal); survives re-renders and module reloads; changed only by click or Enter on the run line. |
| Native keys (D16) | `ctrl+o`/`ctrl+t` keep Pi's behavior and never change a work run's open state. |
| Cursor and `pointAt` (SD6, SD7) | Members of open work runs are stops; `◆◈` marking unchanged; `+`/`−` matched only on run-line heads. |
| Thought hint (SD8) | Only the latest visible collapsed thought carries `(ctrl+t to expand)`, in the same render. |
| Breaker cards (SD10) | Advisor, child result and question, runtime notice, compaction, and operator question renderings are byte-identical to today in the #434 delivery; the advisor card follows [`docs/specs/advisor-verdict-card.md`](advisor-verdict-card.md). |
| Narrow lane (NS-05, NS-14) | The run line's mark sits in the 2-column glyph lane below 60 columns; mouse offsets reach the run line and member rows as they reach today's rows. |
| Wide golden | `test/fixtures/wide-render.json` is regenerated once, from the implementation, and only for entries whose bytes change. |

## Testing decisions

Tests assert observable rendered output, mouse routing, and key handling at the highest useful existing seam: the chat container through `patchChat`, as `test/chrome-groups.test.mjs` does today. They follow `node --test test/*.test.mjs` and use the helpers listed in `test/support/README.md`. Rendering tests strip terminal sequences and measure with `visibleWidth`.

### Tests replaced

`test/chrome-groups.test.mjs` tests that encode removed rules are rewritten:

- `:182` `◈` labels, `folding` kinds, commands and MCP calls as rows outside groups, and a lone `◆ Thought` (becomes `+ 1 thought`).
- `:207` and `:216` present-tense headers (become the running suffix: the active row's label).
- `:225` `maxVisible` keeps the last ten rows.
- `:241` `ctrl+o` dissolves the groups (becomes: `ctrl+o` leaves every work run closed; D16).
- `:255` `◈` header text and a bash row outside the group.
- `:293`, `:329`, `:361` `◈` header text (the fold and open-state behavior they test stands).
- `:305` an expanded first member renders outside its closed group (becomes: it stays hidden in its closed work run).
- `:391` consecutive child result cards fold into `◈ Ran 3 subagents` (becomes: each card is a breaker).
- `:738`, `:1016`, `:1046`, `:1102` narrow `◈` group label and lone `◆ Thought` text (the lane and mouse behavior they test stands).
- `:959` golden "at 60 and 100 terminal columns the transcript renders the base's bytes": `test/fixtures/wide-render.json` is regenerated: the `transcript` entry, plus `stamp` and `markdown` if their bytes change because they hold tool or thinking rows. `test/chrome.test.mjs:1097` reads the same file for the status row, whose bytes do not change (C19).

These keep their intent with new fixtures, because a lone tool row or thought now sits behind a `+` run line that must be opened first: `:453`, `:471`, `:492`, `:509`, `:605`, `:628`, `:662`, `:755`, `:848`, `:1005`, `:1077`. `:544` (advisor `◇` pointer, scoped to the #434 delivery; the advisor card and its `◆` pointer follow `docs/specs/advisor-verdict-card.md`) keeps its assertion but opens the work run around its `bash` row.

Not replaced: `test/chrome-messages.test.mjs` (`:296`, `:318`, `:386`, `:409`, `:685` render `AssistantMessageComponent` directly; the header is unchanged as a member row) and `test/advisor-card.test.mjs`.

### New tests (one or more per falsifier)

- Partition: a work run across three assistant messages renders one run line (F1); each breaker kind splits a work run and renders as today (F2); an `advisor` row between tool rows splits the work run, is not counted, and `toolKind('advisor')` still returns `tool` (F6, C14).
- Counting: two consecutive thinking blocks in one message count once (F3); nouns, plurals (`searches`), first-appearance order, and the `tool` bucket for `web_search`, `mem_*`, `todo` (D3, D10).
- State: a failed member gives ` · 1 failed` with no auto-expand and no duration (F4); a running bash, a running `codemode` (`Run script …`), a running thought with the default and a custom `hiddenThinkingLabel`, and two running members (most recent shown); suffix equality with the member row's drawn label (F5); state order (C17).
- Truncation table: widths where the line fits (no cut), where the suffix is cut, where the noun list is cut, and where only glyph and failed suffix remain; a member row whose own label is cut adds no second `…` (F9).
- Expansion: click and Enter toggle `+`/`−` (F11); every member's detail reachable in two clicks and two Enters (F10); two work runs in one assistant message keep separate open states, and an open state survives growth and a module reload (F7).
- Native keys: `ctrl+o` and `ctrl+t` leave every run line's glyph and open state unchanged and show no member of a closed work run; opening it afterward shows members in the state the keys left (F12).
- Hint: with the latest collapsed thought inside a closed work run, the hint lands on the latest visible collapsed thought in the same render, and moves when that work run opens (F8).
- Cursor: members of an open work run are stops; the cursor marks `+`/`−` with `▸` on run lines only, leaves a `+` or `−` inside text alone, and marks `◆◈` heads as today (F13).
- Narrow: below 60 columns the run line's mark is in the lane and a click on its last content cell toggles it (NS-05, NS-14 lane, mouse offsets).
- Gate: `npm run check` on each implementation head.

## Supersessions

On implementation, these lines are replaced. Edit them in the same change that implements this specification.

| Source | Replaced text | Replacement |
|---|---|---|
| `docs/specs/child-session-delegation.md:103` | "Thinking keeps Pi's native one-line collapse." | A thought counts in its work run's run line; its one-line header appears only as a member row of an open work run. The rest of :103 stands. |
| `docs/specs/narrow-screens.md:63` (NS-14) | "`◈` group" mark | `+` closed run line, `−` open run line. The rest of NS-14 stands. |
| `docs/specs/narrow-screens.md:161` (slice 2 exit criterion) | `◈` in the glyph-width list `◐ ▸ ▎ ◈ – ✗ ✓ ○ ⠋` | `−` (U+2212, East Asian Width ambiguous, as `◈` was) replaces `◈`; `+` is ASCII. |
| `docs/specs/narrow-screens.md:202` (S-02) | "the chat group label row" | The `+`/`−` run line; it stays a margin site in `chrome-groups.ts`. |
| `docs/specs/narrow-screens.md:245` | "tool and group rows in the lane" | The run line and the member rows of an open work run in the lane. |
| `docs/specs/narrow-screens.md:246` | "the chat group header and row clamp through `patchChat`" | The run line and the member row clamp through `patchChat`. |

Current behavior that no specification line states, also replaced: the `◈` group label with past/present-tense verbs, the `folding` kinds, the `maxVisible` partial fold, the fold of consecutive child result cards, the `transparent` escape of expanded tools and open or running thoughts, and a lone thought outside any group.

Stale in feature briefs (history, not specifications; no edit required): `docs/features/narrow-screens.md:87`, `:142`, `:176` name `◈` as today's group mark, and `docs/features/narrow-screens.md:39` and `docs/features/narrow-screens-review.md:57` keep `◈` in the glyph-width list (C20).

### Not superseded

- `docs/adr/0006-harness-owns-compact-tool-rendering.md:9`: tool rows stay compact, one line closed, with the thick bar open, and Pi's global expand still opens and closes them. The ADR does not govern folding; today's `chrome-groups.ts` already folds thoughts into groups.
- `docs/specs/advisor.md:133–137`, `:182`, `:220` (R5): the advisor card, its `◇` pointer, and `ctrl+o` expanding it stay as today in the #434 delivery (the card and its `◆` pointer follow `docs/specs/advisor-verdict-card.md`); `pointAt` keeps `◆◈`. The `+`/`−` addition is separate (D15). Deferred to F-A.
- `docs/specs/narrow-screens.md` NS-20 (`:69`, advisor card), NS-22 (`:71`, runtime notices), NS-26 (`:75`, footer `Ctrl+O expand`), and S-06 (`:209`, `RuntimeNoticeCard`). Deferred to F-A and F-B.

## Out of scope

- Child result cards as one-line `↳` rows, runtime notices inside the work run, an advisor card restyle, and any change to `ctrl+o` or `ctrl+t` (D12).
- Renaming code identifiers (`chrome-groups.ts`, `expandedGroups`, `groupLabel`, `header`) (D18).
- A new key binding, such as `←` to close a work run (D11; open question 6 in the working log).
- A duration on the run line (D9).

### Deferred features (D13)

The user's decisions below are starting input for two follow-up features, not part of v1. Their full text is in the working log under "Grill decisions" and "Advisor card".

- **F-A, advisor card with verdict:** G8 (verdict-first head, tone colors, metadata only when expanded), G9 (`▌` bar in the tone color), and the advisor output contract (`Verdict: proceed|conditions|stop — <short verdict>`). It touches `docs/specs/advisor.md` and NS-20.
- **F-B, notices inside the work run and global shortcuts:** G1 (runtime notices as one line under the run line, not breakers), G5 (`ctrl+o` opens every work run one level; `ctrl+t` only inside open work runs), G7 (`ctrl+o` as the single global expand, including advisor and compaction), and G10 (`ctrl+o` opens the notice lines). It touches ADR 0006, NS-22, NS-26, and S-06, and must name a verified key-interception mechanism (critique C3). It is also the resolution path for accepted risk C15.

## Prototype decisions

- Branch `prototype/transcript-grouping`, commit `d47cfe24e04fda5ed71a5c7437590d8512e3290c` (pushed), contract `prototype/transcript-grouping/approved-transcript-grouping-v2.md`, disposition `reference-only` (user-confirmed). It is evidence, not an implementation base: a static page (`index.html`) with embedded mock data that loads no Pi runtime or extension module.
- Mode A ports today's rules from `extensions/chrome-groups.ts`, `compact-tools.ts`, and `chrome-messages.ts`; mode B renders every confirmed state. Native Pi notices and the user `!command` block are approximated from the Pi 1.8.0 bundle, not verified against a running Pi. The narrow advisor card variant and rendering below 60 columns are not mocked.
- Checks: `checks/static.sh` (tag balance, `node --check` on inline scripts, headless `--dump-dom` presets) and `checks/interact.mjs` (Chrome DevTools Protocol assertions for the checklist states, including C7, C10, C14, C16, C22, and native keys). They were run by the prototype stage; this specification does not re-run them.
- Superseded prototype content: the v1 contract file was never committed; the working log's G1, G5, G7, G8, G9, G10, and the `↳ Advisor` one-liner (superseded by G6) are not v1 behavior. Where the working log and the contract differ, the contract wins. Point 7 of the working log's proposed contract still describes C15 as pending; it was accepted by the user on 2026-12-03 (contract "Risks").

## Approved deviations

None. Every replaced current behavior is recorded in [Decisions](#decisions) and [Supersessions](#supersessions).

## Risks, accepted risks and gaps

- **Accepted risk C15** (user, 2026-12-03, this pi session): with D16, native `ctrl+o` has no visible effect on tool rows inside closed work runs: their detail opens, but they stay hidden behind the run line. The footer hint `Ctrl+O expand` (NS-26, `docs/specs/narrow-screens.md:75`) and the cards' `(ctrl+o to expand)` hints stay true only for cards and for the rows of open work runs. F-B redefines `ctrl+o`.
- Risk: a Pi upgrade can break the chat container patch and the private fields it reads (ADR 0007, no version guard). Mitigation: the source note in `chrome-groups.ts` names the Pi version, and the chat tests run through the patched container.
- Risk: the hint ordering (SD8) adds a render dependency between the message patch and the chat fold. Mitigation: the same-render hint test.
- Gap: no separate feature brief; the contract v2 and its working log are the definition.
- Gap: no Domain Authority Handoff; `GLOSSARY.md` is the root authority, and the glossary entries were registered from the contract's glossary handoff (D18).
- Gap: native Pi notice rendering in the prototype is approximated, not verified; v1 leaves those notices unchanged, so the gap affects only the evidence, not the behavior.
- Justified complexity (critique v1): work runs with breakers, the noun format, ` · N failed`, the closed running work run, `+`/`−`, edits inside the work run, and member rows as cursor stops, each traced to a user decision.

## Dependencies and native relationships

- Pi `@earendil-works/pi-coding-agent` and `@earendil-works/pi-tui` 1.8.0 (devDependencies; peer range `>=1.6.0`; historical: [ADR 0035](../adr/0035-pi-1-10-0-is-the-single-pi-floor.md) raises the peer range to `>=1.10.0`, and [ADR 0038](../adr/0038-pi-1-11-0-is-the-single-pi-floor.md) to `>=1.11.0`). The source notes at the top of `extensions/chrome-groups.ts`, `extensions/chrome-child-lines.ts` and `extensions/chrome-group-render.ts` record reliance on Pi 1.11.0 chat container internals: `InteractiveMode.chatContainer`, whose `render` `patchChat` replaces; the container's `childLines` field, which Pi's TUI reads for mouse dispatch and which `patchChat` writes through `extensions/chrome-child-lines.ts`; `AssistantMessageComponent.contentContainer`; `CustomMessageComponent.customComponent`; and `ToolExecutionComponent` fields (`toolName`, `args`, `expanded`, `isPartial`, `result`).
- ADR 0007 as amended by ADR 0032: patches are idempotent, restored on quit, with source notes and no version guard.
- ADR 0006: compact tool rows, unchanged as member rows.
- `docs/specs/narrow-screens.md`: NS-05 lane and NS-14 lane rule for the run line's mark; S-02 margin site for the run line.
- `docs/specs/advisor.md`: the advisor card and its `◇` pointer, unchanged in the #434 delivery; the card and its `◆` pointer follow `docs/specs/advisor-verdict-card.md`.
- No new package dependency.

## Delivery slices (input for `to-tickets`)

Recommended: **one ticket** for the core. Every falsifier lands in one module cluster (`chrome-groups.ts`, with label plumbing in `compact-tools.ts` and `chrome-messages.ts`), the rewritten tests in `test/chrome-groups.test.mjs` are shared, and the wide golden is regenerated once. A behavioral split would ship an intermediate state that violates an invariant: run lines without member cursor stops break keyboard reachability (falsifier 10); run lines without the `+`/`−` pointer leave run lines unmarked (falsifier 13); run lines without the visible-only hint put `(ctrl+t to expand)` on hidden thoughts (falsifier 8).

Admissible alternative: **two tickets**, when the implementer wants a smaller review unit.

1. Shared label function (SD3, SD3a): one label function for tool rows (including `codemode`) and thought headers, carried on `Seg` and the thought mark, with no observable change. Acceptance: rendered bytes unchanged (`:959` golden passes unmodified) and label-equality tests pass.
2. Work runs (everything else): partition, run line, open state, native-key independence, cursor and `pointAt`, hint visibility, test rewrites, fixture regeneration, and the supersession edits.

Each ticket ends with `npm run check` passing on its head.

## Source evidence

Inspected on `origin/main` at `a553ba3` (worktree `docs/transcript-work-runs-spec`): `extensions/chrome-groups.ts`, `extensions/chrome-messages.ts`, `extensions/compact-tools.ts`, `test/chrome-groups.test.mjs`, `test/chrome-messages.test.mjs`, `test/chrome.test.mjs`, `test/fixtures/wide-render.json`, `package.json`, `GLOSSARY.md`, ADR 0006, 0007, 0032, and the cited specification lines. Every cited line number was checked against that head. No runtime or implementation validation is claimed here.

## Feature-critic report

[`critique-v1.md`](https://github.com/felipe3dfx/pi-workflow/blob/d47cfe24e04fda5ed71a5c7437590d8512e3290c/prototype/transcript-grouping/critique-v1.md): two runs, three lenses each, findings C1–C22, final verdict READY WITH WARNINGS. The only undisposed warning is C15, accepted by the user on 2026-12-03; every other finding is corrected, deferred to F-A or F-B, or accepted as a decision. The consolidated specification review is [`transcript-work-runs-review.md`](transcript-work-runs-review.md).
