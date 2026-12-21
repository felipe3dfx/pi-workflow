import test from "node:test";
import assert from "node:assert/strict";

import {
	getSettingsListTheme,
	SettingsSelectorComponent,
} from "@earendil-works/pi-coding-agent";
import { Container, SettingsList, Text } from "@earendil-works/pi-tui";
import { createChatViewport } from "../node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/chat-viewport.js";

import { patchMenus, restoreMenus } from "../extensions/chrome-menus.ts";
import { chat, said, thought } from "./support/chrome-groups.mjs";
import { piScreen } from "./support/pi-screen.mjs";

const editor = () => new Text("EDITOR", 0, 0);

// Pi's own fullscreen layout: the document holds a header above the chat, and
// the dock holds `docked` in the editor's slot.
function fullscreen(t, columns, session, docked = editor()) {
	const screen = piScreen(t, columns, { rows: 24 });
	const document = new Container();
	document.addChild(new Text("PI HEADER", 0, 0));
	document.addChild(session.mode.chatContainer);
	const slot = new Container();
	slot.addChild(docked);
	const viewport = createChatViewport({
		document,
		pendingMessages: new Container(),
		status: new Container(),
		editor: slot,
		footer: new Text("FOOTER", 0, 0),
		scrollbar: "never",
	});
	session.mode.transcriptScrollView = viewport.transcript;
	session.say([said("Ready.")], "stop");
	screen.tui.setLayoutRoot(viewport.root);
	return screen;
}

const rowOf = (lines, text) => {
	const row = lines.findIndex((line) => line.includes(text));
	assert.ok(row >= 0, `no row shows ${text}:\n${lines.join("\n")}`);
	return row;
};

for (const columns of [100, 50])
	test(`in Pi's fullscreen at ${columns} columns the mouse moves over the transcript and a click opens the work run and the row under the pointer`, async (t) => {
		const session = chat(t);
		const screen = fullscreen(t, columns, session);
		session.say([thought("Plan the change."), said("Looking.")]);
		session.tool("read", { path: "a.ts" });
		const command = session.tool("bash", { command: "ls" }, { text: "files" });

		const closed = await screen.frame();
		const run = rowOf(closed, "+ 1 read, 1 command");
		screen.move(6, run);
		assert.match((await screen.frame())[run], /▸ 1 read, 1 command/);
		screen.click(6, run);
		const open = await screen.frame();
		screen.click(8, rowOf(open, "◆ Run ls"));
		assert.equal(command.expanded, true);
		rowOf(await screen.frame(), "files");
	});

test("in Pi's fullscreen the mouse moves over the Settings panel and a click changes the setting under the pointer", async (t) => {
	const session = chat(t);
	patchMenus();
	t.after(restoreMenus);
	const changes = [];
	const list = new SettingsList(
		["Alpha", "Beta", "Gamma"].map((label) => ({
			id: label,
			label,
			currentValue: "on",
			values: ["on", "off"],
			description: `${label} setting`,
		})),
		10,
		getSettingsListTheme(),
		(id, value) => changes.push([id, value]),
		() => {},
	);
	const settings = Object.create(SettingsSelectorComponent.prototype);
	settings.children = [new Text("─", 0, 0), list, new Text("─", 0, 0)];
	settings.settingsList = list;
	const screen = fullscreen(t, 100, session, settings);

	const row = rowOf(await screen.frame(), "Beta");
	screen.move(8, row);
	screen.click(8, row);
	assert.deepEqual(changes, [["Beta", "off"]]);
	assert.match((await screen.frame())[row], /Beta +off/);
});
