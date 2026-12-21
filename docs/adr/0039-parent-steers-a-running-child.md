# ADR 0039: The parent steers a running child

## Status

Acceptance: approval and merge of the introducing PR.

## Decision

Issue: #480. Supersedes: D13 of [`docs/features/child-session-capabilities.md`](../features/child-session-capabilities.md), "Only the operator steers a running child".

The parent may send a Steer to a running child with `steer_child`, over the transport the Fleet view uses. The tool only steers: it answers no question and continues no child. A Steer does not change the child's write claim, tools, checkpoint grant or Contract, and it grants no authority.

`steer_child` stays classified under ADR 0025 because it directs the child's work, like `spawn_child` and `continue_child`, instead of only carrying a message or reading child state.

[`docs/specs/parent-steer.md`](../specs/parent-steer.md) governs the refusals, the guidance and the rest of the behavior.

## Considered Options

- Keep D13. Rejected: a parent that learns something that changes the task can only wait for a result it knows is wrong, or cancel the child and lose its work.
- Add `steer_child` to the closed list of ADR 0025. Rejected: a Steer can change the child's task, so exempting it would leave a change of delegated work without the review that a launch gets.
- Let one tool steer, answer and continue. Rejected: each Run state already has one tool that fits, and a refusal that names it is clearer than a tool whose effect depends on the state.

## Consequences

The parent can steer too often, too late, or against the original task. Guidance limits this, and nothing enforces it. The parent is still not told when the operator steers a child.
