// Case 9 and answer (a) of the #436 key spike.
// Run: node --test prototype/notices-key-spike/expand.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { stripVTControlCharacters } from "node:util";

import {
	BashExecutionComponent,
	BranchSummaryMessageComponent,
	CompactionSummaryMessageComponent,
	CustomMessageComponent,
	InteractiveMode,
	SkillInvocationMessageComponent,
	ToolExecutionComponent,
} from "@earendil-works/pi-coding-agent";

import { registerChildResultCards } from "../../extensions/child-result-card.ts";
import { CONTEXT_BACKSTOP_TYPE } from "../../extensions/context-backstop.ts";
import { registerContextBackstopCard } from "../../extensions/context-backstop-card.ts";
import { compactToolRenderers } from "../../extensions/compact-tools.ts";
import { advice, advisorCard, done } from "../../test/support/advisor-card.mjs";
import { mount, report } from "./harness.mjs";

const markdownTheme = new Proxy({}, { get: () => (text) => text });
const ui = { requestRender() {} };
const plain = (component, width = 100) =>
	component.render(width).map((line) => stripVTControlCharacters(line).trimEnd());
const many = (n) => Array.from({ length: n }, (_, i) => `line ${i + 1}`).join("\n");

const callOnly = {
	name: "lookup",
	renderCall: (args) => ({ render: () => [`lookup ${args.q}`], invalidate() {} }),
};

function row(toolDefinition, definition = toolDefinition, name = "lookup") {
	const component = new ToolExecutionComponent(
		name,
		`call-${name}`,
		{ q: "x" },
		{ showImages: false },
		definition,
		ui,
		"/",
	);
	component.updateResult({ content: [{ type: "text", text: many(14) }], isError: false }, false);
	return component;
}

function customCard(renderers, customType, details, content = "") {
	return new CustomMessageComponent(
		{ role: "custom", display: true, customType, content, details },
		renderers.get(customType),
		markdownTheme,
		1,
	);
}

async function transcript(t) {
	const h = mount();
	const advisor = await advisorCard(t); // seats every capability, ctrl+o expand key
	const renderers = new Map();
	const handlers = new Map();
	const pi = {
		registerMessageRenderer: (type, render) => renderers.set(type, render),
		on: (event, handler) => handlers.set(event, handler),
	};
	registerChildResultCards(pi);
	registerContextBackstopCard(pi);
	t.after(() => handlers.get("session_shutdown")?.());

	// An extension tool with renderCall and no renderResult: Pi's fallback
	// result row, truncated to 10 lines with "(ctrl+o to expand)".
	const ordinary = row(callOnly, compactToolRenderers("lookup", () => callOnly));

	const bash = new BashExecutionComponent("seq 1 30", ui, false, 1);
	bash.appendOutput(`${many(30)}\n`);
	bash.setComplete(0, false);

	const components = {
		ordinary,
		advisor: advisor(done(advice)),
		compaction: new CompactionSummaryMessageComponent(
			{ role: "compactionSummary", summary: "Summary body\n\n- kept A\n- kept B", tokensBefore: 120000, timestamp: 0 },
			markdownTheme,
		),
		childResult: customCard(renderers, "pi-workflow-child-result", {
			id: "5636a1b2-0000-4000-8000-000000000000",
			state: "completed",
			role: "worker",
			model: "openai/gpt-6-luna",
			thinking: "high",
			task: "Run the parser review",
			elapsedMs: 62_000,
			text: "Done.\n\nThe parser review found two issues:\n\n- one\n- two",
		}),
		branchSummary: new BranchSummaryMessageComponent(
			{ role: "branchSummary", summary: "Branch body\n\n- explored X", fromId: "abc", timestamp: 0 },
			markdownTheme,
		),
		userBash: bash,
		skill: new SkillInvocationMessageComponent(
			{ name: "prototype", location: "/skills/prototype/SKILL.md", content: "# Skill\n\nBody of the skill." },
			markdownTheme,
		),
		runtimeNotice: customCard(
			renderers,
			CONTEXT_BACKSTOP_TYPE,
			{ tokens: 180000, threshold: 150000 },
			"Context backstop: the parent context holds 180,000 tokens, at or above the threshold.",
		),
	};
	for (const component of Object.values(components)) h.mode.chatContainer.addChild(component);
	return { h, components };
}

const expandedOf = (c) => c.expanded ?? c._expanded;

test("case 9: setExpanded per instance opens the selected components only", async (t) => {
	const { h, components } = await transcript(t);
	const before = Object.fromEntries(
		Object.entries(components).map(([k, c]) => [k, plain(c).length]),
	);
	const selected = Object.keys(components).filter((k) => k !== "ordinary");
	for (const key of selected) components[key].setExpanded(true);
	const after = Object.fromEntries(
		Object.entries(components).map(([k, c]) => [
			k,
			{ rows: plain(c).length, expanded: expandedOf(c) },
		]),
	);
	const state = h.state();
	report("CASE 9 collapsed rows", before);
	report("CASE 9 after per-instance setExpanded(true)", after);
	report("CASE 9 global flag and status", {
		toolsExpanded: state.toolsExpanded,
		statuses: state.statuses,
	});
	for (const key of selected) {
		assert.equal(after[key].expanded, true, key);
		assert.ok(after[key].rows > before[key], `${key} grew`);
	}
	assert.equal(after.ordinary.expanded, false);
	assert.equal(after.ordinary.rows, before.ordinary);
	assert.equal(state.toolsExpanded, false);
	assert.deepEqual(state.statuses, []);

	for (const key of selected) components[key].setExpanded(false);
	const closed = Object.fromEntries(
		Object.entries(components).map(([k, c]) => [k, plain(c).length]),
	);
	report("CASE 9 after per-instance setExpanded(false)", closed);
	assert.deepEqual(closed, before);

	// Control: Pi's global path opens everything, ordinary row included, and posts a status.
	InteractiveMode.prototype.setToolsExpanded.call(h.mode, true);
	const global = {
		ordinary: expandedOf(components.ordinary),
		ordinaryRows: plain(components.ordinary).length,
		toolsExpanded: h.state().toolsExpanded,
		statuses: h.state().statuses,
	};
	report("CASE 9 control: Pi setToolsExpanded(true)", global);
	assert.equal(global.ordinary, true);
	assert.deepEqual(global.statuses, ["Tool output: expanded"]);
});

const hintRows = (component) =>
	plain(component).filter((l) => /to expand|more lines/.test(l)).map((l) => l.trim());

test("answer (a): Pi's fallback '(ctrl+o to expand)' hint and how to change it without a prototype patch", async (t) => {
	const { h } = await transcript(t);
	// a1: Pi's own fallback, reached through pi-workflow's compactToolRenderers today.
	const today = hintRows(row(callOnly, compactToolRenderers("lookup", () => callOnly)));
	report("A1 Pi fallback via compactToolRenderers today", today);
	assert.deepEqual(today, ["... (4 more lines, ctrl+o to expand)"]);

	// a2: the key text follows the user's binding with no harness work.
	const { KeybindingsManager, setKeybindings, TUI_KEYBINDINGS } = await import(
		"@earendil-works/pi-tui"
	);
	setKeybindings(
		new KeybindingsManager(
			{ ...TUI_KEYBINDINGS, "app.tools.expand": { defaultKeys: "ctrl+o" } },
			{ "app.tools.expand": "ctrl+y" },
		),
	);
	const rebound = hintRows(row(callOnly));
	report("A2 same fallback with app.tools.expand rebound to ctrl+y", rebound);
	assert.deepEqual(rebound, ["... (4 more lines, ctrl+y to expand)"]);
	setKeybindings(
		new KeybindingsManager({ ...TUI_KEYBINDINGS, "app.tools.expand": { defaultKeys: "ctrl+o" } }),
	);

	// a3: a registerToolRenderer resolver that fills in renderResult; Pi then
	// never calls createResultFallback, so the wording is the harness's.
	const resolver = (_name, next) => {
		const own = next();
		if (!own || own.renderResult) return own;
		return {
			...own,
			renderResult: (_result, { expanded }, _theme, ctx) => ({
				render: () => [
					`(${ctx.keyText("app.tools.expand")} to ${expanded ? "collapse" : "open the 14 lines"})`,
				],
				invalidate() {},
			}),
		};
	};
	const definition = InteractiveMode.prototype.getRegisteredToolDefinition.call(
		{
			session: {
				getToolDefinition: () => callOnly,
				extensionRunner: {
					resolveToolRenderers: (name, base) => resolver(name, base),
				},
			},
		},
		"lookup",
	);
	const replaced = plain(row(callOnly, definition)).filter(Boolean).map((l) => l.trim());
	report("A3 with a renderResult-filling resolver", replaced);
	assert.ok(!replaced.some((l) => l.includes("more lines,")));
	assert.ok(replaced.includes("(ctrl+o to open the 14 lines)"));

	// a4: a tool with no definition at all never shows the hint (formatToolExecution).
	const bare = row(undefined, undefined, "mcp__fixture__lookup");
	report("A4 no definition: hint rows", hintRows(bare));
	assert.deepEqual(hintRows(bare), []);
	assert.equal(h.state().toolsExpanded, false);
});
