import test from "node:test";
import assert from "node:assert/strict";
import {
	getMarkdownTheme,
	InteractiveMode,
	initTheme,
} from "@earendil-works/pi-coding-agent";
import { Spacer } from "@earendil-works/pi-tui";
import { Framed, PromptText } from "../extensions/chrome-message-layout.ts";
import { densityTerminal } from "./support/density-terminal.mjs";
import {
	at1155,
	chat,
	openRun,
	result,
	said,
	thought,
} from "./support/chrome-groups.mjs";

const answer = [
	"Here is the **plan** for `parser.ts`:",
	"",
	"1. Read the tokenizer and keep its `peek()` contract.",
	"2. Split `parseExpression` so precedence climbing is explicit.",
	"",
	"```ts",
	"const value = parseExpression(tokens, 0);",
	"```",
].join("\n");

function transcript(t, turns = 2) {
	const session = chat(t);
	session.mode.getMarkdownThemeWithSettings = () => getMarkdownTheme();
	const add = (message) =>
		InteractiveMode.prototype.addMessageToChat.call(session.mode, {
			timestamp: at1155,
			...message,
		});
	const tools = [];
	let last;
	for (let turn = 0; turn < turns; turn++) {
		add({
			role: "user",
			content: `Turn ${turn}: review the parser in src/parser.ts and every caller\nand keep the tests green.`,
		});
		session.say([thought(`Thinking about turn ${turn}`), said(answer)]);
		tools.push(
			session.tool("read", { path: `src/file-${turn}.ts` }, { text: "x\n" }),
			session.tool("bash", { command: `npm test -- ${turn}` }, { text: "ok" }),
		);
		last = session.say([said(`${answer}\n\nTurn ${turn} done.`)], "stop");
	}
	session.card("pi-workflow-child-result", result("1111"));
	session.tool("advisor", {}, { text: "Keep the parser." });
	add({ role: "user", content: "A prompt long enough that its stamp floats." });
	return { ...session, container: session.mode.chatContainer, tools, last };
}

function descendants(component, found = []) {
	found.push(component);
	for (const child of component.children ?? []) descendants(child, found);
	if (component.child) descendants(component.child, found);
	return found;
}

function frames(container) {
	const wrapped = new WeakSet();
	let returned;
	return (width) => {
		const entries = container.children.filter((c) => !(c instanceof Spacer));
		const watched = entries.flatMap((entry) => [
			entry,
			...descendants(entry).filter(
				(c) => c instanceof Framed || c instanceof PromptText,
			),
		]);
		for (const component of watched) {
			if (wrapped.has(component)) continue;
			wrapped.add(component);
			const render = component.render;
			component.render = function (w) {
				const lines = render.call(this, w);
				returned?.set(this, lines);
				return lines;
			};
		}
		returned = new Map();
		container.render(width);
		return returned;
	};
}

function rebuilt(first, second, except = new Set()) {
	return [...second]
		.filter(([c, lines]) => first.has(c) && first.get(c) !== lines)
		.filter(([c]) => !except.has(c))
		.map(([c]) => c.constructor.name);
}

test("an unchanged frame reuses every message block, prompt and tool row", (t) => {
	const { container } = transcript(t);
	const frame = frames(container);
	const first = frame(120);
	const second = frame(120);
	const kinds = new Set([...second.keys()].map((c) => c.constructor.name));
	for (const kind of [
		"Framed",
		"PromptText",
		"ToolExecutionComponent",
		"CustomMessageComponent",
		"UserMessageComponent",
		"AssistantMessageComponent",
	])
		assert.ok(kinds.has(kind), `no ${kind} rendered`);
	assert.deepEqual(rebuilt(first, second), []);
});

test("an unchanged narrow frame reuses every block, a floating stamp's included", (t) => {
	densityTerminal(t, 50);
	const { container } = transcript(t);
	const frame = frames(container);
	const first = frame(50);
	const second = frame(50);
	assert.ok(
		[...second.keys()].some((c) => c instanceof Framed && c.placement?.ownRow),
		"no stamp on a row of its own",
	);
	assert.deepEqual(rebuilt(first, second), []);
});

test("a streaming update rebuilds only the message that changed", (t) => {
	const { container, last } = transcript(t);
	const frame = frames(container);
	const first = frame(120);
	last.updateContent(
		{
			role: "assistant",
			content: [said(`${answer}\n\nStreaming token`)],
			stopReason: "stop",
			timestamp: at1155,
		},
		true,
	);
	const second = frame(120);
	assert.notEqual(second.get(last), first.get(last));
	assert.deepEqual(rebuilt(first, second, new Set([last])), []);
	assert.ok(container.render(120).some((l) => l.includes("Streaming token")));
});

test("an unchanged frame of the patched chat returns the same lines", (t) => {
	const { container, render } = transcript(t);
	assert.ok(render(120).includes("   + 1 read, 1 command"));
	const lines = container.render(120);
	assert.equal(container.render(120), lines);
});

function twins(t, { open = false, width = 120 } = {}) {
	const warm = transcript(t);
	const cold = transcript(t);
	if (open) {
		openRun(warm.container, warm.render, "1 read, 1 command", 120);
		openRun(cold.container, cold.render, "1 read, 1 command", 100);
	}
	warm.container.render(width);
	warm.container.render(width);
	return { warm, cold };
}

test("a frame at a new width matches a fresh render", (t) => {
	const { warm, cold } = twins(t);
	assert.deepEqual(warm.container.render(60), cold.container.render(60));
});

test("a narrow frame at a new width matches a fresh render", (t) => {
	densityTerminal(t, 50);
	const { warm, cold } = twins(t, { width: 50 });
	assert.deepEqual(warm.container.render(48), cold.container.render(48));
});

test("a frame after a density change matches a fresh render", (t) => {
	const terminal = densityTerminal(t, 120);
	const { warm, cold } = twins(t);
	terminal.columns = 50;
	assert.deepEqual(warm.container.render(120), cold.container.render(120));
});

test("a tool row after new output matches a fresh render", (t) => {
	const { warm, cold } = twins(t);
	const [warmRow, coldRow] = [warm.tools[1], cold.tools[1]];
	for (const row of [warmRow, coldRow]) row.setExpanded(true);
	warmRow.render(120);
	const output = { content: [{ type: "text", text: "two" }], isError: false };
	for (const row of [warmRow, coldRow]) row.updateResult(output, false);
	const lines = warmRow.render(120);
	assert.deepEqual(lines, coldRow.render(120));
	assert.ok(lines.some((line) => line.includes("two")));
});

test("a frame after a theme change matches a fresh render", (t) => {
	t.after(() => initTheme("dark", false));
	const { warm, cold } = twins(t);
	const dark = warm.container.render(120);
	initTheme("light", false);
	warm.container.invalidate();
	const lines = warm.container.render(120);
	assert.deepEqual(lines, cold.container.render(120));
	assert.notDeepEqual(lines, dark);
});

test("a frame after expanding and collapsing matches a fresh render", (t) => {
	const { warm, cold } = twins(t, { open: true });
	for (const { tools } of [warm, cold]) tools[1].setExpanded(true);
	const expanded = warm.container.render(120);
	assert.deepEqual(expanded, cold.container.render(120));
	for (const { tools } of [warm, cold]) tools[1].setExpanded(false);
	const collapsed = warm.container.render(120);
	assert.notDeepEqual(collapsed, expanded);
	assert.deepEqual(collapsed, cold.container.render(120));
});
