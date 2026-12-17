import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export const durableFindingInstruction =
	"For each durable finding, decide whether to persist it through the memory protocol and state in your reply what you saved or updated and what you discarded, with a brief reason.";

const memorySearch = /^((?:mcp__.+?__)?)mem_search$/;

const parentMemory = [
	"# Project memory",
	"",
	"These rules add to the memory protocol while its tools are active.",
	"Memory belongs to the project Engram resolves for the working folder, the work target, not the session's cwd.",
	"The memory reads are mem_search, mem_context, and mem_review; the memory saves are mem_save and mem_session_summary.",
	"Before the first read or write for a folder, call mem_current_project with that `cwd`.",
	'When it returns a `project` with project_source "config", "git_remote", "git_root", or "git_child", pass that `project` to the reads and the folder as `cwd` to the saves.',
	'Otherwise, as with project_source "ambiguous", "dir_basename", or "process_override", ask the user which project the folder belongs to, then pass the chosen project as `project` with no `cwd` to both the reads and the saves; never save silently.',
	"If the user cancels that choice, do not read or save that folder's memory, neither under the returned project nor under the session's project.",
	"When starting work on a ticket, PR, or repository, resolve the project and search its memory by topic, area, or module without the identifier; when an identifier exists, search separately by identifier in the same project. Do both before your first exploration.",
	'Before architecture-sensitive work or when resuming work, search that project\'s memory and call mem_review with action "list" and an explicit positive limit. If the result count reaches the limit, increase it and repeat until the list is not truncated.',
	"Treat a needs_review memory as stale: verify it against current evidence and tell the user before relying on it.",
	'Never call mem_review with action "mark_reviewed" without the user\'s explicit confirmation.',
	"You decide which durable_findings of a child result to persist, through the memory protocol's search, full read, then update or save.",
].join("\n");

export function hasActiveMemoryReadTools(active: string[]) {
	const tools = new Set(active);
	return active.some((name) => {
		const prefix = memorySearch.exec(name)?.[1];
		return (
			prefix !== undefined &&
			tools.has(`${prefix}mem_get_observation`) &&
			tools.has(`${prefix}mem_current_project`) &&
			tools.has(`${prefix}mem_review`)
		);
	});
}

export function registerParentMemory(pi: ExtensionAPI) {
	pi.on("before_agent_start", (event) => {
		if (hasActiveMemoryReadTools(pi.getActiveTools()))
			event.systemPromptOptions.sections["pi-workflow-memory"] = parentMemory;
	});
}
