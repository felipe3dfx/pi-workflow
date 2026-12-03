# Approved prototype: transcript grouping v2 (core)

Disposition: reference-only (user-confirmed). This file is the single current contract for folding the chat transcript into work runs. The static prototype in this directory (`index.html`, mode B) is its evidence; it loads no Pi runtime and no extension module. `README.md` is the working log.

Guiding rule: **inside a work run = the agent's work; outside = what the user says, what needs the user's action, and what changes course.**

Scope: the core only. Work runs fold into one run line, and the rows of an open work run are cursor stops. Child result cards, runtime notice cards, the advisor card, `ctrl+o`, and `ctrl+t` keep today's behavior. The rest of the earlier design moves to two follow-up features; see [Deferred](#deferred).

## Terms

- **Work run**: the maximal sequence of chat items between two breakers (Spanish UI copy: "tramo de trabajo"). It is the unit that folds.
- **Run line**: the one `+ …`/`− …` line that stands for a work run (Spanish UI copy: "línea de tramo").
- **Member**: a chat item inside a work run; an open work run renders its members as rows.
- **Breaker**: a chat item that ends a work run and never folds; the list is in [Work runs and breakers](#work-runs-and-breakers).

This contract does not use "group" or a bare "run" for these concepts (decision D18). The code identifiers `chrome-groups.ts`, `expandedGroups`, and `groupLabel` keep their names; they implement work runs and run lines. See [Glossary handoff](#glossary-handoff).

## Confirmed

### Work runs and breakers

- A work run is the maximal sequence of chat items between two breakers. Every non-empty work run renders as exactly one run line while closed, even with a single item or only thinking. Today's `maxVisible` threshold does not apply.
- Breakers never fold and render exactly as today:
  - assistant text blocks, including `# Questions`;
  - user messages;
  - child question cards (`asks · question N`);
  - child result cards (today's `◆ Subagent …` card, one card per result; consecutive cards do not fold);
  - the advisor card (today's `◇ Advisor` card, call and result), recognized by its tool name `advisor`, because `toolKind('advisor')` returns `tool`, which is a member kind;
  - operator questions (`ask_user_choice`, `ask_user_question`; today's `◆ Asked …` / `↳ …` rows);
  - the user's own `!command` turns;
  - runtime notice cards (`Exploration budget`, `Context`; today's cards);
  - native Pi notices (compaction summary, error, aborted turn).
- Everything else is the agent's work and belongs to the work run: tool calls of any kind (bash, read, grep/find, ls, edit/write, MCP, `tool_search`, codemode, `web_search`/`web_fetch`, `mem_*`, `todo`, the `spawn_child` launch, other tools) and thinking.
- A work run spans several assistant messages when no breaker sits between them.
- A turn that ends on a tool with no final text closes its work run at the next breaker, typically the next user message.

### Run line

- Format: `<glyph> <count> <noun>[, <count> <noun>]…`. Nouns carry no verbs and are plural when the count is not 1. Buckets appear in order of first appearance inside the work run.
- Nouns by kind: `command`, `read`, `skill`, `search`, `list`, `edit`, `MCP call`, `tool search`, `subagent`, `script`, `tool`, `thought`. Plurals add `s`, except `search` → `searches`.
- Counting is one per tool call with today's `toolKind` mapping: `find` and `grep` are `search`; a `read` of `SKILL.md` is `skill`; `spawn_child` is `subagent`; `edit`/`write` are `edit`. `web_search`, `web_fetch`, `mem_*`, `todo`, and every other unlisted tool are `tool`.
- One thought is one thinking run: consecutive thinking blocks in one assistant message render today as one `ThinkingHeader` and count as one `thought`. A thought-only work run reads `+ 1 thought`.
- Breakers are never counted. The advisor and operator questions are tool calls but breakers, so the `question` noun never appears.
- The line carries no duration.
- **Failure.** With at least one failed call, the run line appends ` · N failed` in the `error` color, even when N = 1, and names no command. The work run does not auto-expand.
- **Running.** While a member is running, the work run stays closed and its run line appends ` · <spinner> <label>` in cyan. `<label>` comes from one shared label function that both the member's compact row and the run line use. For a tool row it is the row's own label as its renderer draws it, without the glyph (for example `· ⠋ Run npm run check`); `codemode` reads `Run script` plus its `scriptDetail`, as `scriptRenderers` draws it, not `toolLabel`. For a running thought it is only the header's bold label: `Thinking…`, or the custom `hiddenThinkingLabel` when one is set, without the title, duration, or hint. With several members running, the most recently started one is shown. The run line never auto-expands or auto-collapses. A running thought stays inside its work run.
- **State order.** ` · N failed` comes first, then ` · <spinner> <label>`.
- **Truncation.** When the run line does not fit the available width, it is cut once, with a single `…`. The single-`…` rule applies to the whole run line: the running suffix takes the untruncated label, so a member row whose own label is already cut never adds a second `…`. The `+`/`−` glyph and the ` · N failed` suffix are never cut; the cut removes text from the end of everything else (the running suffix first, then the noun list). When the glyph, `…`, and the failed suffix cannot all fit, the run line keeps only the glyph and the failed suffix.

### Glyphs and expansion

- Glyph `+` collapsed, `−` (U+2212) expanded, both `dim`; the noun list is bold `muted`.
- Clicking the run line, or Enter with the transcript cursor on it, toggles it. Nothing else opens or closes a work run.
- An open work run renders its members below the run line, indented two columns, as today's compact rows and thought headers. Each row toggles its own detail (output, or diff with the `┃` bar) independently.
- The open state of a work run is keyed by its first member as (component, ordinal), so two work runs that start inside the same assistant message keep separate open states. It survives re-renders while the work run grows.
- Below 60 columns the run line follows NS-14's lane rule as today's `◈` group label does: its mark (NS-14, `docs/specs/narrow-screens.md:63`) sits in the shared 2-column glyph lane (NS-05, `:54`). This adds no behavior. The prototype does not render below 60 columns.

### Native keys (unchanged)

Confirmed by the user (decision D16).

- `ctrl+o` and `ctrl+t` keep Pi's native behavior. `ctrl+o` toggles every tool row's detail and every card that responds to it today (advisor, child result, runtime notice, compaction). `ctrl+t` toggles every thought's body.
- The `(ctrl+t to expand)` hint goes only on the latest collapsed thought that is visible. A thought inside a closed work run is not visible and does not take the hint.
- The open state of a work run is independent of both. Neither key opens or closes a work run. Members of a closed work run stay hidden behind its run line, whatever their expanded state. Opening the work run shows each member in the state the keys or its own click left.
- An expanded tool row or an open thought no longer escapes its work run: today's `transparent` step ends.

### Cursor

- The transcript cursor steps through heads in order. While a work run is open, its member rows are cursor stops too. Enter toggles the stop under the cursor. No key binding is added.
- `pointAt` marks a head by replacing its first glyph with `▸` in `accent`. Today's set `◆◇◈` stays unchanged. On a run line it also recognizes the leading `+` or `−`, and only there, so a `+` or `−` inside other text is never replaced.

### Risks

- **Risk accepted by the user (2026-12-03, this session), C15.** With D16, native `ctrl+o` has no visible effect on the tool rows inside closed work runs: their detail opens, but they stay hidden behind the run line. The footer hint `Ctrl+O expand` (NS-26, `docs/specs/narrow-screens.md:75`) and the cards' `(ctrl+o to expand)` hints stay true only for cards and for the rows of open work runs.

## Falsifiers

- A work run that renders zero or more than one run line while closed, including a work run split by an assistant-message boundary.
- A breaker hidden inside a work run, or counted in a `+ …` run line; a child result, runtime notice, or advisor card that renders differently from today.
- Two consecutive thinking blocks in one assistant message counted as two thoughts.
- A failure missing from the closed run line; a closed run line that shows a duration.
- A running work run that auto-expands, or whose running suffix differs from the label the shared label function gives its active member's row (a `codemode` suffix other than `Run script …`; a thought suffix that carries the title, duration, or hint).
- An advisor call counted in a run line or folded into a work run because `toolKind('advisor')` returns `tool`.
- Two work runs in one assistant message that share one open state.
- A `(ctrl+t to expand)` hint on a thought inside a closed work run, or missing from the latest visible collapsed thought.
- A cut run line with more than one `…` (including a `…` carried from a cut member row label), a cut `+`/`−` glyph, or a cut ` · N failed` suffix; a cut that removes text while the full run line fits.
- A member that cannot be reached within two clicks or two Enters.
- A closed work run whose glyph is not `+`, or an open work run whose glyph is not `−`.
- A `ctrl+o` or `ctrl+t` that opens or closes a work run, or shows a member of a closed work run.
- A cursor on a run line that leaves its `+`/`−` unmarked; a cursor that changes how `◆`, `◇`, or `◈` heads are marked today.

## Glossary handoff

Proposed `GLOSSARY.md` entries. The glossary edit is owned by `domain-modeling` during `to-spec`; this contract does not edit `GLOSSARY.md`.

### Work run

The maximal sequence of chat items between two breakers in the chat transcript: the agent's tool calls and thinking. A closed work run renders as one run line. Spanish UI copy: "tramo de trabajo".

Not a **Group** (`GLOSSARY.md:181`, the children launched by one parent `codemode` call) and not a **Run state** (`GLOSSARY.md:107`, where a child session is in its run). A work run belongs to the transcript of one session and says nothing about children.

_Avoid_: group, run, fold, span

### Run line

The one line that stands for a work run: `+` and its noun counts while closed, `−` while open, with ` · N failed` and the running suffix when they apply. Spanish UI copy: "línea de tramo".

_Avoid_: group header, group label, summary line

### Breaker

A chat item that ends a work run and never folds: assistant text, user messages, child question and result cards, the advisor card, operator questions, the user's own `!command` turns, runtime notice cards, and native Pi notices. Breakers render as today and are never counted in a run line.

_Avoid_: separator, boundary item

## Implementation boundary

The code keeps its current identifiers (`chrome-groups.ts`, `expandedGroups`, `groupLabel`, `header`); they implement work runs and run lines.

- `extensions/chrome-groups.ts`:
  - `step` and `spans`: a work run is the maximal sequence of non-breaker segments. Advisor and `ask_user_*` tool rows, child result cards, and every `block` are breakers. The advisor is a breaker by tool name (`advisor`), through a `Seg` flag or a new `Kind` set in `rowOf`; `toolKind` itself stays unchanged and keeps returning `tool` for it. A test asserts that an advisor row next to other tool rows splits the work run and is not counted. Open and running members stay in the work run (no `transparent`). The `maxVisible` pass and the consecutive-card pass are removed.
  - `groupLabel`: builds the run line. The noun format, first-appearance order, ` · N failed`, the running suffix, the single-`…` truncation, and the `+`/`−` glyph replace the `◈` label and the past/present-tense words.
  - The running suffix and the member row share one label function: a tool row's label as its renderer draws it (`toolRow` in `extensions/compact-tools.ts`, including `codemode`'s `Run script` plus `scriptDetail` from `scriptRenderers`, not `toolLabel`), and for a running thought the header's bold label (`label` in the `ThinkingHeader` header, `Thinking…` or the custom `hiddenThinkingLabel`). `Seg` and `markThought` must carry that untruncated label so `groupLabel` can read it. `words` no longer feeds the run line; `folding` no longer applies; `toolKind` is unchanged and feeds the nouns.
  - The open-state key of a work run is its first member's (component, ordinal), not `first.child` alone: thought segments split one `AssistantMessageComponent`, so two work runs can start in one assistant message.
  - `renderChat` and the `header` component: one run line per work run, toggled by click or Enter, independent of `tool.expanded`; open work runs emit member rows as heads.
  - `pointAt`: gains `+`/`−` on run lines. It receives the head kind (`Head["kind"]`) and matches `+`/`−` only for run-line heads.
- `extensions/chrome-messages.ts`: `markThought` keeps marking one region per thinking run, so the count is one per region. `ThinkingHeader` keeps today's rendering and renders only as a member row of an open work run. `shared.latestCollapsed` picks the `(ctrl+t to expand)` hint only among thoughts that are visible, that is, not inside a closed work run.
- No change to `advisor-card.ts`, `advisor.ts`, `child-result-card.ts`, `runtime-notice-card.ts`, or the `ctrl+o`/`ctrl+t` bindings.

## Supersedes

On implementation, this contract replaces exactly these lines:

| Source | Replaced text | Replacement |
|---|---|---|
| `docs/specs/child-session-delegation.md:103` | "Thinking keeps Pi's native one-line collapse." | A thought counts in its work run's run line; its one-line header appears only as a member row of an open work run. The rest of :103 (closed tool is one line, global expand) stands. |
| `docs/specs/narrow-screens.md:63` (NS-14) | "`◈` group" mark | `+` closed run line, `−` open run line. The rest of NS-14 stands. |
| `docs/specs/narrow-screens.md:161` (S4 exit criterion) | `◈` in the glyph-width list `◐ ▸ ▎ ◈ – ✗ ✓ ○ ⠋` | `−` (U+2212, East Asian Width ambiguous, as `◈` was) replaces `◈`; `+` is ASCII. |
| `docs/specs/narrow-screens.md:202` (S-02) | "the chat group label row" | The `+`/`−` run line. It stays a margin site in `chrome-groups.ts`. |
| `docs/specs/narrow-screens.md:245` | "tool and group rows in the lane" | The `+`/`−` run line and the member rows of an open work run in the lane. |
| `docs/specs/narrow-screens.md:246` | "the chat group header and row clamp through `patchChat`" | The run line and the member row clamp through `patchChat`. |

Current behavior that no spec line states, also replaced: today's `◈` group label with past/present-tense verbs, the `folding` kinds, the `maxVisible` partial fold, the fold of consecutive child result cards, the `transparent` escape of expanded tools and open or running thoughts, and a lone thought outside any `◈` group.

Stale in feature briefs (history, not specs; no edit required): `docs/features/narrow-screens.md:87`, `:142`, `:176` name `◈` as today's group mark, and `docs/features/narrow-screens.md:39` and `docs/features/narrow-screens-review.md:57` keep `◈` in the glyph-width list `◐ ▸ ▎ ◈ – ✗ ✓ ○ ⠋`.

Not superseded:

- `docs/adr/0006-harness-owns-compact-tool-rendering.md:9`. Tool rows stay compact, one line closed, with the thick bar open, and Pi's global expand still opens and closes them. Inside an open work run a thought keeps today's rendering and `ctrl+t`. The ADR does not govern folding: today's `chrome-groups.ts` already folds thoughts into `◈` groups.
- `docs/specs/advisor.md:133-137`, `:182`, `:220` (R5). The advisor card, its `◇` pointer, and `ctrl+o` expanding it stay as today. `pointAt` keeps `◆◇◈`. The `+`/`−` addition is a separate change listed here. Deferred to F-A.
- `docs/specs/narrow-screens.md` NS-20 (`:69`, advisor card), NS-22 (`:71`, runtime notices), NS-26 (`:75`, footer `Ctrl+O expand`), and S-06 (`:209`, `RuntimeNoticeCard`). Deferred to F-A and F-B.

## Tests replaced

`test/chrome-groups.test.mjs`. These tests encode rules that the core removes, and they must be rewritten:

- `:182` `◈` labels, `folding` kinds, commands and MCP calls as rows outside `◈` groups, and a lone `◆ Thought` (becomes `+ 1 thought`).
- `:207` and `:216` present-tense headers (become the running suffix: the active row's label).
- `:225` `maxVisible` keeps the last ten rows.
- `:241` `ctrl+o` dissolves the `◈` groups (becomes: `ctrl+o` leaves every work run closed; see D16).
- `:255` `◈` header text, and a bash row outside the `◈` group.
- `:293`, `:329`, `:361` `◈` header text (the fold and open-state behavior they test stands).
- `:305` an expanded first member renders outside its closed `◈` group (becomes: it stays hidden in its closed work run).
- `:391` consecutive child result cards fold into `◈ Ran 3 subagents` (becomes: each card is a breaker).
- `:738`, `:1016`, `:1046`, `:1102` narrow `◈` group label and lone `◆ Thought` text (the lane and mouse behavior they test stands).

- `:959` golden test "at 60 and 100 terminal columns the transcript renders the base's bytes": its `wideBytes.transcript` bytes change with the run lines, so `test/fixtures/wide-render.json` must be regenerated (the `transcript` entry, plus `stamp` and `markdown` if their bytes change because they hold tool or thinking rows; `test/chrome.test.mjs:1097` reads the same file for the status row, whose bytes do not change).

These tests keep their intent but need new fixtures, because a lone tool row or thought now sits behind a `+` run line that must be opened first: `:453`, `:471`, `:492`, `:509`, `:605`, `:628`, `:662`, `:755`, `:848`, `:1005`, `:1077`. `:544` (advisor `◇` pointer) keeps its assertion but must open the work run around its `bash` row.

`test/chrome-messages.test.mjs`: none replaced. Its `Thought for Ns` tests (`:296`, `:318`, `:386`, `:409`, `:685`) render `AssistantMessageComponent` directly, and the header is unchanged as a member row. `test/advisor-card.test.mjs` is untouched in v1.

## Deferred

The user's decisions below stay as starting input for two follow-up features. They are not part of v1. Their full text stays in `README.md` under "Grill decisions" and "Advisor card".

- **F-A, advisor card with verdict:** G8 (verdict-first head, tone colors, metadata only when expanded), G9 (`▌` bar in the tone color), and the advisor output contract (`Verdict: proceed|conditions|stop — <short verdict>`). It touches `advisor.md` and NS-20.
- **F-B, notices inside the work run and global shortcuts:** G1 (runtime notices as one line under the run line, not breakers), G5 (`ctrl+o` opens every work run one level; `ctrl+t` only inside open work runs), G7 (`ctrl+o` as the single global expand, including advisor and compaction), and G10 (`ctrl+o` opens the notice lines). It touches ADR 0006, NS-22, NS-26, and S-06, and must name a verified key-interception mechanism (critique C3).

## Decision record

Source for every row: this pi session, 2026-12-03.

| ID | Decision | Resolver | Status | Supersedes |
|---|---|---|---|---|
| D1 | Every work run between breakers folds into one run line, including single-item and thought-only work runs (G2) | user | confirmed | `maxVisible` partial fold; lone thought |
| D2 | Breakers: assistant text, `# Questions`, user messages, child question and result cards, advisor card, operator questions, user `!command`, runtime notice cards, native Pi notices | user | confirmed | v1's "runtime notices are not breakers" (G1), v1's model or thinking-change breaker (C11) |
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
| D15 | `pointAt` recognizes `+`/`−` on run lines; `◆◇◈` unchanged | feature (critique C2) | confirmed | — |
| D16 | The open state of a work run is independent of native `ctrl+o`/`ctrl+t`; neither opens or closes a work run; members of a closed work run stay hidden | user (derived by the parent from D1 and D6, then confirmed by the user) | user-confirmed | `transparent` step; test `:241`, `:305` |
| D17 | C10: truncation cuts the run line once with a single `…`, never cutting the glyph or ` · N failed` (only those two stay when both cannot fit with `…`); the running suffix is ` · <spinner> <active member's compact row label>` (`Thinking…` for a running thought). The staged cut, the 20-column floor, and the present-verb table are removed | user | confirmed (critique C10 accepted) | v1 truncation stages and 20-column floor; `running <command>` / `words[kind][1]` suffix grammar |
| D18 | C8: the folded sequence is a "work run" ("tramo de trabajo") and its `+ …`/`− …` line is a "run line" ("línea de tramo"); "group" is no longer the contract term. Code identifiers keep their names. Glossary entries are proposed in [Glossary handoff](#glossary-handoff) and registered by `domain-modeling` during `to-spec` | user | confirmed (critique C8 accepted); glossary edit pending in `to-spec` | contract terms "group", "run", and "summary line" |

## Corrections from critique run 2

C13, C14, C16, C17, C19, C20, C21, and C22 (`critique-v1.md`, "Segunda ejecución") are corrections derived from confirmed decisions, not new decisions, so they add no decision-record row. C13: the below-60-column rule only references NS-14. C14: the advisor breaks by tool name. C16: one shared label function for the row and the running suffix. C17: state order. C19: golden test `:959` and `wide-render.json`. C20: stale glyph-width lists. C21: the term Breaker. C22: open-state key, visible `ctrl+t` hint, and `pointAt` head kind. C15 is a risk accepted by the user (2026-12-03); see Risks; see [Risks](#risks).

## Evidence

- `index.html?mode=b` renders every confirmed state; `?mode=a` is today's rendering for comparison, and `&open=all` opens every B work run one level.
- `checks/static.sh [index.html] [out dir]`: tag balance, `node --check` on the inline scripts, and headless `--dump-dom` presets without `data-error`.
- `node checks/interact.mjs [index.html|URL] [port]`: drives the page through the Chrome DevTools Protocol and asserts the checklist states and the rules above. These include the C7 count, the `▸` pointer on `+`/`−` heads, breakers rendered as today's cards, native `ctrl+o`/`ctrl+t` never toggling a work run, the single-`…` truncation that keeps ` · N failed` (C10), and a running suffix equal to the active member's row label from the shared label function, including `codemode`'s `Run script` and a custom thinking label (C10, C16). They also check that the advisor breaks by tool name while `toolKind('advisor')` stays `tool` (C14), that a cut member label adds no second `…` (C16), and that the `(ctrl+t to expand)` hint lands only on a visible thought (C22).
