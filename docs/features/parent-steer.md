# Parent Steer — feature brief

Status: approved definition, READY WITH WARNINGS; not implemented. Definition package: `parent-steer/definition-1`. Companions: [feature review](parent-steer-review.md), [specification](../specs/parent-steer.md) and [specification review](../specs/parent-steer-review.md). Supersedes D13 of [child-session-capabilities](child-session-capabilities.md) ("Only the operator steers a running child"). Parent: https://github.com/felipe3dfx/pi-workflow/issues/477.

## Need and outcome

The parent cannot correct a running child. When it learns something that changes the task, it can only wait for the result or cancel the child and lose its work. The operator can already steer a running child from the Fleet view, over a transport that works.

The parent needs to send an instruction to a running child, which receives it at its next turn and keeps working. The user is the operator who delegates work through the parent.

## Scope

- A parent tool, `steer_child`, takes a child id and a message.
- The parent learns when its Steer was never delivered, except when it cancels the child itself.
- Parent guidance describes the new channel.

Out of scope: continuing failed, cancelled or timed-out children; continuing a child from the Fleet view; child messages that do not wait for a reply; changing the model, thinking, tools or contract of a running child.

## Scenarios

- **Running child.** The Steer is queued and the child is not cancelled. The child receives it after the current turn's tool calls, before the next model call. Several Steers arrive in order. The tool returns when the Steer is accepted; it does not claim delivery.
- **Waiting child.** Refused, naming the question and pointing to `reply_child`.
- **Queued child.** Refused. The parent can cancel it and launch it again.
- **Ended child.** Refused, naming its Run state. For a completed child, the refusal points to `continue_child`.
- **Unknown id, empty text, or text beginning with `/`.** Refused.
- **The child ends before reading an accepted Steer.** Its result lists the parent's undelivered Steers and says they were not applied. The parent can continue a completed child or launch a new one; nothing is resent.
- **The child ends before the Steer is accepted.** `steer_child` says the Steer was not delivered.
- **The child already reported its result.** When a Steer changes the work, a child that already called `report_result` calls it again before finishing, so its Verdict covers the Steer. An explorer's final answer covers the Steer.
- **The parent cancels the child.** The `cancel_child` output does not change and lists no undelivered Steers.
- **Operator and parent both steer.** Both arrive in the order accepted.

## Decisions

The developer accepted every decision in an agent session on 2026-12-21.

| ID | Decision | Source | Status |
| --- | --- | --- | --- |
| D1 | The parent may steer a running child; supersedes D13 | Developer | Accepted |
| D2 | `steer_child` only steers; it never answers a question or continues a child | Recommendation | Accepted |
| D3 | The child's result reports the parent's undelivered Steers | Recommendation | Accepted |
| D4 | The harness distinguishes the parent's Steers only to report the undelivered ones; the Fleet view and audit history show no author | Feature review | Accepted |
| D5 | The parent is still not told about the operator's Steers, including undelivered ones (R10 stands) | Recommendation | Accepted |
| D6 | `steer_child` stays classified and does not join the exempt list of ADR 0025, because it can change the child's task | Recommendation | Accepted |
| D7 | A Steer does not change the child's write claim, tools, checkpoint grant or contract. The harness does not check edits against the claim; guidance tells the parent that work outside the declared surfaces needs a new launch | Feature review | Accepted |
| D8 | Parent Steers are in English, like all parent-child text; the operator's stay unchanged | Recommendation | Accepted |
| D9 | A completed child with undelivered parent Steers is delivered and consumed like any other: it does not wake the parent early or keep its Todo task open | Developer | Risk accepted |
| D10 | A Steer does not change the authority the child's actions are checked against; a held action uses the existing consultation | Feature review | Accepted |

## Invariants

- Steering appends to the child session and never rewrites earlier messages (cache-first, D14 of child-session-capabilities).
- Result delivery, consumption, Run states, launch limits and Todo links do not change.
- Steers pending at `/reload` are neither lost nor duplicated, and the parent's undelivered ones are still reported.

## Shared capabilities

- Reuses `createChildSessions().steer` and the Pi RPC `steer` command.
- Extends the undelivered record, which today is not in the result text the parent receives.
- `steer_child` uses the default tool rendering, like `cancel_child`, and joins the child tools that `scripts/flow-metrics.mjs` counts.
- Replaces the `spawn_child` guidance "There is no channel to a running child". The orchestrator instruction already mentions steering, but no tool offers it.

## Dependencies

- A new ADR records D1 and D6.
- `GLOSSARY.md` defines Steer as sent by the operator; `domain-modeling` owns the change.
- These texts exclude parent steering and need the supersession: `docs/features/child-session-capabilities.md`, `docs/specs/child-session-capabilities.md` and `docs/features/agent-communication-language.md`.
- The channel list in `extensions/agent-language.ts` and the child contracts change.

## Risks

- R1. The parent may steer too often and distract the child. Guidance limits Steers to new facts or a changed task, never progress requests.
- R2. A Steer can arrive after the child has already done the wrong work.
- R3. A Steer that contradicts the original task can confuse the child.
- R4. The parent can learn late that a completed child missed a Steer, with its Todo task already done (D9).

## Evidence gaps

- Steer through Claude Bridge was proven on an earlier version (2026-10-12). A live check on the installed version is an acceptance criterion.
- No prototype is recommended: the transport already works from the Fleet view.
