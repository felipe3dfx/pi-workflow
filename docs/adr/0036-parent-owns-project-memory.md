# ADR 0036: The parent owns project memory

## Status

Acceptance: approval and merge of the introducing PR.

## Decision

Issue: #457.

Amends: ADR-0028, only its list of lookups, from which the memory reads `mem_search`, `mem_get_observation` and `mem_context` leave, and its premise as it applies to memory: child sessions have no memory tools, so the parent is the only session that reads and writes memory. The thresholds, the other lookups and the exploration notice do not change.

A memory read does not count toward the exploration budget, whether called directly, nested one level inside `codemode`, or exposed by MCP as `mcp__<server>__<tool>`. ADR 0028 counts what the parent reads and a child would read again; a child cannot read memory, because it runs with `--no-extensions` and Engram reaches Pi as an extension, and the notice sends discovery to an explore child that cannot query it. ADR 0028 exempts tracker, MCP and web reads because their results decide the route, and a prior decision retrieved from memory decides it too. Memory had been in the list since the commit that introduced the budget (`ca9c7fc`), with no considered option.

No child role receives `mem_*` tools. The parent carries memory across the delegation boundary: a delegated task copies the verified memory conclusions the child needs with their observation IDs, and a worker or verifier reports durable project facts in the optional `durable_findings` field of `report_result`, each with its evidence. The parent decides which of them to persist through the memory protocol's canonical search, full read, then update or save.

While any memory tool is active, `mem_*` or `mcp__<server>__mem_*`, the parent's system prompt carries a project memory section (`extensions/parent-memory.ts`); without one it carries nothing about memory. It adds to the protocol that Engram injects without repeating it:

- The parent applies only the steps whose memory tools are active and continues the rest of the work, but never skips a step a write requires: it persists only when `mem_search` and `mem_get_observation` are active, so it searches and fully reads first, and otherwise it does not persist. Without `mem_current_project` it cannot resolve a folder, so it saves only to a project the user names, never to a default or the session's project.
- Memory belongs to the project of the working folder, the Git root of the work target, not to the session's cwd. Reads pass that project as `project`.
- Before the first write for a folder, the parent asks Engram which project that folder resolves to. A write passes the folder as `cwd` only when Engram resolves it from config or Git. When the folder holds several repositories, or resolves only by its directory name, the parent asks the user which project receives the write, then passes that project as `project` and no `cwd` to `mem_save`, `mem_save_prompt` and `mem_session_summary`, and never saves silently; a cancelled choice does not fall back to the session's project. Engram resolves an explicit `cwd` first and refuses an unresolved folder or a disagreeing `project`, but honors `project` alone, hence no `cwd` on the chosen write; it saves a folder resolved by its directory name without warning, hence the explicit check. `mem_update` addresses an observation by ID and keeps the protocol's own project check.
- Before architecture-sensitive work or when resuming work, the parent searches that project's memory and lists the memories due for review. A memory in `needs_review` is stale: the parent verifies it against current evidence and tells the user before relying on it, and marks it reviewed only with the user's explicit confirmation.

## Considered Options

- Keep counting memory reads. Rejected: it nudges the parent away from the reads that keep a delegated task consistent with prior decisions, toward a child that cannot make them.
- Give workers `mem_save`. Rejected: a child that saves skips the search, full read, then update the protocol requires, and duplicates or overwrites the parent's memories.
- Mirror the plan in Engram to resume work. Rejected: the tracker and Git already hold it.
- Approve memory saves automatically. Rejected: ADR 0027 removed per-tool gates.
- Filter the Engram protocol out of children. Rejected: it never reaches them.
- Parent-owned memory with a conditional prompt section, memory conclusions copied into tasks and `durable_findings` in results. Chosen.

Evidence: across 236 sessions from 2026-11-01 to 2026-12-16, every provider wrote about twice as many memories as it read (openai 164 writes and 80 reads, claude-bridge 143 and 64), `mem_review` was used 0 times, and the exploration notice fired in 119 sessions.

## Consequences

A parent may read memory without limit; only the context backstop (ADR 0029) bounds it, in `opportunistic`.

A child keeps no memory of its own: durable facts it reports and the parent does not persist are lost when its result is consumed. `durable_findings` is optional, so a result without it is delivered as before.

A child does receive every MCP server of the user's `mcp.json`. An Engram server configured there would give children memory tools; the harness neither provides one nor filters it.
