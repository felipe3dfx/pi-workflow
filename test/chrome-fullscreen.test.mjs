import test from "node:test";
import assert from "node:assert/strict";

import {
	getSettingsListTheme,
	SettingsSelectorComponent,
} from "@earendil-works/pi-coding-agent";
import { Container, SettingsList, Text } from "@earendil-works/pi-tui";
import { createChatViewport } from "../node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/chat-viewport.js";

import { patchMenus, restoreMenus } from "../extensions/chrome-menus.ts";
import { advisorCard, done } from "./support/advisor-card.mjs";
import {
	at1155,
	chat,
	click,
	plain,
	result,
	said,
	thought,
} from "./support/chrome-groups.mjs";
import { piScreen } from "./support/pi-screen.mjs";

const editor = () => new Text("EDITOR", 0, 0);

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
	return {
		...screen,
		scroll: viewport.transcript,
		document: () => plain(document.render(screen.terminal.columns)),
	};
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

async function longTranscript(t, columns) {
	const session = chat(t);
	const screen = fullscreen(t, columns, session);
	for (let i = 0; i < 20; i++) {
		session.say(
			[
				thought(`Plan ${i}`),
				said(
					`Item${i} keeps going long enough to wrap over several rows, so the transcript height changes when the lane appears or goes away again.`,
				),
			],
			"stop",
		);
		session.tool("bash", { command: `npm test -- ${i}` });
	}
	await screen.frame();
	return { session, screen, scroll: screen.scroll };
}

for (const [from, to] of [
	[50, 100],
	[100, 50],
	[100, 80],
])
	test(`in Pi's fullscreen a manual scroll keeps the same text at the top from ${from} to ${to} columns, on later frames too, and returns to its row at ${from}`, async (t) => {
		const { session, screen, scroll } = await longTranscript(t, from);
		scroll.scrollTo(rowOf(screen.document(), "Item9 "));
		const top = scroll.scrollTop;
		assert.match((await screen.frame())[0], /Item9 /);
		screen.terminal.columns = to;
		for (const frame of ["resized", "next"])
			assert.match((await screen.frame())[0], /Item9 /, frame);
		assert.notEqual(scroll.scrollTop, top);
		screen.terminal.columns = from;
		await screen.frame();
		assert.equal(scroll.scrollTop, top);
		screen.terminal.columns = to;
		await screen.frame();
		session.say([said("Streamed.")], "stop");
		assert.match((await screen.frame())[0], /Item9 /, "streamed");
		assert.equal(scroll.isFollowingEnd, false);
	});

test("in Pi's fullscreen, crossing 60 columns that lands a manual scroll at the end of the transcript, or clamps it there, does not follow the end, and crossing back restores the row", async (t) => {
	const { screen, scroll } = await longTranscript(t, 50);
	const end = () => scroll.contentHeight - scroll.viewportHeight;
	const narrowEnd = end();
	let landed = 0;
	for (let top = narrowEnd - 20; top < narrowEnd; top++) {
		scroll.scrollTo(top);
		await screen.frame();
		screen.terminal.columns = 100;
		for (const frame of ["resized", "next"]) {
			await screen.frame();
			assert.equal(scroll.isFollowingEnd, false, `${frame} from ${top}`);
		}
		if (scroll.scrollTop === end()) landed++;
		screen.terminal.columns = 50;
		await screen.frame();
		assert.deepEqual(
			[scroll.scrollTop, scroll.isFollowingEnd],
			[top, false],
			`back at ${top}`,
		);
	}
	assert.ok(landed > 1, `${landed} positions reached the end`);
});

async function heldAtTheEnd(t) {
	const { session, screen, scroll } = await longTranscript(t, 50);
	const top = scroll.contentHeight - scroll.viewportHeight - 5;
	scroll.scrollTo(top);
	const [line] = await screen.frame();
	screen.terminal.columns = 100;
	const wide = await screen.frame();
	const end = scroll.contentHeight - scroll.viewportHeight;
	assert.deepEqual([scroll.scrollTop, scroll.isFollowingEnd], [end, false]);
	return { session, screen, scroll, top, line, wide };
}

const lastRun = (lines) =>
	lines.findLastIndex((row) => row.includes("+ 1 command"));

test("in Pi's fullscreen, opening and closing a work run while a resize holds the view at the end does not follow the end, and the way back restores the line", async (t) => {
	const { screen, scroll, top, line, wide } = await heldAtTheEnd(t);
	const height = scroll.contentHeight;
	const run = lastRun(wide);
	screen.click(6, run);
	assert.match((await screen.frame())[run], /− 1 command/);
	assert.equal(scroll.contentHeight, height + 1);
	screen.click(6, run);
	assert.match((await screen.frame())[run], /\+ 1 command/);
	assert.equal(scroll.isFollowingEnd, false);
	screen.terminal.columns = 50;
	assert.equal((await screen.frame())[0], line);
	assert.deepEqual([scroll.scrollTop, scroll.isFollowingEnd], [top, false]);
});

test("in Pi's fullscreen, scrolling down while a resize holds the view at the end follows new content again", async (t) => {
	const { session, screen, scroll } = await heldAtTheEnd(t);
	scroll.scrollBy(1);
	await screen.frame();
	session.say([said("Streamed.")], "stop");
	rowOf(await screen.frame(), "Streamed.");
	assert.equal(scroll.isFollowingEnd, true);
});

test("in Pi's fullscreen, with no resize, a work run that closes below a manual scroll and brings the end into view follows it again", async (t) => {
	const { session, screen, scroll } = await longTranscript(t, 100);
	const run = lastRun(await screen.frame());
	screen.click(6, run);
	await screen.frame();
	scroll.scrollBy(-1);
	assert.match((await screen.frame())[run], /− 1 command/);
	assert.equal(scroll.isFollowingEnd, false);
	screen.click(6, run);
	assert.match((await screen.frame())[run], /\+ 1 command/);
	session.say([said("Streamed.")], "stop");
	rowOf(await screen.frame(), "Streamed.");
	assert.equal(scroll.isFollowingEnd, true);
});

test("in Pi's fullscreen, with no resize, a jump to the end that asks not to follow it stays put when a new message arrives", async (t) => {
	const { session, screen, scroll } = await longTranscript(t, 100);
	const end = scroll.scrollTop;
	scroll.scrollTo(end, { disableFollow: true });
	await screen.frame();
	session.say([said("Streamed.")], "stop");
	for (const frame of ["streamed", "next"]) {
		await screen.frame();
		assert.deepEqual(
			[scroll.scrollTop, scroll.isFollowingEnd],
			[end, false],
			frame,
		);
	}
});

for (const [place, scrolled] of [
	["mid-transcript", 60],
	["at the end", 5],
])
	test(`in Pi's fullscreen, a chat replaced while a resize holds the view ${place} follows the end again`, async (t) => {
		const { session, screen, scroll } = await longTranscript(t, 50);
		scroll.scrollBy(-scrolled);
		await screen.frame();
		screen.terminal.columns = 100;
		await screen.frame();
		const end = scroll.contentHeight - scroll.viewportHeight;
		assert.equal(scroll.scrollTop === end, place === "at the end");
		assert.equal(scroll.isFollowingEnd, false);
		session.mode.chatContainer.clear();
		session.say([said("Fresh chat.")], "stop");
		await screen.frame();
		for (let i = 0; i < 30; i++) {
			session.say([said(`Reply${i}.`)], "stop");
			await screen.frame();
		}
		rowOf(await screen.frame(), "Reply29.");
		assert.equal(scroll.isFollowingEnd, true);
	});

const findings = Array.from({ length: 40 }, (_, i) => `Finding ${i}.`).join(
	"\n\n",
);

for (const [kind, head, add] of [
	[
		"result card",
		"◆ Subagent",
		(_t, session) =>
			session.card("pi-workflow-child-result", {
				...result("1111", "completed", findings),
				model: "openai/gpt-6-luna-long-context-preview",
			}),
	],
	[
		"advisor row",
		"◆ Advisor",
		async (t, session) => {
			const advisor = await advisorCard(t);
			const verdict =
				"Verdict: proceed — Ready once the parser keeps the locale in its cache key.";
			session.mode.chatContainer.addChild(
				advisor(done(`${verdict}\n\n${findings}`)),
			);
		},
	],
])
	test(`in Pi's fullscreen the body row at the top of an opened ${kind} stays there when the resize to 100 columns shows more of its head`, async (t) => {
		const session = chat(t);
		const screen = fullscreen(t, 50, session);
		await add(t, session);
		screen.click(6, rowOf(await screen.frame(), head));
		await screen.frame();
		const narrow = screen.document();
		const cut = narrow[rowOf(narrow, head)];
		assert.match(cut, /…/);
		screen.scroll.scrollTo(rowOf(narrow, "Finding 10."));
		assert.match((await screen.frame())[0], /Finding 10\./);
		screen.terminal.columns = 100;
		assert.match((await screen.frame())[0], /Finding 10\./);
		const wide = screen.document();
		assert.doesNotMatch(wide[rowOf(wide, head)], /…/);
	});

for (const [from, to] of [
	[100, 50],
	[50, 100],
])
	test(`in Pi's fullscreen, returning to ${from} columns restores the line of an opened thought that finished at ${to}`, async (t) => {
		const session = chat(t, { hideThinking: false });
		const screen = fullscreen(t, from, session);
		const steps = Array.from({ length: 60 }, (_, i) => `- step ${i} done`);
		const thinking = thought(
			["**Inspecting the scroll anchor code path**", "", ...steps].join("\n"),
		);
		const message = session.say([thinking]);
		const stream = (content) =>
			message.updateContent(
				{
					role: "assistant",
					content,
					stopReason: "toolUse",
					timestamp: at1155,
				},
				true,
			);
		stream([thinking]);
		const closed = await screen.frame();
		screen.click(6, rowOf(closed, "+ 1 thought"));
		await screen.frame();
		rowOf(screen.document(), "◆ Thinking… · Inspecting");
		screen.scroll.scrollTo(rowOf(screen.document(), "step 30 "));
		const [line] = await screen.frame();
		assert.match(line, /step 30 /);
		screen.terminal.columns = to;
		await screen.frame();
		stream([thinking, said("Done.")]);
		rowOf(await screen.frame(), "step 30 ");
		rowOf(screen.document(), "◆ Thought");
		screen.terminal.columns = from;
		assert.equal((await screen.frame())[0], line);
	});

const paragraph = (i) =>
	Array.from({ length: 60 }, (_, word) => `P${i}w${word}`).join(" ");

const weighing = thought("Weighing the job results.");

async function longRun(t, columns) {
	const session = chat(t);
	const screen = fullscreen(t, columns, session);
	const flags = "--flag=value ".repeat(12);
	const output = Array.from(
		{ length: 6 },
		(_, line) => `out${line} ${"word ".repeat(25)}`,
	).join("\n");
	for (let i = 0; i < 10; i++)
		session
			.tool("bash", { command: `job${i} ${flags}` }, { text: output })
			.setExpanded(i === 5);
	const messages = Array.from({ length: 12 }, (_, i) =>
		session.say(
			i === 0 ? [weighing, said(paragraph(i))] : [said(paragraph(i))],
			"stop",
		),
	);
	const toggleRun = (glyph) => {
		const row = rowOf(screen.document(), `${glyph} 10 commands`);
		assert.ok(
			click(session.mode.chatContainer, screen.terminal.columns, row - 1)
				?.handled,
		);
	};
	await screen.frame();
	return { session, screen, scroll: screen.scroll, messages, toggleRun };
}

for (const [from, to] of [
	[100, 50],
	[50, 100],
	[100, 80],
])
	test(`in Pi's fullscreen, below and inside an opened work run, the block at the top stays there from ${from} to ${to} columns, on later frames too`, async (t) => {
		const { screen, scroll, toggleRun } = await longRun(t, from);
		toggleRun("+");
		await screen.frame();
		rowOf(screen.document(), "◆ Thought");
		for (const text of [
			"P3w0 ",
			"P0w0 ",
			"out3 ",
			"◆ Run job8 ",
			"◆ Run job0 ",
		]) {
			const row = rowOf(screen.document(), text);
			scroll.scrollTo(row);
			assert.ok((await screen.frame())[0].includes(text));
			screen.terminal.columns = to;
			for (const frame of ["resized", "next"]) {
				const [top] = await screen.frame();
				assert.ok(top.includes(text), `${text}on the ${frame} frame: ${top}`);
			}
			screen.terminal.columns = from;
			await screen.frame();
			assert.equal(scroll.scrollTop, row, `${text}back at ${from}`);
		}
	});

async function readingBetweenResizes(t, reading) {
	const run = await longRun(t, 50);
	const { screen, scroll } = run;
	const resize = (columns) => {
		screen.terminal.columns = columns;
		return screen.frame();
	};
	const read = async (text) => {
		scroll.scrollTo(rowOf(screen.document(), text) + 1);
		return (await screen.frame())[0];
	};
	return { ...run, resize, read, line: await read(reading) };
}

for (const [change, apply] of [
	[
		"a new message arrives",
		({ session }) => session.say([said("Streamed.")], "stop"),
	],
	[
		"the message being read keeps streaming",
		({ messages }) =>
			messages[0].updateContent(
				{
					role: "assistant",
					content: [weighing, said(`${paragraph(0)} ${paragraph(20)}`)],
					stopReason: "stop",
					timestamp: at1155,
				},
				true,
			),
	],
	["the work run above it opens", ({ toggleRun }) => toggleRun("+")],
])
	test(`in Pi's fullscreen, returning to the earlier width restores the line at the top when ${change} between the two resizes`, async (t) => {
		const run = await readingBetweenResizes(t, "P0w0 ");
		await run.resize(100);
		apply(run);
		await run.screen.frame();
		const [top] = await run.resize(50);
		assert.equal(top, run.line);
	});

test("in Pi's fullscreen the text at the top stays when the work run above it opens in the same frame as the resize", async (t) => {
	const { line, resize, toggleRun } = await readingBetweenResizes(t, "P0w0 ");
	const [word] = line.match(/P0w\d+ /);
	toggleRun("+");
	const [top] = await resize(100);
	assert.ok(top.includes(word), `${word}left the top: ${top}`);
});

test("in Pi's fullscreen a manual scroll between two resizes keeps its own text at the top on the way back", async (t) => {
	const { session, screen, scroll, resize } = await readingBetweenResizes(
		t,
		"P0w0 ",
	);
	await resize(100);
	session.say([said("Streamed.")], "stop");
	await screen.frame();
	scroll.scrollTo(rowOf(screen.document(), "P6w0 "));
	await screen.frame();
	assert.match((await resize(50))[0], /P6w0 /);
});

test("in Pi's fullscreen, when the work run being read closes between two resizes, the way back keeps the text that took its place", async (t) => {
	const { screen, read, resize, toggleRun } = await readingBetweenResizes(
		t,
		"P0w0 ",
	);
	toggleRun("+");
	await screen.frame();
	assert.match(await read("◆ Run job8 "), /◆ Run job9 /);
	await resize(100);
	toggleRun("−");
	const [line] = await screen.frame();
	const [word] = line.match(/P\d+w\d+/);
	assert.ok((await resize(50))[0].includes(`${word} `));
});
