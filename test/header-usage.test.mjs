import test from "node:test";
import assert from "node:assert/strict";

import { stripTerminalSequences } from "@earendil-works/pi-tui";

import { registerChrome } from "../extensions/chrome.ts";

const theme = {
	fg: (_color, text) => text,
	bold: (text) => text,
	bg: (_color, text) => text,
};

function startChrome(session) {
	const handlers = new Map();
	const pi = {
		on(event, handler) {
			handlers.set(event, [...(handlers.get(event) ?? []), handler]);
		},
		registerShortcut() {},
	};
	const factories = {};
	const ctx = {
		mode: "tui",
		cwd: "/tmp",
		get model() {
			return session.model;
		},
		getContextUsage() {
			session.calls += 1;
			return session.usage;
		},
		sessionManager: {
			buildContextEntries: () => [],
			getEntries: () => [],
			getLeafId: () => session.leaf,
		},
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
	registerChrome(pi, { get: () => undefined, subscribe: () => () => {} });
	const emit = async (event, payload = {}) => {
		for (const handler of handlers.get(event) ?? [])
			await handler(payload, ctx);
	};
	return { emit, factories };
}

const tui = { terminal: { rows: 40 }, requestRender() {} };

function frames(header, count) {
	let line = "";
	for (let i = 0; i < count; i++)
		line = stripTerminalSequences(header.render(120)[0]);
	return line;
}

test("the header reads context usage once per session change, not on every frame, and never shows a stale value", async () => {
	const session = {
		calls: 0,
		leaf: "a1",
		model: { id: "model-a" },
		usage: { tokens: 10_000, contextWindow: 100_000 },
	};
	const chrome = startChrome(session);
	await chrome.emit("session_start");
	const header = chrome.factories.header(tui, theme);

	assert.match(frames(header, 1), /ctx .*10%/);
	assert.equal(session.calls, 1);
	frames(header, 50);
	assert.equal(session.calls, 1);

	session.usage = { tokens: 40_000, contextWindow: 100_000 };
	session.leaf = "b2";
	assert.match(frames(header, 20), /ctx .*40%/);
	assert.equal(session.calls, 2);

	session.usage = { tokens: 40_000, contextWindow: 200_000 };
	session.model = { id: "model-b" };
	assert.match(frames(header, 20), /ctx .*20%/);
	assert.equal(session.calls, 3);

	session.usage = { tokens: null, contextWindow: 200_000 };
	session.leaf = null;
	assert.match(frames(header, 20), /ctx \?/);
	assert.equal(session.calls, 4);

	await chrome.emit("session_start");
	const reopened = chrome.factories.header(tui, theme);
	session.usage = { tokens: 150_000, contextWindow: 200_000 };
	assert.match(frames(reopened, 20), /ctx .*75%/);
	assert.equal(session.calls, 5);
});
