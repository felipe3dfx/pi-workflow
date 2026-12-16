import test from "node:test";
import assert from "node:assert/strict";

import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";
import { Type } from "typebox";

import { withAgentDirectory } from "./support/agent-directory.mjs";
import { eventually } from "./support/eventually.mjs";
import { realParent, seat, spawnThenWait } from "./support/workflow-parent.mjs";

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

const memoryContract = `<pi-workflow-memory>
# Project memory

These rules add to the memory protocol while its tools are active.
Memory belongs to the project Engram resolves for the working folder, the work target, not the session's cwd.
The memory reads are mem_search, mem_context, and mem_review; the memory saves are mem_save and mem_session_summary.
Before the first read or write for a folder, call mem_current_project with that \`cwd\`.
When it returns a \`project\` with project_source "config", "git_remote", "git_root", or "git_child", pass that \`project\` to the reads and the folder as \`cwd\` to the saves.
Otherwise, as with project_source "ambiguous", "dir_basename", or "process_override", ask the user which project the folder belongs to, then pass the chosen project as \`project\` with no \`cwd\` to both the reads and the saves; never save silently.
If the user cancels that choice, do not read or save that folder's memory, neither under the returned project nor under the session's project.
When starting work on a ticket, PR, or repository, resolve the project and search its memory by topic, area, or modules and by identifier before your first exploration.
Before architecture-sensitive work or when resuming work, search that project's memory and call mem_review with action "list" without a limit, or with one that does not truncate the list.
Treat a needs_review memory as stale: verify it against current evidence and tell the user before relying on it.
Never call mem_review with action "mark_reviewed" without the user's explicit confirmation.
You decide which durable_findings of a child result to persist, through the memory protocol's search, full read, then update or save.
</pi-workflow-memory>`;

const readTools = [
	"mem_search",
	"mem_get_observation",
	"mem_current_project",
	"mem_review",
];

for (const prefix of ["", "mcp__engram__"]) {
	const names = readTools.map((name) => prefix + name);
	test(`with ${names.join(", ")} active, the parent's system prompt carries the memory contract`, async (t) => {
		const sections = await systemSections(t, names.map(memoryTool));
		const found = Object.values(sections).filter((section) =>
			/\bmem_current_project\b/.test(section),
		);
		assert.equal(found.length, 1, "the parent has no memory contract");
		assert.equal(sections["pi-workflow-memory"], memoryContract);
	});
}

for (const [label, names, inactive] of [
	["no memory tool", [], []],
	["only mem_save", ["mem_save"], []],
	["only mcp__engram__mem_save", ["mcp__engram__mem_save"], []],
	["mem_search inactive", readTools, ["mem_search"]],
	["mem_get_observation inactive", readTools, ["mem_get_observation"]],
	["mem_current_project inactive", readTools, ["mem_current_project"]],
	["mem_review inactive", readTools, ["mem_review"]],
	[
		"mem_review only from a different source",
		[
			"mcp__engram__mem_search",
			"mcp__engram__mem_get_observation",
			"mcp__engram__mem_current_project",
			"mcp__other__mem_review",
		],
		[],
	],
	[
		"the read tools from mixed sources",
		[
			"mem_search",
			"mcp__engram__mem_get_observation",
			"mcp__engram__mem_current_project",
			"mcp__engram__mem_review",
		],
		[],
	],
	[
		"the read tools split across two MCP servers",
		[
			"mcp__engram__mem_search",
			"mcp__other__mem_get_observation",
			"mcp__other__mem_current_project",
			"mcp__other__mem_review",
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

for (const [label, findings, active] of [
	["findings and active memory", ["A durable fact with evidence"], true],
	["no findings and active memory", undefined, true],
	["empty findings and active memory", [], true],
	["findings and inactive memory", ["A durable fact with evidence"], false],
]) {
	test(`a delivered child result with ${label}`, async (t) => {
		const dir = withAgentDirectory(t);
		seat();
		const responses = [
			fauxAssistantMessage(
				fauxToolCall("spawn_child", {
					role: "worker",
					task: "Check the parser",
					surfaces: ["parser"],
				}),
				{ stopReason: "toolUse" },
			),
			fauxAssistantMessage("Waiting."),
			fauxAssistantMessage("Finished."),
		];
		const { session, requests, children } = await realParent(
			t,
			dir,
			responses,
			{ extensionFactories: active ? readTools.map(memoryTool) : [] },
		);
		await session.prompt("Check the parser");
		children.created[0].spec.report({
			verdict: "done",
			files_changed: [],
			validation: [],
			left_undone: [],
			...(findings === undefined ? {} : { durable_findings: findings }),
		});
		children.created[0].result.resolve("Finished.");
		await eventually(() => requests.length === 3);
		const delivered = JSON.stringify(requests[2].messages.slice(1));
		const instruction =
			"For each durable finding, decide whether to persist it through the memory protocol and state in your reply what you saved or updated and what you discarded, with a brief reason.";
		if (active && findings?.length)
			assert.ok(delivered.includes(instruction), delivered);
		else assert.ok(!delivered.includes(instruction), delivered);
	});
}

test("the parent turn that a child result starts carries the memory contract", async (t) => {
	const dir = withAgentDirectory(t);
	seat();
	const { session, requests, children } = await realParent(
		t,
		dir,
		spawnThenWait(),
		{ extensionFactories: readTools.map(memoryTool) },
	);
	await session.prompt("Read README.md and tell me what it installs");
	assert.equal(requests.length, 2);
	children.created[0].result.resolve("README.md installs the harness.");
	await eventually(() => requests.length === 3);

	const woken = requests[2];
	assert.match(
		JSON.stringify(woken.messages.slice(1)),
		/README\.md installs the harness\./,
	);
	const [system] = woken.messages;
	assert.equal(system.role, "system");
	assert.match(system.sections["pi-workflow-memory"], /^# Project memory$/m);
});
