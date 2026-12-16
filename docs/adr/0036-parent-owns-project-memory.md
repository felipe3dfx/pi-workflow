# ADR 0036: The parent owns project memory

## Status

Acceptance: approval and merge of the introducing PR.

## Decision

Issue: #457.

Amends: ADR-0028, only its list of lookups, from which the memory reads `mem_search`, `mem_get_observation` and `mem_context` leave, and its premise as it applies to memory: the harness provides children no memory tools, so the parent is the session that reads and writes memory. The thresholds, the other lookups and the exploration notice do not change. ADR-0015, only the exceptions of the `orchestrator` instruction, which add the project memory calls.

In `orchestrator`, the project memory calls that the project memory section asks for join the instruction's existing exceptions, such as the context files; every other read stays as before.

A memory read does not count toward the exploration budget, whether called directly, nested one level inside `codemode`, or exposed by MCP as `mcp__<server>__<tool>`. ADR 0028 counts what the parent reads and a child would read again; a child cannot read memory, because it runs with `--no-extensions` and Engram reaches Pi as an extension, and the notice sends discovery to an explore child that cannot query it. ADR 0028 exempts tracker, MCP and web reads because their results decide the route, and a prior decision retrieved from memory decides it too. Memory had been in the list since the commit that introduced the budget (`ca9c7fc`), with no considered option.

The harness provides children no memory tools: no child role's tools include a `mem_*` tool. The parent carries memory across the delegation boundary: a delegated task copies the verified memory conclusions the child needs with their observation IDs, and a worker or verifier reports durable project facts in the optional `durable_findings` field of `report_result`, each with its evidence. The parent decides which of them to persist through the memory protocol's canonical search, full read, then update or save.

The parent's system prompt carries a project memory section (`extensions/parent-memory.ts`) only while `mem_search`, `mem_get_observation`, `mem_current_project` and `mem_review` are active from one source, all bare or all under the same `mcp__<server>__` prefix; without those four tools from one source, the parent's system prompt carries no project memory section and keeps only the protocol that Engram injects. It adds to the protocol that Engram injects without repeating it:

- Memory belongs to the project Engram resolves for the working folder, the work target, not the session's cwd. The reads are `mem_search`, `mem_context` and `mem_review`; the saves are `mem_save` and `mem_session_summary`. Before the first read or write for a folder, the parent calls `mem_current_project` with that folder as `cwd`.
- One rule routes both. When `mem_current_project` returns a `project` whose `project_source` is config or Git (`config`, `git_remote`, `git_root` or `git_child`), reads pass that project as `project` and saves pass the folder as `cwd`. With any other source, the parent asks the user which project the folder belongs to, passes the chosen project as `project` with no `cwd` to both reads and saves, and never saves silently. Only config or Git identifies the folder; every other source does not: when the folder holds several repositories (`ambiguous`), Engram returns no project, with an empty `project`, the candidates in `available_projects` and an `error_hint`; when it resolves only by its directory name (`dir_basename`), the returned project is that name as a fallback; and a process-level override (`process_override`, such as `ENGRAM_PROJECT`) returns the session's override, which says nothing about the folder. Reads follow the chosen project because a search of another project misses what was saved to the chosen one, so the search and full read before a save would query the wrong project. A cancelled choice reads and saves nothing for that folder, neither under the returned project nor under the session's project. Engram resolves an explicit `cwd` first and refuses an unresolved folder or a disagreeing `project`, but honors `project` alone, hence no `cwd` on the chosen write; it saves a folder resolved by its directory name without warning, hence the explicit check. `mem_update` addresses an observation by ID and keeps the protocol's own project check.
- Before architecture-sensitive work or when resuming work, the parent searches that project's memory and lists the memories due for review. A memory in `needs_review` is stale: the parent verifies it against current evidence and tells the user before relying on it, and marks it reviewed only with the user's explicit confirmation.

## Considered Options

- Keep counting memory reads. Rejected: it nudges the parent away from the reads that keep a delegated task consistent with prior decisions, toward a child that cannot make them.
- Give workers `mem_save`. Rejected: a child that saves skips the search, full read, then update the protocol requires, and duplicates or overwrites the parent's memories.
- Mirror the plan in Engram to resume work. Rejected: the tracker and Git already hold it.
- Approve memory saves automatically. Rejected: ADR 0027 removed per-tool gates.
- Filter the Engram protocol out of children. Rejected: it never reaches them.
- Rules for a partial memory toolset. Rejected: each rule opened new edge cases, and Engram registers its tools together.
- Parent-owned memory with a conditional prompt section, memory conclusions copied into tasks and `durable_findings` in results. Chosen.

Evidence: across 236 sessions from 2026-11-01 to 2026-12-16, every provider wrote about twice as many memories as it read (openai 164 writes and 80 reads, claude-bridge 143 and 64), `mem_review` was used 0 times, and the exploration notice fired in 119 sessions.

## Consequences

A parent may read memory without limit; only the context backstop (ADR 0029) bounds it, in `opportunistic`.

A session with a partial memory toolset gets only Engram's own protocol, without the project-selection guidance.

The section leaves prompt capture (`mem_save_prompt`) to Engram, and over MCP a save may not land where the section routes it: Engram's MCP `mem_save` and `mem_session_summary` take no `cwd` and resolve the project from the server's own working directory, and outside an ambiguous detection they honor an explicit `project` only when that project already exists in the store, the session already has a project, or it matches the server directory's config, rejecting any other name as an unknown project (`resolveSaveWriteProjectForSession` in Engram's `internal/mcp/mcp.go`).

A child keeps no memory of its own: durable facts it reports and the parent does not persist are lost when its result is consumed. `durable_findings` is optional, so a result without it is delivered as before.

A child does receive every MCP server of the user's global `mcp.json`, and of its worktree's `.pi/mcp.json` when the parent trusts the project (ADR 0023). An Engram server configured in either would give children memory tools; the harness neither provides one nor filters it, so parent-only memory is the harness default, not a guarantee.
