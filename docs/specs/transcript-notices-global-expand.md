# Runtime Notices Inside the Work Run and Global Expand

Status: approved specification, READY WITH WARNINGS (R1–R8 risk accepted); not implemented. Tracker state is authoritative. Specification identity: `transcript-notices-global-expand/specification-2` (restart from `to-tickets`, 2026-12-07; see [Restart from to-tickets](#restart-from-to-tickets-2026-12-07)); it replaces `transcript-notices-global-expand/specification-1`. Definition package: `transcript-notices-global-expand/definition-1`, the approved brief [`docs/features/transcript-notices-global-expand.md`](../features/transcript-notices-global-expand.md). Feature-critic handoff: `transcript-notices-global-expand/feature-review-4`, [`transcript-notices-global-expand-review.md`](../features/transcript-notices-global-expand-review.md), verdict READY WITH WARNINGS. Prototypes: commit `d47cfe24e04fda5ed71a5c7437590d8512e3290c` and spike commit `bad4d080222c1615cef973dd4939ca5b3c3ba253` on `prototype/notices-key-spike`, both disposition `reference-only`. Parent: #436. Consolidated specification review: [`transcript-notices-global-expand-review.md`](transcript-notices-global-expand-review.md).

Amended by [ADR 0035](../adr/0035-pi-1-10-0-is-the-single-pi-floor.md) for the Pi floor only: the host Pi, the three Pi peers in the packed package and RPC children now share the floor `>=1.10.0` (`>=1.11.0` since [ADR 0038](../adr/0038-pi-1-11-0-is-the-single-pi-floor.md)). This specification's Pi floor decisions and test expectations are historical: the `>=1.8.0` peer floor (D19, SD11–SD11d, the packed-manifest acceptance and the Pi floor slice) and the unchanged child Pi floor `>=1.4.0`. The Pi 1.8.0 spike evidence and every other decision stand as written.

This specification adds no functional decision. Two ambiguities found during synthesis were decided by the developer and recorded in the brief as D27 and D28; one structural question (the ADR that carries the Pi floor) was decided by the developer and is recorded under [Decisions taken during synthesis](#decisions-taken-during-synthesis). Structural decisions are labelled **Mandatory** (with source and necessity) or **Recommendation**.

## Restart from to-tickets (2026-12-07)

While drafting tickets, `to-tickets` recommended a restart for four concerns. The developer decided them on 2026-12-07 (resolver: developer; source: "to-tickets restart, 2026-12-07"). No other functional decision changes.

1. **Child question eligibility.** D21's "has a body to show" did not say when a child question card, whose body shows while closed, has anything to expand. Decision: a child question card is eligible when opening it reveals any row not shown while closed, such as the task text or the `alt+a  open in subagents view` instruction; if opening reveals nothing new, it is not eligible. Recorded as D29 in the brief and below. Evidence: `extensions/child-result-card.ts:329-348`.
2. **ADR 0029's presentation clause.** This specification left the mechanism for ADR 0029:15's "with no custom renderer" unresolved. Decision: [ADR 0034](../adr/0034-context-backstop-presented-by-its-card.md) supersedes that wording only; ADR 0029's `Status` gains a "Superseded by" line, and its triggers, threshold, arbitration, and steering are unchanged. See [Supersessions](#supersessions).
3. **Delivery order.** Slice 4 (notice lines) depends on slice 2 (single open state and local-gesture hints) and stays independent of slice 3. See [Delivery slices](#delivery-slices-input-for-to-tickets).
4. **#436's pre-spike historical text.** The issue text predates the spike and is historical; it needs no specification change.

## Problem

The operator reading the transcript still sees work runs cut by the `Exploration budget` and `Context` notice cards, because both runtime notices are breakers today (`docs/specs/transcript-work-runs.md:45`, `:81`). Pi's native `ctrl+o` toggles every tool row's detail and every card, but it shows nothing inside closed work runs: the detail opens behind the run line (accepted risk C15, `docs/specs/transcript-work-runs.md:259`). The `(ctrl+o to expand)` hints and the footer's `Ctrl+O expand` therefore promise an effect the operator cannot see. Source: #436; working log G1, G5, G7, G10 (developer, 2026-12-03).

## Solution

A runtime notice stops breaking the work run. It renders as one notice line directly under the run line of the work run it belongs to, whether that work run is open or closed, and opens with a click or Enter. A notice with no work run yet renders standalone in its place; a notice its renderer declines keeps today's plain rendering and today's breaker behavior.

The harness takes over Pi's `app.tools.expand` action (default `ctrl+o`, honoring rebinds) in its main editor. That action is the single global expand: if any eligible item in the transcript is closed, it opens all of them one level; if all are open, it closes all. Work runs, notice lines, and the cards `ctrl+o` opens today are eligible; a tool row's detail is not, and opens only through its own row. Hints stay true: a closed item advertises the key, an open item advertises its local gesture, and tool rows advertise the click.

## User stories

- As the operator, I read a work run without a runtime notice cutting it in two, and I still see the notice on one line under its run line.
- As the operator, I open or close one notice line, work run, or card with a click, or with Enter through the transcript cursor.
- As the operator, I press `ctrl+o` (or my rebind) once to open every work run and every card, and again to close them, including the ones scrolled off screen.
- As the operator, I open a tool row's detail only on that row; `ctrl+o` never floods the transcript with tool output.
- As the operator, every hint I see describes a gesture that does what it says.
- As the operator on a narrow screen, a notice line keeps its name, its metric when it fits, and the `›` affordance.
- As the operator with the transcript cursor active, `ctrl+o` stays global and the cursor stays.

## Authority and terminology

- Resolver of every functional decision: the developer, through the brief's decision record (D1–D29 and the unnumbered compaction row), the 2026-12-07 grill (Q1–Q7), the critique dispositions of runs 1–4 (2026-12-07), and the to-tickets restart (2026-12-07). This specification preserves each decision's resolver, source, status, and supersession below.
- Domain authority: `GLOSSARY.md`, state `present (root-selected)` per `docs/agents/domain.md`. No Domain Authority Handoff was supplied; the absence is admissible because the functional and semantic decisions are closed, and it is recorded as an evidence gap. **Work run**, **Run line**, and **Breaker** are glossary terms. Three entries are added to `GLOSSARY.md` with this package, approved by the developer (2026-12-07): **Runtime notice**, **Notice line**, and **Global expand**.
- Terms used here:
  - **runtime notice**: the `Exploration budget` notice (ADR 0028) or the `Context` notice (the Context backstop, ADR 0029), as a transcript item.
  - **notice line**: the one-line rendering of a runtime notice attached to its work run or standalone.
  - **segment**: the breaker-bounded stretch of the transcript in which a work run lives (D9).
  - **eligible item**: an item the global expand acts on; the closed list is in [Global expand](#global-expand-d2d5-d12d15-d17d18-d21d22-d24d25-d29).
  - **open state**: one item's expanded or collapsed state; each item has exactly one (D14).
  - **local gesture**: the gesture that toggles one item: a click, or Enter (Space on a row) through the transcript cursor.
  - **current transcript projection**: what `renderChat` would draw now for the whole chat, including items scrolled off screen (D24).
- Code identifiers keep their names (`ChromeEditor`, `RuntimeNoticeCard`, `renderChat`, `expandedGroups`, `compactToolRenderers`).
- Binding decisions:
  - ADR 0006 (`docs/adr/0006-harness-owns-compact-tool-rendering.md:9`): its clause "Opening and closing use Pi's global expand toggle" is superseded by [ADR 0033](../adr/0033-harness-owns-the-global-expand.md) (D20). Compact rows, the thick bar, and `registerToolRenderer` stay.
  - ADR 0007 as amended by ADR 0032: patches are idempotent, restored on quit, carry source notes, and have no version guard; tool-row renderers go through `registerToolRenderer`, not a patch (`docs/adr/0007-patch-pi-tui-internals-for-chrome.md:31`). Logic copied from Pi lives in the module that carries its source note (ADR 0032).
  - ADR 0028 and ADR 0029: triggers, thresholds, arbitration, and steering are unchanged. ADR 0029:15's "with no custom renderer" is a presentation statement that already diverged in `d48fc59`; it is superseded by [ADR 0034](../adr/0034-context-backstop-presented-by-its-card.md) for that wording only (restart decision 2). This feature changes presentation only.
  - ADR 0023: its statement of the host Pi floor (`docs/adr/0023-children-run-as-rpc-processes.md:46`) is amended by ADR 0033 (developer, to-spec question 1, 2026-12-07). The child Pi floor `>=1.4.0` is unchanged.
  - ADR 0031: the footer hides its hints while the operator question is open; unchanged.

## Decisions

"Supersedes" names the replaced current behavior or earlier decision.

| ID | Decision | Resolver | Source | Status | Supersedes |
|---|---|---|---|---|---|
| D1 | Exploration budget and Context notices do not break the work run; one line under the run line, clickable (G1) | developer | working log G1, 2026-12-03 | accepted | runtime notice cards as breakers (`transcript-work-runs.md:45`, `:81`) |
| D2 | `ctrl+o` opens or closes every work run one level; row details stay closed (G5); `ctrl+t` part restated by D16 | developer | working log G5, 2026-12-03 | accepted | `transcript-work-runs.md` D16 (`:59`) for `ctrl+o` |
| D3 | `ctrl+o` is the single global expand, including advisor and compaction (G7) | developer | working log G7, 2026-12-03 | accepted | Pi's native global toggle in the main editor |
| D4 | `ctrl+o` also opens the notice lines (G10) | developer | working log G10, 2026-12-03 | accepted | — |
| D5 | Take over `app.tools.expand` in `ChromeEditor` by replacing its slot in the editor's `actionHandlers` after Pi copies its handlers, keeping native precedence and rebinds; focused selectors and overlays keep their behavior | developer | grill Q1 and spike `bad4d08`, 2026-12-07 | accepted | — |
| D6 | One global state that only flips | developer | grill Q7, 2026-12-07 | superseded by D12 | — |
| D7 | Row details open only per row; native paths other than the harness `ctrl+o` (`ctx.ui.setToolsExpanded`, focused extension selector) keep Pi's behavior (deviation) | developer | grill Q2, 2026-12-07; corrected by C2 | accepted | ADR 0006's global-expand clause for row details |
| D8 | Notice lines directly under the run line, open or closed; transcript order | developer | grill Q6, S2, 2026-12-07 | accepted | — |
| D9 | One generic segment rule: attach to the work run of the segment; standalone in place when it has no member | developer | grill Q4, S3, 2026-12-07 | accepted | — |
| D10 | Wide notice line reuses today's collapsed head with real metrics, member-row indent, no spacer; fit without staged truncation | developer | grill Q3, S4, C6, 2026-12-07 | accepted | today's wide notice card's layout and hint placement |
| D11 | Narrow notice line `◆ <name> <metric>` with pinned `›`; action and status in the body | developer | grill Q5, 2026-12-07 | accepted | NS-22 and S-06 for the closed notice (`narrow-screens.md:71`, `:209`) |
| D12 | Global action computed from visible eligible items: open all if any is closed, else close all; open items advertise their local gesture | developer | critique C5, 2026-12-07 | accepted; refined by D24 | D6 |
| D13 | Eligible set: every card `ctrl+o` opens today except tool row details, plus work runs and notice lines; opened per instance with `setExpanded` | developer | critique C4, 2026-12-07 | accepted; refined by D21 | — |
| D14 | One open state per item, last writer wins; no harness global flag | developer | critique C2/C11, 2026-12-07 | accepted | the OR of Pi's flag and the card's local state |
| D15 | New items start closed; no explicit reset requirement | developer | S1, 2026-12-07 | accepted | — |
| D16 | `ctrl+t` keeps Pi's native toggle; only its visible effect is limited to open work runs | developer | critique C8, 2026-12-07 | accepted | — |
| D17 | With the transcript cursor active, `ctrl+o` stays global and the cursor stays | developer | review run-1 closure, 2026-12-07; spike case 5 as boundary evidence only | accepted | today's cursor exit on `ctrl+o` (spike 5a) |
| D18 | Pi's expand status is suppressed for the harness `ctrl+o` | developer | critique C12, 2026-12-07 | accepted | — |
| D19 | Raise the Pi peer range to `>=1.8.0` | developer | spike (b), 2026-12-07 | accepted | peer range `>=1.6.0` |
| D20 | A new ADR supersedes ADR 0006's global-expand clause, drafted by `domain-modeling` in the `to-spec` package | developer | critique C3, 2026-12-07 | accepted | ADR 0006:9, global-expand clause only |
| — | Compaction keeps native click only (S5) | developer | S5, 2026-12-07 | accepted | — |
| D21 | The eligible set is the closed list in scenario 8; adds child question cards | developer | critique run 2, R2-1, 2026-12-07 | accepted; refined by D29 | D13's open-ended set |
| D22 | `!command` shows the key without a direction when open (neutral hint exception) | developer | critique run 2, R2-2, 2026-12-07 | accepted | Pi's `(<key> to collapse)` on an open `!command` |
| D23 | A plain-fallback notice keeps today's breaker behavior and is not attached | developer | critique run 2, L1-20, 2026-12-07 | accepted | — |
| D24 | Eligibility is over the current transcript projection, including off-screen items | developer | critique run 2, L1-16/L2-06, 2026-12-07 | accepted | D12's "visible" |
| D25 | A user `!command` is eligible, in the chat or in Pi's pending dock, when its collapsed preview would hide output at the current width, regardless of its current open state | developer | critique run 3, R3-1; editorial correction Q1 of run 4, 2026-12-07 | accepted | — |
| D26 | Open native cards without a hint today stay hint-free | developer | critique run 3, R3-L2-01, 2026-12-07 | accepted | — |
| D27 | The local-gesture hint text is `(click to collapse)` on an open item and `... (N more lines, click to expand)` on a tool row | developer | to-spec question 1, 2026-12-07 | accepted (editorial addition resolving an ambiguity) | `(<key> to collapse)` on open harness cards; Pi's `ctrl+o to expand` on fallback rows |
| D28 | An expanded advisor card stays hint-free (scenario 10); its delta is only the gesture wording (`app.tools.expand` is now the harness global action) | developer | to-spec question 1, 2026-12-07 | accepted (editorial addition resolving an ambiguity) | `advisor-verdict-card.md:116` gesture wording |
| D29 | A child question card is eligible when opening it reveals any row not shown while closed (for example the task text or the `alt+a  open in subagents view` instruction); if opening reveals nothing new, it is not eligible (`extensions/child-result-card.ts:329-348`) | developer | to-tickets restart, 2026-12-07 | accepted | D21's "has a body to show" for child question cards |

### Decisions taken during synthesis

| ID | Decision | Resolver | Source | Status |
|---|---|---|---|---|
| TS1 | ADR 0033 also records "Amends: ADR-0023, only its statement of the host Pi floor"; ADR 0023's `Status` gains an "Amended by ADR 0033" line, as ADR 0024 did | developer | to-spec question 1 (Q3), 2026-12-07 | accepted; structural, not functional |
| TS2 | Synthesis reading: an open user `!command` shows `(<key>)`, the key alone (D22) | developer | to-spec question 1, 2026-12-07 | accepted reading |
| TS3 | Synthesis reading: with no eligible item, the harness `ctrl+o` changes nothing and never calls Pi's native toggle | developer | to-spec question 1, 2026-12-07 | accepted reading |
| TS4 | Synthesis reading: with the editor's autocomplete open, the harness action runs, as Pi's native toggle does today (spike case 4d) | developer | to-spec question 1, 2026-12-07 | accepted reading |

## Required behavior

"Today" means the rendering of `main` at `7157c59`. Widths below 60 terminal columns are "narrow"; 60 and above are "wide".

### Runtime notice attachment (D1, D8, D9, D15, D23)

- A runtime notice is neither a breaker nor a member. It is an uncounted annotation of the work run in its segment. It never changes that work run's member counts, ` · N failed` suffix, running suffix, or open-state identity (first real member and ordinal, `extensions/chrome-groups.ts:415-439`, `:465-490`).
- Its notice line sits directly under the run line, whether the work run is open or closed. When it is open, notice lines come before the member rows. Several notices in one segment keep transcript order.
- A notice that arrives before any member of its segment, for example right after a user steer or an advisor result, renders standalone, one line, in its own place. When a member arrives later in the same segment, the notice attaches to that work run. A notice never crosses a breaker.
- Only emitted notices render. When both notices trigger on one tool result, only Context is emitted (ADR 0029:17); notices on different results coexist.
- A notice record whose renderer declines it (missing facts) keeps Pi's plain custom-message rendering in its chronological place, is not attached, and stays a breaker as today (D23).
- A notice line starts closed (D15).

### Notice line, wide (D10)

- At 60 columns and above, the notice line is today's collapsed head built by the existing renderers with real metrics (`extensions/exploration-budget-card.ts:27-36`, `extensions/context-backstop-card.ts:15-54`; fixtures `test/exploration-budget-card.test.mjs:61-73`, `test/context-backstop-card.test.mjs:65-95`), at the member-row indent, without Pi's leading spacer row.
- The line fits its width. The pinned affordance (the hint, or `›`) is never lost; the meter goes before any number; no number is cut in half. Everything the line drops is reachable when the notice is open.

### Notice line, narrow (D11)

- Below 60 columns the notice line is one line `◆ <name> <metric>` with `›` pinned whenever a cell is available.
- When it does not fit, the title yields first; a metric that cannot fit whole is omitted.
- The `→` action, the status line, and full values move into the open body.
- The narrow `›` is the notice line's affordance; it carries no key hint.

### Opening one item (scenario 7, S5)

- A click on a notice line, a run line, or a card head, or Enter on a cursor stop, toggles that item only.
- The compaction card keeps Pi's native click; it gains no cursor stop and no Enter.
- Compaction into notice lines adds no cursor stop.

### Global expand (D2–D5, D12–D15, D17–D18, D21–D22, D24–D25, D29)

- The harness owns `app.tools.expand` in the main editor. It answers on every key bound to that action, and on none when the binding is empty. Pi's precedence is kept: any earlier editor check or earlier action in Pi's order still wins for a shared key (spike case 4).
- On each press, the harness reads the eligible items in the current transcript projection, including items scrolled off screen. If any is closed, it opens every eligible item; if all are open, it closes every eligible item. With no eligible item, nothing changes (TS3).
- Eligible, as a closed list (D21):
  - work runs;
  - notice lines;
  - advisor, compaction, child result, branch summary, and skill invocation cards that have a body to show;
  - child question cards whose opening reveals any row not shown while closed, such as the task text or the `alt+a  open in subagents view` instruction (D29);
  - user `!command` items, in the chat or in Pi's pending dock (nothing else from the dock), when their collapsed preview would hide output at the current width, whether they are open or closed now (D25).
- Not eligible: a running advisor; a card with nothing to expand; a child question card whose opening reveals nothing new (D29); tool row details; thoughts; other extensions' custom entries; surfaces outside the transcript (startup resource sections, footer, widgets).
- Opening is one level: a work run opens to its member rows; no member's detail opens.
- Each item has one open state. The last actual per-instance write wins: a click, the harness global expand, or Pi's native `setExpanded`. A native global call whose flag is unchanged writes nothing. The harness keeps no global flag of its own (D14).
- New items start closed and do not inherit the harness expand. After a native global expand, Pi seeds new items from its own flag (D7, R3).
- An open `!command` keeps its open state when Pi moves it from the dock into the chat.
- The harness global expand never changes Pi's tools-expanded flag and never posts Pi's `Tool output: expanded/collapsed` status (D18). Native paths keep that status.
- With the editor's autocomplete open, the harness action runs (TS4).

### Row details (D7, scenario 9, D27)

- The harness global expand never opens or closes a tool row's detail. A detail opens only by click on the row, or Enter or Space on it through the transcript cursor.
- A tool row whose hint today reads `ctrl+o to expand`, including Pi's fallback result rows, reads `... (N more lines, click to expand)` instead (D27). This holds when the tool has no result renderer and when its result renderer throws. It goes through `registerToolRenderer`, with no new patch.
- The guarantee covers rows whose renderer the harness can wrap. A renderer another extension resolves first without delegating keeps Pi's fallback hint (R6).

### Hints (scenario 10, D22, D26, D27, D28)

- Hints appear only where a card shows one today.
- A closed eligible item that shows a hint today advertises the configured key to expand, `(<key> to expand)`. A hint the harness renders (work runs have none; notice lines, advisor, child result, and child question cards) shows no key hint when the action is unbound. Pi's own closed hints on compaction, branch summary, skill invocation, and `!command` items are native text: with the action unbound they still render with an empty key, such as `( to expand)` (deviation; R8 risk accepted (developer, 2026-12-07, to-spec), see [Approved deviations](#approved-deviations)).
- An open item advertises its local gesture, `(click to collapse)` (D27).
- An open user `!command`, which has no local gesture, shows `(<key>)`, the key alone (D22, TS2).
- An expanded advisor card stays hint-free, as today (D28).
- Native compaction, branch summary, and skill cards stay hint-free when open, as today (D26); their local gesture is Pi's native click.
- The narrow `›` is the notice line's affordance.
- The footer `Ctrl+O expand` (NS-26) stays.

### Transcript cursor (D17)

- With the transcript cursor active, the key bound to `app.tools.expand` runs the global expand and the cursor stays active.
- If the global close hides the selected row, the cursor moves to that row's run line.

### Focus elsewhere and native paths (D7, scenario 12)

- With an extension selector focused, Pi's native global toggle runs: it opens every row detail and posts Pi's status.
- With an overlay focused, the overlay keeps its own handling.
- `ctx.ui.setToolsExpanded` keeps Pi's behavior.
- The Fleet view keeps its own local matching of `app.tools.expand` and `app.thinking.toggle` (`extensions/children-view.ts:1322-1323`).

### `ctrl+t` (D16)

- Pi's native toggle changes every thought's state. Only thoughts in open work runs change visibly; a hidden thought shows the current state when its work run opens. `ctrl+t` never opens a work run.

### Falsifiers

The implementation is wrong if any of these is observed:

1. A runtime notice rendered by its card that splits a work run, is counted in a run line, or changes its failure suffix, running suffix, or open state.
2. A notice line attached across a breaker, placed anywhere but directly under its run line (before member rows), or out of transcript order.
3. A declined notice rendered as a notice line or attached to a work run.
4. A notice line wider than its width, with a cut number, with a lost affordance, or with the meter dropped after a number.
5. A `ctrl+o` press that opens or closes a tool row's detail, changes Pi's tools-expanded flag, or posts `Tool output: …`.
6. After a `ctrl+o` press with at least one eligible item closed, any eligible item closed, including off-screen ones; after a press with all open, any eligible item open.
7. A non-eligible item, other extensions' custom entries included, toggled by the harness `ctrl+o`.
8. A card opened by a click that `setExpanded(false)` or the harness close does not close; a native global call with an unchanged flag that changes an item.
9. A hint that names a gesture that does not do what it says, or a hint where the card shows none today. With a bound key, at wide widths: a closed eligible item that shows an expand hint today without `(<key> to expand)`; an open notice line, child result card, or child question card without `(click to collapse)`; a wrappable tool row showing `ctrl+o to expand`; an open `!command` showing anything but `(<key>)`; any hint on an expanded advisor card, on an open native compaction, branch summary, or skill card, or on a run line. Below 60 columns: a closed notice line without its pinned `›`, or any notice line showing key or collapse text. With the action unbound: a hint the harness renders that shows a key hint.
10. A rebind of `app.tools.expand` that the harness ignores, an empty binding that still triggers it, or a shared key whose native winner changes.
11. With the cursor active, `ctrl+o` that ends cursor mode, or a global close that leaves the cursor on a hidden row.
12. A `ctrl+t` press that opens a work run.

## Implementation decisions

Terms follow the `codebase-design` vocabulary: module, interface, implementation, seam, adapter, depth, leverage, locality. Line numbers refer to `main` at `7157c59`; Pi lines refer to the installed Pi 1.8.0.

| ID | Decision | Evidence | Reason and necessity | Label |
|---|---|---|---|---|
| SD1 | The takeover lives in `ChromeEditor`'s `actionHandlers` map: when Pi copies its handlers after the factory returns, the `app.tools.expand` slot holds the harness handler and Pi's handler is kept aside. No `registerShortcut`, no factory-time `onAction`, no `keybindings.matches` before `super.handleInput` | `InteractiveMode.setCustomEditorComponent` copies handlers with `actionHandlers.set` (`interactive-mode.js:2400-2452`, `:2450`); spike cases 0, 1, 4 (negative controls fail), 8 (copy order and `/reload`) | D5 fixes the insertion point; the rejected points lose the action or steal shared keys | **Mandatory** (D5; spike `bad4d08`) |
| SD1a | Implement the slot as a small `Map` subclass whose `set` stores the harness handler for `app.tools.expand` and keeps the native one; build a fresh map on each editor install | Spike sketch `ExpandSlot`; case 8 (fresh map per install, `/reload` through `resetExtensionUI`) | Smallest interface that keeps Pi's insertion order and survives re-installs | Recommendation |
| SD2 | On every press, eligibility and each item's open state are read fresh from the current transcript projection, off-screen items included; the action writes each item's open state per instance and never through `ctx.ui.setToolsExpanded` or Pi's tools-expanded flag | D24 (projection, off-screen included); D14 (no global flag); D18 (no status); spike case 9 (per-instance `setExpanded` is selective on all seven card kinds, flag stays `false`, no status) | The decision rule (any closed → open all, else close all) must see every eligible item at press time; a cached state or a global flag would violate D14, and writing Pi's flag would open row details and post Pi's status (D7, D18) | **Mandatory** (D12, D14, D18, D24; spike case 9) |
| SD2b | Put the action in one global-expand module whose interface is one call, "toggle all eligible items now", hiding eligibility, the decision rule, and the writes | Six item families with different state holders; the editor needs only one entry point | Depth and locality: the rule and the family adapters change in one place; callers learn one call | Recommendation |
| SD2a | Put one adapter per item family at the internal seam of the SD2b module: work run (writes `expandedGroups`), notice line, tool-hosted harness card (advisor in `ToolExecutionComponent`), custom-message harness card (child result, child question), native card (compaction, branch summary, skill invocation), user `!command` (chat and pending dock). Each adapter answers "eligible?", "open?", and "set open" | Brief shared capability: "A per-family eligibility and state adapter reads fresh projected state; no global flag"; six families with different state holders | Several adapters make the seam real; each family's eligibility rule (body to show, new rows on opening for a child question card, hidden output at the current width, running advisor) stays local to its adapter | Recommendation |
| SD3 | Each harness card has one open state that a click, the harness global expand, and Pi's `setExpanded` all write; the last write wins. Today's OR of Pi's `expanded` with the card's local `opened` map is removed | `RuntimeNoticeCard.open()` (`extensions/runtime-notice-card.ts:83-85`); `ResultCard.open()` (`extensions/child-result-card.ts:289-291`); spike "discovered behavior" 3: `setExpanded(false)` does not close a clicked card | D14 and falsifier 8; critique C5 (the OR model cannot close locally) | **Mandatory** (D14; critique C5) |
| SD3a | Keep each card's open state where it survives re-creation (keyed by its message, as `opened` is today) and make `setExpanded` write that same state | `opened` maps (`runtime-notice-card.ts:51`, `child-result-card.ts:48`); Pi re-creates custom-message components on re-render | One state holder per card keeps the last-writer rule local to the card | Recommendation |
| SD4 | The work-run adapter writes the existing open state keyed by (first member component, ordinal); notices never become the key | `header` and `renderChat` (`extensions/chrome-groups.ts:415-439`, `:465-490`) | Brief invariant: work-run identity unchanged by notices (D1) | **Mandatory** (D1, D2; brief invariant) |
| SD5 | Attachment happens in the `renderChat` projection: a runtime notice rendered by `RuntimeNoticeCard` is neither a breaker nor a member; its rendered lines move under the run line of its segment's work run, with their mouse targets and cursor stops. Component order in the chat container is unchanged. A declined notice is not recognized and stays a breaker | `renderChat` builds segments and hidden sets (`chrome-groups.ts:453-616`); `RuntimeNoticeCard` already marks itself (`markToggle`, `runtime-notice-card.ts:80`); brief invariant "notice hoist moves rendered lines with their mouse targets and cursor stops; component order unchanged; no new Pi patch" | D1, D8, D9, D23; the projection is the only place that sees segments and run lines together | **Mandatory** (D1, D8, D9, D23; brief invariant) |
| SD5a | Recognize a notice segment through a mark set by `RuntimeNoticeCard`, not by message type, so a declined record (Pi's plain rendering) is never hoisted | `markToggle(this)` in the card constructor; renderers return `undefined` on missing facts (`exploration-budget-card.ts:22-26`) | Ties attachment to "rendered by the card", which is exactly D23's line | Recommendation |
| SD6 | `RuntimeNoticeCard` renders the notice line: wide, today's `wideLine` with real metrics at the member-row indent and without the spacer, fitted by D10; narrow, `◆ <name> <metric>` with the pinned `›` and the D11 yield order; the action, status, and full values only in the open body | `wideLine`/`wide`/`narrow`/`narrowHead` (`runtime-notice-card.ts:113-175`); `NoticeParts` already separates title, metric, action, status (S-06) | D10, D11; both notices share one card, so one change covers both | **Mandatory** (D10, D11) |
| SD6a | Keep the fit rules inside `RuntimeNoticeCard`; the two renderers keep building `NoticeParts` only | `exploration-budget-card.ts:27-36`, `context-backstop-card.ts:43-54` | Locality: one fit implementation for both notices | Recommendation |
| SD7 | Hint text per scenario 10: closed eligible item `(<key> to expand)` from `keyText("app.tools.expand")`, none when unbound for the hints the harness renders; open harness card or notice line `(click to collapse)`; open `!command` `(<key>)`; expanded advisor and open native compaction, branch summary, and skill cards unchanged (no hint) | `expandHint` (`child-result-card.ts:200-208`) and the notice's own hint (`runtime-notice-card.ts:161-164`) print `(<key> to collapse)` today; Pi's `BashExecutionComponent` prints `(<key> to collapse)` (`bash-execution.js:146`) | D22, D26, D27, D28 | **Mandatory** (D22, D26, D27, D28) |
| SD7a | Change the open `!command` hint inside the existing `BashExecutionComponent` render wrapper of the message patch set, with no new patch target; a copy of Pi logic, if any, carries a source note in its module | Existing targets `wrapRowRender`/`wrapRowMouse` on `BashExecutionComponent` (`extensions/chrome-messages.ts:813-826`); ADR 0032 | Highest useful existing seam; ADR 0007/0032 keep patches in their registered sets and copied logic beside its note | Recommendation |
| SD8 | Tool-row hints go through `compactToolRenderers` (`registerToolRenderer`): every row the harness can wrap gets a result renderer, including tools with a `renderCall` and no `renderResult` and tools whose `renderResult` throws, so Pi never reaches `createResultFallback`. The preview keeps Pi's ten lines and reads `... (N more lines, click to expand)` | `usesFallback` leaves `renderCall`-only tools on Pi's fallback (`extensions/compact-tools.ts:265-269`); Pi prints the hint in `createResultFallback` (`tool-execution.js:102-114`, `FALLBACK_PREVIEW_LINES` `:6`); spike answer (a), A1–A4 | Scenario 9 and D27 require the hint change, and ADR 0007 directs tool-row rendering to `registerToolRenderer` | **Mandatory** (D7, D27; ADR 0007) |
| SD8a | The copied preview logic (ten-line cut and hidden-line count) lives with a source note naming Pi 1.8.0 `createResultFallback` | ADR 0032 | Every Pi upgrade re-verifies copied logic beside its note | **Mandatory** (ADR 0032) |
| SD9 | `ChromeEditor.navigate()` maps a key that resolves to `app.tools.expand` (through the editor's keybindings, not a literal `ctrl+o`) to the global expand without calling `transcriptCursor.leave()`; after a global close, a selected row that became hidden moves the cursor to its run line | `navigate()` leaves the cursor on any other key (`extensions/chrome-editor.ts:136-154`); spike case 5a (cursor lost) and 5b (cursor kept, mapped to a local toggle) | D17 keeps the cursor and keeps `ctrl+o` global; neither spike variant matches D17, so the mapping differs from 5b | **Mandatory** (D17) |
| SD9a | Keep the constructor's `keybindings` argument as a field for this match, because `CustomEditor.keybindings` is private in Pi's type declarations | Spike sketch note | Type-safe access without casting | Recommendation |
| SD10 | `ctrl+t`, the Fleet view's local key matching, and the transcript navigation keys are untouched | `children-view.ts:1322-1323`; `chrome-editor.ts:136-154`; spike case 4 | D16 and the brief invariants for `ChromeEditor` and the Fleet view | **Mandatory** (D16; brief invariants) |
| SD11 | Raise the three Pi peers in `package.json` (`@earendil-works/pi-ai`, `@earendil-works/pi-coding-agent`, `@earendil-works/pi-tui`) to `>=1.8.0` and synchronize the lockfile root's `peerDependencies` | `package.json:62-66`; `package-lock.json:24-29`; spike answer (b): executed on 1.8.0 only, 1.7.x not verified | D19; the takeover relies on Pi 1.8.0's handler copy | **Mandatory** (D19) |
| SD11a | Assert the packed package's peer range: the packed `package.json` carries `>=1.8.0` for the three peers | No assertion exists today (`scripts/validate-packed-distribution.mjs`, `test/validate-packed-distribution.test.mjs`) | The brief's dependency asks for a packed assertion so a later edit cannot drop the floor silently | **Mandatory** (D19; brief Dependencies) |
| SD11b | Put that assertion in `scripts/validate-packed-distribution.mjs`, which `npm run check:distribution` runs on the packed artifact | `package.json:48` (`check` runs `check:distribution`) | Highest useful existing seam for packed metadata | Recommendation |
| SD11c | Synchronize the floor's other statements: `README.md:92` (`Pi CLI >=1.8.0`); the stale peer mentions `docs/specs/transcript-work-runs.md:269` and `docs/specs/advisor-verdict-card.md:314`; ADR 0023:46 through ADR 0033's "Amends" and ADR 0023's `Status` line (TS1), leaving its accepted body unchanged | Each line states `>=1.6.0` today; ADR bodies are immutable after acceptance (`.agents/skills/domain-modeling/references/ADR-FORMAT.md`) | D19 and TS1; README and ADR 0023 state the host floor | **Mandatory** (D19, TS1) |
| SD11d | The release that ships the floor states it in its GitHub Release body's "Required sync" section (Pi `>=1.8.0`) | `scripts/validate-release.mjs` requires the sections Implemented, Migrations, Required sync, Capability changes, Rollback | Brief Dependencies require a release note; operators on Pi 1.6.x or 1.7.x must upgrade | **Mandatory** (D19; brief Dependencies) |
| SD12 | No change leaves a file over 900 lines that had 900 or fewer before, and no change adds lines to a file already over 900: `test/child-result-card.test.mjs` (1062 lines) may not grow, and `test/chrome-groups-layout.test.mjs` (829) may not pass 900 | File lengths at `7157c59`; "Files stay small" (`.agents/skills/code-review/references/standards.md:14`) | The repository's review standard requires it; a violation fails the Standards review | **Mandatory** (`.agents/skills/code-review/references/standards.md:14`) |
| SD12a | Place editor takeover tests in `test/chrome-editor.test.mjs` (305 lines) or a new file, and split projection tests out of `test/chrome-groups-layout.test.mjs` before it would pass 900 | Same file lengths | One way to meet SD12 along the files' responsibilities | Recommendation |
| SD13 | Add a test helper that installs the real `ChromeEditor` factory through Pi's real `InteractiveMode.prototype.setCustomEditorComponent` and `setupKeyHandlers` on a fake terminal, as the spike's `harness.mjs` did, and list it in `test/support/README.md` | `test/support/pi-screen.mjs` hosts a TUI but not Pi's editor wiring; spike `harness.mjs` | The takeover is only observable after Pi's handler copy; the highest useful seam is Pi's own wiring | Recommendation |

## Shared-capability invariants

For implementation and ticket slicing. A ticket that touches a capability keeps its invariant; no ticket leaves an intermediate state that violates one.

| Capability | Invariant |
|---|---|
| `ChromeEditor` (`extensions/chrome-editor.ts:117-154`) | Transcript navigation keys unchanged; Pi's native editor precedence unchanged for every shared key (spike case 4). |
| Fleet view (`extensions/children-view.ts:1322-1323`) | Keeps its own local matching of `app.tools.expand` and `app.thinking.toggle`. |
| Work-run open state (`chrome-groups.ts:415-439`, `:465-490`) | Keyed by (first member component, ordinal); notices never change it. |
| `renderChat` projection (`chrome-groups.ts:453-616`) | The notice hoist moves rendered lines with their mouse targets and cursor stops; component order unchanged; no new Pi patch. |
| Pi per-instance `setExpanded` (spike case 9) | The harness opens cards only per instance; it never writes Pi's tools-expanded flag. |
| Eligibility | Read fresh from the current transcript projection on each press; no harness global flag (D14, D24). |
| Hints | Every shown hint names a gesture that does what it says; no intermediate slice leaves a row advertising `ctrl+o to expand` after `ctrl+o` stops opening rows. |
| Runtime notice triggers | ADR 0028 and ADR 0029 triggers, thresholds, arbitration, steering text, and parent context unchanged. |
| Footer | `Ctrl+O expand` (NS-26) unchanged. |
| Pi floor | The three peers, the lockfile root, the packed manifest, and `README.md` state the same floor. |

## Testing decisions

Tests assert observable output at the highest useful existing seams. Transcript tests drive the patched chat container through `test/support/chrome-groups.mjs` (`chat`, `click`, `openRun`). Card tests render the real cards with the existing card helpers. Editor tests install `ChromeEditor` through Pi's real wiring (SD13). Tests follow `node --test test/*.test.mjs` and the helpers in `test/support/README.md`; rendering tests strip terminal sequences and measure with `visibleWidth`. Mutation testing is unsupported in this repository (`docs/agents/quality.md`).

### Behavior never executed in the prototypes, now required tests

Each item below was decided without an executed run; each needs its own test.

- **Global `ctrl+o` with the cursor retained (D17).** With the cursor on a member row of an open work run, the expand key closes everything, the cursor stays active, and it moves to that work run's run line; with the cursor on a run line, the key opens everything and the cursor stays on it. Spike case 5 tested only a local toggle (5b) and the cursor exit (5a).
- **Child question card expansion (D21, D29).** A child question card whose opening reveals a row not shown while closed (the task text or the `alt+a  open in subagents view` instruction) is eligible: one press opens it, a second closes it. A child question card whose opening reveals no row not shown while closed is not eligible: a press leaves it as it is.
- **Throwing result renderer fallback hint (scenario 9).** A wrapped tool whose `renderResult` throws renders a ten-line preview with `... (N more lines, click to expand)`, never `ctrl+o to expand`; with `app.tools.expand` rebound, the row still names the click.
- **The two docked `!command` acceptance cases (D25).** Two presses on a still-docked `!command` whose collapsed preview hides output open it, then close it. An open docked `!command` stays open when Pi moves it into the chat.
- **Mixed-state hints (D12, D22, D26, D27, D28).** Fixture at 100 columns with the key bound: one work run, one notice line, one child result card, one done advisor card with a body to hide, one compaction card, and one docked `!command` whose preview hides output. Open the notice line and the child result card by click; leave the rest closed. Expected before any press: the open notice line and child result card show `(click to collapse)`, the closed advisor shows `(<key> to expand)`, the closed compaction and `!command` show Pi's native expand hint, and the run line shows no hint. After one press (all open): the notice line and the child result card show `(click to collapse)`, the `!command` shows `(<key>)`, and the advisor, the compaction card, and the run line show no hint. After a second press (all closed): the notice line, the child result card, and the advisor show `(<key> to expand)`, the compaction and `!command` show Pi's native expand hint, and the run line shows no hint. The same fixture at 59 columns: the notice line shows only its pinned `›` while closed and no key or collapse text in either state.
- **Off-screen eligibility (D24).** With one closed eligible item scrolled above the viewport and every visible item open, a press opens the off-screen item instead of closing the visible ones.
- **Notice attachment, standalone, and fallback (D1, D9, D23).** A notice after members attaches under the run line, uncounted, with the run's counts, suffixes, and open state unchanged; a notice before any member renders standalone and attaches when a member arrives in the same segment; a notice never crosses a breaker; a declined record renders Pi's plain message and still splits the work run.
- **Narrow fit at 59 and 60 columns (D10, D11).** At 60 columns the wide notice line fits its width with the affordance pinned, the meter dropped before any number, and no number cut; at 59 columns the line is `◆ <name> <metric> ›`, the title yields first, a metric that cannot fit whole is omitted, and the action and status appear only in the open body.

### Tests that change

- `test/chrome-groups.test.mjs`, `test/chrome-groups-layout.test.mjs`, `test/chrome-groups-interaction.test.mjs`: runtime notice cards are no longer breakers; the native-keys assertions of transcript-work-runs F12 (`docs/specs/transcript-work-runs.md:203`) invert for `ctrl+o` through the harness and keep `ctrl+t`.
- `test/context-backstop-card.test.mjs`, `test/exploration-budget-card.test.mjs`: the card becomes a notice line (wide indent, no spacer, D10 fit; narrow D11 layout) and its open hint reads `(click to collapse)`.
- `test/child-result-card.test.mjs`: open-card hint assertions change to `(click to collapse)`; it may not grow (SD12), so new cases go elsewhere.
- `test/compact-tools.test.mjs`: fallback rows show the click hint (SD8).
- `test/chrome-editor.test.mjs`: the cursor's handling of the expand key (SD9).
- Advisor card tests (`test/advisor-card.test.mjs`, `test/advisor-verdict-card.test.mjs`): the closed done card keeps `(<key> to expand)`; the expanded card keeps no hint (D28); expansion now comes from the harness action.

### New tests

- Takeover (SD1, SD13): after Pi's handler copy, the expand slot holds the harness handler and the native one is kept; default key, rebind to another key, and empty binding (spike cases 1–3); every case-4 collision keeps the native winner; a selector focused runs Pi's toggle and status, an overlay receives the key (case 6); a re-install builds a fresh map and runs the harness once per press (case 8). This test is the R1 regression guard and runs on every Pi upgrade.
- Global action: any-closed opens all; all-open closes all; none eligible changes nothing and does not call Pi's toggle (TS3); one level only (no member detail opens); Pi's flag stays `false` and no `Tool output:` status appears (D18); autocomplete open still runs the action (TS4).
- Eligibility table per family: running advisor and empty cards not eligible; a child question card eligible exactly when opening reveals a row not shown while closed (D29); other extensions' custom entries untouched; a `!command` whose output fits its preview at the current width not eligible, and the same `!command` at a narrower width eligible.
- Last writer wins (D14): click-open then harness close closes; harness open then click close closes; native `setExpanded(false)` closes a clicked card; a native global call with an unchanged flag changes nothing; new items start closed after a harness expand.
- Hints: with the action unbound, the closed notice line, advisor, child result, and child question cards show no key hint (native compaction, branch summary, skill, and `!command` closed hints keep Pi's text; see Approved deviations); open `!command` shows `(<key>)`; open native compaction, branch summary, and skill cards show no hint.
- `ctrl+t` (D16): toggles every thought; only open work runs change visibly; it never opens a work run.
- Peer floor (SD11–SD11c): the packed manifest asserts `>=1.8.0` for the three peers.
- Gate: `npm run check` on each implementation head.

## Supersessions

On implementation, the specification lines below are edited in the change that implements the behavior they describe. Rows marked "brief" were accepted by the developer with the brief (2026-12-07); rows marked "synthesis" are editorial consequences of accepted decisions that the brief did not list.

| Source | Replaced text | Replacement | Basis |
|---|---|---|---|
| `docs/specs/transcript-work-runs.md:45` (D2), `:69`, `:81` (breaker list) | runtime notice cards are breakers | runtime notices rendered by their card are uncounted annotations of the work run; a declined notice stays a breaker | brief (D1, D9, D23) |
| `docs/specs/transcript-work-runs.md:59` (D16), `:104-109` (native keys) | neither native key opens or closes a work run; `ctrl+o` toggles every row's detail and card | the harness `ctrl+o` opens or closes every eligible item one level and never a row's detail; the `ctrl+t` clause stays | brief (D2–D4, D12–D14) |
| `docs/specs/transcript-work-runs.md:131` (falsifier 12), `:203` (its test) | a `ctrl+o` that opens or closes a work run is a fault | `ctrl+t` part only; `ctrl+o` follows this specification | brief |
| `docs/specs/transcript-work-runs.md:55-56` (D12, D13 rows) | F-B deferred | annotate: F-B is this specification | synthesis |
| `docs/specs/transcript-work-runs.md:228` (not superseded: ADR 0006) | "Pi's global expand still opens and closes them" | tool rows open only per row (ADR 0033) | synthesis (D7, D20) |
| `docs/specs/transcript-work-runs.md:230` (NS-22, S-06 deferred to F-B) | deferred | NS-22 and S-06 superseded for the closed notice by this specification | synthesis (D11) |
| `docs/specs/transcript-work-runs.md:259` (accepted risk C15) | native `ctrl+o` has no visible effect inside closed work runs | closed by this specification | brief ("closes C15") |
| `docs/specs/transcript-work-runs.md:269`; `docs/specs/advisor-verdict-card.md:314` | peer range `>=1.6.0` | `>=1.8.0` | brief (D19) |
| `docs/specs/advisor.md:221` (R5) | global `ctrl+o` expands every tool row, so long advice expands with them | the harness `ctrl+o` opens the advisor card with every eligible card, never a tool row's detail | brief (D12, D13) |
| `docs/specs/advisor-verdict-card.md:61` (D21), `:113-119` (expansion and metadata), `:116` (gestures) | "Pi's tool expand key" | the expand key is the harness global action; the expanded card stays hint-free | brief, corrected by D28 |
| `docs/specs/advisor-verdict-card.md:201` (Pi expansion invariant) | "No change to Pi or to the `app.tools.expand` binding; … the expand key reach the card as today" | the binding is unchanged; the key reaches the card through the harness global expand | synthesis (D3, D5) |
| `docs/specs/narrow-screens.md:71` (NS-22), `:209` (S-06) | narrow notice head with `›`, action line always visible | the closed notice is the one-line `◆ <name> <metric> ›`; action and status in the open body | brief (D11) |
| ADR 0029:15 "with no custom renderer" | presentation wording | superseded by [ADR 0034](../adr/0034-context-backstop-presented-by-its-card.md) for that wording only: the backstop is presented by its own card and, from #436, as a notice line; ADR 0029's `Status` gains a "Superseded by" line; triggers, threshold, arbitration, and steering unchanged | brief (already diverged in `d48fc59`); developer, to-tickets restart, 2026-12-07 |
| `docs/adr/0006-harness-owns-compact-tool-rendering.md:9` | "Opening and closing use Pi's global expand toggle." | superseded by ADR 0033; ADR 0006's `Status` gains a "Superseded by" line | brief (D20) |
| `docs/adr/0023-children-run-as-rpc-processes.md:46` | host Pi, SDK peers, README `>=1.6.0` | amended by ADR 0033; ADR 0023's `Status` gains an "Amended by" line | synthesis (TS1) |
| `README.md:92` | `Pi CLI >=1.6.0` | `Pi CLI >=1.8.0` | brief (D19) |

Correction of the brief's own listing: its Supersessions line named `advisor-verdict-card.md:154` (falsifier 6) and `:281` (out of scope: a collapse hint on expanded cards). Both stay in force under D28; the brief line was corrected editorially.

### Not superseded

- `docs/specs/narrow-screens.md:75` (NS-26): the footer `Ctrl+O expand` stays.
- `docs/specs/advisor-verdict-card.md:118`, `:154`, `:281`: the wide expand hint of a collapsed done card, falsifier 6, and no collapse hint on an expanded card (D28).
- `docs/specs/narrow-screens.md:296`, `docs/specs/claude-bridge-support.md:35`: historical inspection records of earlier peer ranges.
- ADR 0023's child Pi floor `>=1.4.0`; ADR 0028 and ADR 0029 triggers and arbitration.

## Out of scope

- The advisor card head and tone (F-A, #435).
- Notice triggers, thresholds, arbitration, and steering (ADR 0028, ADR 0029).
- `ctrl+t`, which keeps Pi's native toggle (D16).
- Card presentation other than hints; breakers other than runtime notices.
- Other extensions' custom entries and surfaces outside the transcript (D21, R5, R7).
- Pi's `/hotkeys` text and Pi's compaction and startup-header texts (R4; spike answer (a)), including their rendering with an unbound key (R8 risk accepted (developer, 2026-12-07, to-spec)).

## Prototype decisions

- Commit `d47cfe24e04fda5ed71a5c7437590d8512e3290c`, [working log](https://github.com/felipe3dfx/pi-workflow/blob/d47cfe24e04fda5ed71a5c7437590d8512e3290c/prototype/transcript-grouping/README.md) (G1, G5, G7, G10) and [approved transcript grouping v2](https://github.com/felipe3dfx/pi-workflow/blob/d47cfe24e04fda5ed71a5c7437590d8512e3290c/prototype/transcript-grouping/approved-transcript-grouping-v2.md) ("Deferred" F-B and "Risks" C15). Disposition `reference-only`. The v1 contract with notice lines was never committed.
- Spike commit `bad4d080222c1615cef973dd4939ca5b3c3ba253` on `prototype/notices-key-spike` (`prototype/notices-key-spike/README.md`): executed on Pi 1.8.0 with real `CustomEditor`, `KeybindingsManager`, `TuiMainScreen`, and `InteractiveMode` wiring on a fake terminal; keys 13/13, expand 2/2; repeated independently in critique run 4 (15/15). Disposition `reference-only` (developer, 2026-12-07). No pty and no live Pi process.
- Spike results adopted: the `actionHandlers` slot (SD1), rejected insertion points (case 0 `registerShortcut`, case 1 factory-time `onAction`, case 4 early match), per-instance `setExpanded` (SD2), the fallback hint through `registerToolRenderer` (SD8), and the Pi 1.8.0 floor (D19).
- Spike result not adopted: case 5b's local toggle under the cursor; D17 keeps `ctrl+o` global instead.

## Approved deviations

- D7: `ctx.ui.setToolsExpanded` and a focused extension selector still open every row detail.
- D21: other extensions' custom entries stay outside `ctrl+o`.
- Pi's `/hotkeys` text still reads "Toggle tool output expansion".
- Pi's loaded-resource sections at startup lose `ctrl+o` in the main editor.
- ADR 0006's global-expand clause, superseded by ADR 0033 (D20).
- R8 risk accepted (developer, 2026-12-07, to-spec): with `app.tools.expand` unbound, Pi's native closed hints on compaction, branch summary, skill invocation, and `!command` items still render with an empty key, such as `Compacted from N tokens ( to expand)` (Pi 1.8.0 `compaction-summary-message.js:50-53`, `branch-summary-message.js:50-52`, `skill-invocation-message.js:51-54`, `bash-execution.js:149`; `keyText` returns `""` for an empty binding, `keybinding-hints.js:19-25`). The harness's "no key hint when unbound" rule covers only hints the harness renders.

## Risks, accepted risks and gaps

Each risk R1–R8: risk accepted (developer, 2026-12-07; R1–R5 in critique run 2, R2-3; R6 and R7 in critique run 3, R3-2; R8 in to-spec).

- R1: `actionHandlers` is public but undocumented; if Pi changes the copy, `ctrl+o` silently falls back to native. Mitigation: the takeover regression test (New tests) and re-verification on each Pi upgrade (ADR 0007).
- R2: closing everything often takes two presses during a live session, because new items start closed.
- R3: native paths outside the editor (focused selector, `ctx.ui.setToolsExpanded`) open every row detail, and new cards may start open after them (D7).
- R4: Pi's `/hotkeys` text keeps the native description.
- R5: other extensions' custom entries stay outside `ctrl+o`; a `ctrl+o` hint they show is not the harness's.
- R6: a tool renderer another extension resolves first without delegating can still show Pi's `ctrl+o to expand`.
- R7: startup resource sections expand only through native paths.
- R8: with `app.tools.expand` unbound, Pi's native closed hints on compaction, branch summary, skill invocation, and `!command` items still render with an empty key, such as `( to expand)`; the harness's unbound rule covers only the hints it renders.
- Risk: raising the floor drops Pi 1.6.x and 1.7.x hosts. Mitigation: the release note (SD11d) and the README requirement.
- Gap: no Domain Authority Handoff (admissible).
- Gap: no live TUI or pty run; the spike used Pi's real editor and wiring with a minimal host. Pi 1.7.x and versions after 1.8.0 are not verified.
- Gap: the behaviors listed under [Behavior never executed](#behavior-never-executed-in-the-prototypes-now-required-tests) have no executed evidence until their tests exist.

## Dependencies and native relationships

- Parent: #436. Related: #431 (work runs core, delivered in #434); #435 (F-A, advisor verdict card).
- Pi `>=1.8.0` for the three peers (`pi-ai`, `pi-coding-agent`, `pi-tui`), lockfile root synchronized, packed peer range asserted, release note (D19, SD11–SD11d).
- Pi's editor `actionHandlers` copy (`interactive-mode.js:2400-2452`), per-instance `setExpanded` on chat components, `keyText("app.tools.expand")`, and `registerToolRenderer`.
- `docs/specs/transcript-work-runs.md` (work runs, run lines, breakers, cursor), `docs/specs/advisor-verdict-card.md` (advisor hints), `docs/specs/narrow-screens.md` (NS-22, NS-26, S-06).
- ADR 0033 (added with this package, approved by the developer 2026-12-07; supersedes ADR 0006's global-expand clause and amends ADR 0023's host floor); ADR 0034 (added by the to-tickets restart, 2026-12-07; supersedes ADR 0029's "with no custom renderer" wording only); ADR 0007 as amended by ADR 0032; ADR 0028; ADR 0029.
- `GLOSSARY.md` entries **Runtime notice**, **Notice line**, and **Global expand**, added with this package and approved by the developer (2026-12-07).
- No new package dependency.

## Delivery slices (input for `to-tickets`)

Four independently verifiable vertical slices. Each ends with `npm run check` passing on its head and edits the supersession lines for the behavior it ships.

1. **Pi 1.8.0 floor** (SD11–SD11d). Peers, lockfile root, packed assertion, README, stale spec mentions, release-note requirement; ADR 0033's acceptance carries the ADR 0023 amendment. Acceptance: the packed-manifest test. Independent.
2. **Single open state and local-gesture hints** (SD3, SD3a, SD7, SD7a, SD8, SD8a). One open state per harness card; `(click to collapse)` on open items; `(<key>)` on an open `!command`; `... (N more lines, click to expand)` on wrapped tool rows, including throwing renderers. Every hint is already true under Pi's native `ctrl+o`, so this slice leaves no false hint. Acceptance: the hint, last-writer, and throwing-renderer tests.
3. **Harness global expand** (SD1–SD2b, SD4, SD9, SD9a, SD10, SD13). Takeover, eligibility per family, the decision rule, status suppression, and the cursor. Acceptance: the takeover, global-action, eligibility, docked `!command`, off-screen, cursor, and `ctrl+t` tests. Requires slices 1 and 2: the takeover needs the floor, and rows must stop advertising `ctrl+o to expand` before `ctrl+o` stops opening them.
4. **Notice lines in the work run** (SD5, SD5a, SD6, SD6a). Attachment, standalone, fallback, wide and narrow notice lines. Acceptance: the attachment and 59/60-column tests. Requires slice 2: the notice line uses its single open state and its `(click to collapse)` hint (developer, to-tickets restart, 2026-12-07). Independent of slice 3: before it, Pi's native `ctrl+o` still opens the notice card.

The mixed-state hints test exercises the global expand and the notice lines together, so it is acceptance of whichever of slices 3 and 4 lands last.

## Source evidence

Inspected in the worktree of branch `436` at `7157c59`: `extensions/chrome-editor.ts`, `extensions/chrome-groups.ts`, `extensions/runtime-notice-card.ts`, `extensions/exploration-budget-card.ts`, `extensions/context-backstop-card.ts`, `extensions/child-result-card.ts`, `extensions/advisor-card.ts`, `extensions/compact-tools.ts`, `extensions/chrome-messages.ts`, `extensions/chrome.ts`, `extensions/children-view.ts`, `package.json`, `package-lock.json`, `README.md`, `scripts/validate-release.mjs`, `scripts/validate-packed-distribution.mjs`, `test/support/README.md`, ADR 0006, 0007, 0023, 0028, 0029, 0032, `GLOSSARY.md`, and the cited specification lines. Pi 1.8.0's `interactive-mode.js`, `tool-execution.js`, and `bash-execution.js` were read from this worktree's `node_modules`. The spike README was read with `git show bad4d08:prototype/notices-key-spike/README.md`. No runtime or implementation validation is claimed here.

## Feature-critic report

[`docs/features/transcript-notices-global-expand-review.md`](../features/transcript-notices-global-expand-review.md): four runs, three lenses each, plus a single-child editorial reverification of Q1 on behalf of the three lenses, final verdict READY WITH WARNINGS (handoff `transcript-notices-global-expand/feature-review-4`). Every finding is disposed by the developer: blockers C1–C9, N1–N3, N5, N8, N9, P1, P2, and Q1 closed; warnings C10–C14, N4, N6, N7, N10, N11, P3, and P4 closed; S1–S5 accepted. The uncorrected warnings are R1–R7, each risk accepted; to-spec added R8, risk accepted by the developer (2026-12-07). D27, D28, and R8 are editorial or disposition additions that do not return the package to feature-critic (developer, 2026-12-07). D29 was added by the developer in the to-tickets restart (2026-12-07); the brief's sha256 after it is `d146315375f1c8d6fca80e0179be1ab7f3a3c0ef41cc4994f3906d1f2076825d`. The consolidated specification review is [`transcript-notices-global-expand-review.md`](transcript-notices-global-expand-review.md).
