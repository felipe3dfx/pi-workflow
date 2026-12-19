import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { stripVTControlCharacters } from "node:util";

import {
	createBashToolDefinition,
	createEditToolDefinition,
	createFindToolDefinition,
	createGrepToolDefinition,
	createLsToolDefinition,
	createReadToolDefinition,
	createCodemodeExtension,
	createWriteToolDefinition,
	initTheme,
	ToolExecutionComponent,
} from "@earendil-works/pi-coding-agent";
import { visibleWidth } from "@earendil-works/pi-tui";
import { createToolHtmlRenderer } from "../node_modules/@earendil-works/pi-coding-agent/dist/core/export-html/tool-renderer.js";
import { loadThemeFromPath } from "../node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/theme/theme.js";

import {
	compactToolRenderers,
	syncCompactTools,
} from "../extensions/compact-tools.ts";
import * as compactTools from "../extensions/compact-tools.ts";
import { readSelection } from "../extensions/configure.ts";
import { replaceSelection } from "../extensions/shell.ts";
import piWorkflowExtension from "../extensions/pi-workflow.ts";
import { densityTerminal } from "./support/density-terminal.mjs";

const builtIns = {
	read: createReadToolDefinition,
	bash: createBashToolDefinition,
	grep: createGrepToolDefinition,
	find: createFindToolDefinition,
	ls: createLsToolDefinition,
	edit: createEditToolDefinition,
	write: createWriteToolDefinition,
};

const theme = {
	fg: (_color, text) => text,
	bg: (_color, text) => text,
	bold: (text) => text,
	italic: (text) => text,
};

function sessionContext(cwd) {
	return { cwd, isProjectTrusted: () => false };
}

const agentDirectory = mkdtempSync(join(tmpdir(), "pi-workflow-agent-"));
test.after(() => rmSync(agentDirectory, { recursive: true, force: true }));

function loadTools(resolvers = []) {
	const tools = new Map();
	const pi = {
		on() {},
		registerCommand() {},
		registerShortcut() {},
		registerMessageRenderer() {},
		registerToolRenderer: (resolver) => resolvers.push(resolver),
		registerProvider() {},
		registerTool: (tool) => tools.set(tool.name, tool),
		getSettings: () => ({}),
		exec: async () => ({ code: 0, stdout: "", stderr: "" }),
	};
	const preview = readSelection(undefined, []);
	if (preview.status === "ready") replaceSelection(preview.selection);
	piWorkflowExtension(pi, { agentDirectory });
	syncCompactTools(pi, sessionContext(process.cwd()));
	return tools;
}

async function withWorkspace(run) {
	const dir = await mkdtemp(join(tmpdir(), "pi-workflow-tools-"));
	try {
		return await run(dir);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
}

function executionContext(cwd) {
	return {
		cwd,
		isProjectTrusted: () => false,
		sessionManager: {
			getSessionId: () => "session-1",
			getSessionFile: () => undefined,
		},
	};
}

function renderContext(args, expanded, cwd) {
	return {
		args,
		state: {},
		lastComponent: undefined,
		invalidate() {},
		toolCallId: "call-1",
		cwd,
		executionStarted: true,
		argsComplete: true,
		isPartial: false,
		expanded,
		showImages: false,
		isError: false,
	};
}

function loadCodemode() {
	let codemode;
	createCodemodeExtension()({
		registerTool: (tool) => {
			codemode = tool;
		},
		appendEntry() {},
		on() {},
		getSettings: () => ({}),
		getAllTools: () => [],
	});
	return codemode;
}

function lines(component, width = 60) {
	return component
		.render(width)
		.map((line) => stripVTControlCharacters(line).trimEnd());
}

test("active labels match full compact rows before width truncation", () => {
	initTheme("dark", false);
	const tools = loadTools();
	const cases = [
		["bash", { command: `npm ${"x".repeat(100)}\nignored` }, tools.get("bash")],
		[
			"mcp__engram__mem_search",
			{ query: "ignored" },
			compactToolRenderers("mcp__engram__mem_search", () => undefined),
		],
		[
			"codemode",
			{ code: "// @options: {}\nreturn 123;" },
			compactToolRenderers("codemode", () => loadCodemode()),
		],
	];
	for (const [name, args, tool] of cases) {
		const row = lines(
			tool.renderCall(args, theme, renderContext(args, false, "/")),
			300,
		)[0];
		assert.equal(compactTools.compactToolLabel(name, args), row.slice(2), name);
	}
});

test("the seven tools keep the built-in contract the model sees", () => {
	const tools = loadTools();
	for (const [name, create] of Object.entries(builtIns)) {
		const builtIn = create(process.cwd());
		const tool = tools.get(name);
		assert.ok(tool, `${name} is registered`);
		assert.equal(tool.description, builtIn.description);
		assert.deepEqual(tool.parameters, builtIn.parameters);
		assert.equal(tool.promptSnippet, builtIn.promptSnippet);
		assert.deepEqual(tool.promptGuidelines, builtIn.promptGuidelines);
		assert.equal(tool.prepareArguments, builtIn.prepareArguments);
	}
});

test("read, write, edit, ls, and bash produce the built-in effect and result", async (t) => {
	t.mock.method(performance, "now", () => 0);
	const tools = loadTools();
	await withWorkspace(async (cwd) => {
		const ctx = executionContext(cwd);
		const run = (tool, params) =>
			tool.execute("call-1", params, undefined, undefined, ctx);
		const cases = [
			["write", { path: "note.txt", content: "alpha\nbeta\n" }],
			["read", { path: "note.txt", offset: 2 }],
			[
				"edit",
				{ path: "note.txt", edits: [{ oldText: "beta", newText: "gamma" }] },
			],
			["ls", {}],
			["bash", { command: "printf done" }],
		];
		for (const [name, params] of cases) {
			await writeFile(join(cwd, "note.txt"), "alpha\nbeta\n");
			const expected = await run(builtIns[name](cwd), params);
			const expectedFile = await readFile(join(cwd, "note.txt"), "utf8");
			await writeFile(join(cwd, "note.txt"), "alpha\nbeta\n");
			const actual = await run(tools.get(name), params);
			assert.deepEqual(actual, expected, `${name} result`);
			assert.equal(
				await readFile(join(cwd, "note.txt"), "utf8"),
				expectedFile,
				`${name} effect`,
			);
		}
	});
});

test("a closed tool is one short line and hides its body", () => {
	initTheme("dark", false);
	const tools = loadTools();
	const titles = {
		read: [{ path: "src/app.ts" }, "◆ Read src/app.ts"],
		bash: [{ command: "npm test\nnpm run lint" }, "◆ Run npm test"],
		grep: [{ pattern: "TODO", path: "src" }, "◆ Search TODO"],
		find: [{ pattern: "*.ts" }, "◆ Find *.ts"],
		ls: [{}, "◆ List"],
		edit: [{ path: "a.ts", edits: [] }, "◆ Edit a.ts"],
		write: [{ path: "b.ts", content: "x\ny\nz" }, "◆ Write b.ts"],
	};
	const result = {
		content: [{ type: "text", text: "one\ntwo" }],
		details: undefined,
	};
	for (const [name, [args, title]] of Object.entries(titles)) {
		const tool = tools.get(name);
		const context = renderContext(args, false, process.cwd());
		assert.deepEqual(
			lines(tool.renderCall(args, theme, context)),
			[title],
			name,
		);
		assert.deepEqual(
			lines(
				tool.renderResult(
					result,
					{ expanded: false, isPartial: false },
					theme,
					context,
				),
			),
			[],
			name,
		);
	}
	const narrow = tools
		.get("bash")
		.renderCall(
			{ command: "x".repeat(80) },
			theme,
			renderContext({}, false, "/"),
		);
	assert.equal(narrow.render(20).length, 1);
	assert.ok(stripVTControlCharacters(narrow.render(20)[0]).length <= 20);
});

test("an open tool shows exactly what Pi draws for the call and result, inside a thick left bar", () => {
	initTheme("dark", false);
	const tools = loadTools();
	const width = 24;
	const cases = {
		read: { path: "package.json", offset: 2 },
		bash: { command: "printf done\necho more" },
		grep: { pattern: "TODO", path: "src" },
		find: { pattern: "*.ts" },
		ls: { path: "extensions" },
		edit: { path: "a.ts", edits: [{ oldText: "a", newText: "b" }] },
		write: { path: "b.txt", content: "first line\nsecond line" },
	};
	const result = {
		content: [{ type: "text", text: "one\ntwo" }],
		details: undefined,
	};
	const options = { expanded: true, isPartial: false };
	for (const [name, args] of Object.entries(cases)) {
		const builtIn = builtIns[name](process.cwd());
		const piContext = renderContext(args, true, process.cwd());
		const expected = [
			...builtIn.renderCall(args, theme, piContext).render(width - 2),
			...builtIn
				.renderResult(result, options, theme, piContext)
				.render(width - 2),
		].map((line) => `┃ ${line}`);
		const snapshot = structuredClone(result);

		const tool = tools.get(name);
		const context = renderContext(args, true, process.cwd());
		const actual = [
			...tool.renderCall(args, theme, context).render(width),
			...tool.renderResult(result, options, theme, context).render(width),
		];

		assert.deepEqual(actual, expected, name);
		assert.ok(
			actual.every((line) => !line.includes("◆")),
			name,
		);
		assert.deepEqual(result, snapshot, name);
	}
});

test("a closed tool colors only its glyph by status: error, running dim, done toolTitle", () => {
	const tool = loadTools().get("bash");
	const tagged = {
		...theme,
		fg: (color, text) => `<${color}>${text}</${color}>`,
	};
	const context = {
		...renderContext({ command: "false" }, false, "/"),
		isError: true,
	};
	const row = (status) =>
		tool
			.renderCall({ command: "false" }, tagged, { ...context, ...status })
			.render(80)[0]
			.trimEnd();
	const rest = "<muted>Run</muted> <dim>false</dim>";
	assert.equal(row({}), `<error>◆</error> ${rest}`);
	assert.equal(
		row({ isError: false, isPartial: true }),
		`<dim>◆</dim> ${rest}`,
	);
	assert.equal(row({ isError: false }), `<toolTitle>◆</toolTitle> ${rest}`);
});

test("below 60 terminal columns a closed tool keeps ◆ in every state and takes its colour from the shared scale, and 60 columns or more keeps today's colours", (t) => {
	initTheme("dark", false);
	const tool = loadTools().get("bash");
	const tagged = {
		...theme,
		fg: (color, text) => `<${color}>${text}</${color}>`,
	};
	const context = renderContext({ command: "false" }, false, "/");
	const glyphs = () =>
		[
			{ isError: true },
			{ isError: false, isPartial: true },
			{ isError: false },
		].map(
			(status) =>
				tool
					.renderCall({ command: "false" }, tagged, { ...context, ...status })
					.render(80)[0]
					.split(" ")[0],
		);
	const narrow = [
		"<error>◆</error>",
		"<accent>◆</accent>",
		"<success>◆</success>",
	];
	const wide = ["<error>◆</error>", "<dim>◆</dim>", "<toolTitle>◆</toolTitle>"];
	const terminal = densityTerminal(t, 44);
	assert.deepEqual(glyphs(), narrow);
	terminal.columns = 60;
	assert.deepEqual(glyphs(), wide);
	terminal.columns = 59;
	assert.deepEqual(glyphs(), narrow);
	terminal.columns = 100;
	assert.deepEqual(glyphs(), wide);
});

const tones = ["error", "success", "toolTitle", "accent", "dim", "muted"];

// The tone painting the first ◆ of a Pi tool row, read from the active theme.
function markTone(rows) {
	const palette = globalThis[themeKey];
	const row = rows.find((line) => line.includes("◆"));
	return tones.find((tone) => row.includes(`${palette.getFgAnsi(tone)}◆`));
}

function mountedRow(name, args, definition) {
	return new ToolExecutionComponent(
		name,
		"call-1",
		args,
		{ showImages: false },
		definition,
		{ requestRender() {} },
		"/",
	);
}

test("a mounted built-in or MCP tool row repaints its ◆ for the density of each render after a resize, closed and open", (t) => {
	initTheme("dark", false);
	const bash = loadTools().get("bash");
	const mcpName = "mcp__engram__mem_search";
	const mcp = {
		name: mcpName,
		...compactToolRenderers(mcpName, () => ({ renderCall() {} })),
	};
	// Open, a built-in row shows Pi's own call, which carries no ◆.
	const rows = (expanded) => [
		...(expanded ? [] : [mountedRow("bash", { command: "true" }, bash)]),
		mountedRow(mcpName, { query: "x" }, mcp),
	];
	const done = { content: [{ type: "text", text: "ok" }] };
	const terminal = densityTerminal(t, 44);
	const tonesAcross = (expanded, widths) => {
		terminal.columns = widths[0];
		const mounted = rows(expanded);
		for (const row of mounted) {
			row.markExecutionStarted();
			row.updateResult(done, false);
			row.setExpanded(expanded);
		}
		return widths.map((columns) => {
			terminal.columns = columns;
			return mounted.map((row) => markTone(row.render(columns)));
		});
	};
	for (const expanded of [false, true]) {
		const count = expanded ? 1 : 2;
		const narrow = Array(count).fill("success");
		const wide = Array(count).fill("toolTitle");
		assert.deepEqual(
			tonesAcross(expanded, [44, 60, 59, 100]),
			[narrow, wide, narrow, wide],
			`expanded: ${expanded}`,
		);
		assert.deepEqual(
			tonesAcross(expanded, [100, 44]),
			[wide, narrow],
			`expanded: ${expanded}`,
		);
	}
});

test("below 60 columns a streamed tool call keeps a muted ◆ until execution starts, then the running tone, and 60 columns or more keeps today's colours", (t) => {
	initTheme("dark", false);
	const bash = loadTools().get("bash");
	const terminal = densityTerminal(t, 44);
	const stages = (columns) => {
		terminal.columns = columns;
		const row = mountedRow("bash", { command: "true" }, bash);
		const seen = [markTone(row.render(columns))];
		row.markExecutionStarted();
		seen.push(markTone(row.render(columns)));
		row.updateResult({ content: [{ type: "text", text: "ok" }] }, false);
		seen.push(markTone(row.render(columns)));
		return seen;
	};
	assert.deepEqual(stages(44), ["muted", "accent", "success"]);
	assert.deepEqual(stages(59), ["muted", "accent", "success"]);
	assert.deepEqual(stages(60), ["dim", "dim", "toolTitle"]);
	terminal.columns = 44;
	const failed = mountedRow("bash", { command: "false" }, bash);
	failed.updateResult(
		{ content: [{ type: "text", text: "exit 1" }], isError: true },
		false,
	);
	assert.equal(markTone(failed.render(44)), "error");
});

const themeKey = Symbol.for("@earendil-works/pi-coding-agent:theme");

function withWorkflowTheme(t, mode = "truecolor") {
	const previous = globalThis[themeKey];
	const workflow = loadThemeFromPath(
		new URL("../themes/pi-workflow.json", import.meta.url).pathname,
		mode,
	);
	globalThis[themeKey] = workflow;
	t.after(() => {
		globalThis[themeKey] = previous;
	});
	return workflow;
}

test("a closed tool paints a file path orange and a running glyph cyan from the theme vars", (t) => {
	const workflow = withWorkflowTheme(t);
	const tools = loadTools();
	const orange = "\x1b[38;2;255;158;100m";
	const cyan = "\x1b[38;2;125;207;255m";
	const row = (name, args, status = {}) =>
		tools
			.get(name)
			.renderCall(args, workflow, {
				...renderContext(args, false, "/"),
				...status,
			})
			.render(80)[0];
	for (const name of ["read", "ls", "edit", "write"])
		assert.ok(row(name, { path: "a.ts" }).includes(`${orange}a.ts`), name);
	for (const [name, args] of [
		["bash", { command: "npm test" }],
		["grep", { pattern: "TODO" }],
		["find", { pattern: "*.ts" }],
	])
		assert.ok(!row(name, args).includes(orange), name);
	assert.ok(
		row("bash", { command: "x" }, { isPartial: true }).startsWith(`${cyan}◆`),
	);
	assert.ok(!row("bash", { command: "x" }).includes(cyan));
});

test("an open edit bands added and removed diff lines across the width and leaves Pi's cached lines untouched", (t) => {
	const workflow = withWorkflowTheme(t);
	const tool = loadTools().get("edit");
	const args = { path: "a.ts", edits: [] };
	const context = renderContext(args, true, process.cwd());
	const view = tool.renderResult(
		{
			content: [{ type: "text", text: "ok" }],
			details: { diff: "-1 old line\n+1 new line\n 2 same" },
		},
		{ expanded: true, isPartial: false },
		workflow,
		context,
	);
	const width = 40;
	const shown = view.render(width);
	const removed = shown.find((line) => line.includes("-1 old"));
	const added = shown.find((line) => line.includes("+1 new"));
	const same = shown.find((line) => line.includes("2 same"));
	assert.ok(removed.includes("\x1b[48;2;66;14;20m"), removed);
	assert.ok(added.includes("\x1b[48;2;6;56;6m"), added);
	for (const line of [removed, added]) {
		assert.ok(line.endsWith("\x1b[49m"), line);
		assert.ok(stripVTControlCharacters(line).startsWith("┃ "), line);
		assert.equal(visibleWidth(line), width);
	}
	assert.ok(!same.includes("\x1b[48;"), same);
	assert.ok(
		view.own.render(width - 2).every((line) => !line.includes("\x1b[48;")),
	);
});

test("an open edit bands every row of a wrapped diff line and stops at the next context line", (t) => {
	const workflow = withWorkflowTheme(t);
	const view = loadTools()
		.get("edit")
		.renderResult(
			{
				content: [{ type: "text", text: "ok" }],
				details: { diff: `-1 ${"old ".repeat(12)}\n 2 ${"same ".repeat(12)}` },
			},
			{ expanded: true, isPartial: false },
			workflow,
			renderContext({ path: "a.ts", edits: [] }, true, process.cwd()),
		);
	const shown = view.render(30);
	const removed = shown.filter((line) => line.includes("old"));
	const same = shown.filter((line) => line.includes("same"));
	assert.ok(removed.length > 1, shown.join("\n"));
	assert.ok(same.length > 1, shown.join("\n"));
	for (const line of removed)
		assert.ok(line.includes("\x1b[48;2;66;14;20m"), line);
	for (const line of same) assert.ok(!line.includes("\x1b[48;"), line);
});

test("an open edit keeps the band on a wrapped row that opens inside an inverse word", (t) => {
	const workflow = withWorkflowTheme(t);
	workflow.inverse = (text) => `\x1b[7m${text}\x1b[27m`;
	const view = loadTools()
		.get("edit")
		.renderResult(
			{
				content: [{ type: "text", text: "ok" }],
				details: {
					diff: `-1 aaaa ${"x".repeat(40)} tail\n+1 aaaa ${"y".repeat(40)} tail\n 2 same`,
				},
			},
			{ expanded: true, isPartial: false },
			workflow,
			renderContext({ path: "a.ts", edits: [] }, true, process.cwd()),
		);
	const shown = view.render(30);
	const removed = shown.filter((line) => /x|-1/.test(line));
	assert.ok(
		removed.some((line) => line.includes("\x1b[7;")),
		shown.join("\n"),
	);
	for (const line of removed)
		assert.ok(line.includes("\x1b[48;2;66;14;20m"), JSON.stringify(line));
	for (const line of shown.filter((line) => /y|\+1/.test(line)))
		assert.ok(line.includes("\x1b[48;2;6;56;6m"), JSON.stringify(line));
	const same = shown.find((line) => line.includes("same"));
	assert.ok(!same.includes("\x1b[48;"), same);
});

test("an open edit draws no diff band without truecolor", (t) => {
	const workflow = withWorkflowTheme(t, "256color");
	const diff = {
		content: [{ type: "text", text: "ok" }],
		details: { diff: "-1 old line\n+1 new line" },
	};
	const options = { expanded: true, isPartial: false };
	const editArgs = { path: "a.ts", edits: [] };
	const edit = loadTools()
		.get("edit")
		.renderResult(
			diff,
			options,
			workflow,
			renderContext(editArgs, true, process.cwd()),
		)
		.render(40);
	assert.ok(edit.some((line) => line.includes("-1 old")));
	assert.ok(edit.every((line) => !line.includes("\x1b[48;")));
});

test("an open bash keeps the elapsed time Pi draws", () => {
	initTheme("dark", false);
	const tool = loadTools().get("bash");
	const args = { command: "printf done" };
	const context = renderContext(args, true, process.cwd());
	tool.renderCall(args, theme, context);
	const body = lines(
		tool.renderResult(
			{ content: [{ type: "text", text: "done" }], details: undefined },
			{ expanded: true, isPartial: false },
			theme,
			context,
		),
	);
	assert.ok(
		body.every((line) => line.startsWith("┃")),
		body.join("\n"),
	);
	assert.ok(
		body.some((line) => /Took \d/.test(line)),
		body.join("\n"),
	);
});

test("MCP and renderer-less tools render one Grok row closed and their arguments and output open", () => {
	const tagged = {
		...theme,
		fg: (color, text) => `<${color}>${text}</${color}>`,
		bold: (text) => `<b>${text}</b>`,
	};
	loadTools();
	const renderCall = () => {};
	const mcp = compactToolRenderers("mcp__engram__mem_search", () => ({
		renderCall,
	}));
	assert.equal(mcp.renderShell, "self");
	assert.notEqual(mcp.renderCall, renderCall);
	const status = { isError: false, isPartial: false };
	const args = { query: "typebox", project: "pi" };
	const closed = { ...status, expanded: false };
	assert.deepEqual(
		mcp
			.renderCall(args, tagged, closed)
			.render(80)
			.map((line) => line.trimEnd()),
		[
			"<toolTitle>◆</toolTitle> <b><muted>Engram</muted></b> <dim>Mem Search</dim>",
		],
	);
	const output = { content: [{ type: "text", text: "Found 2" }] };
	assert.deepEqual(mcp.renderResult(output, {}, tagged, closed).render(80), []);
	const child = compactToolRenderers("spawn_child", () => ({
		renderShell: "default",
	}));
	assert.equal(child.renderShell, "self");
	assert.equal(
		compactToolRenderers("unknown", () => undefined).renderShell,
		"self",
	);
	assert.deepEqual(
		lines(
			child.renderCall({ task: "Audit\nthe repo" }, theme, {
				...status,
				isPartial: true,
				expanded: false,
			}),
		),
		["◆ Spawn Child Audit"],
	);
	const open = { ...status, expanded: true };
	assert.deepEqual(
		[
			...lines(mcp.renderCall(args, theme, open), 30),
			...lines(mcp.renderResult(output, {}, theme, open), 30),
		],
		[
			"┃ ◆ Engram Mem Search",
			"┃ {",
			'┃   "query": "typebox",',
			'┃   "project": "pi"',
			"┃ }",
			"┃ Found 2",
		],
	);
	for (let width = 1; width <= 40; width++)
		for (const line of mcp.renderCall(args, theme, open).render(width))
			assert.ok(
				stripVTControlCharacters(line).length <= Math.max(width, 3),
				`${width}`,
			);
});

test("a codemode script is one Run script row closed and Pi's code and output under the bar open", () => {
	initTheme("dark", false);
	loadTools();
	const codemode = loadCodemode();
	const renderers = compactToolRenderers("codemode", () => codemode);
	assert.equal(renderers.renderShell, "self");
	assert.notEqual(renderers.renderCall, codemode.renderCall);
	const args = {
		code: '// @options: {"max_output_tokens": 1000}\nconst issues = await sentry_search_issues({ query: "is:unresolved" });\nreturn issues.length;',
	};
	const context = renderContext(args, false, "/");
	const call = renderers.renderCall(args, theme, context);
	assert.deepEqual(lines(call, 100), [
		'◆ Run script const issues = await sentry_search_issues({ query: "is:unresolved" });',
	]);
	const result = {
		content: [
			{
				type: "text",
				text: "Script completed\nWall time 0.4 seconds\nOutput:\n",
			},
			{ type: "text", text: "3" },
		],
		details: {
			calls: [
				{ name: "mcp__sentry__search_issues", args: "{}", status: "ok" },
				{ name: "mcp__linear__get_issue", args: "{}", status: "ok" },
				{ name: "mcp__sentry__get_issue", args: "{}", status: "ok" },
			],
		},
	};
	const closed = renderers.renderResult(
		result,
		{ expanded: false, isPartial: false },
		theme,
		context,
	);
	assert.deepEqual(lines(closed, 80), []);
	assert.deepEqual(lines(call, 80), [
		"◆ Run script Sentry Search Issues, Linear Get Issue, … · 3 tool calls",
	]);
	assert.equal(
		compactTools.compactToolLabel("codemode", args, result.details.calls),
		"Run script Sentry Search Issues, Linear Get Issue, … · 3 tool calls",
	);
	const open = renderContext(args, true, "/");
	open.state = context.state;
	const expanded = [
		...lines(renderers.renderCall(args, theme, open), 80),
		...lines(
			renderers.renderResult(
				result,
				{ expanded: true, isPartial: false },
				theme,
				open,
			),
			80,
		),
	];
	assert.ok(expanded.every((line) => line.startsWith("┃")));
	assert.ok(expanded[0].includes("codemode"));
	assert.ok(expanded.some((line) => line.includes("return issues.length;")));
	assert.ok(expanded.some((line) => line.includes("mcp__linear__get_issue")));
	assert.ok(expanded.includes("┃ 3"));
	for (let width = 1; width <= 60; width++)
		for (const line of call.render(width))
			assert.ok(
				stripVTControlCharacters(line).length <= width,
				`width ${width}`,
			);
});

test("a tool with its own call renderer passes through, and so does every tool when compact rendering is off", () => {
	loadTools();
	const own = { renderCall() {}, renderResult() {} };
	assert.equal(
		compactToolRenderers("read", () => own),
		own,
	);
	const preview = readSelection(undefined, []);
	assert.equal(preview.status, "ready");
	preview.selection.capabilities["compact-rendering"] = false;
	replaceSelection(preview.selection);
	const mcp = { renderCall() {} };
	assert.equal(
		compactToolRenderers("mcp__engram__mem_search", () => mcp),
		mcp,
	);
	assert.equal(
		compactToolRenderers("spawn_child", () => undefined),
		undefined,
	);
});

test("the HTML export draws codemode and MCP rows through the registered resolver", () => {
	initTheme("dark", false);
	const resolvers = [];
	loadTools(resolvers);
	const definitions = { codemode: loadCodemode() };
	const html = createToolHtmlRenderer({
		getToolRenderers: (name) =>
			resolvers.reduceRight(
				(next, resolver) => () => resolver(name, next),
				() => definitions[name],
			)(),
		theme,
		cwd: "/",
	});
	const cases = {
		codemode: { code: "const head = 1;\nreturn sentinel;" },
		mcp__engram__mem_search: { query: "typebox" },
		spawn_child: { task: "Audit", scope: "sentinel-value" },
	};
	const heads = {
		codemode: "Run script",
		mcp__engram__mem_search: "Engram",
		spawn_child: "Spawn Child",
	};
	for (const [name, args] of Object.entries(cases)) {
		const call = html.renderCall(`call-${name}`, name, args);
		assert.ok(call?.includes(heads[name]), name);
		const hidden = {
			codemode: ["return sentinel;"],
			mcp__engram__mem_search: ["typebox"],
			spawn_child: ["sentinel-value"],
		}[name];
		for (const value of hidden)
			assert.ok(!call.includes(value), `${name} call omits ${value}`);
		const result = html.renderResult(
			`call-${name}`,
			name,
			[{ type: "text", text: "Found 2" }],
			undefined,
			false,
		);
		assert.ok(result?.expanded.includes("Found 2"), name);
	}
});

test("turning compact rendering off registers the seven tools with the session cwd", async () => {
	await withWorkspace(async (cwd) => {
		const preview = readSelection(undefined, []);
		assert.equal(preview.status, "ready");
		preview.selection.capabilities["compact-rendering"] = false;
		replaceSelection(preview.selection);
		const skipped = [];
		syncCompactTools({ registerTool: (tool) => skipped.push(tool.name) });
		assert.deepEqual(skipped, []);
		const tools = new Map();
		syncCompactTools(
			{
				registerTool: (tool) => tools.set(tool.name, tool),
				getSettings: () => ({}),
			},
			sessionContext(cwd),
		);
		for (const name of Object.keys(builtIns)) assert.ok(tools.has(name), name);
		const result = await tools
			.get("bash")
			.execute("call-1", { command: "pwd" }, undefined, undefined, {
				isProjectTrusted: () => false,
				sessionManager: {
					getSessionId: () => "session-1",
					getSessionFile: () => undefined,
				},
			});
		const text = result.content
			.map((block) => (block.type === "text" ? block.text : ""))
			.join("\n");
		assert.match(text, new RegExp(cwd));
	});
});

test("the bash tool runs with the session's shell command prefix, not the settings file's", async (t) => {
	const settingsFile = join(process.env.PI_CODING_AGENT_DIR, "settings.json");
	assert.ok(settingsFile.startsWith(tmpdir()));
	await writeFile(
		settingsFile,
		JSON.stringify({ shellCommandPrefix: "echo FROM_FILE" }),
		{ flag: "wx" },
	);
	t.after(() => rm(settingsFile, { force: true }));
	await withWorkspace(async (cwd) => {
		const tools = new Map();
		syncCompactTools(
			{
				registerTool: (tool) => tools.set(tool.name, tool),
				getSettings: () => ({ shellCommandPrefix: "echo FROM_SESSION" }),
			},
			sessionContext(cwd),
		);
		const result = await tools
			.get("bash")
			.execute(
				"call-1",
				{ command: "true" },
				undefined,
				undefined,
				executionContext(cwd),
			);
		assert.equal(result.content[0].text.trim(), "FROM_SESSION");
	});
});
