# Parent Steer

Status: specification, READY WITH WARNINGS; not implemented. Tracker state is authoritative. Specification identity: `parent-steer/specification-1`. Definition package: `parent-steer/definition-1`, the approved [brief](../features/parent-steer.md). Feature-critic report: `parent-steer/feature-review-1`, [review](../features/parent-steer-review.md). Consolidated specification review: [review](parent-steer-review.md). Prototype: none, not required. Parent: https://github.com/felipe3dfx/pi-workflow/issues/477.

This specification adds one functional decision to the brief's: the Fleet view exception under Invariants. Its structural decisions are labelled **Mandatory** (with source) or **Recommendation**.

## Problem

The parent cannot correct a running child: it waits for the result, or cancels the child and loses its work. The operator can already steer a running child from the Fleet view. The `spawn_child` guidance tells the parent "There is no channel to a running child", while the orchestrator instruction lists "steering" among the child tools.

## Solution

A new parent tool, `steer_child`, queues an instruction for a running child over the transport the Fleet view already uses. When the child ends without reading it, the parent is told.

## User stories

1. As the parent, I correct a running child without cancelling it.
2. As the parent, I learn why a Steer was refused and which tool fits instead.
3. As the parent, I learn from the child's result that a Steer I sent was not applied.
4. As the parent, I read a Verdict that covers the Steer the child received.
5. As the operator, I steer from the Fleet view as before, and the parent is not told.

## Authority and terminology

- The developer (repository owner) resolved every functional decision in an agent session on 2026-12-21. The brief's decision table, D1 to D10, is the record; D1 supersedes D13 of `child-session-capabilities`.
- `GLOSSARY.md` supplies Steer, Fleet view, Run state, Verdict, Contract, Pending result and Consumed result. Its Steer entry names only the operator as sender; `domain-modeling` changes it.
- No Domain Authority Handoff was supplied; the absence is admissible because the decisions are closed.

## Required behavior

### `steer_child`

- Parameters: `id` and `message`.
- On acceptance it returns text saying the Steer was queued for that child. It does not claim delivery (brief, Running child).
- It is offered with the other child tools, and refused while child session is unseated, like `cancel_child`.
- Refusals have no effect on the child:

| Case | The refusal says |
| --- | --- |
| Unknown id | No such child in this session |
| Queued | Its Run state; it can be cancelled and launched again |
| Waiting | The question number; answer it with `reply_child` |
| Completed | Its Run state; continue it with `continue_child` |
| Failed, cancelled or timed out | Its Run state; launch a new child |
| Empty message, or one beginning with `/` after leading whitespace | The reason |
| The child ends before the Steer is accepted | The Steer was not delivered |

- **Mandatory.** The tool stays classified: it carries no harness-message mark. Source: D6, ADR 0025's closed list. Criterion: it directs work, like `spawn_child` and `continue_child`.
- **Mandatory.** It never answers a question or continues a child. Source: D2.

### Undelivered Steers

- When a child ends with Steers from the parent still queued, its outcome text lists them and says they were not applied. The same text reaches the parent through result delivery and `child_result` (D3).
- The operator's Steers never appear in anything sent to the parent, undelivered ones included (D5, R10).
- Every accepted parent Steer that the child did not receive is listed or refused, including one accepted immediately before the child ends. The exception is `cancel_child`, whose output does not change.
- Undelivered Steers do not change delivery, consumption, wake-up or the linked Todo task (D9, ADR 0010).
- Steers pending at `/reload` are neither lost nor duplicated, and the parent's undelivered ones are still reported afterwards.

### Guidance

- `steer_child` carries its own guidelines: send new facts or a changed task, never a progress request; use `reply_child` for a waiting child; work outside the child's declared surfaces needs a new launch, because a Steer does not change the write claim (D7, R1).
- The `spawn_child` guideline no longer says that a running child has no channel. It keeps the rule against asking for progress reports.
- The parent language instruction names `steer_child` messages among the English parent-to-child text. Operator Steers still reach the child unchanged (D8).
- Every child Contract says that a Steer received during the run updates the task within its Contract. A worker or verifier that already called `report_result` calls it again when the Steer changes the work; an explorer covers the Steer in its final answer.

## Structural decisions

1. **Recommendation.** Extend the existing `steer` operation of the child-session core with its sender, `parent` or `operator`, reusing the `Answerer` type that `reply` already takes. Evidence: `reply` sets the precedent, and both callers share the same Run state checks. No new module or seam is needed.
2. **Recommendation.** Keep the accepted Steers, each with its text and sender, on the core's internal child, not on the public child record. Evidence: Pi's `queue_update` and `clear_queue` carry only text, `finish` already reads the undelivered queue, and a reload hands over the internal child.
3. **Recommendation.** At the child's end, the unread Steers are the last accepted ones, as many as the undelivered queue holds; the parent's are taken from them. They are not matched by text, because the child's input handlers may rewrite it.
4. **Mandatory.** Record the Steer when its transport request succeeds, and check the Run state again once the request returns. Source: the "ends before the Steer is accepted" scenario. Necessity: today the state is checked only before the request, and queue updates after the end are ignored. Amended by the developer on 2026-12-21 (#481): it registered the Steer before the request and withdrew it on failure.
5. **Recommendation.** Render the list in the shared child outcome text, so result delivery and `child_result` get it from one place.
6. **Mandatory.** Default tool rendering, like `cancel_child`. Source: brief, Shared capabilities.

## Invariants

- Steering appends to the child session and never rewrites earlier messages, declared tools or the Contract (D14 of `child-session-capabilities`).
- A Steer is queued for the next model call after the current turn's tool calls; the child is not cancelled. Only order is promised, not one Steer per turn.
- A Steer grants no authority. A held action uses the existing consultation (D10).
- Run states, launch limits, write claims, Todo links and the Fleet view do not change, with one exception: an operator's Steer that the child handles without queueing shows an error instead of "Steer sent" (developer, 2026-12-21, #481).

## Testing decisions

Test through the parent's tools and the messages it receives, with the existing fake child factory and fake Pi process. Follow `test/support/README.md`.

- **Acceptance:** a Steer reaches a running child without cancelling it; two arrive in order; one from the parent and one from the operator keep their order.
- **Refusals:** every row of the table, and the unseated case.
- **Undelivered:** the parent's text appears in the delivered result and in `child_result`; an operator's undelivered text appears in neither, in text or details.
- **Races:** the child completes, fails or times out while the request is in flight; the child ends immediately after acceptance. No parent Steer disappears silently.
- **Cancellation:** `cancel_child` output is unchanged.
- **Reload:** a parent Steer pending across `/reload` is delivered once, or reported when the child ends.
- **Classification:** the contextual path classifies `steer_child`.
- **Guidance and lists:** the guideline, tool list, offer order, language instruction, Contract and flow-metrics tests change with the new tool.
- **Real Pi:** a parent Steer reaches a real child process at its next turn.
- **Live, opt-in:** a parent Steer reaches a child running through the installed Claude Bridge version. Record the versions and the observed result as evidence.

`npm run check` passes on the final head.

## Documentation

- A new ADR records D1 and states D6's criterion in one sentence.
- `GLOSSARY.md`: the Steer entry names both senders.
- `docs/features/child-session-capabilities.md` (out of scope and D13), `docs/specs/child-session-capabilities.md` (the Mandatory line on operator-only steering and its out-of-scope line) and `docs/features/agent-communication-language.md` (no channel to a running child) note the supersession.

## Out of scope

Continuing failed, cancelled or timed-out children; continuing a child from the Fleet view; child messages that do not wait for a reply; changing the model, thinking, tools or Contract of a running child; showing who sent a Steer in the Fleet view or audit history.

## Accepted risks

- D9, R4: the parent can learn late that a completed child missed a Steer, with its Todo task already done. Accepted by the developer.
- R1 to R3: the parent may steer too often, too late, or against the original task. Guidance limits this; nothing enforces it.
- If the child ends between Pi's queue update for a Steer and its response, an earlier parent Steer that the child read can be listed as not applied. Accepted by the developer on 2026-12-21 (#481).
- If the operator interrupts the parent while a delivered result is still in Pi's queue, Pi drops the whole result, its undelivered Steers included. `child_result` still shows both. This predates the specification and applies to every child result; #485 covers it. Accepted by the developer on 2026-12-21.

## Dependencies

No open issue blocks this work. Suggested order: the tool with its refusals and undelivered reporting; then guidance, Contracts and documentation; then the live Claude Bridge check. `to-tickets` decides the slicing.
