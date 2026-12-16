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

async function systemSections(t, extensionFactories, inactive = []) {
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
	return system.sections;
}

const readTools = ["mem_search", "mem_get_observation", "mem_current_project"];

for (const prefix of ["", "mcp__engram__"]) {
	const names = readTools.map((name) => prefix + name);
	test(`with ${names.join(", ")} active, the parent's system prompt carries the memory contract`, async (t) => {
		const sections = await systemSections(t, names.map(memoryTool));
		const found = Object.values(sections).filter((section) =>
			/\bmem_current_project\b/.test(section),
		);
		assert.equal(found.length, 1, "the parent has no memory contract");
		assert.equal(sections["pi-workflow-memory"], found[0]);
		const sentence = (...patterns) => assertSentence(found[0], ...patterns);

		sentence(
			/\bGit root\b/,
			/\bnot\b.*\bsession's cwd\b/,
			/`project`/,
			/\bmem_search\b/,
			/\bmem_context\b/,
			/\bmem_review\b/,
		);
		sentence(/\bBefore the first write\b/, /\bmem_current_project\b/, /`cwd`/);
		sentence(
			/\bconfig or Git\b/,
			/`cwd`/,
			/\bmem_save\b/,
			/\bmem_save_prompt\b/,
			/\bmem_session_summary\b/,
		);
		const chosenProjectSentence = sentence(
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
		assert.doesNotMatch(chosenProjectSentence, /\bmem_update\b/);
		assert.doesNotMatch(chosenProjectSentence, /\bsession's project\b/);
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

for (const [label, names, inactive] of [
	["no memory tool", [], []],
	["only mem_save", ["mem_save"], []],
	["only mcp__engram__mem_save", ["mcp__engram__mem_save"], []],
	["mem_search inactive", readTools, ["mem_search"]],
	["mem_get_observation inactive", readTools, ["mem_get_observation"]],
	["mem_current_project inactive", readTools, ["mem_current_project"]],
	[
		"the read tools from mixed sources",
		[
			"mem_search",
			"mcp__engram__mem_get_observation",
			"mcp__engram__mem_current_project",
		],
		[],
	],
	[
		"the read tools split across two MCP servers",
		[
			"mcp__engram__mem_search",
			"mcp__other__mem_get_observation",
			"mcp__other__mem_current_project",
		],
		[],
	],
]) {
	test(`with ${label}, the parent's system prompt carries no memory contract`, async (t) => {
		const sections = await systemSections(t, names.map(memoryTool), inactive);
		assert.equal(Object.hasOwn(sections, "pi-workflow-memory"), false);
		for (const section of Object.values(sections))
			assert.doesNotMatch(section, /^# Project memory$/m);
	});
}
