import test from "node:test";
import assert from "node:assert/strict";
import {
	AssistantMessageComponent,
	initTheme,
} from "@earendil-works/pi-coding-agent";
import {
	KeybindingsManager,
	Spacer,
	setKeybindings,
	TUI_KEYBINDINGS,
} from "@earendil-works/pi-tui";
import { transcriptCursor } from "../extensions/chrome-groups.ts";
import { Framed, PromptText } from "../extensions/chrome-message-layout.ts";
import { spinnerMs } from "../extensions/visual-language.ts";
import { densityTerminal } from "./support/density-terminal.mjs";
import {
	at1155,
	chat,
	click,
	mouse,
	openRun,
	result,
	said,
	thought,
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

function stream(session) {
	const message = session.container.children.find(
		(child) => child instanceof AssistantMessageComponent,
	);
	message.updateContent(
		{
			role: "assistant",
			content: [
				thought("Thinking about turn 0"),
				said(`${answer}\n\nA streamed line.\n\nAnother streamed line.`),
			],
			stopReason: "toolUse",
			timestamp: at1155,
		},
		true,
	);
}

const lastRun = (lines, glyph = "+") =>
	lines.findLastIndex((line) => line.includes(`${glyph} 1 read, 1 command`));

test("a frame after a streamed delta into an earlier message matches a fresh render", (t) => {
	const { warm, cold } = twins(t);
	for (const session of [warm, cold]) stream(session);
	assert.deepEqual(warm.container.render(120), cold.container.render(120));
	assert.deepEqual(
		warm.container.childLines.joinLines(),
		cold.container.childLines.joinLines(),
	);
});

test("a later Run line still hovers and opens after a streamed delta into an earlier message", (t) => {
	const warm = transcript(t);
	warm.container.render(120);
	warm.container.render(120);
	stream(warm);
	const row = lastRun(warm.render(120));
	assert.ok(lastRun(warm.render(120).slice(0, row)) >= 0, "no earlier run");
	mouse(warm.container, 120, "move", row);
	assert.match(warm.render(120)[row], /▸ 1 read, 1 command/);
	mouse(warm.container, 120, "move", 0);
	assert.ok(click(warm.container, 120, row)?.handled);
	const lines = warm.render(120);
	assert.equal(lastRun(lines, "−"), row);
	assert.ok(lastRun(lines) >= 0 && lastRun(lines) < row);
});

test("the transcript cursor opens a later Run line after a streamed delta into an earlier message", (t) => {
	const { container, render } = transcript(t);
	container.render(120);
	container.render(120);
	stream({ container });
	const row = lastRun(render(120));
	t.after(() => transcriptCursor.leave());
	for (let moves = 0; moves < 20; moves++) {
		transcriptCursor.move(-1);
		if (/▸ 1 read, 1 command/.test(render(120)[row])) break;
	}
	assert.match(render(120)[row], /▸ 1 read, 1 command/);
	assert.ok(transcriptCursor.toggle());
	transcriptCursor.leave();
	assert.equal(lastRun(render(120), "−"), row);
});

test("the transcript cursor on a later Run line opens that Run line after a streamed delta shifts it down", (t) => {
	const { container, render } = transcript(t);
	container.render(120);
	container.render(120);
	t.after(() => transcriptCursor.leave());
	const before = lastRun(render(120));
	for (let moves = 0; moves < 20; moves++) {
		transcriptCursor.move(-1);
		if (/▸ 1 read, 1 command/.test(render(120)[before])) break;
	}
	stream({ container });
	const row = render(120).findIndex((line) => /▸ 1 read, 1 command/.test(line));
	assert.ok(row > before, `${before} -> ${row}`);
	assert.ok(transcriptCursor.toggle());
	transcriptCursor.leave();
	assert.equal(lastRun(render(120), "−"), row);
});

test("a frame after a spinner tick matches a fresh render at the same time", (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: 0 });
	const { warm, cold } = twins(t);
	for (const { tool } of [warm, cold])
		tool("bash", { command: "make" }, { done: false }).markExecutionStarted();
	warm.container.render(120);
	const before = warm.container.render(120);
	t.mock.timers.tick(spinnerMs);
	const after = warm.container.render(120);
	assert.notDeepEqual(after, before);
	assert.deepEqual(after, cold.container.render(120));
	assert.deepEqual(
		warm.container.childLines.joinLines(),
		cold.container.childLines.joinLines(),
	);
});

test("a click on the blank last line of a message opens the Run line right below it", (t) => {
	const { mode, tool, render } = chat(t);
	mode.chatContainer.addChild({
		render: () => ["   A note.", ""],
		invalidate() {},
	});
	const row = tool("read", { path: "a.ts" });
	const rows = row.render(80).slice(1);
	row.render = () => rows;
	const blank = render().indexOf("   + 1 read") - 1;
	assert.equal(render()[blank - 1], "   A note.");
	assert.ok(click(mode.chatContainer, 80, blank)?.handled);
	assert.equal(render()[blank + 1], "   − 1 read");
});

test("a running Run line ending the transcript keeps the prompt marker its last message carries after a spinner tick", (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: 0 });
	const { mode, say, tool } = chat(t);
	say([thought(), said("Taking a look.")]);
	tool("bash", { command: "make" }, { done: false }).markExecutionStarted();
	say([thought()]);
	const runLine = () => mode.chatContainer.render(160).at(-1);
	const marked = (line, frame) =>
		line.includes(`${frame} Run make`) && line.endsWith("\u001b]133;A\u0007");
	runLine();
	assert.ok(marked(runLine(), "⠋"), runLine());
	t.mock.timers.tick(spinnerMs);
	assert.ok(marked(runLine(), "⠙"), runLine());
});

test("a running Run line after a card keeps the prompt marker its first message carries after a spinner tick, as a fresh render does", (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: 0 });
	const build = () => {
		const session = chat(t);
		session.say([thought(), said("Taking a look.")]);
		session.card("pi-workflow-child-result", result("2222"));
		session.say([thought()]);
		session
			.tool("bash", { command: "make" }, { done: false })
			.markExecutionStarted();
		return session.mode.chatContainer;
	};
	const warm = build();
	warm.render(120);
	warm.render(120);
	t.mock.timers.tick(spinnerMs);
	const lines = warm.render(120);
	const run = lines.find((line) => line.includes("Run make"));
	assert.ok(run.startsWith("\u001b]133;A\u0007"), JSON.stringify(run));
	assert.deepEqual(lines, build().render(120));
});

test("a frame where a later thought takes and gives back the thought hint matches a fresh render", (t) => {
	setKeybindings(
		new KeybindingsManager({
			...TUI_KEYBINDINGS,
			"app.thinking.toggle": { defaultKeys: "ctrl+t" },
		}),
	);
	t.after(() => setKeybindings(new KeybindingsManager(TUI_KEYBINDINGS)));
	const build = () => {
		const session = chat(t);
		session.say([thought("first")]);
		session.say([said("Between.")], "stop");
		session.say([thought("second")]);
		return session;
	};
	const press = ({ mode, render }, width, pick) =>
		assert.ok(click(mode.chatContainer, width, pick(render(width)))?.handled);
	const openRuns = (session, width) => {
		for (const _ of [0, 1])
			press(session, width, (lines) =>
				lines.findIndex((line) => line.includes("+ 1 thought")),
			);
	};
	const toggleSecond = (session, width) =>
		press(session, width, (lines) =>
			lines.findLastIndex((line) => line.includes("◆ Thought")),
		);
	const hints = (lines) =>
		lines
			.filter((line) => line.includes("◆ Thought"))
			.map((line) => /ctrl\+t to expand/.test(line));
	const warm = build();
	const cold = build();
	openRuns(warm, 120);
	openRuns(cold, 100);
	warm.render(120);
	assert.deepEqual(hints(warm.render(120)), [false, true]);
	toggleSecond(warm, 120);
	toggleSecond(cold, 100);
	assert.deepEqual(hints(warm.render(120)), [true, false]);
	assert.deepEqual(warm.render(120), cold.render(120));
	toggleSecond(warm, 120);
	toggleSecond(cold, 100);
	assert.deepEqual(hints(warm.render(120)), [false, true]);
	assert.deepEqual(warm.render(120), cold.render(120));
});

test("a frame after a tool starts in a Work run before a Breaker matches a fresh render", (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: 0 });
	const build = () => {
		const session = chat(t);
		session.say([thought("plan")]);
		const row = session.tool("bash", { command: "make" }, { done: false });
		session.say([said("Later.")], "stop");
		return { ...session, row };
	};
	const warm = build();
	const cold = build();
	warm.render(120);
	assert.ok(!warm.render(120).some((line) => line.includes("· ⠋ Run make")));
	for (const { row } of [warm, cold]) row.markExecutionStarted();
	const lines = warm.render(120);
	assert.ok(lines.some((line) => line.includes("· ⠋ Run make")));
	assert.deepEqual(lines, cold.render(120));
});

test("a frame after a tool's result lands without changing its lines matches a fresh render", (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: 0 });
	const build = () => {
		const session = chat(t);
		session.say([thought("plan")]);
		const row = session.tool(
			"write",
			{ path: "a.ts", content: "hi\n" },
			{ done: false },
		);
		row.setExpanded(true);
		row.markExecutionStarted();
		session.say([said("Later.")], "stop");
		return { ...session, row };
	};
	const warm = build();
	const cold = build();
	assert.ok(warm.render(120).some((line) => line.includes("· ⠋ Write a.ts")));
	for (const { row } of [warm, cold])
		row.updateResult(
			{ content: [{ type: "text", text: "" }], isError: false },
			false,
		);
	assert.deepEqual(warm.render(120), cold.render(120));
});

test("a running tool's row hovered right after its first partial result matches a fresh render", (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: 0 });
	const build = () => {
		const session = chat(t);
		session.say([thought("plan")]);
		const row = session.tool(
			"write",
			{ path: "a.ts", content: "hi\n" },
			{ done: false },
		);
		row.markExecutionStarted();
		session.say([said("Later.")], "stop");
		return { ...session, row };
	};
	const warm = build();
	const cold = build();
	openRun(warm.mode.chatContainer, warm.render, "1 thought, 1 edit", 120);
	const at = warm
		.render(120)
		.findLastIndex((line) => line.includes("Write a.ts"));
	assert.ok(at >= 0);
	for (const { row } of [warm, cold])
		row.updateResult(
			{ content: [{ type: "text", text: "" }], isError: false },
			true,
		);
	// Warm hovers before cold opens its Run line: that toggle forces every chat to regroup.
	mouse(warm.mode.chatContainer, 120, "move", at);
	openRun(cold.mode.chatContainer, cold.render, "1 thought, 1 edit", 120);
	mouse(cold.mode.chatContainer, 120, "move", at);
	assert.deepEqual(warm.render(120), cold.render(120));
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
test("opening or closing a question that ends its child, by click or by expanding tools, keeps every later frame equal to a fresh render", (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: at1155 });
	const build = () => {
		const session = chat(t);
		session.say([thought("a")]);
		session.tool("read", { path: "a.ts" }, { text: "x\n" });
		const question = session.tool(
			"ask_user_question",
			{ q: 1 },
			{ text: "yes" },
		);
		const next = session.say([thought("b")]);
		return { question, next, container: session.mode.chatContainer };
	};
	const stream = ({ next }) =>
		next.updateContent(
			{
				role: "assistant",
				content: [thought("b more")],
				stopReason: "toolUse",
				timestamp: at1155,
			},
			true,
		);
	for (const toggle of [
		({ container }) =>
			click(
				container,
				120,
				container.render(120).findIndex((line) => line.includes("Asked")),
			),
		({ question }) => question.setExpanded(!question.expanded),
	]) {
		const warm = build();
		warm.container.render(120);
		warm.container.render(120);
		toggle(warm);
		const cold = build();
		cold.question.setExpanded(true);
		assert.deepEqual(warm.container.render(120), cold.container.render(120));
		stream(warm);
		stream(cold);
		assert.deepEqual(warm.container.render(120), cold.container.render(120));
		assert.deepEqual(
			warm.container.childLines.joinLines(),
			cold.container.childLines.joinLines(),
		);
		toggle(warm);
		const closed = build();
		stream(closed);
		assert.deepEqual(warm.container.render(120), closed.container.render(120));
		assert.deepEqual(
			warm.container.childLines.joinLines(),
			closed.container.childLines.joinLines(),
		);
	}
});
test("opening a card that ends its child keeps the frame equal to a full regroup", (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: at1155 });
	const session = chat(t);
	session.say([thought(), said("Taking a look.")]);
	session.card("pi-workflow-child-result", result("7777"));
	session.say([thought("next")]);
	session.tool("read", { path: "a.ts" }, { text: "x\n" });
	const container = session.mode.chatContainer;
	container.render(120);
	const row = container
		.render(120)
		.findIndex((line) => line.includes("Subagent"));
	click(container, 120, row);
	const warm = container.render(120);
	container.invalidate();
	assert.deepEqual(warm, container.render(120));
});
