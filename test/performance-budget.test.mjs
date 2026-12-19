import test from "node:test";
import assert from "node:assert/strict";
import { Spacer, TruncatedText } from "@earendil-works/pi-tui";

import { registerChrome } from "../extensions/chrome.ts";
import {
	theme as activeTheme,
	spinnerMs,
} from "../extensions/visual-language.ts";
import { at1155 } from "./support/chrome-groups.mjs";
import { densityTerminal } from "./support/density-terminal.mjs";
import { transcript } from "./support/transcript.mjs";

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
		.filter(
			([component, lines]) =>
				lines.length > 0 && !(component instanceof Spacer),
		)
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
	test(`no component in the header or the transcript returns a rebuilt array on an unchanged ${width}-column frame, apart from pi-tui's Spacer`, (t) => {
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
