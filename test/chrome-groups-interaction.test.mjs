import test from "node:test";
import assert from "node:assert/strict";
import { ToolExecutionComponent } from "@earendil-works/pi-coding-agent";
import { Markdown } from "@earendil-works/pi-tui";
import { createAdvisor } from "../extensions/advisor.ts";
import { transcriptCursor } from "../extensions/chrome-groups.ts";
import { createChromeEditor } from "../extensions/chrome-editor.ts";
import { compactToolRenderers } from "../extensions/compact-tools.ts";
import { withAgentDirectory } from "./support/agent-directory.mjs";
import { writeAdvisorModel } from "./support/advisor-model.mjs";
import {
	chat,
	mouse,
	openRun,
	said,
	thought,
} from "./support/chrome-groups.mjs";

test("Space on the transcript cursor leaves the closed work run closed", (t) => {
	const { tool, render } = chat(t);
	t.after(() => transcriptCursor.leave());
	tool("read", { path: "main.ts" });
	render();
	assert.ok(transcriptCursor.move(-1));
	const editor = createChromeEditor(
		{ terminal: { rows: 40 }, requestRender() {} },
		{ borderColor: (text) => text, selectList: {} },
		{ matches: () => false },
		{
			theme: () => ({ fg: (_c, x) => x, bold: (x) => x, bg: (_c, x) => x }),
			label: () => "m",
		},
	);
	editor.handleInput(" ");
	transcriptCursor.leave();
	assert.equal(
		render()
			.find((line) => line.includes("1 read"))
			?.trim(),
		"+ 1 read",
	);
});

test("cursor marks a run, opens it, and enters its member", (t) => {
	const { tool, render } = chat(t);
	t.after(() => transcriptCursor.leave());
	const command = tool("bash", { command: "ls" }, { text: "files" });
	render();
	assert.ok(transcriptCursor.move(-1));
	assert.ok(render().some((line) => line.includes("▸ 1 command")));
	assert.ok(transcriptCursor.toggle());
	assert.ok(render().some((line) => line.includes("▸ 1 command")));
	assert.ok(transcriptCursor.move(1));
	assert.ok(render().some((line) => line.includes("▸ Run ls")));
	assert.ok(transcriptCursor.toggle());
	assert.equal(command.expanded, true);
});

test("cursor marking a member preserves plus and minus in its text", (t) => {
	const { mode, tool, render } = chat(t);
	t.after(() => transcriptCursor.leave());
	tool("bash", { command: "echo + −" });
	openRun(mode.chatContainer, render, "1 command");
	render();
	assert.ok(transcriptCursor.move(-1));
	const line = render().find((row) => row.includes("Run echo"));
	assert.match(line, /▸ Run echo \+ −/);
});

test("the blank line above a row and the margin columns reach the row", (t) => {
	const { mode, say, tool, render } = chat(t);
	const container = mode.chatContainer;
	say([thought(), said("Looking.")]);
	const command = tool("bash", { command: "ls" }, { text: "one\ntwo" });
	openRun(container, render, "1 command");
	const rows = render();
	const run = rows.indexOf("     ◆ Run ls");
	assert.ok(mouse(container, 80, "click", run)?.handled);
	assert.equal(command.expanded, true);
	command.setExpanded(false);
	assert.ok(mouse(container, 80, "click", run, 0)?.handled);
	assert.equal(command.expanded, true);
	command.setExpanded(false);
	assert.ok(mouse(container, 80, "click", run, 79)?.handled);
	assert.equal(command.expanded, true);
});

test("an open row collapses from its header only, so its body stays selectable", (t) => {
	const { mode, say, tool, render } = chat(t);
	const container = mode.chatContainer;
	say([thought("first step\n\nsecond step"), said("Looking.")]);
	const command = tool("bash", { command: "ls" }, { text: "one\ntwo" });
	command.setExpanded(true);
	openRun(container, render, "1 command");
	openRun(container, render, "1 thought");
	const rows = render();
	const head = rows.indexOf("     ┃ $ ls");
	assert.equal(mouse(container, 80, "click", head + 2), undefined);
	assert.equal(command.expanded, true);
	assert.ok(mouse(container, 80, "click", head)?.handled);
	assert.equal(command.expanded, false);
	const thinking = render().findIndex((line) => line.includes("◆ Thought"));
	assert.ok(mouse(container, 80, "click", thinking)?.handled);
	const open = render();
	const step = open.findIndex((line) => line.includes("second step"));
	assert.ok(step > thinking);
	assert.equal(mouse(container, 80, "click", step), undefined);
	assert.ok(render().some((line) => line.includes("second step")));
});

test("hovering a clickable row points at it and leaving it restores the glyph", (t) => {
	const { mode, say, tool, render } = chat(t);
	const container = mode.chatContainer;
	say([thought(), said("Looking.")]);
	tool("bash", { command: "ls" }, { text: "one" });
	openRun(container, render, "1 command");
	const run = render().indexOf("     ◆ Run ls");
	assert.ok(mouse(container, 80, "move", run)?.handled);
	assert.equal(render()[run], "     ▸ Run ls");
	assert.equal(mouse(container, 80, "move", run), undefined);
	const text = render().findIndex((line) => line.includes("Looking."));
	assert.ok(mouse(container, 80, "move", text)?.handled);
	assert.equal(render()[run], "     ◆ Run ls");
	assert.equal(mouse(container, 80, "move", text), undefined);
});

const shows = (rows, text) => rows.some((line) => line.trimEnd() === text);

test("the transcript cursor starts at the last clickable row, moves between rows, and toggles the one it selects", (t) => {
	const { mode, say, tool, render } = chat(t);
	t.after(() => transcriptCursor.leave());
	say([thought(), said("Looking.")]);
	const first = tool("bash", { command: "ls" }, { text: "one" });
	say([said("Then.")]);
	tool("bash", { command: "pwd" }, { text: "/" });
	openRun(mode.chatContainer, render, "1 thought");
	openRun(mode.chatContainer, render, "1 command");
	openRun(mode.chatContainer, render, "1 command");
	render();
	assert.equal(transcriptCursor.active(), false);
	assert.ok(transcriptCursor.move(-1));
	assert.equal(transcriptCursor.active(), true);
	assert.ok(shows(render(), "     ▸ Run pwd"));
	assert.ok(transcriptCursor.move(-1));
	assert.ok(transcriptCursor.move(-1));
	const rows = render();
	assert.ok(shows(rows, "     ▸ Run ls"));
	assert.ok(shows(rows, "     ◆ Run pwd"));
	assert.ok(transcriptCursor.toggle());
	assert.equal(first.expanded, true);
	const expanded = mode.chatContainer.render(80);
	const head = expanded.findIndex((line) => line.includes("$ ls"));
	const background = "\u001b[48";
	assert.ok(expanded[head].includes(background));
	assert.ok(!(expanded[head + 1] ?? "").includes(background));
	assert.ok(transcriptCursor.toggle());
	assert.equal(first.expanded, false);
	assert.ok(transcriptCursor.move(-1));
	assert.ok(transcriptCursor.move(-1));
	assert.ok(render().some((line) => line.includes("▸ Thought")));
	transcriptCursor.leave();
	assert.equal(transcriptCursor.active(), false);
	assert.ok(!render().some((line) => line.includes("▸")));
	assert.equal(mode.chatContainer.children.length > 0, true);
});

test("hover and the transcript cursor point at an advisor card's ◆ head as they do at other ◆ rows", (t) => {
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
	const { mode, say, tool, render } = chat(t);
	t.after(() => transcriptCursor.leave());
	const container = mode.chatContainer;
	say([said("Looking.")]);
	tool("bash", { command: "ls" }, { text: "one" });
	say([said("Asking.")]);
	const card = new ToolExecutionComponent(
		"advisor",
		"call-advisor",
		{},
		{ showImages: false },
		compactToolRenderers("advisor", () => advisor),
		{ requestRender() {} },
		"/",
	);
	card.updateResult(
		{
			content: [{ type: "text", text: "Sound." }],
			details: { model: "anthropic/claude-opus-5", thinking: "high" },
			isError: false,
			durationMs: 9_000,
		},
		false,
	);
	container.addChild(card);
	openRun(container, render, "1 command");
	const advisorRow = (rows) =>
		rows.findIndex((line) => /^ {3}[◆▸] Advisor/.test(line));
	const row = advisorRow(render());
	assert.ok(row > 0);
	const head = render()[row];
	assert.match(head, /^ {3}◆ Advisor /);
	const pointed = head.replace("◆", "▸");
	assert.ok(mouse(container, 80, "move", row - 1)?.handled);
	assert.equal(render()[row], pointed);
	const text = render().findIndex((line) => line.includes("Asking."));
	assert.ok(mouse(container, 80, "move", text)?.handled);
	assert.equal(render()[row], head);
	assert.ok(transcriptCursor.move(-1));
	assert.ok(shows(render(), pointed.trimEnd()));
	assert.ok(transcriptCursor.toggle());
	assert.equal(card.expanded, true);
	assert.ok(transcriptCursor.toggle());
	assert.equal(card.expanded, false);
	assert.ok(transcriptCursor.move(-1));
	const rows = render();
	assert.ok(shows(rows, "     ▸ Run ls"));
	assert.equal(rows[advisorRow(rows)], head);
});

test("moving the cursor off screen scrolls the transcript to it, and leaving returns to the end", (t) => {
	const { mode, say, tool, render } = chat(t);
	t.after(() => transcriptCursor.leave());
	say([said("Start.")]);
	tool("bash", { command: "ls" }, { text: "one" });
	openRun(mode.chatContainer, render, "1 command");
	for (let i = 0; i < 30; i++) say([said(`Line ${i}.`)]);
	const total = render().length;
	const calls = [];
	mode.transcriptScrollView = {
		contentHeight: total + 2,
		scrollTop: total + 2 - 10,
		viewportHeight: 10,
		isFollowingEnd: true,
		scrollTo: (top, options) => calls.push(["to", top, options]),
		scrollToEnd: () => calls.push(["end"]),
	};
	assert.ok(transcriptCursor.move(-1));
	const run = render().findIndex((line) => line.trimEnd() === "     ▸ Run ls");
	assert.deepEqual(calls, [["to", 2 + run - 3, { disableFollow: true }]]);
	transcriptCursor.leave();
	assert.deepEqual(calls.at(-1), ["end"]);
});

test("while the cursor is active the editor moves, toggles and leaves it, and other keys reach the input", (t) => {
	const { mode, tool, render } = chat(t);
	t.after(() => transcriptCursor.leave());
	const command = tool("bash", { command: "ls" }, { text: "one" });
	tool("bash", { command: "pwd" }, { text: "/" });
	openRun(mode.chatContainer, render, "2 commands");
	render();
	const input = createChromeEditor(
		{ terminal: { rows: 40 }, requestRender() {} },
		{ borderColor: (text) => text, selectList: {} },
		{ matches: () => false },
		{
			theme: () => ({ fg: (_c, x) => x, bold: (x) => x, bg: (_c, x) => x }),
			label: () => "m",
		},
	);
	input.focused = true;
	input.handleInput("x");
	assert.equal(input.getText(), "x");
	assert.ok(transcriptCursor.move(-1));
	input.handleInput("\x1b[A");
	assert.ok(shows(render(), "     ▸ Run ls"));
	input.handleInput("\r");
	assert.equal(command.expanded, true);
	input.handleInput(" ");
	assert.equal(command.expanded, false);
	input.handleInput("\x1b");
	assert.equal(transcriptCursor.active(), false);
	assert.equal(input.getText(), "x");
	assert.ok(transcriptCursor.move(-1));
	input.handleInput("y");
	assert.equal(transcriptCursor.active(), false);
	assert.equal(input.getText(), "xy");
});

test("a Copy control inside an open thought receives the click, and the rest of the body neither collapses nor captures it", (t) => {
	const render = Markdown.prototype.render;
	const original = Markdown.prototype.handleMouse;
	const pressed = [];
	Markdown.prototype.render = function (width) {
		const lines = render.call(this, width);
		if (this.text?.includes("alpha")) lines[0] = `[Copy]${lines[0].slice(6)}`;
		return lines;
	};
	Markdown.prototype.handleMouse = function (event) {
		if (!this.text?.includes("alpha")) return original?.call(this, event);
		if (event.type === "press" && event.y === 0 && event.x < 6) {
			pressed.push(event);
			return { capture: true, render: false };
		}
		return undefined;
	};
	t.after(() => {
		Markdown.prototype.render = render;
		if (original === undefined) delete Markdown.prototype.handleMouse;
		else Markdown.prototype.handleMouse = original;
	});
	const { mode, say, render: rows } = chat(t);
	const container = mode.chatContainer;
	say([thought("```text\nalpha\nbeta\n```"), said("Done.")]);
	openRun(container, rows, "1 thought");
	assert.ok(
		mouse(
			container,
			80,
			"click",
			rows().findIndex((line) => line.includes("◆ Thought")),
		)?.handled,
	);
	const open = rows();
	const copy = open.findIndex((line) => line.includes("[Copy]"));
	assert.ok(copy > 0);
	const col = open[copy].indexOf("[Copy]");
	assert.equal(mouse(container, 80, "press", copy, col)?.capture, true);
	assert.equal(pressed.length, 1);
	const beta = open.findIndex((line) => line.includes("beta"));
	assert.equal(mouse(container, 80, "click", beta), undefined);
	assert.deepEqual(rows(), open);
});
