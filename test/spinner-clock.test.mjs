import test from "node:test";
import assert from "node:assert/strict";

import {
	KeybindingsManager,
	stripTerminalSequences,
	TUI_KEYBINDINGS,
} from "@earendil-works/pi-tui";

import { registerChildrenBox } from "../extensions/children-box.ts";
import { createChildrenViews } from "../extensions/children-view.ts";
import { registerChrome } from "../extensions/chrome.ts";
import { capabilities } from "../extensions/configure.ts";
import { replaceSelection } from "../extensions/shell.ts";
import { spinnerMs, workingFrames } from "../extensions/visual-language.ts";

replaceSelection({
	schemaVersion: 1,
	capabilities: Object.fromEntries(
		capabilities.map((capability) => [capability, true]),
	),
	expectations: {},
});

const theme = {
	fg: (_color, text) => text,
	bold: (text) => text,
	bg: (_color, text) => text,
};

function fakePi() {
	const handlers = new Map();
	return {
		on(event, handler) {
			handlers.set(event, [...(handlers.get(event) ?? []), handler]);
		},
		registerShortcut() {},
		async emit(event, payload = {}, ctx = {}) {
			for (const handler of handlers.get(event) ?? [])
				await handler(payload, ctx);
		},
	};
}

function liveTimers(t) {
	const live = new Map();
	const set = globalThis.setTimeout;
	const clear = globalThis.clearTimeout;
	t.mock.method(globalThis, "setTimeout", (run, ms, ...rest) => {
		const id = set(
			(...args) => {
				live.delete(id);
				run(...args);
			},
			ms,
			...rest,
		);
		live.set(id, ms);
		return id;
	});
	t.mock.method(globalThis, "clearTimeout", (id) => {
		live.delete(id);
		clear(id);
	});
	return () => [...live.values()].filter((ms) => ms === spinnerMs).length;
}

function children() {
	const listeners = new Set();
	const records = [];
	return {
		list: () => records.map((record) => ({ ...record })),
		get: (id) => records.find((record) => record.id === id),
		follow: () => () => {},
		thread: () => undefined,
		changedFiles: () => [],
		context: () => undefined,
		subscribe(listener) {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
		set(state) {
			records.splice(0, records.length, {
				id: "c1",
				role: "worker",
				task: "Wait.",
				state,
				createdAt: Date.now(),
				startedAt: Date.now(),
				...(state === "completed" ? { endedAt: Date.now() } : {}),
			});
			for (const listener of [...listeners]) listener();
		},
	};
}

function openView(sessions, tui) {
	let factory;
	void createChildrenViews(
		sessions,
		{
			list: async () => ({ records: [] }),
			read: async () => undefined,
			segment: async () => undefined,
		},
		{ text: () => undefined },
	).open({
		ui: {
			custom(make) {
				factory = make;
				return new Promise(() => {});
			},
		},
	});
	factory(tui, theme, new KeybindingsManager(TUI_KEYBINDINGS), () => {});
}

test("a print-mode parent turn arms no spinner timer", async (t) => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	const spinnerTimers = liveTimers(t);
	const pi = fakePi();
	registerChrome(pi, { get: () => undefined, subscribe: () => () => {} });
	await pi.emit("session_start", {}, { mode: "print" });
	await pi.emit("agent_start", {}, { mode: "print" });
	assert.equal(spinnerTimers(), 0);
	await pi.emit("agent_end", {}, { mode: "print" });
});

test("the parent spinner and the children box spinner advance together on one shared 133 ms timer, the children view adds none, and it stops once both are idle", async (t) => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	const spinnerTimers = liveTimers(t);
	let at = 0;
	const requests = [];
	const tui = {
		terminal: { rows: 40, columns: 100 },
		requestRender: () => requests.push(at),
	};
	const advance = (ms) => {
		for (let i = 0; i < ms; i++) {
			at += 1;
			t.mock.timers.tick(1);
		}
	};

	const chromePi = fakePi();
	const factories = {};
	const ctx = {
		mode: "tui",
		cwd: "/tmp",
		getContextUsage: () => undefined,
		sessionManager: {
			buildContextEntries: () => [],
			getEntries: () => [],
			getLeafId: () => null,
		},
		ui: {
			theme,
			setWorkingVisible() {},
			setWorkingIndicator() {},
			setWorkingMessage() {},
			setHeader() {},
			setFooter() {},
			setWidget: (_key, factory) => (factories.widget = factory),
			setEditorComponent() {},
		},
	};
	registerChrome(chromePi, { get: () => undefined, subscribe: () => () => {} });
	const sessions = children();
	const boxPi = fakePi();
	registerChildrenBox(boxPi, sessions, () => tui.requestRender());

	await chromePi.emit("session_start", {}, ctx);
	await boxPi.emit("session_start", {}, { mode: "tui" });
	const status = factories.widget(tui, theme);
	const glyph = () =>
		[...stripTerminalSequences(status.render(100)[0] ?? "")].find((char) =>
			workingFrames.includes(char),
		);

	await chromePi.emit("agent_start", {}, ctx);
	advance(50);
	sessions.set("running");
	assert.equal(spinnerTimers(), 1);
	openView(sessions, tui);
	assert.equal(spinnerTimers(), 1);

	advance(150);
	requests.length = 0;
	const glyphs = [];
	for (let i = 0; i < 6; i++) {
		advance(spinnerMs);
		glyphs.push(glyph());
		assert.equal(spinnerTimers(), 1);
	}
	assert.equal(new Set(requests).size, 6);
	assert.equal(requests.length, 12);
	for (let i = 1; i < glyphs.length; i++)
		assert.notEqual(glyphs[i], glyphs[i - 1]);

	await chromePi.emit("agent_end", {}, ctx);
	assert.equal(spinnerTimers(), 1);
	sessions.set("completed");
	assert.equal(spinnerTimers(), 0);
	advance(spinnerMs * 3);
	assert.equal(spinnerTimers(), 0);

	await chromePi.emit("session_shutdown", { reason: "quit" }, ctx);
	await boxPi.emit("session_shutdown", {}, { mode: "tui" });
});
