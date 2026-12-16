import test from "node:test";
import assert from "node:assert/strict";

import { fauxAssistantMessage } from "@earendil-works/pi-ai";
import { Type } from "typebox";
import { initTheme } from "@earendil-works/pi-coding-agent";
import { stripVTControlCharacters } from "node:util";
import { manualClock } from "./support/manual-clock.mjs";
import { piScreen } from "./support/pi-screen.mjs";

import { withAgentDirectory } from "./support/agent-directory.mjs";
import { fakeChildren } from "./support/fake-children.mjs";
import { eventually } from "./support/eventually.mjs";
import {
	gitRepository,
	parentSession,
	realParent,
	seat,
	spawnThenWait,
} from "./support/workflow-parent.mjs";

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
When starting work on a ticket, PR, or repository, resolve the project and search its memory by topic, area, or module without the identifier; when an identifier exists, search separately by identifier in the same project. Do both before your first exploration.
Before architecture-sensitive work or when resuming work, search that project's memory and call mem_review with action "list" and an explicit positive limit. If the result count reaches the limit, increase it and repeat until the list is not truncated.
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

const finding = "A durable fact with evidence";
const report = (findings) => ({
	verdict: "done",
	files_changed: [],
	validation: [],
	left_undone: [],
	...(findings === undefined ? {} : { durable_findings: findings }),
});
const resultPrefix =
	"Child <id> completed. Verdict: done.\nfiles_changed:\n- none\nvalidation:\n- none\nleft_undone:\n- none";
const expectedResults = {
	omitted: `${resultPrefix}\n\nFinished.`,
	empty: `${resultPrefix}\ndurable_findings:\n- none\n\nFinished.`,
	populated: `${resultPrefix}\ndurable_findings:\n- A durable fact with evidence\n\nFinished.`,
};
function assertDecision(text) {
	assert.match(text, /for each durable finding/i);
	assert.match(
		text,
		/(?:state|say|report)\s+in\s+(?:your\s+)?(?:reply|response)/i,
	);
	assert.match(text, /(?:saved or updated|updated or saved)/i);
	assert.match(text, /discarded/i);
	assert.match(text, /reason/i);
}

async function deliveredWorker(t, { names, inactive = [], settle }) {
	const dir = withAgentDirectory(t);
	seat();
	const { session, requests, children } = await realParent(
		t,
		dir,
		spawnThenWait({
			role: "worker",
			task: "Check parser",
			surfaces: ["parser"],
		}),
		{ extensionFactories: names.map(memoryTool) },
	);
	if (inactive.length)
		session.setActiveToolsByName(
			session.getActiveToolNames().filter((name) => !inactive.includes(name)),
		);
	await session.prompt("Check parser");
	settle(children.created[0]);
	await eventually(() => requests.length === 3);
	const message = requests[2].messages.find(
		(message) =>
			message.role === "user" &&
			JSON.stringify(message.content).includes("Child "),
	);
	assert.ok(message);
	return message.content.map((part) => part.text).join("\n");
}
const maskChildId = (text) =>
	text.replace(/Child [\w-]+ (?=completed|failed)/, "Child <id> ");

for (const [label, findings, active, expected] of [
	["findings and active memory", [finding], true, undefined],
	["no findings and active memory", undefined, true, expectedResults.omitted],
	["empty findings and active memory", [], true, expectedResults.empty],
	["findings and inactive memory", [finding], false, expectedResults.populated],
]) {
	test(`a delivered child result with ${label}`, async (t) => {
		const delivered = await deliveredWorker(t, {
			names: active ? readTools : [],
			settle(child) {
				child.spec.report(report(findings));
				child.result.resolve("Finished.");
			},
		});
		if (expected === undefined) {
			assert.match(delivered, /A durable fact with evidence/);
			assertDecision(delivered);
		} else assert.equal(maskChildId(delivered), expected);
	});
}

for (const [label, names, inactive] of [
	["registered but inactive read", readTools, ["mem_review"]],
	[
		"reads split between sources",
		[
			"mem_search",
			"mcp__engram__mem_get_observation",
			"mcp__engram__mem_current_project",
			"mcp__engram__mem_review",
		],
		[],
	],
]) {
	test(`delivery with ${label} carries findings without an instruction`, async (t) => {
		const text = await deliveredWorker(t, {
			names,
			inactive,
			settle(child) {
				child.spec.report(report([finding]));
				child.result.resolve("Finished.");
			},
		});
		assert.equal(maskChildId(text), expectedResults.populated);
	});
}

test("a background failure after a finding does not ask about unseen findings", async (t) => {
	const text = await deliveredWorker(t, {
		names: readTools,
		settle(child) {
			child.spec.report(report([finding]));
			child.result.reject(new Error("provider failed"));
		},
	});
	assert.equal(maskChildId(text), "Child <id> failed: provider failed");
});

async function toolFixture(t, options = {}) {
	const { pending = false, activeTools = readTools, schedule } = options;
	const findings = Object.hasOwn(options, "findings")
		? options.findings
		: [finding];
	const dir = withAgentDirectory(t);
	seat();
	const worktree = await gitRepository(dir);
	const children = fakeChildren();
	const create = async (spec) => {
		const handle = await children.create(spec);
		return pending
			? {
					...handle,
					pendingAuthorizations: () => [
						{ kind: "held", call: "call-1", reason: "Needs approval" },
					],
				}
			: handle;
	};
	const parent = await parentSession(dir, { create, activeTools, schedule });
	const context = {
		cwd: worktree,
		isProjectTrusted: () => false,
		model: { provider: "session", id: "model", reasoning: true },
		thinkingLevel: "medium",
		modelRegistry: { getAvailable: () => [] },
	};
	const use = (name, args, mode = "print") =>
		parent.tools
			.find((tool) => tool.name === name)
			.execute("call", args, undefined, undefined, {
				...context,
				mode,
				hasUI: mode === "tui",
			});
	const spawn = (mode = "print") =>
		use(
			"spawn_child",
			{ role: "worker", task: "Check the parser", surfaces: ["parser"] },
			mode,
		);
	const waitAndReport = async () => {
		await eventually(() => children.created.length > 0);
		children.created[0].spec.report(report(findings));
	};
	const finish = async () => {
		await waitAndReport();
		children.created[0].result.resolve("Finished.");
	};
	const spawnTuiWithReport = async () => {
		const started = await spawn("tui");
		await waitAndReport();
		return started;
	};
	return { use, spawn, finish, spawnTuiWithReport, parent };
}

const resultText = (result) =>
	result.content.map((part) => part.text).join("\n");

for (const active of [true, false]) {
	test(`foreground spawn with ${active ? "active" : "inactive"} memory`, async (t) => {
		const fixture = await toolFixture(t, {
			activeTools: active ? readTools : [],
		});
		const call = fixture.spawn();
		await fixture.finish();
		const result = await call;
		assert.equal(result.details.status, "completed");
		if (active) {
			assert.match(resultText(result), /A durable fact with evidence/);
			assertDecision(resultText(result));
		} else
			assert.equal(
				resultText(result),
				expectedResults.populated.replace(
					"Child <id> completed",
					"Child completed",
				),
			);
	});
}

test("child_result returns findings and memory decision for an ended child", async (t) => {
	const fixture = await toolFixture(t);
	const started = await fixture.spawn("tui");
	await fixture.finish();
	let result;
	await eventually(async () => {
		result = await fixture.use("child_result", { id: started.details.id });
		return result.details.state === "completed";
	});
	assert.match(resultText(result), /A durable fact with evidence/);
	assertDecision(resultText(result));
});

for (const [label, findings, active, decision] of [
	["shows findings and a decision", [finding], true, true],
	["adds no findings text", undefined, true, false],
	[
		"without active memory shows only the warning and authorization",
		[finding],
		false,
		false,
	],
]) {
	test(`foreground pending authorization ${label}`, async (t) => {
		const fixture = await toolFixture(t, {
			pending: true,
			findings,
			activeTools: active ? readTools : [],
		});
		const call = fixture.spawn();
		await fixture.finish();
		const result = await call;
		assert.equal(result.details.status, "pending");
		assert.match(resultText(result), /No held action executed/);
		assert.match(resultText(result), /Needs approval/);
		assert.match(resultText(result), /unresolved authority/);
		if (decision) {
			assert.equal(
				resultText(result),
				`${result.details.warning}\n${JSON.stringify(result.details.pendingAuthorizations)}\ndurable_findings:\n- A durable fact with evidence\n\nFor each durable finding, decide whether to persist it through the memory protocol and state in your reply what you saved or updated and what you discarded, with a brief reason.`,
			);
			assertDecision(resultText(result));
		} else
			assert.equal(
				resultText(result),
				`${result.details.warning}\n${JSON.stringify(result.details.pendingAuthorizations)}`,
			);
	});
}

async function fleet(t, fixture) {
	initTheme("dark", false);
	const screen = piScreen(t, 100, {
		rows: 80,
		theme: globalThis[Symbol.for("@earendil-works/pi-coding-agent:theme")],
	});
	const commandDone = fixture.parent.commands
		.get("workflow:subagents")
		.handler("", {
			mode: "tui",
			hasUI: true,
			ui: { custom: screen.custom },
		});
	await eventually(() => screen.opened.length > 0);
	const panel = screen.opened[0].panel;
	return { panel, commandDone };
}

test("operator cancellation delivers only the cancellation notice despite findings", async (t) => {
	const fixture = await toolFixture(t);
	const started = await fixture.spawnTuiWithReport();
	const view = await fleet(t, fixture);
	view.panel.handleInput("s");
	view.panel.handleInput("y");
	await fixture.parent.fire("turn_end");
	await eventually(() => fixture.parent.sent.length > 0);
	assert.equal(
		fixture.parent.sent[0].message.content,
		`Child ${started.details.id} cancelled.`,
	);
	view.panel.handleInput("q");
	await view.commandDone;
});

test("timeout delivers a decision but Fleet shows only the full last report", async (t) => {
	const clock = manualClock();
	const fixture = await toolFixture(t, { schedule: clock.schedule });
	const started = await fixture.spawnTuiWithReport();
	await new Promise((resolve) => setImmediate(resolve));
	await clock.fire(4 * 60 * 1000);
	await fixture.parent.fire("turn_end");
	await eventually(() => fixture.parent.sent.length > 0);
	const last = [
		"Last reported result:",
		"Verdict: done.",
		"files_changed:",
		"- none",
		"validation:",
		"- none",
		"left_undone:",
		"- none",
		"durable_findings:",
		"- A durable fact with evidence",
	];
	const notice = fixture.parent.sent[0].message.content;
	assert.ok(
		notice.startsWith(
			`Child ${started.details.id} timed out: no activity for 4 minutes.\n\n${last.join("\n")}\n\n`,
		),
	);
	assertDecision(notice);
	const view = await fleet(t, fixture);
	view.panel.handleInput("\r");
	const lines = view.panel
		.render(100)
		.map((line) => stripVTControlCharacters(line).split("│")[2]?.trim() ?? "");
	const at = lines.findIndex((line) => /^Result ─/.test(line));
	assert.ok(at > 0);
	let end = lines.findIndex(
		(line, index) => index > at && /^(?:[A-Za-z][A-Za-z ]* ─|╰|└|❯)/.test(line),
	);
	if (end < 0) end = lines.length;
	const section = lines.slice(at + 1, end);
	while (section.at(-1) === "") section.pop();
	assert.deepEqual(section, ["no activity for 4 minutes.", "", ...last]);
	view.panel.handleInput("q");
	view.panel.handleInput("q");
	await view.commandDone;
});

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
