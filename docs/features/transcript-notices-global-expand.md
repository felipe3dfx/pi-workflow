# Runtime notices inside the work run and global expand — feature brief

Status: approved functional definition; critique `transcript-notices-global-expand/feature-review-4` READY WITH WARNINGS (R1–R8 risk accepted), 2026-12-07 ([review](transcript-notices-global-expand-review.md)). Definition package: `transcript-notices-global-expand/definition-1`. Tracker: #436. Related: #431 (work runs core, delivered in #434), #435 (F-A).
Amended by [ADR 0035](../adr/0035-pi-1-10-0-is-the-single-pi-floor.md) for the Pi floor only: the host Pi, the three Pi peers in the packed package and RPC children now share the floor `>=1.10.0` (`>=1.11.0` since [ADR 0038](../adr/0038-pi-1-11-0-is-the-single-pi-floor.md)). This brief's Pi floor decision D19 (`>=1.8.0`) and its dependency on that floor are historical; the Pi 1.8.0 spike evidence and every other decision stand as written.
Prototypes:
- `d47cfe24e04fda5ed71a5c7437590d8512e3290c`, working log G1, G5, G7, G10; approved v2 "Deferred" F-B and "Risks" C15; disposition `reference-only`. The v1 contract was never committed (`README.md:3-9`).
- `bad4d080222c1615cef973dd4939ca5b3c3ba253` on `prototype/notices-key-spike`, key takeover and selective expansion spike, executed on Pi 1.8.0 (keys 13/13, expand 2/2); disposition `reference-only` (developer, 2026-12-07).

## Problem and user

The operator reading the transcript still sees work runs cut by the `Exploration budget` and `Context` notice cards, and native `ctrl+o` shows nothing inside closed work runs (accepted risk C15, `docs/specs/transcript-work-runs.md:259`). Source: #436.

## Desired outcome

A runtime notice no longer breaks the work run: it compacts to one line directly under the run line and opens with click or Enter. `ctrl+o` is the single global expand: it opens every work run one level and every card it opens today, never a tool row's detail.

## Scope

In scope:
- One-line `Exploration budget` and `Context` notices attached to their work run, at every width.
- Harness-owned `app.tools.expand` (default `ctrl+o`, honoring rebinds) in the main editor.
- Hints that stay true under the new action.

Out of scope:
- Advisor card head and tone (F-A, #435).
- Notice triggers, thresholds, arbitration, and steering (ADR 0028, ADR 0029).
- `ctrl+t`: keeps Pi's native toggle.
- Card presentation other than hints; breakers other than runtime notices.

## Scenarios, states, actions, and errors

1. **Attachment.** A runtime notice is not a breaker and not a member: it is an uncounted annotation of the work run in its breaker-bounded segment. It never changes the run's counts, failure suffix, running suffix, or open-state identity (first real member and ordinal, `extensions/chrome-groups.ts:415-439,465-490`). Its line sits directly under the run line, whether the work run is open or closed; several notices keep transcript order, before the member rows.
2. **Live run and late members.** A notice that arrives before any member of its segment (after a user steer or an Advisor result) renders standalone, one line, in its place; when a member arrives in the same segment, the notice attaches to that work run. A notice never crosses a breaker.
3. **Only emitted notices render.** When both notices trigger on one tool result, only Context is emitted (ADR 0029:17); notices on different results coexist.
4. **Fallback.** A notice record its renderer declines (missing facts) keeps Pi's plain custom-message rendering in its chronological place and is not attached. It keeps today's breaker behavior.
5. **Wide (>= 60 columns).** Today's collapsed head, built by the existing renderers with real metrics (`extensions/exploration-budget-card.ts:27-36`, `extensions/context-backstop-card.ts:15-54`; fixtures `test/exploration-budget-card.test.mjs:61-73`, `test/context-backstop-card.test.mjs:65-95`), at the member-row indent, without Pi's leading spacer. The line fits its width: the pinned affordance is never lost, the meter goes before any number, and no number is cut in half; everything is reachable when opened.
6. **Narrow (< 60 columns).** One line `◆ <name> <metric>` with a pinned `›` whenever a cell is available; when it does not fit, the title yields first and a metric that cannot fit whole is omitted; the `→` action, the status line, and full values move into the body.
7. **Opening one item.** Click or Enter on a notice line, run line, or cursor stop toggles that item. Compaction keeps Pi's native click; no new cursor stop.
8. **Global expand.** `ctrl+o` computes its action from the eligible items in the current transcript projection, including items scrolled off screen: if any is closed, it opens all; if all are open, it closes all. Eligible, as a closed list: work runs; notice lines; advisor, compaction, child result, branch summary, skill invocation, and user `!command` cards that have a body to show; child question cards whose opening reveals any row not shown while closed, such as the task text or the `alt+a  open in subagents view` instruction (D29). A user `!command`, in the chat or in Pi's pending dock (nothing else from the dock), is eligible when its collapsed preview would hide output at the current width, whether it is open or closed now; when Pi moves it into the chat, it keeps its open state. Acceptance: two presses on a still-docked `!command` open then close it; an open docked `!command` stays open when Pi moves it into the chat. A running advisor, a card with nothing to expand, or a child question card whose opening reveals nothing new is not eligible. Other extensions' custom entries and surfaces outside the transcript keep only Pi's native path. New items do not inherit the harness expand; they start closed, except where Pi seeds them from its native flag after a native expand (D7). Each item has one open state; the last actual per-instance write wins (click, `ctrl+o`, or Pi's native `setExpanded`); a native global call with an unchanged flag writes nothing. The harness keeps no global flag of its own.
9. **Row details.** `ctrl+o` never opens a tool row's detail; details open only by click, Enter, or Space on the row. Rows whose hint says `ctrl+o to expand`, including Pi's fallback result rows, advertise the local gesture instead (`... (N more lines, click to expand)`, D27) (through `registerToolRenderer`, no new patch), both when the tool has no result renderer and when its renderer throws. The guarantee covers rows whose renderer the harness can wrap; a renderer another extension resolves first without delegating keeps Pi's fallback (R6).
10. **Hints.** Hints appear only where a card shows one today. A closed eligible item advertises the configured key to expand (no key hint when the action is unbound); an open item advertises its local gesture to collapse, `(click to collapse)` (D27); `!command`, which has no local gesture, shows the key without a direction. Native compaction, branch summary, and skill cards stay hint-free when open, as today; their local gesture is the native click. The narrow `›` is the notice line's affordance. The footer `Ctrl+O expand` (NS-26) stays.
11. **Transcript cursor.** With the cursor active, `ctrl+o` stays global and the cursor stays active; if the global close hides the selected row, the cursor moves to its run line. Untested combined behavior: spike case 5 tested only the two alternatives.
12. **Focus elsewhere.** With an extension selector focused, Pi's native global toggle runs (opens every row detail); with an overlay focused, the overlay keeps its own handling.
13. **`ctrl+t`.** Pi's native toggle changes every thought's state; only thoughts in open work runs change visibly, and hidden thoughts show the current state when their work run opens. It never opens a work run.
14. **Feedback.** Pi's `Tool output: expanded/collapsed` status does not appear for the harness `ctrl+o`; native paths keep it.

## Decisions

| ID | Decision | Resolver | Source | Status |
|---|---|---|---|---|
| D1 | Exploration budget and Context notices do not break the work run; one line under the run line, clickable (G1) | developer | working log G1, 2026-12-03 | accepted |
| D2 | `ctrl+o` opens or closes every work run one level; row details stay closed (G5); `ctrl+t` part restated by D16 | developer | working log G5, 2026-12-03 | accepted |
| D3 | `ctrl+o` is the single global expand, including advisor and compaction (G7) | developer | working log G7, 2026-12-03 | accepted |
| D4 | `ctrl+o` also opens the notice lines (G10) | developer | working log G10, 2026-12-03 | accepted |
| D5 | Take over `app.tools.expand` in `ChromeEditor` by replacing its slot in the editor's `actionHandlers` after Pi copies its handlers, keeping native precedence and rebinds; focused selectors and overlays keep their behavior | developer | grill Q1 and spike `bad4d08`, 2026-12-07 | accepted |
| D6 | One global state that only flips | developer | grill Q7, 2026-12-07 | superseded by D12 |
| D7 | Row details open only per row; native paths other than the harness `ctrl+o` (`ctx.ui.setToolsExpanded`, focused extension selector) keep Pi's behavior (deviation) | developer | grill Q2, 2026-12-07; corrected by C2 (no `/settings` path) | accepted |
| D8 | Notice lines directly under the run line, open or closed; transcript order | developer | grill Q6, S2, 2026-12-07 | accepted |
| D9 | One generic segment rule: attach to the work run of the segment; standalone in place when it has no member | developer | grill Q4, S3, 2026-12-07 | accepted |
| D10 | Wide notice line reuses today's collapsed head with real metrics, member-row indent, no spacer; fit without staged truncation | developer | grill Q3, S4, C6, 2026-12-07 | accepted |
| D11 | Narrow notice line `◆ <name> <metric>` with pinned `›`; action and status in the body | developer | grill Q5, 2026-12-07 | accepted |
| D12 | Global action computed from visible eligible items: open all if any is closed, else close all; open items advertise their local gesture | developer | critique C5, 2026-12-07 | accepted; refined by D24 ("visible" means the current transcript projection) |
| D13 | Eligible set: every card `ctrl+o` opens today except tool row details, plus work runs and notice lines; opened per instance with `setExpanded` | developer | critique C4, 2026-12-07 | accepted; refined by D21 (closed list) |
| D14 | One open state per item, last writer wins; no harness global flag | developer | critique C2/C11, 2026-12-07 | accepted |
| D15 | New items start closed; no explicit reset requirement | developer | S1, 2026-12-07 | accepted |
| D16 | `ctrl+t` keeps Pi's native toggle; only its visible effect is limited to open work runs | developer | critique C8, 2026-12-07 | accepted |
| D17 | With the transcript cursor active, `ctrl+o` stays global and the cursor stays | developer | review run-1 closure, 2026-12-07; spike case 5 as boundary evidence only | accepted |
| D18 | Pi's expand status is suppressed for the harness `ctrl+o` | developer | critique C12, 2026-12-07 | accepted |
| D19 | Raise the Pi peer range to `>=1.8.0` | developer | spike (b), 2026-12-07 | accepted |
| D20 | A new ADR supersedes ADR 0006's global-expand clause, drafted by `domain-modeling` in the `to-spec` package | developer | critique C3, 2026-12-07 | accepted |
| — | Compaction keeps native click only (S5) | developer | S5, 2026-12-07 | accepted |
| D21 | The eligible set is the closed list in scenario 8; adds child question cards | developer | critique run 2, R2-1, 2026-12-07 | accepted; refined by D29 (child question eligibility) |
| D22 | `!command` shows the key without a direction when open (neutral hint exception) | developer | critique run 2, R2-2, 2026-12-07 | accepted |
| D23 | A plain-fallback notice keeps today's breaker behavior and is not attached | developer | critique run 2, L1-20, 2026-12-07 | accepted |
| D24 | Eligibility is over the current transcript projection, including off-screen items | developer | critique run 2, L1-16/L2-06, 2026-12-07 | accepted |
| D25 | A user `!command` is eligible, in the chat or in Pi's pending dock, when its collapsed preview would hide output at the current width, regardless of its current open state | developer | critique run 3, R3-1, 2026-12-07 | accepted |
| D26 | Open native cards without a hint today stay hint-free | developer | critique run 3, R3-L2-01, 2026-12-07 | accepted |
| D27 | The local-gesture hint text is `(click to collapse)` on an open item and `... (N more lines, click to expand)` on a tool row | developer | to-spec question 1, 2026-12-07 | accepted (editorial addition resolving an ambiguity) |
| D28 | An expanded advisor card stays hint-free (scenario 10); its delta is only the gesture wording (`app.tools.expand` is now the harness global action) | developer | to-spec question 1, 2026-12-07 | accepted (editorial addition resolving an ambiguity) |
| D29 | A child question card is eligible when opening it reveals any row not shown while closed (for example the task text or the `alt+a  open in subagents view` instruction); if opening reveals nothing new, it is not eligible (`extensions/child-result-card.ts:329-348`) | developer | to-tickets restart, 2026-12-07 | accepted; refines D21's "has a body to show" for child question cards |

## Assumptions

None open.

## Open questions

None open. Q1–Q7 resolved by D5–D11 (grill record in the review).

## Supersessions

- D1, D9: `docs/specs/transcript-work-runs.md:45,69-83` (runtime notice cards leave the breaker set).
- D2–D4, D12–D14: D16 of `transcript-work-runs.md:59,100-109`, falsifier F12 at `:131` and its test at `:203`; the `ctrl+t` clause stays; closes C15.
- D13, D12: `docs/specs/advisor.md:221` (R5) and `docs/specs/advisor-verdict-card.md:61,113-119` (gesture wording only: the expand key is now the harness global action; the expanded card stays hint-free, D28); child result and question card hints; runtime notice hints.
- ADR 0029:13 "no custom renderer" wording: presentation only, already diverged in `d48fc59`; triggers, arbitration, and steering unchanged.
- D19: old peer range mentions at `transcript-work-runs.md:269` and `advisor-verdict-card.md:314`.
- D11: NS-22 and S-06 (`docs/specs/narrow-screens.md:71,209`) for the closed notice; NS-26 unchanged.
- D20: ADR 0006 (`docs/adr/0006-harness-owns-compact-tool-rendering.md:9`), global-expand clause only.

## Shared capabilities and invariants

- `ChromeEditor` (`extensions/chrome-editor.ts:117-154`): transcript navigation unchanged; native editor precedence unchanged (spike case 4).
- Fleet view (`extensions/children-view.ts:1322-1323`): keeps its own local matching of both actions.
- Work-run open state (`chrome-groups.ts:415-439,465-490`): identity unchanged by notices.
- `renderChat` projection (`chrome-groups.ts:453-616`): notice hoist moves rendered lines with their mouse targets and cursor stops; component order unchanged; no new Pi patch.
- Pi per-instance `setExpanded` (spike case 9): selective on all seven card kinds.
- A per-family eligibility and state adapter reads fresh projected state; no global flag (`to-spec`).

## Dependencies

- Pi `>=1.8.0` for the three peers (`pi-ai`, `pi-coding-agent`, `pi-tui`), lockfile root synchronized, packed peer range asserted, release note; details in `to-spec`.
- Editor `actionHandlers` copy (`interactive-mode.js:2400-2452`).

## Deviations

- D7: `ctx.ui.setToolsExpanded` and a focused extension selector still open every row detail.
- D21: other extensions' custom entries stay outside `ctrl+o`.
- Pi's `/hotkeys` text still reads "Toggle tool output expansion".
- Pi's loaded-resource sections at startup lose `ctrl+o` in the main editor.
- R8 risk accepted (developer, 2026-12-07, to-spec): with `app.tools.expand` unbound, Pi's native closed hints on compaction, branch summary, skill invocation, and `!command` items still render with an empty key (for example `( to expand)`); the scenario 10 rule "no key hint when the action is unbound" covers only hints the harness renders.

## Risks

Each risk below: risk accepted (developer, 2026-12-07, critique run 2, R2-3).

- R1: `actionHandlers` is public but undocumented; if Pi changes the copy, `ctrl+o` silently falls back to native (re-verify on each Pi upgrade, ADR 0007).
- R2: Closing everything often takes two presses during a live session, because new items start closed.
- R3: Native paths outside the editor (focused selector, `ctx.ui.setToolsExpanded`) open every row detail, and new cards may start open after them (D7).
- R4: Pi's `/hotkeys` text keeps the native description.
- R5: Other extensions' custom entries stay outside `ctrl+o`; a `ctrl+o` hint they show is not the harness's.
- R6 (critique run 3, R3-2): A tool renderer another extension resolves first without delegating can still show Pi's `ctrl+o to expand`.
- R7 (critique run 3, R3-2): Startup resource sections expand only through native paths.
- R8 (developer, 2026-12-07, to-spec): with `app.tools.expand` unbound, Pi's native closed hints on compaction, branch summary, skill invocation, and `!command` items still render with an empty key, such as `( to expand)`.

## Evidence gaps

- Domain Authority Handoff absent: admissible gap.
- No live TUI or pty run; spike used Pi's real editor and wiring with a minimal host.
