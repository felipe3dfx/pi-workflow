import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const memorySearch = /^(mcp__.+?__)?mem_search$/;

const parentMemory = [
	"# Project memory",
	"",
	"These rules add to the memory protocol while its tools are active.",
	"Memory belongs to the project of the working folder, the Git root of the work target, not to the session's cwd: pass that project as `project` to mem_search, mem_context, and mem_review, and that folder as `cwd` to mem_save, mem_save_prompt, and mem_session_summary.",
	'Before the first write for a folder, call mem_current_project with that `cwd`; when its project_source is "ambiguous" or "dir_basename", ask the user which project receives the write and never save silently.',
	"If the user cancels that choice, do not save to the session's project instead.",
	'Before architecture-sensitive work or when resuming work, search that project\'s memory and call mem_review with action "list".',
	"Treat a needs_review memory as stale: verify it against current evidence and tell the user before relying on it.",
	'Never call mem_review with action "mark_reviewed" without the user\'s explicit confirmation.',
	"Child sessions have no memory tools: copy the verified conclusions a child needs into its task with their observation IDs.",
	"You decide which durable_findings of a child result to persist, through the memory protocol's search, full read, then update or save.",
].join("\n");

export function registerParentMemory(pi: ExtensionAPI) {
	pi.on("before_agent_start", (event) => {
		if (pi.getActiveTools().some((name) => memorySearch.test(name)))
			event.systemPromptOptions.sections["pi-workflow-memory"] = parentMemory;
	});
}
