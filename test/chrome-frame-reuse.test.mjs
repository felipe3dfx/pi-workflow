import test from "node:test";
import assert from "node:assert/strict";
import { initTheme } from "@earendil-works/pi-coding-agent";
import { Spacer } from "@earendil-works/pi-tui";
import { Framed, PromptText } from "../extensions/chrome-message-layout.ts";
import { spinnerMs } from "../extensions/visual-language.ts";
import { densityTerminal } from "./support/density-terminal.mjs";
import {
	at1155,
	chat,
	click,
	openRun,
	said,
} from "./support/chrome-groups.mjs";
import { answer, transcript } from "./support/transcript.mjs";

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

test("a frame after opening and closing a group from its header matches a fresh render", (t) => {
	const { warm, cold } = twins(t);
	const closed = warm.container.render(120);
	openRun(warm.container, warm.render, "1 read, 1 command", 120);
	openRun(cold.container, cold.render, "1 read, 1 command", 100);
	const opened = warm.container.render(120);
	assert.notDeepEqual(opened, closed);
	assert.deepEqual(opened, cold.container.render(120));
	for (const [{ container, render }, width] of [
		[warm, 120],
		[cold, 100],
	]) {
		const row = render(width).indexOf("   − 1 read, 1 command");
		assert.ok(click(container, width, row)?.handled);
	}
	assert.deepEqual(warm.container.render(120), cold.container.render(120));
	assert.deepEqual(warm.container.render(120), closed);
});

test("a frame after a new message matches a fresh render", (t) => {
	const { warm, cold } = twins(t);
	for (const { say } of [warm, cold]) say([said("A late answer.")], "stop");
	assert.deepEqual(warm.container.render(120), cold.container.render(120));
	assert.ok(warm.render(120).some((line) => line.includes("A late answer.")));
});

test("a frame after a running tool finishes matches a fresh render", (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: 0 });
	const { warm, cold } = twins(t);
	const running = [warm, cold].map(({ tool }) =>
		tool("bash", { command: "make" }, { done: false }),
	);
	for (const row of running) row.markExecutionStarted();
	warm.container.render(120);
	const before = warm.container.render(120);
	const output = { content: [{ type: "text", text: "built" }], isError: false };
	for (const row of running) row.updateResult(output, false);
	const after = warm.container.render(120);
	assert.notDeepEqual(after, before);
	assert.deepEqual(after, cold.container.render(120));
});

test("a group header's spinner advances while its member runs", (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: 0 });
	const { tool, render } = chat(t);
	tool("bash", { command: "make" }, { done: false }).markExecutionStarted();
	const line = () => render().find((row) => row.includes("+ 1 command"));
	render();
	assert.equal(line(), "   + 1 command · ⠋ Run make");
	t.mock.timers.tick(spinnerMs);
	assert.equal(line(), "   + 1 command · ⠙ Run make");
});

test("a frame's width change re-lays-out a child that returns the same rows", () => {
	const rows = ["hi"];
	const child = { render: () => rows, invalidate() {} };
	const frame = () => ({ first: "> ", rest: "  ", stamp: "12:00" });
	const warm = new Framed(child, frame);
	warm.render(80);
	assert.deepEqual(warm.render(100), new Framed(child, frame).render(100));
});

test("a frame at a new width whose rows do not change matches a fresh render", (t) => {
	const build = () => {
		const session = chat(t);
		for (const name of ["one", "two"])
			session.tool("read", {
				path: `/very/long/path/${name}/${"nested/".repeat(8)}file.ts`,
			});
		const { children } = session.mode.chatContainer;
		for (const child of children) {
			const rows = child.render(120);
			child.render = () => rows;
		}
		return session.mode.chatContainer;
	};
	const warm = build();
	const cold = build();
	warm.render(120);
	assert.deepEqual(warm.render(9), cold.render(9));
});
