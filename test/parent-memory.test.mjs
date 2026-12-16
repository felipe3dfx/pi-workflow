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

async function firstPrompt(t, extensionFactories) {
	const dir = withAgentDirectory(t);
	seat();
	const parent = await realParent(t, dir, [fauxAssistantMessage("Hello.")], {
		extensionFactories,
	});
	await parent.session.prompt("Resume the work on this repository");
	const [system] = parent.requests[0].messages;
	assert.equal(system.role, "system");
	return Object.values(system.sections).filter((section) =>
		/\bmem_current_project\b/.test(section),
	);
}

for (const name of ["mem_search", "mcp__engram__mem_search"]) {
	test(`with ${name} active, the parent's system prompt carries the memory contract`, async (t) => {
		const found = await firstPrompt(t, [memoryTool(name)]);
		assert.equal(found.length, 1, "the parent has no memory contract");
		const sentence = (...patterns) => assertSentence(found[0], ...patterns);

		sentence(
			/\bGit root\b/,
			/\bnot\b.*\bsession's cwd\b/,
			/`project`/,
			/\bmem_search\b/,
			/\bmem_context\b/,
			/\bmem_review\b/,
			/`cwd`/,
			/\bmem_save\b/,
			/\bmem_save_prompt\b/,
			/\bmem_session_summary\b/,
		);
		sentence(
			/\bBefore the first write\b/,
			/\bmem_current_project\b/,
			/\bproject_source\b/,
			/\bambiguous\b/,
			/\bdir_basename\b/,
			/\bask the user\b/,
			/\bnever save silently\b/,
		);
		sentence(/\bcancels\b/, /\bsession's project\b/);
		sentence(
			/\barchitecture-sensitive\b/,
			/\bresuming\b/,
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
			/\bno memory tools\b/,
			/\bverified conclusions\b/,
			/\bobservation IDs\b/,
		);
		sentence(/\bdurable_findings\b/, /\bdecide\b/, /\bpersist\b/);
	});
}

test("without an active memory tool, the parent's system prompt carries no memory contract", async (t) => {
	assert.deepEqual(await firstPrompt(t, []), []);
	assert.deepEqual(await firstPrompt(t, [memoryTool("mem_save")]), []);
});
