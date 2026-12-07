import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripVTControlCharacters } from "node:util";
import {
	BashExecutionComponent,
	CustomMessageComponent,
	getMarkdownTheme,
	InteractiveMode,
	ToolExecutionComponent,
} from "@earendil-works/pi-coding-agent";
import {
	Container,
	ScrollView,
	setCapabilityOverrides,
	TuiAltScreen,
	VStack,
	visibleWidth,
} from "@earendil-works/pi-tui";
import { createAdvisor } from "../extensions/advisor.ts";
import { transcriptCursor } from "../extensions/chrome-groups.ts";
import { createChromeEditor } from "../extensions/chrome-editor.ts";
import { compactToolRenderers } from "../extensions/compact-tools.ts";
import { withAgentDirectory } from "./support/agent-directory.mjs";
import { densityTerminal } from "./support/density-terminal.mjs";
import { writeAdvisorModel } from "./support/advisor-model.mjs";
import {
	at1155,
	chat,
	click,
	markdownTheme,
	mouse,
	openRun,
	plain,
	renderers,
	result,
	said,
	thought,
} from "./support/chrome-groups.mjs";

const pristineMouse = ToolExecutionComponent.prototype.handleMouse;

test("a selected run preserves the pinned failure at the pinned-only fallback", (t) => {
	densityTerminal(t, 12);
	const { tool, render } = chat(t);
	t.after(() => transcriptCursor.leave());
	tool("bash", { command: "false" }, { isError: true });
	assert.equal(
		render(11).find((line) => line.startsWith("+")),
		"+ · 1 failed",
	);
	assert.ok(transcriptCursor.move(-1));
	assert.equal(
		render(11).find((line) => line.startsWith("▸")),
		"▸ · 1 failed",
	);
});

test("the cursor does not truncate a pinned failure at the narrow boundary", (t) => {
	densityTerminal(t, 13);
	const { tool, render } = chat(t);
	t.after(() => transcriptCursor.leave());
	tool("bash", { command: "false" }, { isError: true });
	assert.ok(
		render(12)
			.find((line) => line.startsWith("+"))
			?.endsWith(" · 1 failed"),
	);
	assert.ok(transcriptCursor.move(-1));
	assert.equal(
		render(12).find((line) => line.startsWith("▸")),
		"▸ · 1 failed",
	);
});

test("a narrow run preserves its failure count and uses at most one ellipsis", (t) => {
	const { tool, render } = chat(t);
	tool("read", { path: "a.ts" }, { isError: true });
	tool(
		"bash",
		{ command: "a very long command for truncation" },
		{ done: false },
	).markExecutionStarted();
	for (const width of [15, 20, 25, 40, 80]) {
		const line = render(width).find((row) => row.includes("failed"));
		assert.ok(line, `width ${width}`);
		assert.match(line, /\+.* · 1 failed/);
		assert.ok((line.match(/…/g) ?? []).length <= 1);
	}
});

test("truncating a running thought does not duplicate its ellipsis", (t) => {
	const { say, render } = chat(t);
	const message = say([thought("working")]);
	message.updateContent(
		{
			role: "assistant",
			content: [thought("working")],
			stopReason: "toolUse",
			timestamp: at1155,
		},
		true,
	);
	const line = render(26).find((row) => row.includes("+ 1 thought"));
	assert.ok(line);
	assert.equal((line.match(/…/g) ?? []).length, 1);
});

test("run line truncation preserves the glyph and failure suffix at each boundary", (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: 0 });
	const { tool, render } = chat(t);
	tool("read", { path: "a" }, { isError: true });
	tool(
		"bash",
		{ command: "abcdefghijklmnopqrstuvwxyz" },
		{ done: false },
	).markExecutionStarted();
	for (const [width, expected] of [
		[
			100,
			"   + 1 read, 1 command · 1 failed · ⠋ Run abcdefghijklmnopqrstuvwxyz",
		],
		[43, "   + 1 read, 1 command · 1 failed · ⠋ R…"],
		[23, " + 1 read,… · 1 failed"],
		[11, "+ · 1 failed"],
	]) {
		const line = render(width).find((row) => row.includes("failed"));
		assert.equal(line, expected, `render width ${width}`);
	}
});

test("a pre-ellipsized active label has one ellipsis after truncation", (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: 0 });
	const { tool, render } = chat(t);
	tool(
		"bash",
		{ command: "long…abcdefghijklmnopqrstuvwxyz" },
		{ done: false },
	).markExecutionStarted();
	const line = render(38).find((row) => row.includes("+ 1 command"));
	assert.ok(line);
	assert.equal(line, "   + 1 command · ⠋ Run long…");
});

test("a narrow open thought preserves wrapped content and its cursor and mouse ownership", (t) => {
	const { mode, say, render } = chat(t);
	t.after(() => transcriptCursor.leave());
	densityTerminal(t, 44);
	const text = "1234567890".repeat(8);
	say([thought(text), said("After.")]);
	openRun(mode.chatContainer, render, "1 thought", 43);
	let lines = render(43);
	assert.ok(
		click(
			mode.chatContainer,
			43,
			lines.findIndex((line) => line.includes("◆ Thought")),
		)?.handled,
	);
	lines = render(43);
	assert.ok(lines.join("").replace(/\D/g, "").includes(text), lines.join("\n"));
	assert.ok(lines.some((line) => line.includes("After.")));
	assert.ok(transcriptCursor.move(-1));
	assert.ok(render(43).some((line) => line.includes("▸ Thought")));
	lines = render(43);
	const body = lines.findIndex((line) => line.includes("1234567890"));
	assert.equal(mouse(mode.chatContainer, 43, "click", body), undefined);
	assert.ok(render(43).join("").replace(/\D/g, "").includes(text));
});

function asked(mode, question, label) {
	const component = new ToolExecutionComponent(
		"ask_user_question",
		"call-asked",
		{ question },
		{ showImages: false },
		InteractiveMode.prototype.getRegisteredToolDefinition.call(
			mode,
			"ask_user_question",
		),
		{ requestRender() {} },
		"/",
	);
	component.updateResult(
		{
			content: [{ type: "text", text: label }],
			details: { status: "answered", kind: "option", label },
			isError: false,
		},
		false,
	);
	mode.chatContainer.addChild(component);
	return component;
}

function transcript(t) {
	const session = chat(t);
	const { mode, say, tool, card } = session;
	say([thought(), said("Looking.")]);
	tool("read", { path: "a.ts" });
	tool("grep", { pattern: "TODO" }, { text: "hit" });
	tool("bash", { command: "ls" }, { text: "one" });
	asked(mode, "Which rollout?", "Gradual rollout");
	card("pi-workflow-child-result", result("1111"));
	return session;
}

test("below 60 terminal columns every transcript block puts its glyph in the 2-column lane and its body at the same column", (t) => {
	const { render } = transcript(t);
	densityTerminal(t, 44);
	const lines = render(43);
	for (const expected of [
		"+ 1 thought",
		"+ 1 read, 1 search, 1 command",
		"◆ Subagent worker 1111 completed  1m 02s ›",
	])
		assert.ok(lines.includes(expected), `${expected}\n${lines.join("\n")}`);
	const asked = lines.indexOf("◆ Asked Which rollout?");
	assert.equal(lines[asked + 1], "↳ Gradual rollout");
	assert.ok(lines.some((line) => /^ {2}Looking\. +11:55 AM$/.test(line)));
	assert.ok(lines.some((line) => line.startsWith(" ❯ Review the PRs")));
});

test("in a 44-column terminal, with or without the scrollbar, no transcript block nor the selection paints the last column except the user message background", (t) => {
	const { mode } = transcript(t);
	t.after(() => transcriptCursor.leave());
	densityTerminal(t, 44);
	mode.chatContainer.render(43);
	assert.ok(transcriptCursor.move(-1));
	const painted = (line) => visibleWidth(line.replace(/ +$/, ""));
	for (const available of [43, 44]) {
		const lines = mode.chatContainer.render(available);
		const prompt = plain(lines).findIndex((line) =>
			line.startsWith(" ❯ Review the PRs"),
		);
		const user = new Set([prompt - 1, prompt, prompt + 1]);
		const selection = lines.findIndex((line) => line.includes("▸"));
		assert.ok(lines[selection].includes("\x1b[48;"), lines[selection]);
		assert.equal(painted(lines[selection]), available - 1);
		lines.forEach((line, i) => {
			if (user.has(i)) {
				assert.ok(line.includes("\x1b[48;"), line);
				assert.equal(visibleWidth(line), available);
			} else assert.ok(painted(line) <= available - 1, `${available}: ${line}`);
		});
	}
});

test("crossing 60 terminal columns in both directions moves the same Asked answer arrow into the lane and back", (t) => {
	const { render } = transcript(t);
	const terminal = densityTerminal(t, 60);
	const arrow = [];
	for (const columns of [60, 44, 60]) {
		terminal.columns = columns;
		const lines = render(columns - 1);
		const answer = lines.find((line) => line.includes("↳ Gradual rollout"));
		arrow.push(answer.indexOf("↳"));
	}
	assert.deepEqual(arrow, [5, 0, 5]);
});

test("below 60 terminal columns a wrapping Asked question hangs under its first word, and the same block crossing 60 columns in both directions wraps as today wide", (t) => {
	const { mode, render } = chat(t);
	const terminal = densityTerminal(t, 44);
	asked(
		mode,
		"Which rollout should we use for the narrow layout on the phone?",
		"Gradual rollout",
	);
	const block = (width) => {
		const lines = render(width).map((line) => line.trimEnd());
		const head = lines.findIndex((line) => line.includes("Asked"));
		return lines.slice(head, head + 3);
	};
	const narrow = [
		"◆ Asked Which rollout should we use for",
		"        the narrow layout on the phone?",
		"↳ Gradual rollout",
	];
	assert.deepEqual(block(43), narrow);
	terminal.columns = 60;
	const wide = [
		"   ◆ Asked Which rollout should we use for the narrow",
		"   layout on the phone?",
		"     ↳ Gradual rollout",
	];
	assert.deepEqual(block(59), wide);
	terminal.columns = 59;
	assert.deepEqual(block(58), [
		"◆ Asked Which rollout should we use for the narrow layout",
		"        on the phone?",
		"↳ Gradual rollout",
	]);
	terminal.columns = 44;
	assert.deepEqual(block(43), narrow);
	terminal.columns = 60;
	assert.deepEqual(block(59), wide);
});

test("below 60 terminal columns an Asked question that opens with a newline still hangs under its first word", (t) => {
	const { mode, render } = chat(t);
	densityTerminal(t, 44);
	asked(
		mode,
		"\nWhich rollout should we use for the narrow layout on the phone?",
		"Gradual rollout",
	);
	const lines = render(43).map((line) => line.trimEnd());
	const head = lines.findIndex((line) => line.includes("Asked"));
	assert.deepEqual(lines.slice(head, head + 3), [
		"◆ Asked Which rollout should we use for",
		"        the narrow layout on the phone?",
		"↳ Gradual rollout",
	]);
});

test("at 60 and 100 terminal columns the selection background reaches the last column", (t) => {
	const { mode } = transcript(t);
	t.after(() => transcriptCursor.leave());
	const terminal = densityTerminal(t, 60);
	mode.chatContainer.render(59);
	assert.ok(transcriptCursor.move(-1));
	for (const [columns, widths] of [
		[60, [59, 60]],
		[100, [99, 100]],
	]) {
		terminal.columns = columns;
		for (const width of widths) {
			const lines = mode.chatContainer.render(width);
			const selection = lines.find((line) => line.includes("▸"));
			assert.ok(selection.startsWith("\x1b[48;"), selection);
			assert.equal(selection.indexOf("\x1b[49m"), selection.length - 5);
			assert.equal(visibleWidth(selection), width, `${width} in ${columns}`);
		}
	}
});

function advisorRow(t, durationMs, text = "Sound.") {
	const dir = withAgentDirectory(t);
	writeAdvisorModel(dir, {
		model: "anthropic/claude-opus-5",
		thinking: "high",
	});
	let advisor;
	createAdvisor(dir).offer({
		registerTool: (definition) => {
			advisor = definition;
		},
	});
	const row = new ToolExecutionComponent(
		"advisor",
		"call-advisor",
		{},
		{ showImages: false },
		compactToolRenderers("advisor", () => advisor),
		{ requestRender() {} },
		"/",
	);
	row.updateResult(
		{
			content: [{ type: "text", text }],
			details: { model: "anthropic/claude-opus-5", thinking: "high" },
			isError: false,
			durationMs,
		},
		false,
	);
	return row;
}

function explorationBudgetNotice() {
	return new CustomMessageComponent(
		{
			role: "custom",
			customType: "pi-workflow-exploration-budget",
			content: "Continue discovery in an explore child.",
			details: { lookups: 40, textBytes: 120_000 },
			display: true,
		},
		renderers.get("pi-workflow-exploration-budget"),
		markdownTheme,
		1,
	);
}

function wideTranscript(t) {
	setCapabilityOverrides({ trueColor: true, hyperlinks: false });
	t.after(() => setCapabilityOverrides({}));
	const session = chat(t);
	const { mode, say, tool, card } = session;
	const ui = { requestRender() {} };
	say([thought(), said("Looking.")]);
	tool("read", { path: "a.ts" });
	tool("grep", { pattern: "TODO" }, { text: "hit" });
	tool("bash", { command: "ls" }, { text: "one" });
	asked(mode, "Which rollout?", "Gradual rollout");
	card("pi-workflow-child-result", { ...result("1111"), elapsedMs: 42_000 });
	say([said("Checking.")], "stop");
	const bash = new BashExecutionComponent("ls", ui);
	bash.appendOutput("hello world");
	bash.setComplete(0, false);
	mode.chatContainer.addChild(bash);
	mode.chatContainer.addChild(advisorRow(t, 15_000));
	mode.chatContainer.addChild(explorationBudgetNotice());
	return session;
}

const wideBytes = JSON.parse(
	readFileSync(new URL("./fixtures/wide-render.json", import.meta.url), "utf8"),
);

function assertWideBytes(t, chat, golden) {
	const terminal = densityTerminal(t, 60);
	for (const [columns, widths] of [
		[60, [59, 60]],
		[100, [99, 100]],
	]) {
		terminal.columns = columns;
		for (const width of widths)
			assert.deepEqual(
				chat.render(width),
				golden[width],
				`${width} in ${columns}`,
			);
	}
}

test("at 60 and 100 terminal columns the transcript renders the base's bytes", (t) => {
	const { mode } = wideTranscript(t);
	assertWideBytes(t, mode.chatContainer, wideBytes.transcript);
});

test("at 60 and 100 terminal columns multi-line user and assistant messages keep the base's stamp on their first line", (t) => {
	setCapabilityOverrides({ trueColor: true, hyperlinks: false });
	t.after(() => setCapabilityOverrides({}));
	const { mode, say } = chat(t);
	const long =
		"Review the narrow terminal layout before changing the status bar, then check the wrapping rules for long messages in every block of the transcript once more.";
	InteractiveMode.prototype.addMessageToChat.call(mode, {
		role: "user",
		content: long,
		timestamp: at1155,
	});
	say([said("Checked the layout."), said(long)], "stop");
	assertWideBytes(t, mode.chatContainer, wideBytes.stamp);
});

const markdownAnswer = readFileSync(
	new URL("./fixtures/assistant-markdown.md", import.meta.url),
	"utf8",
).trimEnd();

test("at 60 and 100 terminal columns assistant Markdown lists, code blocks and tables render the base's bytes", (t) => {
	setCapabilityOverrides({ trueColor: true, hyperlinks: false });
	t.after(() => setCapabilityOverrides({}));
	const { mode, say } = chat(t);
	mode.getMarkdownThemeWithSettings = getMarkdownTheme;
	const answer = say([said(markdownAnswer)], "stop");
	const terminal = densityTerminal(t, 60);
	for (const [columns, widths] of [
		[60, [59, 60]],
		[100, [99, 100]],
	]) {
		terminal.columns = columns;
		for (const width of widths)
			assert.deepEqual(
				answer.render(width),
				wideBytes.markdown[width],
				`${width} in ${columns}`,
			);
	}
});

test("below 60 terminal columns a click on a row's last content cell toggles it, and a click on the right margin next to it does not", (t) => {
	const { mode, tool, render } = chat(t);
	densityTerminal(t, 44);
	const command = tool("bash", { command: "ls" }, { text: "one" });
	openRun(mode.chatContainer, render, "1 command", 43);
	const run = render(43).indexOf("  ◆ Run ls");
	assert.equal(mouse(mode.chatContainer, 43, "click", run, 42), undefined);
	assert.equal(command.expanded, false);
	assert.ok(mouse(mode.chatContainer, 43, "click", run, 41)?.handled);
	assert.equal(command.expanded, true);
});

test("below 60 terminal columns a click on the last content cell of a thinking header, group label, result card or runtime notice, the › cell of the last two, opens it, and a click on the right margin next to it does not", (t) => {
	const { mode, say, tool, card, render } = chat(t);
	densityTerminal(t, 44);
	say([thought(), said("Looking.")], "stop");
	tool("read", { path: "a.ts" });
	tool("grep", { pattern: "TODO" }, { text: "hit" });
	say([said("Next.")], "stop");
	card("pi-workflow-child-result", result("1111"));
	say([said("Then.")], "stop");
	mode.chatContainer.addChild(explorationBudgetNotice());
	for (const [head, pinned] of [
		["+ 1 thought", false],
		["+ 1 read, 1 search", false],
		["◆ Subagent worker 1111", true],
		["◆ Exploration budget", true],
	]) {
		const before = render(43);
		const row = before.findIndex((line) => line.startsWith(head));
		assert.ok(row >= 0, `${head}\n${before.join("\n")}`);
		if (pinned) {
			const cells = Array.from(before[row]);
			assert.deepEqual([cells.length, cells[41]], [42, "›"], head);
		}
		assert.equal(mouse(mode.chatContainer, 43, "click", row, 42), undefined);
		assert.deepEqual(render(43), before, head);
		assert.ok(mouse(mode.chatContainer, 43, "click", row, 41)?.handled, head);
		assert.ok(render(43).length > before.length, head);
	}
});

test("below 60 terminal columns a group label click opens the group and the keyboard cursor toggles a row at its first content cell", (t) => {
	const seen = [];
	ToolExecutionComponent.prototype.handleMouse = (event) => {
		seen.push(event);
		return { handled: true };
	};
	t.after(() => {
		ToolExecutionComponent.prototype.handleMouse = pristineMouse;
	});
	const { mode, tool, render } = chat(t);
	t.after(() => transcriptCursor.leave());
	densityTerminal(t, 44);
	tool("read", { path: "a.ts" });
	tool("grep", { pattern: "TODO" }, { text: "hit" });
	tool("bash", { command: "ls" }, { text: "one" });
	const header = render(43).indexOf("+ 1 read, 1 search, 1 command");
	assert.ok(header >= 0);
	assert.ok(mouse(mode.chatContainer, 43, "click", header, 3)?.handled);
	assert.deepEqual(render(43).slice(header, header + 3), [
		"− 1 read, 1 search, 1 command",
		"  ◆ Read a.ts",
		"  ◆ Search TODO",
	]);
	assert.ok(transcriptCursor.move(-1));
	assert.ok(transcriptCursor.toggle());
	assert.deepEqual(
		seen.map(({ x, width }) => [x, width]),
		[[0, 42]],
	);
});

test("crossing 60 terminal columns keeps the selection on a thinking block that follows a paragraph which reflows", (t) => {
	const { mode, say, render } = chat(t);
	t.after(() => transcriptCursor.leave());
	const terminal = densityTerminal(t, 44);
	say(
		[
			thought("first"),
			said(
				"A paragraph long enough to wrap across several rows at any of these widths, so its height changes with the lane.",
			),
			thought("second"),
		],
		"stop",
	);
	openRun(mode.chatContainer, render, "1 thought", 43);
	openRun(mode.chatContainer, render, "1 thought", 43);
	render(43);
	assert.ok(transcriptCursor.move(-1));
	const second = (lines) => lines.findLastIndex((line) => /Thought/.test(line));
	for (const columns of [44, 60, 44]) {
		terminal.columns = columns;
		const lines = render(43);
		assert.match(lines[second(lines)], /▸ Thought/, `${columns}`);
		assert.equal(lines.filter((line) => line.includes("▸")).length, 1);
	}
});

test("crossing 60 terminal columns in both directions keeps expanded blocks, open groups, the selection, keyboard focus and a manual scroll position", async (t) => {
	const { mode, say, tool, render } = chat(t);
	t.after(() => transcriptCursor.leave());
	const terminal = densityTerminal(t, 44);
	const scroll = new ScrollView(mode.chatContainer, {
		follow: "end",
		primary: true,
	});
	mode.transcriptScrollView = scroll;
	say([thought(), said("Looking.")], "stop");
	for (let i = 0; i < 6; i++)
		say(
			[
				said(
					`Paragraph ${i} keeps going long enough to wrap over several rows, so the transcript height changes when the lane appears or goes away again.`,
				),
			],
			"stop",
		);
	tool("read", { path: "a.ts" });
	tool("grep", { pattern: "TODO" }, { text: "hit" });
	const command = tool("bash", { command: "ls" }, { text: "one" });
	const last = tool("bash", { command: "pwd" }, { text: "/" });
	const { tui, editor, press, resize } = await fullscreen(t, terminal, scroll);
	const container = mode.chatContainer;
	openRun(container, render, "1 thought", 44);
	const thinking = render(44).findIndex((line) => line.includes("◆ Thought"));
	assert.ok(mouse(container, 44, "click", thinking)?.handled);
	const header = render(44).indexOf("+ 1 read, 1 search, 2 commands");
	assert.ok(mouse(container, 44, "click", header)?.handled);
	command.setExpanded(true);
	const frame = async (columns) => {
		await resize(columns);
		const lines = tui.getScreenLines();
		const shown = lines.map((line) => stripVTControlCharacters(line));
		assert.ok(shown.some((line) => line.includes("What should we build")));
		assert.equal(tui.getFocusedComponent(), editor);
		return lines;
	};
	await frame(60);
	assert.ok(transcriptCursor.move(-1));
	scroll.scrollBy(-3);
	const top = scroll.scrollTop;
	assert.ok(top > 0 && !scroll.isFollowingEnd);
	const narrow = await frame(44);
	assert.ok(Math.max(...narrow.map(visibleWidth)) <= 44);
	assert.equal(scroll.scrollTop, top);
	assert.equal(scroll.isFollowingEnd, false);
	press("\r");
	assert.equal(tui.getFocusedComponent(), editor);
	assert.equal(last.expanded, true);
	assert.ok(Math.max(...(await frame(60)).map(visibleWidth)) > 44);
	const wide = render(60).map((line) => line.trimEnd());
	assert.ok(wide.includes("     ┃ ◆ Thought"));
	assert.ok(wide.includes("     ◆ Read a.ts"));
	assert.ok(wide.includes("     ┃ $ ls"));
	assert.equal(scroll.scrollTop, top);
	assert.equal(scroll.isFollowingEnd, false);
	press(" ");
	assert.equal(tui.getFocusedComponent(), editor);
	assert.equal(last.expanded, false);
	assert.deepEqual(await frame(44), narrow);
	assert.equal(command.expanded, true);
	assert.equal(transcriptCursor.active(), true);
});

// The transcript viewport above a focused Chrome editor in Pi's fullscreen
// TUI, whose terminal reads the density terminal's columns. `press` sends a
// key through the terminal input path; `resize` sets the columns, fires the
// terminal's resize and resolves once that frame is written.
async function fullscreen(t, density, scroll) {
	let input;
	let resized;
	let written;
	const frame = () =>
		new Promise((resolve) => {
			written = resolve;
		});
	const terminal = {
		start(onInput, onResize) {
			input = onInput;
			resized = onResize;
		},
		stop() {},
		async drainInput() {},
		write(data) {
			if (data.startsWith("\x1b[?2026h")) written?.();
		},
		get columns() {
			return density.columns;
		},
		rows: 24,
		kittyProtocolActive: false,
		moveBy() {},
		hideCursor() {},
		showCursor() {},
		clearLine() {},
		clearFromCursor() {},
		clearScreen() {},
		setTitle() {},
		setProgress() {},
	};
	const tui = new TuiAltScreen(terminal);
	const editor = createChromeEditor(
		tui,
		{ borderColor: (text) => text, selectList: {} },
		{ matches: () => false },
		{
			theme: () => ({ fg: (_c, x) => x, bold: (x) => x, bg: (_c, x) => x }),
			label: () => "m",
		},
	);
	tui.addChild(scroll);
	tui.addChild(editor);
	tui.setLayoutRoot(new VStack([{ component: scroll, grow: 1 }, editor]));
	tui.setFocus(editor);
	const first = frame();
	tui.start();
	t.after(() => tui.stop());
	await first;
	return {
		tui,
		editor,
		press: (key) => input(key),
		resize(columns) {
			const shown = frame();
			density.columns = columns;
			resized();
			return shown;
		},
	};
}

function scrollStates(scroll, contents) {
	return contents.map((content) => {
		scroll.updateLayout(content, 8, () => {});
		return [scroll.scrollTop, scroll.isFollowingEnd];
	});
}

test("at a fixed 44 or 100 terminal columns, or resized 44 to 59 or 100 to 60, a manual scroll through a shrink and a regrow behaves as in Pi alone", (t) => {
	const { mode, say } = chat(t);
	const terminal = densityTerminal(t, 44);
	for (const [from, columns] of [
		[44, 44],
		[100, 100],
		[44, 59],
		[100, 60],
	]) {
		terminal.columns = from;
		const views = [0, 1].map(() => {
			const scroll = new ScrollView(new Container(), { follow: "end" });
			scroll.updateLayout(33, 8, () => {});
			scroll.scrollTo(20);
			return scroll;
		});
		mode.transcriptScrollView = views[0];
		say([said(`At ${from}.`)], "stop");
		terminal.columns = columns;
		const native = scrollStates(views[1], [22, 33]);
		assert.deepEqual(native, [
			[14, true],
			[25, true],
		]);
		assert.deepEqual(
			scrollStates(views[0], [22, 33]),
			native,
			`${from}→${columns}`,
		);
	}
});

test("crossing 60 terminal columns that lands a manual scroll position exactly at or clamps it to the end of the transcript does not follow the end, and crossing back restores the original row", (t) => {
	const { mode, say } = chat(t);
	const terminal = densityTerminal(t, 44);
	for (const [contentHeight, expectedAt60] of [
		[23, [15, false]],
		[22, [14, false]],
	]) {
		terminal.columns = 44;
		const scroll = new ScrollView(new Container(), { follow: "end" });
		mode.transcriptScrollView = scroll;
		say([said(`Hooked at ${contentHeight}.`)], "stop");
		scroll.updateLayout(33, 8, () => {});
		scroll.scrollTo(15);
		assert.deepEqual([scroll.scrollTop, scroll.isFollowingEnd], [15, false]);
		terminal.columns = 60;
		assert.deepEqual(
			scrollStates(scroll, [contentHeight]),
			[expectedAt60],
			`${contentHeight}`,
		);
		terminal.columns = 44;
		assert.deepEqual(
			scrollStates(scroll, [33]),
			[[15, false]],
			`${contentHeight}`,
		);
	}
});

test("below 60 terminal columns the advisor card takes the row's lane through the row margin, which a click on its last content cell reaches and a click on the margin does not", (t) => {
	const { mode, render } = chat(t);
	densityTerminal(t, 44);
	const card = advisorRow(t, 9_000, "one\n\ntwo\n\nthree");
	mode.chatContainer.addChild(card);
	const lines = render(43);
	const head = lines.findIndex((line) => line.startsWith("◆ Advisor "));
	assert.deepEqual(lines.slice(head), [
		`◆ Advisor · one${" ".repeat(21)}9.0s ›`,
	]);
	const open = card.expanded;
	assert.equal(mouse(mode.chatContainer, 43, "click", head, 42), undefined);
	assert.equal(card.expanded, open);
	assert.ok(mouse(mode.chatContainer, 43, "click", head, 41)?.handled);
	assert.equal(card.expanded, !open);
});

test("a collapsed advisor card between closed work runs keeps one blank line before and after it, and one between consecutive advisor cards, at both widths", (t) => {
	const terminal = densityTerminal(t, 100);
	const { mode, say, tool, render } = chat(t);
	const addAdvisorCard = () =>
		mode.chatContainer.addChild(
			advisorRow(t, 9_000, "Verdict: proceed — Ready."),
		);
	say([thought()]);
	tool("bash", { command: "ls" });
	addAdvisorCard();
	say([thought()]);
	tool("bash", { command: "ls" });
	addAdvisorCard();
	addAdvisorCard();
	for (const [columns, width] of [
		[100, 100],
		[44, 43],
	]) {
		terminal.columns = columns;
		const rows = render(width).map((line) => line.trim().split(/\s{2,}/)[0]);
		const at = rows.indexOf("+ 1 thought, 1 command");
		assert.deepEqual(
			rows.slice(at),
			[
				"+ 1 thought, 1 command",
				"",
				"◆ Advisor · Ready.",
				"",
				"+ 1 thought, 1 command",
				"",
				"◆ Advisor · Ready.",
				"",
				"◆ Advisor · Ready.",
			],
			`${columns}: ${rows.join("\n")}`,
		);
	}
});
