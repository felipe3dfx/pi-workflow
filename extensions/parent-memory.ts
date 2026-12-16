import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const memoryTool = /^(mcp__.+?__)?mem_/;

const parentMemory = [
	"# Project memory",
	"",
	"These rules add to the memory protocol while its tools are active.",
	"Apply only the steps whose memory tools are active and continue the rest of the work, but never skip a step a write requires: persist only when mem_search and mem_get_observation are active, so you search and fully read first, and otherwise do not persist; without mem_current_project, save only to a project the user names.",
	"Memory belongs to the project of the working folder, the Git root of the work target, not to the session's cwd: pass that project as `project` to mem_search, mem_context, and mem_review.",
	"Before the first write for a folder, call mem_current_project with that `cwd`.",
	"When it resolves the project from config or Git, pass that folder as `cwd` to mem_save, mem_save_prompt, and mem_session_summary.",
	'When its project_source is "ambiguous" or "dir_basename", ask the user which project receives the write, then pass the chosen project as `project` and no `cwd` to mem_save, mem_save_prompt, and mem_session_summary; never save silently.',
	"If the user cancels that choice, do not save to the session's project instead.",
	'Before architecture-sensitive work or when resuming work, search that project\'s memory and call mem_review with action "list".',
	"Treat a needs_review memory as stale: verify it against current evidence and tell the user before relying on it.",
	'Never call mem_review with action "mark_reviewed" without the user\'s explicit confirmation.',
	"You decide which durable_findings of a child result to persist, through the memory protocol's search, full read, then update or save.",
].join("\n");

export function registerParentMemory(pi: ExtensionAPI) {
	pi.on("before_agent_start", (event) => {
		if (pi.getActiveTools().some((name) => memoryTool.test(name)))
			event.systemPromptOptions.sections["pi-workflow-memory"] = parentMemory;
	});
}
