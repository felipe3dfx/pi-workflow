import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const memorySearch = /^((?:mcp__.+?__)?)mem_search$/;

const parentMemory = [
	"# Project memory",
	"",
	"These rules add to the memory protocol while its tools are active.",
	"Memory belongs to the project Engram resolves for the working folder, the work target, not the session's cwd.",
	"Before the first read or write for a folder, call mem_current_project with that `cwd`, and pass the returned `project` to mem_search, mem_context, and mem_review.",
	"If it does not resolve a project, do not guess one or fall back to the session's project.",
	"When it resolves the project from config or Git, pass that folder as `cwd` to mem_save, mem_save_prompt, and mem_session_summary.",
	'When its project_source is "ambiguous" or "dir_basename", ask the user which project receives the write, then pass the chosen project as `project` and no `cwd` to mem_save, mem_save_prompt, and mem_session_summary; never save silently.',
	"If the user cancels that choice, do not save to the session's project instead.",
	'Before architecture-sensitive work or when resuming work, search that project\'s memory and call mem_review with action "list".',
	"Treat a needs_review memory as stale: verify it against current evidence and tell the user before relying on it.",
	'Never call mem_review with action "mark_reviewed" without the user\'s explicit confirmation.',
	"You decide which durable_findings of a child result to persist, through the memory protocol's search, full read, then update or save.",
].join("\n");

function hasActiveMemoryReadTools(active: string[]) {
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
