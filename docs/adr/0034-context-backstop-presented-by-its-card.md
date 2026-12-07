# ADR 0034: Context backstop presented by its card

## Status

Acceptance: approval and merge of the introducing PR.

## Decision

Issue: #436. Specification: [Runtime notices inside the work run and global expand](../specs/transcript-notices-global-expand.md).

Supersedes: ADR-0029, only its wording that the steering message is displayed "with no custom renderer". The triggers, the threshold, the re-arm, the arbitration with the exploration notice, the steering, and the advisory nature of the backstop in ADR 0029 stand.

The Context backstop message is presented by its own card, the runtime notice card it shares with the exploration notice, as it has been since commit `d48fc59`. From #436, that card presents it as a notice line, as the specification describes. The presentation changes only what the transcript shows; the message sent to the parent does not change.

## Considered Options

- Keep the wording "with no custom renderer". Rejected: the code has rendered the backstop with its own card since `d48fc59`, and #436 turns that card into a notice line, so the wording no longer describes the presentation.
- Edit the body of ADR 0029. Rejected: the `Decision` of an accepted ADR is immutable.
- A new ADR that supersedes only the presentation wording. Chosen: it records the presentation and leaves the rest of ADR 0029 in force.

## Consequences

ADR 0029's rejected option "A card of its own" no longer describes the code. The presentation of the Context backstop follows the specification of runtime notices; its triggers and steering still follow ADR 0029.
