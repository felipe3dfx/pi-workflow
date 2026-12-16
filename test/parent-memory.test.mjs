import test from "node:test";
import assert from "node:assert/strict";

import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { Type } from "typebox";

import { withAgentDirectory } from "./support/agent-directory.mjs";
import { assertSentence } from "./support/sentence.mjs";
import { realParent, seat } from "./support/workflow-parent.mjs";

function memoryTool(name) {
	return (pi) =>
		pi.registerTool({
			name,
			label: name,
			description: "Search project memory.",
			parameters: Type.Object({}),
			async execute() {
				return { content: [{ type: "text", text: "none" }], details: {} };
			},
		});
}

async function memorySections(t, extensionFactories, inactive = []) {
	const dir = withAgentDirectory(t);
	seat();
	const parent = await realParent(t, dir, [fauxAssistantMessage("Hello.")], {
		extensionFactories,
	});
	if (inactive.length)
		parent.session.setActiveToolsByName(
			parent.session
				.getActiveToolNames()
				.filter((name) => !inactive.includes(name)),
		);
	await parent.session.prompt("Resume the work on this repository");
	const [system] = parent.requests[0].messages;
	assert.equal(system.role, "system");
	return Object.values(system.sections).filter((section) =>
		/\bmem_current_project\b/.test(section),
	);
}

for (const name of [
	"mem_search",
	"mcp__engram__mem_search",
	"mem_save",
	"mcp__engram__mem_save",
]) {
	test(`with ${name} active, the parent's system prompt carries the memory contract`, async (t) => {
		const found = await memorySections(t, [memoryTool(name)]);
		assert.equal(found.length, 1, "the parent has no memory contract");
		const sentence = (...patterns) => assertSentence(found[0], ...patterns);

		sentence(
			/\bGit root\b/,
			/\bnot\b.*\bsession's cwd\b/,
			/`project`/,
			/\bmem_search\b/,
			/\bmem_context\b/,
			/\bmem_review\b/,
		);
		const activeTools = sentence(
			/\bonly\b.*\bactive\b/,
			/\bcontinue\b/,
			/\bpersist only when mem_search and mem_get_observation are active\b/,
			/\bsearch and fully read first\b/,
			/\botherwise do not persist\b/,
			/\bwithout mem_current_project\b/,
			/\bonly to a project the user names\b/,
		);
		assert.doesNotMatch(activeTools, /\bnot active\b/);
		assert.doesNotMatch(
			activeTools,
			/\b(default|fall back|fallback|session's project)\b/,
		);
		sentence(/\bBefore the first write\b/, /\bmem_current_project\b/, /`cwd`/);
		sentence(
			/\bconfig or Git\b/,
			/`cwd`/,
			/\bmem_save\b/,
			/\bmem_save_prompt\b/,
			/\bmem_session_summary\b/,
		);
		const chosenProject = sentence(
			/\bproject_source\b/,
			/"ambiguous"/,
			/"dir_basename"/,
			/\bask the user\b/,
			/\bchosen project as `project`/,
			/\bno `cwd`/,
			/\bmem_save\b/,
			/\bmem_save_prompt\b/,
			/\bmem_session_summary\b/,
			/\bnever save silently\b/,
		);
		assert.doesNotMatch(chosenProject, /\bmem_update\b/);
		sentence(/\bcancels\b/, /\bdo not save to the session's project\b/);
		sentence(
			/\barchitecture-sensitive\b/,
			/\bresuming\b/,
			/\bsearch that project's memory\b/,
			/\bmem_review\b/,
			/"list"/,
		);
		sentence(
			/\bneeds_review\b/,
			/\bstale\b/,
			/\bcurrent evidence\b/,
			/\btell the user\b/,
		);
		sentence(/\bNever\b/, /"mark_reviewed"/, /\bexplicit confirmation\b/);
		sentence(
			/\bdurable_findings\b/,
			/\bdecide\b/,
			/\bpersist\b/,
			/\bsearch, full read, then update or save\b/,
		);
		assert.doesNotMatch(found[0], /\bno memory tools\b/);
	});
}

test("without an active memory tool, the parent's system prompt carries no memory contract", async (t) => {
	assert.deepEqual(await memorySections(t, []), []);
	assert.deepEqual(
		await memorySections(t, [memoryTool("mem_search")], ["mem_search"]),
		[],
	);
});
