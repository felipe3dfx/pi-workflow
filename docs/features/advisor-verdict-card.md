# Advisor verdict card — feature brief

Status: approved functional definition; critique `advisor-verdict-card/feature-review-4` READY ([review](advisor-verdict-card-review.md)). Definition package: `advisor-verdict-card/definition-1`. Tracker: #435. Related: #431 (work runs core, delivered in #434).
Prototype: commit `d47cfe24e04fda5ed71a5c7437590d8512e3290c`, [working log](https://github.com/felipe3dfx/pi-workflow/blob/d47cfe24e04fda5ed71a5c7437590d8512e3290c/prototype/transcript-grouping/README.md) (G6, G8, G9, and the "Advisor card" section, points 1–8, `README.md:107-122`) and [approved transcript grouping v2](https://github.com/felipe3dfx/pi-workflow/blob/d47cfe24e04fda5ed71a5c7437590d8512e3290c/prototype/transcript-grouping/approved-transcript-grouping-v2.md) ("Deferred" F-A only), disposition `reference-only`. "Prototype point N" below refers to the working log's "Advisor card" numbering.

## Problem and user

The operator reading the transcript cannot tell at a glance what the advisor concluded. Today the `◇ Advisor` card shows the word in gray, the elapsed time, and the model in the head; the conclusion sits inside the body, sometimes behind `… N more lines`. Source: #435; G8 (developer, 2026-12-03).

## Desired outcome

Every advisor card leads with the Advisor verdict: its head reads `◆ Advisor · <short verdict>` with the elapsed time right-aligned, the glyph, the verdict, and a `▌` bar along the body share one tone color (proceed, conditions, stop), and the model and thinking level appear only when the card is expanded.

## Scope

In scope:
- An output contract for the advisor: the first line of every answer is `Verdict: proceed|conditions|stop — <short verdict>`.
- The card's head, tone, body bar, expanded-only metadata, expand hint, and truncation at every width.
- A tolerant parser for the verdict line and a fallback when the line is missing or malformed.

Out of scope:
- Any gating on the verdict: `stop` blocks nothing; the parent still decides (D9).
- Notices inside work runs and global shortcuts (F-B: G1, G5, G7, G10).
- Child-session (Subagent and Parent) cards, which render byte-identically to today.
- Advisor invocation, model selection, failures and their texts (SD8), and the capability seat (ADR 0030).

## Scenarios, states, actions, and errors

1. **Done with verdict.** The answer's first non-empty line matches the contract. Head: `◆ Advisor · <short verdict>` left, elapsed time right-aligned with at least two spaces of gap; nothing else in the head. The glyph and verdict take the tone's theme token: `proceed` → `success`, `conditions` → `warning`, `stop` → `error`. `Advisor` stays bold `muted`; the ` · ` separator and the elapsed time stay `dim`. The verdict line is not repeated in the body.
2. **Collapsed body.** The first three rendered body lines and `… N more lines` when the body has more than four lines, as today; an answer that is only the verdict line has no body rows. Every row below the head starts with `▌` in the head glyph's color followed by one space, in place of today's two-column indent.
3. **Expanded.** Click or Enter on the head, the transcript cursor, or `ctrl+o` (`docs/specs/advisor.md:134`) expands it. The first bar row is `<model> (<thinking>)` in `dim`; then the whole body. The model and thinking level appear nowhere else in the rich card. Every card that carries a model is expandable in every finished state (done, failed, stopped, refused), even when its body fits the preview; a running card does not expand; a card with no model (`no-model` failure, or paths Pi finalizes before `execute`) expands only as today.
4. **Expand hint.** `(ctrl+o to expand)` / `(ctrl+o to collapse)` sits only on the `… N more lines` row, never on the head (G8); when that row is absent there is no hint and the head stays the click and Enter target.
5. **Fallback.** When the first non-empty line does not match the contract, including a valid tone with no short verdict text (`Verdict: proceed`): head `◆ Advisor` in `accent` plus elapsed time, no verdict, the whole answer as the body, and the `▌` bar in `accent`.
6. **Running, failed, stopped, refused.** These keep today's state words per width (wide `consulting…`, `failed`, `stopped`, `refused`; narrow keeps its run-state mark and `cancelled`, `narrow-screens.md:178`) and SD8 texts in place of the verdict; the glyph keeps today's state color and the bar takes the glyph's color. D6 governs the head's composition, not these words.
7. **Truncation at every width.** The advisor head owns its own truncation: the verdict, or the state word in its place, is cut first with `…`; a verdict cut to nothing is dropped with its ` · `; the state word `consulting…` never gains a second `…`; if the head still does not fit, one right-hand cut with `…` applies to the rest. On an expandable collapsed card, the narrow `›` affordance is pinned and never dropped (as NS-21 for child cards). This `…` belongs to the advisor head only; the card family's `frame` keeps its own truncation for child cards. Below 60 columns the same head applies, with the narrow `›` affordance at its end, the bar in the shared glyph lane, and the tail `+N lines · tap or ctrl+o` when body lines are hidden, where N counts hidden body lines only, as at wide widths; a card whose only hidden row is the metadata row has no tail. The model is not shown while collapsed.
8. **Parent result.** The parent receives the whole answer, verdict line included, as today. The advisor tool description states that the verdict line is advice, not a Specialist Verdict.
9. **Plain fallback.** When the advisor is unseated from the message stream, past cards fall back to plain text (SD9) with today's content: the model and the whole answer, verdict line included; tone and bar are not rendered there.

Errors: hostile input in the verdict or body is made terminal-safe like the rest of the advice; every line fits its width.

## Decisions

| ID | Decision | Resolver | Source | Status |
|---|---|---|---|---|
| D1 | The advisor keeps its full card outside the work run (G6) | developer | working log G6, 2026-12-03 | accepted |
| D2 | Verdict-first head, tone colors, model and thinking only when expanded (G8) | developer | working log G8, 2026-12-03 | accepted |
| D3 | The `▌` bar runs along the whole body in the head's tone color (G9, amends G8.2) | developer | working log G9, 2026-12-03 | accepted |
| D4 | Output contract `Verdict: proceed|conditions|stop — <short verdict>` as the first line of every answer, parsed into the head | developer | #435 (proposed); brief approval 2026-12-04 | accepted |
| D5 | The concept is named **Advisor verdict**, its own glossary term with values proceed, conditions, stop; the Specialist `Verdict` is unchanged. The `Verdict:` line is model-facing wire text | developer | grill 2026-12-04, Q1 | accepted |
| D6 | One head rule at every width; NS-20's short head and always-visible model line are replaced | developer | grill 2026-12-04, Q2 | accepted |
| D7 | Tolerant parser on the first non-empty line: case-insensitive, optional Markdown emphasis, `—`, `–`, or `-` as separator; the tone must be exactly one of the three values and the short verdict non-empty, otherwise fallback. A verdict longer than 60 characters is not rejected; the head cuts it | developer | grill 2026-12-04, Q3; critique W6 (empty short verdict); critique S5 declined | accepted |
| D8 | An answer that is only the verdict line is valid advice; `empty` stays for answers with no text. This is a clarification, not a carve-out: `empty` fires only on trimmed-empty text (`extensions/advisor.ts:180-182`, `:208`) | developer | grill 2026-12-04, Q3; critique S4 | accepted |
| D9 | The parent receives the whole answer, verdict line included; the verdict is presentational only and gates nothing; `tool.description` must state that the verdict line is advice, not a Specialist Verdict (`child-projection.ts:118-121` already sends `Verdict:` lines from child results) | developer | grill 2026-12-04, Q4; critique W5 | accepted |
| D10 | Fallback per prototype point 8 | developer | grill 2026-12-04, Q3 | accepted |
| D11 | Every card that carries a model is expandable in every finished state and shows the metadata row when expanded; a running card does not expand | developer | critique W1, RW1, 2026-12-04 | accepted |
| D12 | The narrow tail counts the metadata row as a hidden row | developer | critique W2, 2026-12-04 | superseded by D19 |
| D13 | State words stay per width as today; D6 governs only the head's composition | developer | critique W3, 2026-12-04 | accepted |
| D14 | `plain()` keeps today's content, including the model and the verdict line | developer | critique W4, 2026-12-04 | accepted |
| D15 | The elapsed time is never dropped; the verdict is cut first, then the family's head truncation applies (replaces prototype point 7's 8-column rule) | developer | critique S1, 2026-12-04 | superseded by D18 |
| D16 | The expand hint sits only on the `… N more lines` row (replaces prototype point 6's last-row placement) | developer | critique S2, 2026-12-04 | accepted |
| D17 | Remove the `◇` match from `chrome-groups.ts:240` and `:617`; nothing produces `◇` after this feature | developer | critique S6, 2026-12-04 | accepted; supersedes A3 |
| D18 | The advisor head truncates in its own order: verdict with `…`, then verdict and ` · `, then elapsed time, then `Advisor` with `…`; the glyph is never cut; `frame` gains no ellipsis parameter | developer | critique RW2, S10, 2026-12-04 | superseded by D20 |
| D20 | The advisor head cuts the verdict or state word first with `…`, then applies one right-hand cut with `…`; the narrow `›` is pinned; `frame` gains no ellipsis parameter | developer | critique S12, N16, N17, 2026-12-04 | accepted; supersedes D15, D18 |
| D19 | The tail counts hidden body lines only, at every width; no tail when only the metadata row is hidden | developer | critique S9, 2026-12-04 | accepted; supersedes D12 |

## Assumptions

| ID | Assumption | Source | Status |
|---|---|---|---|
| A1 | The short verdict is written in the language the advisor answers in; the advisor instructions gain no separate language rule | prototype point 1 ("session's language"); `extensions/advisor.ts:54-62` sets no language | confirmed by the developer, brief approval 2026-12-04 |
| A2 | Running, failed, stopped, and refused cards take the bar in the glyph's state color (G9: bar color = head glyph color) | G9 | confirmed by the developer, brief approval 2026-12-04 |
| A3 | `pointAt` needs no change: it already matches `◆`; the `◇` match becomes unused and stays | `chrome-groups.ts:617` | superseded by D17 (critique S6) |

## Open questions

None material.

## Supersessions

Accepted by the developer with this brief (2026-12-04):

- `docs/features/advisor.md` scenario 9 (`:30`, `◇` glyph and model always shown) and D10 (`:54`, `pointAt` gains `◇`): replaced by D2, D6.
- `docs/features/advisor.md` D6 (`:49`, fixed instructions): amended by D4; the instructions stay harness-owned and gain the verdict line.
- `docs/specs/advisor.md` SD7 (`:112`) scoped: `details` still carry the model; the rich card shows it only when expanded, in finished states. Card header `:133`, preview `:134` (except its expand gestures, kept), and pointer `:137`, `:182`: replaced by scenarios 1–7 and D17. User story 7 (`:26`, card "with its model"), seam `:169` (running header with model), D10 row `:252` (`pointAt` `◇`), and SD9 row `:274` (plain fallback strips `◇`, now `◆`): updated accordingly.
- `docs/specs/narrow-screens.md` NS-20 (`:69`) and its restatement in S4 exit item 6 (`:152`): the short head and the always-visible model line are replaced by D6; the `›` affordance, the `+N lines · tap or ctrl+o` tail, and the `◆` glyph stay. Item 10 (`:178`, `cancelled`) stays (D13).
- `docs/specs/narrow-screens.md:24`, `:148`, `:238` and `docs/features/narrow-screens.md` D-open-1 (`:91`, `:168`), "byte-identical to today at 60 columns and above": superseded for the advisor card only, including the `…` ellipsis in its head at wide widths (the card family's `frame` keeps `...` for child cards).
- `docs/specs/transcript-work-runs.md` falsifier 2 (`:121`, "an advisor card that renders differently from today"), `:107`, the breaker-cards byte-identity row (`:169`), and SD10 (no change to `advisor-card.ts` and `advisor.ts`): scoped to the #434 delivery (D12, D13 there); this feature is the deferred F-A they name.
- Not superseded: `docs/specs/advisor.md:220` (R5, a risk that now covers every card's hidden metadata row), SD8 failure kinds and texts (D8 is a clarification), SD9 plain fallback (D14), SD10 child cards byte-identical.

## Shared capabilities and invariants

- Child-result card family (`extensions/child-result-card.ts`: `frame`, `paintCard`). The advisor card is built from it (SD10). `frame` hard-codes a two-column body indent and has no bar or tone parameter. Invariant: Subagent and Parent cards render byte-identically (`test/child-result-card.test.mjs:992`). The advisor head deliberately diverges from the family (G8, G9); Subagent cards already show the model only when open, and the tone mapping matches `verdictTone`. Under D14, `plain()` no longer reuses the rich `head()` (`advisor-card.ts:238-239`).
- Theme tokens `success`, `warning`, `error`, `accent`, `dim`, `muted` (`themes/pi-workflow.json:39-47`); no new token.
- Narrow glyph lane (NS-05) and rails in it (NS-18 `┃`).
- Transcript cursor `pointAt` (`chrome-groups.ts:617`).

## Dependencies

- `domain-modeling` adds the **Advisor verdict** glossary entry (D5), naming its overlap with the Specialist `Verdict:` line the parent reads (D9).
- `to-spec` adds `▌` to the S4 glyph-width check (`narrow-screens.md:161`) (critique W7).
- #431 / #434 work runs core: the advisor stays a breaker by tool name (transcript-work-runs SD2).

## Deviations

- From prototype point 1: the parser reads the first non-empty line and imposes no 60-character limit (D7).
- From prototype points 6 and 7: hint placement (D16) and head truncation (D20).
- From today's card: the expand hint never sits on the head (G8, D16).

## Risks

- The verdict depends on non-deterministic LLM output; mitigated by the tolerant parser (D7) and the fallback (D10), which need their own tests.
- Changing `frame` for the bar can drift child cards; guarded by the byte-identity golden.
- Tests that assert today's head change: `test/advisor-card.test.mjs` (incl. golden `:527` with `test/support/wide-cards.mjs`), `test/chrome-groups-interaction.test.mjs:167`, `test/chrome-groups-layout.test.mjs:338-403,775`, `test/chrome-groups.test.mjs:324`.
- Accepted trade-off: at wide widths a card whose body fits is expandable (D11) but shows no hint (D16); the head stays the click and Enter target.
- Glyph, tone, and bar carry color; the verdict text itself names the outcome, so tone is not conveyed by color alone.

## Evidence gaps

- Domain Authority Handoff: none present for this feature (admissible gap; D5 routes the term to `domain-modeling`).
- The fallback, the verdict-only card, and the narrow head with verdict were never mocked.

## Critique dispositions (runs 1–4, 2026-12-04)

Disposed by the developer; corrections applied above. Full report: [advisor-verdict-card-review.md](advisor-verdict-card-review.md).

| ID | Class | Finding | Disposition |
|---|---|---|---|
| B1 | blocker | R5 cited as the expand behavior | corrected (scenario 3, Supersessions) |
| B2 | blocker | Supersessions incomplete (wide byte-identity, NS-20 restatement, advisor spec lines, work-runs falsifier) | corrected (Supersessions) |
| B3 | blocker | "Advisor card" attributed to the v2 contract | corrected (header) |
| W1 | warning | Failed, stopped, refused cards never show their model | corrected (D11) |
| W2 | warning | Narrow tail N undefined when only metadata is hidden | corrected (D12) |
| W3 | warning | Wide `stopped` vs narrow `cancelled` | corrected (D13) |
| W4 | warning | Plain fallback undefined | corrected (D14) |
| W5 | warning | `Verdict:` label collides with Specialist Verdict lines | corrected (D9, Dependencies) |
| W6 | warning | `Verdict: proceed` with no text | corrected (D7, scenario 5) |
| W7 | warning | `▌` missing from the glyph-width check | corrected (Dependencies, owner `to-spec`) |
| S1 | informative | 8-column elapsed rule | accepted (D15) |
| S2 | informative | Hint on the last bar row | accepted (D16) |
| S4 | informative | D8 needs no code | accepted (D8, scenario 2) |
| S5 | informative | Reduce parser tolerance | rejected: keeps D7; a dash variant would lose the tone for one character class |
| S6 | informative | Dead `◇` match | accepted (D17) |
| S7 | informative | Optional tool-description mention | withdrawn: resolved by W5 |
| I1 | informative | D7 deviates from prototype point 1 | accepted (Deviations) |
| I2 | informative | Head diverges from the card family | accepted (Shared capabilities) |
| I3 | informative | Register `▌` in `visual-language.ts` | withdrawn by run 2 N11: rails are defined in their own files, not in `visual-language.ts` |
| N11 | blocker (run 2) | `▌` registration targeted `visual-language.ts`, which holds only state glyphs | corrected (Dependencies) |
| RW1 | warning (run 2) | Running cards' expandability unstated | corrected (D11, scenario 3) |
| RW2 | warning (run 2) | Head truncation order contradicted `frame`'s right cut and `...` | corrected (D18, then D20; scenario 7) |
| S9 | informative (run 2) | Metadata row counted in the narrow tail | accepted (D19) |
| S10 | informative (run 2) | Wide `…` vs `frame`'s `...` | accepted (D18, kept by D20) |
| S11 | informative (run 2) | "Every state" wording | accepted (RW1) |
| N13 | informative (run 2) | New singular `+1 line` | withdrawn: resolved by D19 |
| N14 | informative (run 2) | Expandable wide card without hint | accepted (Risks, trade-off) |
| N15 | informative (run 2) | `transcript-work-runs.md:169` missing from the scoping note | corrected (Supersessions) |
| R2-3 | informative (run 2) | Hint placement called "as today" | corrected (scenario 4, Deviations) |
| R2-4 | informative (run 2) | `plain()` no longer reuses `head()` | accepted (Shared capabilities) |
| S12 | informative (run 3) | Four-step head truncation only fires below ~20 columns | accepted (D20) |
| N16 | informative (run 3) | Verdict dropped before the elapsed time | rejected: D20 keeps the elapsed time after the verdict; only matters below ~20 columns |
| N17 | warning (run 3) | State-word cut and narrow `›` unstated | corrected (D20, scenario 7) |
| R3-1 | informative (run 3) | Wrong `plain()` line citation | corrected (Shared capabilities) |
| R3-2 | informative (run 3) | Wrong reason for withdrawing I3 | corrected (I3 row) |
| R4-1 | informative (run 4) | `›` shown only on expandable collapsed cards | corrected (scenario 7) |
| R4-N18 | informative (run 4) | Verdict cut to nothing | corrected (scenario 7) |
| R4-S | informative (run 4) | `consulting…` must not gain a second `…` | corrected (scenario 7) |
