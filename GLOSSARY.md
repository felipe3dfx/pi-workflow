# Context

## Glossary

### pi-workflow

The Pi harness package that reports companion readiness and, on explicit `/workflow:config`, applies the local selection. It does not own product workflow.

_Avoid_: workflow engine, publication runtime, operating system

### Companion package

An independently owned Pi package that a companion expectation can name. pi-workflow does not absorb its source or resources.

### Companion catalog

The versioned list of companion packages in `assets/companions.json`. A companion expectation names one entry from this list.

### MCP server catalog

The versioned MCP server definitions in `assets/mcp-servers.json`. `/workflow:config` aligns Pi-native servers in `mcp.json` per catalog key and preserves keys the user or Pi manages. Each server has an exposure: `direct` or `codemode-deferred`.

### Degraded harness

A state where one or more companion packages named by a companion expectation are missing, unreadable, or mismatched. Status and doctor must show the gap. They must not install anything.

### Configure

The operator's guided confirmation, for the current session, of seated harness capabilities and companion expectations.

_Avoid_: setup, `/workflow:setup`, installer

### Selection

The local record of which harness capabilities are seated and which companion expectations are on. Configure changes it only when the operator confirms.

_Avoid_: config, settings

### Default settings

The versioned Pi settings in `assets/settings.json` that `/workflow:config` applies: `tuiMode`, `theme`, `quietStartup`, and `defaultTools` (`+codemode`).

### Agent directory

The user's Pi configuration directory. It holds the selection, Delegation mode, model profiles, the advisor model, `mcp.json`, and the user's Pi `settings.json`.

_Avoid_: home, config folder

### Colliding package

An installed package that overlaps with a harness capability: `@heyhuynhgiabuu/pi-pretty`, `pi-powerline-footer`, or `pi-mcp-adapter`. Status, doctor, and `/workflow:config` warn. The harness never uninstalls it.

### Model profile

A named set of model and thinking assignments, one per specialist, stored in `pi-workflow-models.json` (schema v2) with one profile active. A missing specialist entry inherits the session model. An entry may name any model in Pi's catalog, including a virtual model.

### Delegation mode

The persistent choice, stored in the agent directory, of whether work may stay in the parent session: `opportunistic` or `orchestrator`. In `orchestrator`, the parent is told to delegate all work to child sessions and to keep to conversing, planning, asking, consulting the advisor, and directing them; nothing blocks its tools.

_Avoid_: orchestrator routing, parent mode, routing mode

### Context backstop

One advisory steering message to the parent, sent in `opportunistic` when its measured context reaches min(150,000 tokens, 15% of the context window). It asks the parent to delegate the next bounded multi-step unit and keep single small edits and state checks inline. It never blocks a tool or refuses a launch, and it replaces the exploration notice on the same tool result.

_Avoid_: context limit, context guard

### Specialist

One of `explorer`, `worker`, or `verifier`, mapped from the child roles `explore`, `worker`, and `verify`. The parent supplies a role for each child launch.

### Engineering skills

The Grupo Ilao skills that own delivery process. A consumer installs them from that catalog. pi-workflow does not bundle, route, or reinterpret them.

### Harness capability

A pi-workflow behavior that is not a companion package: child session, todo, operator question, model profile, CodeGraph access, compact rendering, or advisor. The harness owns it and does not install it from the companion catalog.

_Avoid_: bundled companion, absorbed package

### Seating

Making the selection current in the session: a seated harness capability occupies its screen places, offers its tools, and acts. An unseated one leaves its places and withdraws its tools in the same session, but work it already accepted, such as a launched child and that child's question, still finishes.

_Avoid_: install, enable

### Child session

A Pi session distinct from the parent session, running as its own Pi process in its worktree. It belongs to a harness capability, not to a companion package.

_Avoid_: subagent package, workflow run

### Steer

An instruction the parent or the operator sends to a running child session. The child receives it at its next turn and keeps working. It is not the steering message that delivers child results to the parent.

_Avoid_: interrupt, follow-up, reply

### Fleet view

The overlay where the operator follows every child session of the parent, steers a running child, answers a waiting one, and sees what each child changed.

_Avoid_: dashboard, children panel

### Run state

Where a child session is in its run: queued, running, waiting, completed, failed, cancelled, or timed out. It says nothing about whether the work succeeded.

_Avoid_: status, verdict

### Verdict

What the Specialist concludes about its task. A worker reports done, partial, or blocked. A verifier reports pass, fail, or blocked. An explorer reports no Verdict.

_Avoid_: status, completed

### Pending result

A child result the parent session has not received yet. Receiving it in any way makes it a consumed result.

_Avoid_: unread result, queued result

### Consumed result

A child result the parent session has already received, by reading it, by automatic delivery, or by continuing that child. A consumed result is never delivered again.

_Avoid_: read result, acknowledged result

### Contract

The harness-owned instructions of a child role, with a tool-source declaration used when constructing its session. A child follows its Contract's applicable instructions over project context; the task and applicable prohibitions determine action authority, not tool availability or role.

_Avoid_: agent definition, persona, system prompt file

### Checkpoint

A signed, scoped commit that a child of any role creates under its task's authority in its assigned authorized context, with isolation wherever interference is possible. Tool availability does not grant commit authority, and commit authority does not grant push or publication authority.

_Avoid_: child commit, handoff commit

### Trace

The harness's record, in the parent session, of a child's launch and of each Run state it reaches, with the notices of its extensions. It never enters a model's context.

_Avoid_: log, transcript

### Working child

A child session whose Run state is queued, running, or waiting.

_Avoid_: active child, live child

### Interrupted child record

A historical record of a previously working child whose terminal Run state is unavailable after reopening the parent session. It represents an unknown terminal outcome, not active or resumable execution. A reload keeps working children, so it interrupts none.

### Incomplete transcript

A child's audit transcript whose completeness cannot be established because captured evidence is missing, damaged, or unavailable. It does not determine the child's Run state or Verdict.

### Launch limit

The fixed bound on a parent's working children. A launch beyond it is refused before a child session is created.

_Avoid_: running limit, concurrency limit

### Write surface

A repository-relative path or pattern that a writing child declares it may change in its worktree. A writer that declares none has the whole checkout as its write surface.

_Avoid_: edit scope, lock path

### Claim

A writing child's hold on its write surfaces, from launch until it is no longer a working child. A launch whose write surfaces overlap another claim in the same worktree is refused. A child without write authority and the parent hold no claim.

_Avoid_: lock, reservation, lease

### Group

The children launched by one parent `codemode` call.

_Avoid_: batch, fan-out, workflow

### Chrome

The Grok Build-style terminal UI the harness applies: header, footer hints, status row, input editor, message and menu styling, and the `pi-workflow` theme. It patches Pi internals; see ADR 0007.

### Shell

The always-seated surface that owns visual language, screen places, and Chrome.

_Avoid_: feature board, plugin host

### Visual language

The shared theme, frame, and rhythm of the shell.

_Avoid_: design system

### Screen place

A region of the shell: the header, above the input, an overlay, or the message stream. The seated capability declares which place it occupies.

_Avoid_: feature slot

### Companion expectation

The local choice that one companion catalog entry is expected on this installation.

_Avoid_: uninstall, catalog edit

### Todo

The session's task list, seated as a harness capability. A child session executes at most one of its tasks; a task may be executed by several children over time, and the latest one counts.

_Avoid_: issue, ticket

### Task state

Where a Todo task stands: pending, in progress, done, or blocked. Blocked means the task needs the parent's attention, not that something external holds it. The parent can always change it, including for a task a child session executes.

_Avoid_: status, Run state, Verdict

### Operator question

The prompt the operator answers, seated as a harness capability.

_Avoid_: dialog, form

### Compact rendering

The harness presentation of tool rows: Pi's seven tools (`read`, `bash`, `grep`, `find`, `ls`, `edit`, and `write`), MCP tools, `codemode`, and any tool whose owner provides no call renderer.

_Avoid_: pi-pretty

### Work run

The maximal sequence of the agent's tool calls and thinking between two breakers in a session's chat transcript. It is not a Group of children and has no Run state.

_Avoid_: group, run, fold, span

### Run line

The single transcript line that stands for a work run: its member counts, with its failures and running member when they apply.

_Avoid_: group header, group label, summary line

### Breaker

A chat item that ends a work run and is never folded into one: what the user says, what needs the user's action, or what changes course.

_Avoid_: separator, boundary item

### Runtime notice

An advisory message the harness adds to the parent's transcript during a request: the exploration notice or the Context backstop. When its card renders it, it annotates the work run of its stretch of the transcript without being a member or a breaker; when its card declines it, it stays a breaker.

_Avoid_: notice card, breaker notice, warning

### Notice line

The single transcript line that stands for a runtime notice: under the run line of the work run between the same breakers, or on its own in place while no member has arrived there yet.

_Avoid_: notice card, notice row

### Global expand

The harness action, on Pi's tool expand key, that opens or closes every eligible transcript item one level at once. It never opens a tool row's detail.

_Avoid_: ctrl+o, expand all, tools expanded, global toggle

### CodeGraph access

The harness capability for structural questions about the current repository.

_Avoid_: companion package

### Advisor

The harness capability through which the parent session consults one operator-chosen model for a second opinion on its current context. The advisor has no tools and never acts; it is not a Specialist, a child session, or a Contract.

_Avoid_: executor, reviewer, verifier

### Advisor verdict

The advisor's one-line conclusion on the parent's current situation: proceed, proceed with conditions, or stop, with a short reason. It is advice the parent may set aside, not a Specialist's Verdict.

_Avoid_: verdict (unqualified), recommendation, status
