# Todo Continuity

Status: approved specification, READY; not implemented. Tracker state is authoritative. Specification identity: `todo-continuity/specification-1`. Definition package: `todo-continuity/definition-5`, the approved brief [`docs/features/todo-continuity.md`](../features/todo-continuity.md), which is the body of #470. Feature-critic handoff: `todo-continuity/feature-review-5`, [`todo-continuity-review.md`](../features/todo-continuity-review.md), verdict READY. Prototype: none, not required. Parent: https://github.com/felipe3dfx/pi-workflow/issues/470. Consolidated specification review: [`todo-continuity-review.md`](todo-continuity-review.md).

This specification adds no functional decision. Its structural decisions are labelled **Mandatory** (with source and necessity) or **Recommendation**.

## Problem

The parent session does not use the Todo for multi-step work, so the list never appears above the editor. The `todo` tool's guidelines activate it only "whenever the user asks for a task list or to track work". Since 2026-11-09 the parent runs `claude-opus-5-5` through claude-bridge, which follows that guideline literally: real `todo` calls happened only on 2026-11-09, 2026-11-23 and 2026-12-07, the last at the user's request, against dozens a day under the earlier GPT models.

`write` also gives every task a new id. When the parent rewrites the list while a child works a linked task, the harness no longer finds the task when it consumes the child's result, and the task stays in progress. Between 2026-10-14 and 2026-11-06 the harness applied about 247 Task states to linked tasks, and 23 settlements ended in "Task #N no longer exists". Source: #470; usage counts from greps over local parent sessions, approximate.

## Solution

The `todo` guidelines tell the parent to keep a list for multi-step work, to pass existing ids when it rewrites the plan, and to link delegated tasks. `write` keeps the id, and by default the Task state, of every task passed with its id. `write` and `clear` refuse to remove a task whose latest linked child is still working in the background or has a Pending result. Task ids are never reused within a session. The harness's Task-state transitions from #207 and #224 are unchanged.

## User stories

1. As the operator, I see the parent's plan above the editor during multi-step work without asking for it.
2. As the parent, I rewrite my plan and keep each existing task's id and Task state by passing its id.
3. As the parent, I add a task in a rewrite by omitting its id, or by passing an id not in the list, and it gets a new id.
4. As the parent, I learn that a rewrite repeating an id was refused and changed nothing.
5. As the parent, I learn that a `write` or `clear` that would remove a task a background child is still executing, or whose result I have not consumed, was refused, which task and child blocked it, and how to proceed.
6. As the parent, I get the final Task state from a linked child's consumed result even after I rewrote the plan around it.
7. As the operator, I see the child label in the Todo exactly as before.
8. As the parent, a task created after a reload, a `clear`, an all-done list or a branch change never reuses an id used earlier in the session.

## Authority and terminology

- Resolver of every functional decision: the developer (repository owner), in an agent session on 2026-12-21. The approved brief is the #470 body. Each decision keeps its resolver, source, status and supersession below.
- Domain authority: `GLOSSARY.md`, state `present (root-selected)`. Terms used: **Todo**, **Task state**, **seated** (`### Seating`), **Working child**, **Pending result**, **Consumed result**. **Latest linked child** is the term of [`todo-child-link.md`](todo-child-link.md) ("The link"), backed by the glossary Todo entry ("the latest one counts"). No Domain Authority Handoff was supplied; the absence is admissible because the functional and semantic decisions are closed, and is recorded as an evidence gap.
- A **background** child enters the child registry and leaves a Pending result until it is consumed; a **foreground** child does neither, and its result applies its Task state as soon as it returns.
- "Write description" means the description of the `action` parameter of the `todo` tool. The tool's `description` and `promptSnippet` are distinct and unchanged.

## Decisions

| ID | Decision | Resolver | Source | Status | Supersedes |
|---|---|---|---|---|---|
| D1 | A separate system-prompt section carries the Todo rules | developer | #470 initial text | superseded by S1, S4 | — |
| D2 | The trigger reuses the multi-step vocabulary the parent already receives from the context backstop (ADR 0029) and the advisor | developer | #470; session 2026-12-21 | accepted | — |
| D3 | The harness moves the linked task's Task state | developer | #470; #207; session 2026-12-21 | accepted; retained after Y was withdrawn | — |
| S1, S4 | No system-prompt section; the rules live in the `todo` `promptGuidelines`, which Pi shows only while the tool is visible; the description and snippet do not change for the trigger | developer | #470; session 2026-12-21, critique runs 1 (S1) and 2 (S4) | accepted | D1 |
| S2 | Use the glossary term "seated" | developer | #470; session 2026-12-21, critique run 1 | accepted | — |
| S3 | The delegation rule applies only when `spawn_child` is available | developer | #470; session 2026-12-21, critique run 1 | accepted | — |
| S5 | The guidance is three bullets | developer | #470; session 2026-12-21, critique run 2 | accepted | — |
| S7 | One end-to-end criterion covers id preservation and the Task-state change | developer | #470; session 2026-12-21, critique run 3 | accepted | — |
| S8 | The third bullet says only to link and who moves the Task state; blocked is defined by the schema | developer | #470; session 2026-12-21, critique run 3 | accepted | — |
| S9 | The refusal names the task and the child, and a criterion verifies it | developer | #470; session 2026-12-21, critique run 3 | accepted | — |
| Y | The parent is the only writer of Task state; the link is informational | developer | session 2026-12-21, critique run 1 | superseded by H | D3, until Y was withdrawn |
| H | Fix B1 in `write` (kept ids, refusal on tasks whose latest linked child works in the background or has a Pending result) instead of removing the harness transitions | developer | #470; session 2026-12-21, Fable review with usage evidence | accepted | Y |
| B2-A | Show the child label in any Task state | developer | session 2026-12-21, Fable review after critique run 2 | withdrawn under H | — |
| A | The refusal also covers a latest linked child with a Pending result | developer | #470; session 2026-12-21, critique run 3 | accepted | — |
| F1 | The refusal excludes foreground children; recorded as a risk | developer | #470; session 2026-12-21, critique run 4 | accepted risk | — |
| S10 | Drop session-wide unique ids | developer | #470; session 2026-12-21, critique run 4 | rejected: after `/reload` with an empty list ids restart at 1 today | — |

S6 (drop an acceptance criterion asserting no harness write path) became a no-op under H and is not listed in the brief.

## Required behavior

### Guidance (S1, S3, S4, S5, S8, D2)

With Todo seated, the `todo` `promptGuidelines` are exactly three bullets:

1. Use the list for multi-step work and when the user asks for it: "multi-step work; single small edits and state checks need no list" (approved wording).
2. Maintain it: `write` for the plan, passing the id of every existing task; `update` to move one task; in progress on start, done only when verified; update it before ending the turn.
3. When `spawn_child` is available, link the delegated task with `todo`; the harness moves its Task state when it consumes the child's result.

The current guideline about not creating a markdown or TODO file is replaced; the tool `description` keeps "never creates a file". Unseated, the tool and its guidance stay hidden; children never receive it.

### `write` ids (scope 2, S7)

- Each `write` task accepts an optional `id`.
- An id of a task in the current list keeps that id; when no Task state is given, the task also keeps its Task state. A given Task state applies (the parent can always change it).
- An id not in the current list creates a new task with a new id.
- An id that appears more than once in one call refuses the `write`; the list is unchanged.
- The write description no longer states that every id is new; ids remain never reused.

### Refusal on linked tasks (scope 3, H, A, S9, F1)

- `write` and `clear` are refused, with the list unchanged, when they would remove a task whose latest linked child is a background Working child or has a Pending result.
- The refusal names the task and the child, and suggests passing the task's id in `write` or waiting for the Consumed result.
- A task whose earlier, non-latest child is still working is not protected: that child's result applies no Task state.
- Foreground children, a `session_tree` branch change, and the window between the task claim and the registration of a background launch are outside the refusal.
- The child label in the Todo does not change: it still names only a working latest linked child.
- The refusal holds across `/reload`.

### Session-unique ids (scope 4, S10)

On `session_start` and `session_tree`, the next id is above the highest task id recorded anywhere in the session, on every branch, with no new persisted field. This holds after `clear`, after an all-done list restored as empty, after a branch change, and for sessions saved before this change.

### Unchanged

Task states stay pending, in progress, done and blocked. The harness still sets in progress on launch acceptance and the final Task state on consumption (#207, #224). The launch is still refused when the task does not exist, is done, or Todo is not seated. Links survive `/reload` (ADR 0023).

## Implementation decisions

1. **Mandatory: the guidance lives only in the `todo` tool's `promptGuidelines`.** Evidence: Pi renders `promptGuidelines` only for visible tools, and `offerTool` hides `todo` while unseated. Reason and necessity: S1, S4 and the invariant that guidance reaches the model only while Todo is seated. The tool `description` and `promptSnippet` stay unchanged; only the `action` description changes (scope 2). **Recommendation:** state the `spawn_child` condition in the third bullet's wording rather than toggling the bullet, since the brief fixes three bullets and the condition is in the text.
2. **Mandatory: each `write` task accepts an optional `id`, and `write` keeps listed ids and their Task state when none is given.** Source: scope 2. Necessity: B1 is the renumbering in `write`; the link and `taskChange` find a task by id. **Recommendation:** add the field to `TodoWriteTask` and keep the id logic in `createTodoList().write`, the module that already owns id allocation.
3. **Mandatory: the repeated-id refusal leaves the list unchanged.** Source: scope 2. Reason: `update`, `claim` and `has` look a task up by id and assume uniqueness. **Recommendation:** check repeated ids before the linked-task refusal, since the input is invalid regardless of links.
4. **Mandatory: `child-sessions.ts` exposes to the Todo one read-only query of the links whose latest linked child is a background Working child or has a Pending result, naming the child.** Source: scope 3, H, A. **Recommendation:** shape it as a lookup by task id, which is what `write` and `clear` need. Necessity: the predicate depends on the registry, the latest link and the Pending results, which only the child-session module holds. It must stay separate from the `executors()` query that feeds the child label: the [Todo and child session link](todo-child-link.md) presentation shows only a working child, and the test "the Todo box names only a working child, so a finished child whose result is unread is not shown" pins it. This query is the only change in `child-sessions.ts` (out of scope line). State the predicate in glossary terms; do not couple the Todo to the module's internal collections.
5. **Mandatory: the query answers from the live registry, including state adopted after `/reload`.** Source: ADR 0023 (adoption carries links, Pending and Consumed results). Necessity: a copy taken at registration would stop refusing after a reload. Evidence: adoption runs in the `session_start` handler of `pi-workflow.ts`, before any tool call.
6. **Recommendation: inject the query into `registerSessionTodo` as an optional callback beside `executors`, wired in `pi-workflow.ts` where `executors` is.** Evidence: the existing `executors` callback is the precedent; the Todo module does not import child sessions, so no cycle appears; `registerSessionTodo` has dozens of call sites in tests that do not need the refusal. An absent callback means no linked task is protected. Positional argument or `options` field is left to the implementer.
7. **Recommendation: return the refusals as a refused tool result without `details.tasks`, like the seating refusal.** Evidence: `replayTasks` restores only results carrying `details.tasks`, so a refused call never changes the restored list.
8. **Mandatory: derive the next id from the maximum task id over every session entry, read with `sessionManager.getEntries()`, in both persisted formats (`todo` tool results and the `pi-workflow-todo` entries the harness appends), with no new persisted field.** Source: scope 4, S10. Necessity: `getEntries()` is the read that spans every branch (Pi `ReadonlySessionManager`, available at the Pi 1.10.0 floor, ADR 0035); today `restoreFromBranch` reads only `getBranch()` and `restore` restarts from the restored list, which is empty after `clear` or an all-done list. **Recommendation:** take the maximum of the session entries, the restored ids and the in-process counter; in Pi the branch is a subset of the entries, and test harnesses that stub `getEntries` as empty keep working.
9. **Mandatory: the harness transitions, `finalTaskState`, `taskChange`, `linkedSettlement` and the launch refusals in `claim` are unchanged, and `todo-header.ts` is unchanged.** Source: D3, invariants, out of scope.

## Shared-capability invariants

- Todo and child session stay separate harness capabilities. The Todo reads child state only through the optional read-only query; neither requires the other to be seated, except the existing launch refusal when Todo is unseated.
- The refusal acts only while Todo is seated; `write` and `clear` are already refused when it is not.
- Task states, transitions, the Tool gate, Jev routing and the Launch limit are unchanged. Results are consumed once (ADR 0010).
- The child label contract of `todo-child-link.md` is unchanged.
- Persisted entry formats are unchanged; sessions saved earlier restore without migration.
- Children never receive the `todo` guidance.
- For slicing: the guidance (scope 1) is independent; the `write` id semantics (scope 2) precede the refusal (scope 3), whose message tells the parent to pass the id; session-unique ids (scope 4) are independent; the `todo-child-link.md` amendment ships with the refusal.

## Testing decisions

Tests observe tool results, the `todo list` summary, consumed result text and rendered lines, not internal maps. Primary seams, both existing: the `todo` tool registered on a fake `pi` (Todo extension tests) for guidance, ids and restore; the full extension with `loadSpawnTool` and fake children (child session tests) for the refusal and transitions.

### Tests that change

- Todo extension: "the write action description says ids are new and never reused" pins the old text; rewrite it to the new description.
- Todo extension: the `fakeCtx` helper provides only `getBranch`; add `getEntries`, backed by the branch by default, so every `session_start` and `session_tree` firing keeps working.
- Child sessions: "rewriting or clearing the Todo while the child works drops the link, and the result says the task no longer exists" inverts: the `write` and the `clear` are refused, the list is unchanged, and each result applies done.
- Child sessions: "a Fleet row shows its task's current text after the task is renamed, and no task once the Todo is cleared" clears while a background child works; end the child and consume its result before the `clear`.
- Child sessions: the harness stubs `getEntries` as empty. "a Task state the harness sets is restored on session_start and session_tree like one set with the todo tool" and "after a reload, the result of a child linked to a Todo task sets that task's final state" stay green only if the restored ids also feed the maximum (implementation decision 8).
- Unchanged and must stay green: "the Todo box names only a working child, so a finished child whose result is unread is not shown"; "continue_child keeps the continued child's task and sets it in progress, and the continuation's result sets the final Task state" (its `clear` follows consumption); "a foreground child's result applies the final Task state of its task and states it, or that the task no longer exists"; "in a foreground codemode Group, the child linked later to a task sets its Task state even when it finishes first".
- The new callback is optional, so the other `registerSessionTodo` call sites do not change.

### New tests, by acceptance criterion

1. With Todo seated, `promptGuidelines` holds three bullets with the multi-step trigger, the id-passing `write` rule and the conditional linking rule.
2. End to end: a `write` passing a linked task's id without a Task state keeps its id and in progress; consuming the child's result applies and states the final Task state.
3. A `write` with an unlisted id creates a task with a new id; a `write` with a repeated id is refused and the list is unchanged.
4. A `write` omitting, or a `clear` removing, a task whose latest linked child is a background Working child is refused; the same with a Pending result (the child ended while the parent was busy). The refusal names the task and the child; the list and the child label are unchanged. After the result is consumed, the same call succeeds. A task linked only to an earlier, superseded child does not refuse. The refusal still holds after `/reload` adoption.
5. After restore, a new task's id exceeds every id in the session: after `clear`, after an all-done list, after a branch change with higher ids on another branch, and from a fresh process whose entries hold more than the branch.
6. `npm run check` passes on the exact implementation head (`docs/agents/quality.md`).

## Amendment plan for `todo-child-link.md`

Implementation work, not done in this package. Amend only for background children:

- Story 22: rewriting or clearing the Todo no longer drops the link of a background latest linked child that is working or has a Pending result; the call is refused.
- Out of scope: narrow the clause about blocking a rewrite or clear while children work to foreground children, a `session_tree` branch change and the window before a background launch is registered; keep "Blocking the parent from changing a linked task's Task state" unchanged.
- Transitions, the case where the task no longer exists because the parent rewrote or cleared the Todo: keep it for foreground children, a `session_tree` branch change, and the window before a background launch is registered.
- Persistence, known limitation on repeated ids across branches: it no longer applies to ids created from #470 on.

## Out of scope

A reminder after several turns without updates; state injected as a hidden message; a stale-list indicator; new Task states; changes to `todo-header.ts`; any `child-sessions.ts` change other than the query; whether a child's `done` should close its task.

## Prototype decision

None. The change is a guideline text, a schema field and refusals on existing seams; no functional uncertainty needed a prototype.

## Approved deviations

- No system-prompt section: S1 and S4 supersede D1. The rules live only in `promptGuidelines`.
- Y superseded by H after the Fable review with usage evidence (about 247 harness-applied Task states and 23 lost links between 2026-10-14 and 2026-11-06). gentle-shell keeps the model as the only Task-state writer because it has no child-task link; pi-workflow has one. D3 stands.
- B2-A withdrawn; S10 rejected.

## Accepted risks

- Foreground children are outside the refusal (F1): they do not enter the registry or leave a Pending result, and the parent waits on them, so a rewrite during their run is exceptional. Consequence as today: "Task #N no longer exists".
- A `session_tree` branch change can leave a linked task out of the restored list.
- Between the task claim and the registration of a background launch the link does not exist yet, and a parallel `write` can remove the task.
- The guideline is an instruction, not a guarantee: the model can still skip the list. A `write` without an id treats the task as new; the refusal protects only linked tasks.
- `continue_child` relinks without checking whether the task is already done; it stays as is.
- If the parent marks done the last open task while its child is still active, a `/reload` restores the list as empty, because an all-done list replays as empty, and the child's result applies no Task state ("Task #N no longer exists"). This replay behavior predates #470.

## Dependencies and native relationships

- #207 and [`todo-child-link.md`](todo-child-link.md): the link this feature protects; amended as planned above.
- #224: the Task-state transitions, unchanged.
- ADR 0009: seating; the guidance and the refusal act only while Todo is seated.
- ADR 0023: `/reload` adoption of links and Pending and Consumed results, which the query relies on.
- ADR 0029: the multi-step vocabulary reused by D2.
- ADR 0035: Pi 1.10.0 floor, which provides `promptGuidelines` rendering and `getEntries()`.
- No new ADR: the change is reversible and within existing decisions. #470 is its own parent.

## Feature-critic report

[`todo-continuity-review.md`](../features/todo-continuity-review.md), `todo-continuity/feature-review-5`, five runs, verdict READY, no open warning.
