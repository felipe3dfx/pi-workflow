import test from "node:test";
import assert from "node:assert/strict";
import {
	AssistantMessageComponent,
	getMarkdownTheme,
	getSettingsListTheme,
	SettingsSelectorComponent,
} from "@earendil-works/pi-coding-agent";
import { Container, SettingsList, TruncatedText } from "@earendil-works/pi-tui";
import { createChatViewport } from "../node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/chat-viewport.js";

import { registerChrome } from "../extensions/chrome.ts";
import { patchMenus, restoreMenus } from "../extensions/chrome-menus.ts";
import {
	theme as activeTheme,
	spinnerMs,
} from "../extensions/visual-language.ts";
import {
	at1155,
	chat,
	result,
	said,
	thought,
} from "./support/chrome-groups.mjs";
import { densityTerminal } from "./support/density-terminal.mjs";
import { piScreen } from "./support/pi-screen.mjs";
import { answer, transcript } from "./support/transcript.mjs";

const theme = {
	fg: (_color, text) => text,
	bold: (text) => text,
	bg: (_color, text) => text,
};

function header(turns, projection) {
	const handlers = new Map();
	const factories = {};
	const entries = Array.from({ length: turns * 6 }, (_, i) => ({ id: `${i}` }));
	const sessionManager = {
		buildContextEntries: () => [],
		getEntries() {
			projection.calls += 1;
			return [...entries];
		},
		getLeafId: () => entries.at(-1).id,
	};
	const ctx = {
		mode: "tui",
		cwd: "/tmp",
		model: { id: "model" },
		getContextUsage() {
			projection.calls += 1;
			return {
				tokens: sessionManager.getEntries().length * 100,
				contextWindow: 200_000,
			};
		},
		sessionManager,
		ui: {
			theme,
			setWorkingVisible() {},
			setWorkingIndicator() {},
			setWorkingMessage() {},
			setHeader: (factory) => (factories.header = factory),
			setFooter() {},
			setWidget() {},
			setEditorComponent() {},
		},
	};
	registerChrome(
		{
			on: (event, handler) => handlers.set(event, handler),
			registerShortcut() {},
		},
		{ get: () => undefined, subscribe: () => () => {} },
		() => () => {},
	);
	void handlers.get("session_start")({}, ctx);
	return factories.header(
		{ terminal: { rows: 40 }, requestRender() {} },
		theme,
	);
}

function tree(root) {
	const found = new Set();
	const visit = (value) => {
		if (!value || typeof value !== "object" || found.has(value)) return;
		if (typeof value.render !== "function") return;
		found.add(value);
		for (const field of Object.values(value))
			for (const item of Array.isArray(field) ? field : [field]) visit(item);
	};
	visit(root);
	return found;
}

function screen(t, turns) {
	const session = transcript(t, turns);
	const projection = { calls: 0 };
	const top = header(turns, projection);
	const parts = [...tree(session.container), ...tree(top)];
	let returned;
	for (const component of parts) {
		const render = component.render;
		component.render = function (width) {
			const lines = render.call(this, width);
			returned?.set(this, lines);
			return lines;
		};
	}
	const frame = (width) => {
		returned = new Map();
		projection.calls = 0;
		top.render(width);
		session.container.render(width);
		return { returned, projection: projection.calls };
	};
	return { frame, parts: parts.length };
}

function rebuilt(first, second) {
	return [...second.returned]
		.filter(([component, lines]) => first.returned.get(component) !== lines)
		.filter(([, lines]) => lines.length > 0)
		.map(([component]) => component.constructor.name);
}

function unchangedFrame(t, turns, width = 120) {
	const { frame, parts } = screen(t, turns);
	const first = frame(width);
	const second = frame(width);
	return {
		parts,
		projection: second.projection,
		rebuilt: rebuilt(first, second).length,
	};
}

test("an unchanged frame does the same session-projection and line work at 400 turns as at 12", (t) => {
	const small = unchangedFrame(t, 12);
	const large = unchangedFrame(t, 400);
	assert.ok(large.parts > small.parts * 20, "the larger history is not larger");
	assert.deepEqual(
		{ projection: large.projection, rebuilt: large.rebuilt },
		{
			projection: 0,
			rebuilt: 0,
		},
	);
});

for (const width of [120, 50])
	test(`no component in the header or the transcript returns a rebuilt array on an unchanged ${width}-column frame`, (t) => {
		if (width < 60) densityTerminal(t, width);
		const { frame } = screen(t, 12);
		const first = frame(width);
		const second = frame(width);
		const kinds = new Set(
			[...second.returned.keys()].map((c) => c.constructor.name),
		);
		for (const kind of [
			"ThinkingHeader",
			"ResultCard",
			"View",
			"MouseRegion",
			"ToolExecutionComponent",
			"AssistantMessageComponent",
			"UserMessageComponent",
			"CustomMessageComponent",
		])
			assert.ok(kinds.has(kind), `no ${kind} rendered`);
		assert.deepEqual(rebuilt(first, second), []);
	});

test("an unchanged frame at 400 turns, however long after the last, paints no group label and keeps the transcript layout", (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: at1155 });
	const { container } = transcript(t, 400);
	container.render(120);
	container.render(120);
	const layout = container.childLines;
	t.mock.timers.tick(spinnerMs * 3);
	const bold = t.mock.method(activeTheme(), "bold");
	container.render(120);
	const framed = bold.mock.callCount();
	for (const child of container.children) child.render(120);
	const children = bold.mock.callCount() - framed;
	assert.ok(children > 0, "no child paints bold text");
	assert.deepEqual(
		{ labels: framed - children, layout: container.childLines === layout },
		{ labels: 0, layout: true },
	);
});

function runLinePaints(t, container, frame) {
	const bold = t.mock.method(activeTheme(), "bold");
	frame();
	const framed = bold.mock.callCount();
	for (const child of container.children) child.render(120);
	const children = bold.mock.callCount() - framed;
	bold.mock.restore();
	return framed - children;
}

function rebuiltParts(container, frame) {
	const parts = () =>
		container.childLines.entries.map(({ childLines }) => childLines);
	const before = new Set(parts());
	frame();
	return parts().filter((part) => !before.has(part)).length;
}

function autonomousTurn(t, steps) {
	const session = chat(t);
	session.mode.getMarkdownThemeWithSettings = () => getMarkdownTheme();
	const tools = [];
	for (let step = 0; step < steps; step++) {
		session.say([thought(`Thinking about step ${step}`)]);
		tools.push(
			session.tool("read", { path: `src/file-${step}.ts` }, { text: "x\n" }),
			session.tool("bash", { command: `npm test -- ${step}` }, { text: "ok" }),
		);
		session.card("pi-workflow-child-result", result(String(1000 + step)));
	}
	return { container: session.mode.chatContainer, tools };
}

function streamedDelta(
	t,
	turns,
	build = transcript,
	content = (turn) => [
		thought(`Thinking about turn ${turn}`),
		said(`${answer} more`),
	],
) {
	const { container, tools } = build(t, turns);
	const turn = Math.floor(turns / 2);
	const message = container.children.findLast(
		(child, i) =>
			i < container.children.indexOf(tools[turn * 2]) &&
			child instanceof AssistantMessageComponent,
	);
	container.render(120);
	container.render(120);
	message.updateContent(
		{
			role: "assistant",
			content: content(turn),
			stopReason: "toolUse",
			timestamp: at1155,
		},
		true,
	);
	message.render(120);
	let runLines;
	const parts = rebuiltParts(container, () => {
		runLines = runLinePaints(t, container, () => container.render(120));
	});
	return { runLines, parts };
}

test("a streamed delta into one message of a Work run paints as many Run lines and rebuilds as many parts at 400 turns as at 12", (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: at1155 });
	const small = streamedDelta(t, 12);
	assert.ok(small.runLines > 0, "the delta painted no Run line");
	assert.ok(small.parts > 0, "the delta rebuilt no part");
	assert.deepEqual(streamedDelta(t, 400), small);
});

test("a streamed delta into one message of a turn with no further prompt paints as many Run lines and rebuilds as many parts at 400 steps as at 12", (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: at1155 });
	const thinking = (turn) => [thought(`Thinking more about step ${turn}`)];
	const small = streamedDelta(t, 12, autonomousTurn, thinking);
	assert.ok(small.runLines > 0, "the delta painted no Run line");
	assert.ok(small.parts > 0, "the delta rebuilt no part");
	assert.deepEqual(streamedDelta(t, 400, autonomousTurn, thinking), small);
});

function spinnerTick(t, turns) {
	const session = transcript(t, turns);
	const { container } = session;
	session.tool("read", { path: "src/late.ts" }, { text: "x\n" });
	session.card("pi-workflow-child-result", result("2222"));
	session
		.tool("bash", { command: "make" }, { done: false })
		.markExecutionStarted();
	const runLine = () =>
		container.childLines.joinLines().find((line) => line.includes("Run make"));
	container.render(120);
	container.render(120);
	const before = runLine();
	t.mock.timers.tick(spinnerMs);
	let runLines;
	const parts = rebuiltParts(container, () => {
		runLines = runLinePaints(t, container, () => container.render(120));
	});
	return { runLines, parts, ticked: runLine() !== before };
}

test("a spinner tick of a running Work run paints only its Run line, not the one before the card above it, and rebuilds only its part, at 12 and at 400 turns", (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: at1155 });
	const expected = { runLines: 1, parts: 1, ticked: true };
	assert.deepEqual(spinnerTick(t, 12), expected);
	assert.deepEqual(spinnerTick(t, 400), expected);
});

test("an unchanged frame repaints no tool label, at any history length", (t) => {
	const repaints = (turns) => {
		const { frame } = screen(t, turns);
		frame(120);
		const render = t.mock.method(TruncatedText.prototype, "render");
		frame(120);
		const count = render.mock.callCount();
		render.mock.restore();
		return count;
	};
	assert.equal(repaints(400), repaints(12));
});

function newTool(t, turns) {
	const session = transcript(t, turns);
	const { container } = session;
	container.render(120);
	container.render(120);
	let tool;
	const added = rebuiltParts(container, () => {
		tool = session.tool("bash", { command: "make" }, { done: false });
		tool.setExpanded(true);
		container.render(120);
	});
	const started = rebuiltParts(container, () => {
		tool.markExecutionStarted();
		container.render(120);
	});
	const output = rebuiltParts(container, () => {
		tool.updateResult({ content: [{ type: "text", text: "" }] }, true);
		container.render(120);
	});
	return { added, started, output };
}

test("a tool that streams in with tool output expanded, its start and its output rebuild as many parts at 400 turns as at 12", (t) => {
	t.mock.timers.enable({ apis: ["Date", "setInterval"], now: at1155 });
	const small = newTool(t, 12);
	assert.ok(small.started > 0, "the start rebuilt no part");
	assert.ok(small.output > 0, "the output rebuilt no part");
	assert.deepEqual(newTool(t, 400), small);
});

function fullscreen(
	t,
	columns,
	document,
	{ editor = new Container(), footer = new Container() } = {},
) {
	const screen = piScreen(t, columns, { rows: 24 });
	const viewport = createChatViewport({
		document,
		pendingMessages: new Container(),
		status: new Container(),
		editor,
		footer,
		scrollbar: "never",
	});
	screen.tui.setLayoutRoot(viewport.root);
	return { ...screen, scroll: viewport.transcript };
}

function settingsFrame(t, columns, size) {
	const { container } = transcript(t, size);
	const list = new SettingsList(
		Array.from({ length: size }, (_, i) => ({
			id: `${i}`,
			label: `Setting ${String(i).padStart(3, "0")}`,
			currentValue: "on",
			values: ["on", "off"],
		})),
		10,
		getSettingsListTheme(),
		() => {},
		() => {},
	);
	const panel = Object.create(SettingsSelectorComponent.prototype);
	panel.children = [new Container(), list, new Container()];
	panel.settingsList = list;
	const editor = new Container();
	editor.addChild(panel);
	const footer = new Container();
	fullscreen(t, columns, container, { editor, footer });
	const counted = {
		list: t.mock.method(list, "render"),
		transcript: t.mock.method(container, "render"),
		footer: t.mock.method(footer, "render"),
		paints: t.mock.method(activeTheme(), "fg"),
	};
	panel.render(columns);
	const calls = Object.entries(counted).map(([name, { mock }]) => [
		name,
		mock.callCount(),
	]);
	counted.paints.mock.restore();
	return Object.fromEntries(calls);
}

for (const [columns, footer] of [
	[100, 0],
	[50, 1],
])
	test(`a frame of the Settings panel at ${columns} columns renders its list once, never the transcript, and paints as much with 400 settings and turns as with 12`, (t) => {
		patchMenus();
		t.after(restoreMenus);
		const { paints, ...renders } = settingsFrame(t, columns, 12);
		assert.deepEqual(renders, { list: 1, transcript: 0, footer });
		assert.ok(paints > 0, "the panel painted nothing");
		assert.deepEqual(settingsFrame(t, columns, 400), { paints, ...renders });
	});

test("a streamed delta under a scroll position kept from a resize searches no other part of the transcript for it", async (t) => {
	const { container, last } = transcript(t, 12);
	const { terminal, frame, scroll } = fullscreen(t, 120, container);
	await frame();
	scroll.scrollTo(scroll.contentHeight - 60);
	await frame();
	terminal.columns = 100;
	await frame();
	let searched = 0;
	let top = scroll.scrollTop;
	for (const { childLines } of container.childLines.entries) {
		const { children, height } = childLines;
		const holdsPlace = top >= 0 && top < height;
		top -= height;
		if (holdsPlace) continue;
		Object.defineProperty(childLines, "children", {
			get() {
				searched++;
				return children;
			},
		});
	}
	last.updateContent(
		{
			role: "assistant",
			content: [said(`${answer}\n\nStreaming token`)],
			stopReason: "stop",
			timestamp: at1155,
		},
		true,
	);
	const lines = container.childLines;
	await frame();
	assert.notEqual(container.childLines, lines, "the delta changed nothing");
	assert.equal(scroll.isFollowingEnd, false);
	assert.equal(searched, 0);
});
