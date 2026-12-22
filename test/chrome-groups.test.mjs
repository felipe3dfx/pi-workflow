import test from "node:test";
import assert from "node:assert/strict";
import { stripVTControlCharacters } from "node:util";
import {
	CustomMessageComponent,
	InteractiveMode,
	ToolExecutionComponent,
} from "@earendil-works/pi-coding-agent";
import {
	Container,
	KeybindingsManager,
	setKeybindings,
	Text,
	TUI_KEYBINDINGS,
	visibleWidth,
} from "@earendil-works/pi-tui";
import { toolKind } from "../extensions/chrome-group-render.ts";
import {
	patchChat,
	restoreChat,
	transcriptCursor,
} from "../extensions/chrome-groups.ts";
import { restoreMessages } from "../extensions/chrome-messages.ts";
import {
	at1155,
	chat,
	click,
	openRun,
	plain,
	result,
	said,
	thought,
} from "./support/chrome-groups.mjs";

test("a tool with an existing custom rendering uses its actual active label", (t) => {
	const { mode, render } = chat(t);
	const call = new ToolExecutionComponent(
		"sample_custom",
		"sample",
		{},
		{ showImages: false },
		{
			renderShell: "self",
			renderCall: () =>
				new (class {
					render() {
						return ["◆ Sync project records"];
					}
					invalidate() {}
				})(),
		},
		{ requestRender() {} },
		"/",
	);
	call.markExecutionStarted();
	mode.chatContainer.addChild(call);
	const index = render().findIndex((line) => line.includes("+ 1 tool"));
	if (index >= 0) {
		assert.ok(transcriptCursor.move(-1));
		assert.ok(transcriptCursor.toggle());
		transcriptCursor.leave();
	}
	const rows = render();
	assert.ok(rows.some((line) => line.includes("◆ Sync project records")));
	assert.match(
		rows.find((line) => /[+−▸] .*tool/.test(line)) ?? "",
		/ · \S+ Sync project records$/,
	);
});

test("native compaction, error, and abort breakers keep their rendered bytes", (t) => {
	const { mode, say, tool } = chat(t);
	tool("bash", { command: "echo pre" });
	InteractiveMode.prototype.addMessageToChat.call(mode, {
		role: "compactionSummary",
		summary: "Prior context",
		tokensBefore: 2000,
		timestamp: at1155,
	});
	tool("bash", { command: "echo mid" });
	const err = say([thought("before error")], "error");
	tool("bash", { command: "echo next" });
	const aborted = say([thought("before abort")], "aborted");
	tool("bash", { command: "echo after" });
	const compaction = mode.chatContainer.children.find(
		(child) => child.constructor.name === "CompactionSummaryMessageComponent",
	);
	for (const width of [43, 59, 60, 80, 100]) {
		const raw = mode.chatContainer.render(width);
		for (const [child, marker] of [
			[compaction, /compact/i],
			[err, /Error:/],
			[aborted, /Operation aborted/],
		]) {
			const expected = child
				?.render(width)
				.find((line) => marker.test(stripVTControlCharacters(line)));
			assert.ok(expected, String(marker));
			assert.ok(raw.includes(expected), `${marker} bytes at width ${width}`);
		}
		assert.equal(plain(raw).filter((line) => /^\s*\+ /.test(line)).length, 4);
	}
});

test("a running thought suffix matches the drawn custom label", (t) => {
	const { mode, say, render } = chat(t);
	const assistant = say([thought("details go here")]);
	assistant.hiddenThinkingLabel = "My\tthought";
	assistant.updateContent(
		{
			role: "assistant",
			content: [thought("details go here")],
			stopReason: "toolUse",
			timestamp: at1155,
		},
		true,
	);
	const lines = render(100);
	const summary = lines.findIndex((line) => line.includes("+ 1 thought"));
	const suffix = lines[summary]?.match(/\+ 1 thought · \S+ (.*)/)?.[1];
	if (summary >= 0) assert.ok(click(mode.chatContainer, 100, summary)?.handled);
	const actual = render(100)
		.find((line) => line.includes("◆ My"))
		?.trim();
	assert.ok(actual?.startsWith("◆ My thought"), JSON.stringify(actual));
	assert.equal(suffix, actual.split(" · ")[0].slice(2));
});

test("queued calls do not replace the most recently started call", (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: 0 });
	const { tool, render } = chat(t);
	const first = tool("bash", { command: "echo first" }, { done: false });
	const second = tool("bash", { command: "echo second" }, { done: false });
	const line = () => render().find((row) => row.includes("+ 2 commands"));
	assert.equal(line(), "   + 2 commands");
	second.markExecutionStarted();
	assert.equal(line(), "   + 2 commands · ⠋ Run echo second");
	first.markExecutionStarted();
	assert.equal(line(), "   + 2 commands · ⠋ Run echo first");
	second.markExecutionStarted();
	assert.equal(line(), "   + 2 commands · ⠋ Run echo first");
	first.updateResult({ content: [{ type: "text", text: "done" }] }, false);
	assert.equal(line(), "   + 2 commands · ⠋ Run echo second");
});

test("start order is recorded even when both starts happen between renders", (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: 0 });
	const { tool, render } = chat(t);
	const first = tool("bash", { command: "echo first" }, { done: false });
	const second = tool("bash", { command: "echo second" }, { done: false });
	second.markExecutionStarted();
	first.markExecutionStarted();
	assert.ok(render().includes("   + 2 commands · ⠋ Run echo first"));
});

test("a running thought remains active until a later tool starts and returns when it finishes", (t) => {
	t.mock.timers.enable({ apis: ["Date"], now: 0 });
	const { say, tool, render } = chat(t);
	const message = say([thought("work")]);
	message.updateContent(
		{
			role: "assistant",
			content: [thought("work")],
			stopReason: "toolUse",
			timestamp: at1155,
		},
		true,
	);
	const call = tool("bash", { command: "echo later" }, { done: false });
	const line = () =>
		render().find((row) => row.includes("+ 1 thought, 1 command"));
	assert.equal(line(), "   + 1 thought, 1 command · ⠋ Thinking…");
	call.markExecutionStarted();
	assert.equal(line(), "   + 1 thought, 1 command · ⠋ Run echo later");
	call.updateResult({ content: [{ type: "text", text: "done" }] }, false);
	assert.equal(line(), "   + 1 thought, 1 command · ⠋ Thinking…");
});

test("a single command is a closed work run", (t) => {
	const { tool, render } = chat(t);
	tool("bash", { command: "echo hello" });
	const lines = render();
	assert.ok(lines.includes("   + 1 command"));
	assert.ok(!lines.some((line) => line.includes("Run echo hello")));
});

test("separate runs in one assistant message keep independent open states", (t) => {
	const { mode, say, render } = chat(t);
	say([thought("first"), said("Between."), thought("second")]);
	let lines = render();
	const runs = lines.flatMap((line, index) =>
		line.includes("+ 1 thought") ? [index] : [],
	);
	assert.equal(runs.length, 2);
	assert.ok(click(mode.chatContainer, 80, runs[0])?.handled);
	lines = render();
	assert.ok(lines.some((line) => line.includes("− 1 thought")));
	assert.equal(lines.filter((line) => line.includes("+ 1 thought")).length, 1);
	assert.ok(lines.some((line) => line.includes("◆ Thought")));
});

test("the hint follows the latest visible collapsed thought in the same frame", (t) => {
	setKeybindings(
		new KeybindingsManager({
			...TUI_KEYBINDINGS,
			"app.thinking.toggle": { defaultKeys: "ctrl+t" },
		}),
	);
	t.after(() => setKeybindings(new KeybindingsManager(TUI_KEYBINDINGS)));
	const { mode, say, render } = chat(t);
	say([thought("first"), said("Between."), thought("second")]);
	let lines = render();
	assert.ok(
		click(
			mode.chatContainer,
			80,
			lines.findIndex((line) => line.includes("+ 1 thought")),
		)?.handled,
	);
	lines = render();
	let thoughts = lines.filter((line) => line.includes("◆ Thought"));
	assert.equal(thoughts.length, 1);
	assert.match(thoughts[0], /ctrl\+t to expand/i);
	assert.ok(
		click(
			mode.chatContainer,
			80,
			lines.findIndex((line) => line.includes("+ 1 thought")),
		)?.handled,
	);
	lines = render();
	thoughts = lines.filter((line) => line.includes("◆ Thought"));
	assert.equal(thoughts.length, 2);
	assert.doesNotMatch(thoughts[0], /ctrl\+t to expand/i);
	assert.match(thoughts[1], /ctrl\+t to expand/i);
});
test("running work reports the latest compact label after the failure count", (t) => {
	const { tool, render } = chat(t);
	tool("read", { path: "a.ts" }, { isError: true });
	tool(
		"bash",
		{ command: "echo first" },
		{ done: false },
	).markExecutionStarted();
	tool(
		"bash",
		{ command: "echo second" },
		{ done: false },
	).markExecutionStarted();
	assert.match(
		render().join("\n"),
		/\+ 1 read, 2 commands · 1 failed · [⠋⠙⠹⠸⠼⠴⠦⠧] Run echo second/,
	);
});
test("a running script uses its compact row label", (t) => {
	const { tool, render } = chat(t);
	tool(
		"codemode",
		{ code: "return 42" },
		{ done: false },
	).markExecutionStarted();
	assert.match(
		render().join("\n"),
		/\+ 1 script · [⠋⠙⠹⠸⠼⠴⠦⠧] Run script return 42/,
	);
});

test("consecutive thinking blocks count as one thought", (t) => {
	const { say, render } = chat(t);
	say([thought("first"), thought("second")]);
	assert.ok(render().includes("   + 1 thought"));
});

test("a work run crosses three assistant messages without a breaker", (t) => {
	const { say, render } = chat(t);
	say([thought("one")]);
	say([thought("two")]);
	say([thought("three")]);
	assert.ok(render().includes("   + 3 thoughts"));
	assert.equal(render().filter((line) => line.includes("+ ")).length, 1);
});

test("native Pi expansion actions leave a closed run closed and set member state", (t) => {
	const { mode, say, tool, render } = chat(t);
	say([thought("private thought")]);
	const command = tool("bash", { command: "echo hi" }, { text: "tool output" });
	mode.toolOutputExpanded = false;
	mode.hideThinkingBlock = true;
	mode.loadedResourcesContainer = new Container();
	mode.pendingMessagesContainer = new Container();
	mode.settingsManager = { setHideThinkingBlock() {} };
	mode.ui = { requestRender() {} };
	mode.showStatus = () => {};
	mode.setToolsExpanded = InteractiveMode.prototype.setToolsExpanded;
	mode.updateThinkingBlockVisibility =
		InteractiveMode.prototype.updateThinkingBlockVisibility;
	InteractiveMode.prototype.toggleToolOutputExpansion.call(mode);
	InteractiveMode.prototype.toggleThinkingBlockVisibility.call(mode);
	let lines = render();
	assert.ok(lines.includes("   + 1 thought, 1 command"));
	assert.ok(
		!lines.some(
			(line) =>
				line.includes("private thought") || line.includes("tool output"),
		),
	);
	assert.equal(command.expanded, true);
	openRun(mode.chatContainer, render, "1 thought, 1 command");
	lines = render();
	assert.ok(lines.some((line) => line.includes("private thought")));
	assert.ok(lines.some((line) => line.includes("tool output")));
});

test("a running thought uses its custom hidden label", (t) => {
	const { say, render } = chat(t);
	const message = say([thought("working")]);
	message.hiddenThinkingLabel = "Pondering";
	message.updateContent(
		{
			role: "assistant",
			content: [thought("working")],
			stopReason: "toolUse",
			timestamp: at1155,
		},
		true,
	);
	assert.match(render().join("\n"), /\+ 1 thought · [⠋⠙⠹⠸⠼⠴⠦⠧] Pondering/);
});

test("advisor between tools breaks the work run without changing toolKind", (t) => {
	const { tool, render } = chat(t);
	tool("read", { path: "a.ts" });
	tool("advisor", {});
	tool("bash", { command: "echo hi" });
	assert.equal(toolKind("advisor", {}), "tool");
	const lines = render();
	assert.ok(lines.includes("   + 1 read"));
	assert.ok(lines.some((line) => line.includes("Advisor")));
	assert.ok(lines.includes("   + 1 command"));
});
test("opening a run does not clip an expanded member's output", (t) => {
	const { mode, tool, render } = chat(t);
	const command = tool(
		"bash",
		{ command: "echo long" },
		{ text: "0123456789012345678901234567890123456789" },
	);
	command.setExpanded(true);
	openRun(mode.chatContainer, render, "1 command", 44);
	assert.ok(
		render(44)
			.join("")
			.replace(/\D/g, "")
			.includes("0123456789012345678901234567890123456789"),
	);
});

test("Pi tool names map onto Grok's verb buckets", () => {
	assert.equal(toolKind("read", { path: "a.ts" }), "file");
	assert.equal(
		toolKind("read", { path: "/x/skills/review/SKILL.md" }),
		"skill",
	);
	assert.equal(toolKind("grep", {}), "search");
	assert.equal(toolKind("find", {}), "search");
	assert.equal(toolKind("ls", {}), "dir");
	assert.equal(toolKind("tool_search", {}), "mcpSearch");
	assert.equal(toolKind("spawn_child", {}), "subagent");
	assert.equal(toolKind("bash", {}), "command");
	assert.equal(toolKind("edit", {}), "edit");
	assert.equal(toolKind("write", {}), "edit");
	assert.equal(toolKind("mcp__engram__mem_search", {}), "mcp");
	assert.equal(toolKind("ask_user_choice", {}), "question");
	assert.equal(toolKind("codemode", {}), "script");
	assert.equal(toolKind("codegraph", {}), "tool");
});

test("text breaks work runs while tools and thoughts count in order", (t) => {
	const { say, tool, render } = chat(t);
	say([thought(), said("Taking a look.")]);
	tool("read", { path: "/x/skills/review/SKILL.md" });
	tool("tool_search", { query: "engram" });
	tool("mcp__engram__mem_context", { project: "p" });
	tool("bash", { command: "gh pr view 904" });
	say([thought()]);
	tool("read", { path: "a.ts" });
	tool("grep", { pattern: "TODO" }, { isError: true });
	say([said("Ready.")], "stop");
	const lines = render(160);
	assert.ok(lines.includes("   + 1 thought"));
	assert.ok(lines.some((line) => line.includes("Taking a look.")));
	assert.ok(
		lines.some((line) =>
			line.includes(
				"+ 1 skill, 1 tool search, 1 MCP call, 1 command, 1 thought, 1 read, 1 search · 1 failed",
			),
		),
	);
	assert.ok(lines.some((line) => line.includes("Ready.")));
});

test("a Breaker keeps the prompt marker carried from the Work run before it, also after a streamed delta", (t) => {
	const marker = "\u001b]133;A\u0007";
	const { mode, say, tool } = chat(t);
	const first = say([thought(), said("Taking a look.")]);
	tool("read", { path: "a.ts" });
	say([thought()]);
	say([said("Ready.")], "stop");
	const breaker = () => {
		const lines = mode.chatContainer.render(160);
		return lines[lines.findIndex((line) => line.includes("Ready.")) - 1];
	};
	assert.equal(breaker(), marker + marker);
	first.updateContent(
		{
			role: "assistant",
			content: [thought(), said("Taking a look.\n\nA streamed line.")],
			stopReason: "toolUse",
			timestamp: at1155,
		},
		true,
	);
	assert.equal(breaker(), marker + marker);
});

test("a work run ending the transcript keeps the prompt marker its last message carries", (t) => {
	const { mode, say, tool } = chat(t);
	say([thought(), said("Taking a look.")]);
	tool("read", { path: "a.ts" });
	say([thought()]);
	assert.ok(
		mode.chatContainer.render(160).at(-1).endsWith("\u001b]133;A\u0007"),
	);
});

test("a running member appears in the suffix until it finishes", (t) => {
	const { tool, render } = chat(t);
	tool("read", { path: "a.ts" });
	const second = tool("read", { path: "b.ts" }, { done: false });
	second.markExecutionStarted();
	assert.match(render().join("\n"), /\+ 2 reads · [⠋⠙⠹⠸⠼⠴⠦⠧] Read b.ts/);
	second.updateResult({ content: [{ type: "text", text: "ok" }] }, false);
	assert.ok(render().includes("   + 2 reads"));
});

test("noun counts remain stable while a different kind runs", (t) => {
	const { tool, render } = chat(t);
	tool("read", { path: "a.ts" });
	const search = tool("grep", { pattern: "TODO" }, { done: false });
	search.markExecutionStarted();
	assert.match(
		render().join("\n"),
		/\+ 1 read, 1 search · [⠋⠙⠹⠸⠼⠴⠦⠧] Search TODO/,
	);
	search.updateResult({ content: [{ type: "text", text: "ok" }] }, false);
	assert.ok(render().includes("   + 1 read, 1 search"));
});

test("a long run folds every member without a visible-row threshold", (t) => {
	const { say, tool, render } = chat(t);
	say([thought()]);
	for (let i = 0; i < 12; i++) tool("bash", { command: `echo ${i}` });
	const lines = render();
	assert.ok(lines.includes("   + 1 thought, 12 commands"));
	assert.equal(lines.filter((line) => line.includes("◆ Run")).length, 0);
	assert.ok(!lines.some((line) => line.includes("◆ Thought")));
});

test("native tool expansion leaves the work run closed", (t) => {
	const { mode, tool, render } = chat(t);
	tool("read", { path: "a.ts" }, { text: "alpha" });
	tool("read", { path: "b.ts" }, { text: "beta" });
	for (const child of mode.chatContainer.children)
		if (child instanceof ToolExecutionComponent) child.setExpanded(true);
	const lines = render();
	assert.ok(lines.includes("   + 2 reads"));
	assert.ok(
		!lines.some((line) => line.includes("alpha") || line.includes("beta")),
	);
	assert.ok(
		click(mode.chatContainer, 80, lines.indexOf("   + 2 reads"))?.handled,
	);
	assert.ok(render().some((line) => line.includes("alpha")));
	assert.ok(render().some((line) => line.includes("beta")));
});

test("the mouse layout matches the folded lines, a header click opens the group and a member click reaches its tool", (t) => {
	const { mode, tool, render } = chat(t);
	const container = mode.chatContainer;
	tool("read", { path: "a.ts" });
	const member = tool("grep", { pattern: "TODO" }, { text: "hit" });
	const command = tool("bash", { command: "ls" }, { text: "files" });
	for (let width = 10; width <= 160; width++) {
		const lines = container.render(width);
		const heights = container.childLines.entries.reduce(
			(sum, entry) => sum + entry.childLines.height,
			0,
		);
		assert.equal(heights, lines.length, `width ${width}`);
		for (const line of lines)
			assert.ok(visibleWidth(line) <= width, `width ${width}: ${line}`);
	}
	const closed = render();
	const header = closed.indexOf("   + 1 read, 1 search, 1 command");
	assert.ok(header >= 0);
	assert.equal(command.expanded, false);
	assert.ok(click(container, 80, header)?.handled);
	const open = render();
	assert.deepEqual(open.slice(header, header + 4), [
		"   − 1 read, 1 search, 1 command",
		"     ◆ Read a.ts",
		"     ◆ Search TODO",
		"     ◆ Run ls",
	]);
	assert.ok(click(container, 80, header + 2)?.handled);
	assert.equal(member.expanded, true);
	member.setExpanded(false);
	assert.ok(click(container, 80, header)?.handled);
	assert.deepEqual(render(), closed);
});

test("the fold survives a rebuild and restore puts Pi's container render back", (t) => {
	const { mode, tool, render } = chat(t);
	tool("read", { path: "a.ts" });
	assert.ok(render().includes("   + 1 read"));
	mode.chatContainer.clear();
	tool("ls", { path: "src" });
	assert.ok(render().includes("   + 1 list"));
	restoreMessages();
	assert.deepEqual(
		Reflect.ownKeys(mode.chatContainer),
		Reflect.ownKeys(new Container()),
	);
	assert.ok(render().some((line) => line.includes("List src")));
});

test("a transcript whose grouping fails shows Pi's own rows", (t) => {
	const container = new Container();
	container.addChild(new Text("A note.", 0, 0));
	t.after(restoreChat);
	patchChat(container, () => {
		throw new Error("no margin");
	});
	assert.deepEqual(plain(container.render(80)), ["A note."]);
	assert.deepEqual(plain(container.render(80)), ["A note."]);
});

test("expanding the first member of an opened group keeps its siblings open and still counts it", (t) => {
	const { mode, tool, render } = chat(t);
	const container = mode.chatContainer;
	const first = tool("read", { path: "a.ts" }, { text: "alpha" });
	tool("read", { path: "b.ts" });
	tool("read", { path: "c.ts" });
	const header = render().indexOf("   + 3 reads");
	assert.ok(click(container, 80, header)?.handled);
	assert.ok(click(container, 80, header + 1)?.handled);
	assert.equal(first.expanded, true);
	const lines = render();
	assert.equal(lines[header], "   − 3 reads");
	assert.ok(lines.some((line) => line.includes("alpha")));
	assert.ok(lines.includes("     ◆ Read b.ts"));
	assert.ok(lines.includes("     ◆ Read c.ts"));
	first.setExpanded(false);
	assert.ok(click(container, 80, header)?.handled);
	first.setExpanded(true);
	const closed = render();
	assert.equal(closed[header], "   + 3 reads");
	assert.ok(!closed.some((line) => line.includes("alpha")));
	assert.ok(!closed.includes("     ◆ Read b.ts"));
});

test("a leading thought that stops running keeps its opened group open", (t) => {
	const { mode, say, tool, render } = chat(t);
	const container = mode.chatContainer;
	const message = say([thought()]);
	message.updateContent(
		{
			role: "assistant",
			content: [thought()],
			stopReason: "toolUse",
			timestamp: at1155,
		},
		true,
	);
	tool("read", { path: "a.ts" });
	tool("read", { path: "b.ts" });
	const header = render().findIndex((line) =>
		/\+ 1 thought, 2 reads · [⠋⠙⠹⠸⠼⠴⠦⠧] Thinking…/.test(line),
	);
	assert.ok(header >= 0);
	assert.ok(click(container, 80, header)?.handled);
	message.updateContent(
		{
			role: "assistant",
			content: [thought()],
			stopReason: "toolUse",
			timestamp: at1155,
		},
		false,
	);
	const lines = render();
	assert.ok(lines.includes("     ◆ Read a.ts"));
	assert.ok(lines.includes("     ◆ Read b.ts"));
});

test("a reloaded module instance folds the thoughts and keeps the groups the previous instance opened", async (t) => {
	const { mode, say, tool, render } = chat(t);
	say([thought()]);
	tool("read", { path: "a.ts" });
	tool("read", { path: "b.ts" });
	const header = render().indexOf("   + 1 thought, 2 reads");
	assert.ok(click(mode.chatContainer, 80, header)?.handled);
	const reloaded = await import("../extensions/chrome-groups.ts?reload");
	reloaded.patchChat(mode.chatContainer, (width) => ({
		left: 3,
		right: 3,
		width: width - 6,
		mouse: () => true,
	}));
	t.after(reloaded.restoreChat);
	const lines = render();
	assert.equal(lines[header], "   − 1 thought, 2 reads");
	assert.ok(lines.includes("     ◆ Read a.ts"));
	assert.ok(click(mode.chatContainer, 80, header)?.handled);
	const closed = render();
	assert.ok(!closed.some((line) => line.includes("◆ Thought")));
	assert.ok(!closed.includes("   ◆ Read a.ts"));
});

test("consecutive subagent result cards and questions remain separate breakers", (t) => {
	const { mode, say, card, render } = chat(t);
	const container = mode.chatContainer;
	card("pi-workflow-child-result", result("1111"));
	say([said("On it.")], "stop");
	card("pi-workflow-child-result", result("2222"));
	card("pi-workflow-child-result", result("3333", "failed", "no activity"));
	card("pi-workflow-child-result", result("4444"));
	card("pi-workflow-child-question", {
		...result("5555", "waiting", "Go on?"),
		question: 2,
	});
	const closed = render();
	assert.ok(closed.includes("   ◆ Subagent worker 1111  1m 02s"));
	for (const expected of [
		"   ◆ Subagent worker 2222  1m 02s",
		"   ◆ Subagent worker 3333 failed  1m 02s",
		"     no activity",
		"   ◆ Subagent worker 4444  1m 02s",
		"   ◆ Subagent worker 5555 asks · question 2",
	])
		assert.ok(closed.includes(expected), expected);
	assert.ok(!closed.some((line) => line.includes("◈")));
	for (let width = 10; width <= 160; width++) {
		const lines = container.render(width);
		const heights = container.childLines.entries.reduce(
			(sum, entry) => sum + entry.childLines.height,
			0,
		);
		assert.equal(heights, lines.length, `width ${width}`);
		for (const line of lines)
			assert.ok(visibleWidth(line) <= width, `width ${width}: ${line}`);
	}
	for (const child of container.children)
		if (child instanceof CustomMessageComponent) child.setExpanded(true);
	const expanded = render();
	assert.ok(!expanded.some((line) => line.includes("◈")));
	assert.ok(expanded.some((line) => line.includes("worker 2222")));
});
