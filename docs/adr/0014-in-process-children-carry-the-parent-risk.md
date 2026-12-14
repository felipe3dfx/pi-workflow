# ADR 0014: In-process child sessions carry the parent's risk

## Status

Acceptance: approval and merge of the introducing PR.
Superseded by [ADR 0016](0016-claude-bridge-for-child-sessions.md), and with it by [ADR 0023](0023-children-run-as-rpc-processes.md): children run as RPC processes, R13 and R14 no longer apply.

Superseded by [ADR 0027](0027-parent-owns-delegation.md) for the clause that the parent's Tool gate does not reach a child only; the rest stays in force as amended above.

Superseded by [ADR 0035](0035-pi-1-10-0-is-the-single-pi-floor.md) for R9's Pi-version-specific mention of a refreshed `mcp_servers` section only: on Pi 1.10.0, Pi sets or removes the `mcp_servers` section on every prompt and appends it again when it changes, as it does the `codemode` section. When a child offers `codemode`, its `codemode` section lists its `codemode` and `deferred` servers and the `mcp_servers` section lists only the servers that section leaves out, such as those that failed or need a sign-in; `codemode` changes which servers `mcp_servers` lists, not whether Pi refreshes it. R9's accepted cost of one prefix re-send on Claude for each changed section stays in force.

## Decision

Child sessions run in the parent's Pi process with no operating-system boundary between them (D1). A child carries the parent's risk: it reaches what the parent reaches, through the same user, files, credentials, and network.

A child loads a curated set of extensions: Pi's `codemode` and MCP extensions, plus `pi-web-access` for the explorer. It never loads the harness extension, so it never offers `spawn_child`, the parent's child tools, or the parent's screen places, and the parent's Tool gate does not reach it. Its extensions start inside its run, before its first prompt, and shut down when it ends: its session's extension runner emits `session_shutdown`, which closes its MCP connections and stdio servers, and then the session is disposed. Shutdown is asynchronous, a result's delivery never waits for it, and the parent session's end waits for every child to shut down.

A worker and a verifier load the parent's context files: Pi's AGENTS.override.md, AGENTS.md, or CLAUDE.md, the first found in the agent directory and in each of the worktree's ancestors, after the contract. An explorer loads none, and no child loads skills. The contract takes precedence over context files, so their instructions to commit, push, or open pull requests do not apply to a child.

A child inherits MCP with the parent's trust. It receives the servers of the user's global `mcp.json` and, only when the parent trusts the project, the servers of the parent project's `.pi/mcp.json`. It never reads its own worktree's MCP configuration. The child's in-memory settings carry the parent's trust decision explicitly. `createMcpExtension` takes a `loadConfig` option, but Pi 1.0.4 exports no loader to call from it (V7), so the child's MCP extension is Pi's own, created with `createMcpExtension`, and its `session_start` handler receives the child's context with `cwd` set to the parent's project directory. Pi's own loader then reads, validates, and merges the configuration exactly as it does for the parent. The same context also sets the working directory of the child's MCP connections (R14). This was chosen over a reimplementation of the loader, which would duplicate Pi's validation, exposure aliases, and project override rules and drift from them, and over waiting for an upstream export, which would hold layer 2.

The explorer loads `pi-web-access` from where Pi installs it for the parent (V4), found with Pi's own package manager: the parent project's `.pi/npm/node_modules` when the parent trusts the project, then Pi's agent directory, `npm/node_modules`, then the legacy global npm install. The package manager for the user-scope lookup is reused per agent directory, so npm and bun resolve the global root once per process; with pnpm, Pi runs `pnpm list -g` on every explorer launch that finds no installed package, because Pi does not cache that lookup. The harness never installs it. Each explorer evaluates the package again with `jiti`, a runtime dependency pinned to the version Pi uses, with module caching and native loading off, and with Pi's packages and `typebox` mapped to the harness's own imports of them. Pi's legacy `@mariozechner/*` and `@sinclair/typebox` aliases are not mapped, because `pi-web-access` imports neither. The explorer therefore runs its own module instance on the parent's Pi instances: its `session_shutdown` handler clears only its own fetches and stored results (V2).

The contracts keep publishing and writes to external services through MCP with the parent, and the explorer and verifier use MCP tools only to read. ADR 0013's R1 extends to `codemode`, MCP, and web tools (DV5): those in-process surfaces do not go through the child bash guard, and the contracts guide them; they are not a security boundary.

Supersedes: none.

## Considered Options

- Child processes over RPC, each child a separate Pi process. Not adopted: it moves the child orchestration instead of removing it, loses the SDK custom tools (`ask_parent`, `report_result`, the guarded child bash, `codegraph`), and pays off only with an operating-system sandbox.
- An operating-system sandbox (`@anthropic-ai/sandbox-runtime`, nono, Gondolin). Not adopted: children stay in-process (D1), and a sandbox only bounds a separate process.
- Subprocess designs: Pi's subagent example, `badlogic/pi-subagent`, and gentle-shell. Not adopted, for the same reasons as RPC children. In-process children cost the factory's private access to Pi's model runtime, the patch of the child's stream function that makes cancellation work, the manual extension lifecycle, the trust plumbing for MCP, and R13. They gain Pi's file mutation queue, which serializes edits of one file across children and the parent, as D7 relies on, and the SDK custom tools.
- Filtering MCP tools by read-only hints for the explorer and verifier. Not adopted (DV4): it would also remove documentation tools such as context7, so the contracts guide them instead (R3).
- A secret-path refusal for the explorer. Not adopted: it contradicts R1 and recursive searches evade it.
- A harness MCP wait, or a tool set frozen at the first prompt. Not adopted: a child connects and waits as Pi does in the parent, and late declaration is inherited Pi behavior (R9).
- Loading `pi-web-access` through Pi's resource loader, as the parent does. Not adopted (V2): Pi caches an extension's factory by path while the working directory is unchanged, and `jiti` imports an ES module package natively through Node's shared module cache, so an explorer would share the parent's module state, and its shutdown would abort the parent's fetches and clear its stored results.
- Reimplementing Pi's MCP configuration loader from public exports, or asking Pi to export it (V7). Not adopted, as the Decision explains.

## Consequences

Every Specialist reaches the parent's MCP servers and the repository's guidance without configuration for children. Each running child opens its own MCP connections, and a queued child opens none.

V1 was verified on Pi 1.0.4: ten credential stores refreshing one OAuth token at once, over twenty rounds each for `mcp-auth.json` and `auth.json`, refreshed it once per stale token and lost no other write. Pi's per-server refresh lock and its locked read-modify-write keep the stores consistent. Children also share the parent's model runtime, and with it one credential store. A2 holds.

V6 is handled: `ask_parent` honors its call's signal. When a child's script that asked times out or is aborted while the question waits, the question is withdrawn, the child runs again, and a later answer to that question, from `reply_child` or the operator, is refused as withdrawn.

Upgrade re-verification items, like the chrome in ADR 0007, because they depend on Pi internals:

- The factory's private access to Pi's model runtime through the session's model registry.
- The patch of the child's stream function that stops a run still preparing its request after cancellation.
- The explorer's `pi-web-access` load. Each launch re-evaluates the package, about 40 ms on a cold transform cache and under 10 ms on a warm one for `pi-web-access` 0.37.0. The map of host modules duplicates the specifiers Pi's extension loader maps, limited to the harness's peers and the specifiers `pi-web-access` imports, and must follow Pi's list and the package's imports. It is verified on Node only: Pi's compiled binary and bundled Node distributions are unverified.
- Pi's default MCP configuration loader reading the `session_start` context's `cwd` and the session's trust. If it reads anything else, the trust tests fail and the loader decision of V7 returns.
- The Run state, which relies on Pi's `session.prompt()` resolving only after `agent_settled`. The harness does not subscribe to `agent_settled`.
- Script groups, which rely on `codemode` giving a nested tool call the id `<id>/<n>`.
- The explorer's allowlist, which names `pi-web-access` tools: `web_search`, `source_check`, `fetch_content`, and `get_search_content`.

Accepted risks:

- R1: every child can read what the parent can read, including credentials, and can send it out. It can plant files the parent later runs, such as `.git/hooks` or settings.
- R2: the user's own hooks do not reach children.
- R3: MCP tools that write or publish are reachable by read-only Specialists. Only the contracts guide them.
- R4: cancellation is cooperative. A tool that ignores abort can keep writing after its child stops.
- R5: each child opens its own MCP connections and stdio processes. The launch limit bounds them, and a child connects only while it runs.
- R6: session-only `/mcp` toggles of the parent are not inherited.
- R7: changes made through `bash` or MCP are not attributed to a child in the Fleet view.
- R8: in print and json modes, a child launched from a script runs in the foreground.
- R9: a `direct` MCP server that connects after a child's first prompt, and a refreshed `mcp_servers` section, cost one prefix re-send on Claude. This is inherited Pi behavior, as in the parent.
- R10: the parent is not told when the operator steers a child.
- R11: `direct` MCP servers that the user adds to `mcp.json` change children's declarations and tool order. The harness does not normalize them.
- R12: a locally installed `pi-web-access` loads in the explorer even when its companion expectation is off, so doctor does not report it missing. The explorer's trace does.
- R13: `/reload` ends every working child, because every session shutdown, reload included, disposes all children. The harness notifies the operator at `session_shutdown` with reason `reload` and records it in the trace. Survival across a reload belongs to #204.
- R14: a child's stdio MCP servers start in the parent's project directory, and its MCP roots announce the parent's project, not the child's worktree, as they do for the parent session. Pi uses the `session_start` context's `cwd` both to load the configuration and for its connections, and it exports no loader for the `loadConfig` option (V7).
