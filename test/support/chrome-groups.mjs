import assert from "node:assert/strict";
import { stripVTControlCharacters } from "node:util";
import {
	CustomMessageComponent,
	InteractiveMode,
	initTheme,
	ToolExecutionComponent,
} from "@earendil-works/pi-coding-agent";
import { Container } from "@earendil-works/pi-tui";
import {
	patchMessages,
	restoreMessages,
} from "../../extensions/chrome-messages.ts";
import { syncCompactTools } from "../../extensions/compact-tools.ts";
import { readSelection } from "../../extensions/configure.ts";
import { replaceSelection } from "../../extensions/shell.ts";
import piWorkflowExtension from "../../extensions/pi-workflow.ts";

const at1155 = new Date(2026, 8, 29, 11, 55).getTime();
const markdownTheme = new Proxy({}, { get: () => (text) => text });
const plain = (lines) =>
	lines.map((line) => stripVTControlCharacters(line).trimEnd());

const renderers = new Map();

function loadSession() {
	const tools = new Map();
	const resolvers = [];
	const pi = {
		on() {},
		registerCommand() {},
		registerShortcut() {},
		registerMessageRenderer: (type, render) => renderers.set(type, render),
		registerToolRenderer: (resolver) => resolvers.push(resolver),
		registerProvider() {},
		registerTool: (tool) => tools.set(tool.name, tool),
		getSettings: () => ({}),
		exec: async () => ({ code: 0, stdout: "", stderr: "" }),
	};
	const preview = readSelection(undefined, []);
	if (preview.status === "ready") replaceSelection(preview.selection);
	piWorkflowExtension(pi);
	syncCompactTools(pi, { cwd: process.cwd(), isProjectTrusted: () => false });
	return {
		getToolDefinition: (name) => tools.get(name),
		extensionRunner: {
			resolveToolRenderers: (name, base) =>
				resolvers.reduceRight(
					(next, resolver) => () => resolver(name, next),
					base,
				)(),
		},
	};
}

function chat(t, { hideThinking = true } = {}) {
	initTheme("dark", false);
	patchMessages();
	t.after(restoreMessages);
	const session = loadSession();
	const ui = { requestRender() {} };
	const mode = {
		chatContainer: new Container(),
		getUserMessageText: (message) => message.content,
		getMarkdownThemeWithSettings: () => markdownTheme,
		getMarkdownTransformers: () => [],
		outputPad: 1,
		session,
	};
	const add = (message) =>
		InteractiveMode.prototype.addMessageToChat.call(mode, {
			timestamp: at1155,
			...message,
		});
	add({ role: "user", content: "Review the PRs" });
	const say = (content, stopReason = "toolUse") => {
		add({ role: "assistant", content, stopReason });
		const [component] = mode.chatContainer.children.slice(-1);
		if (hideThinking) component.setHideThinkingBlock(true);
		return component;
	};
	const tool = (
		name,
		args,
		{ text = "ok", isError = false, done = true } = {},
	) => {
		const component = new ToolExecutionComponent(
			name,
			`call-${mode.chatContainer.children.length}`,
			args,
			{ showImages: false },
			InteractiveMode.prototype.getRegisteredToolDefinition.call(mode, name),
			ui,
			"/",
		);
		if (done)
			component.updateResult(
				{ content: [{ type: "text", text }], isError },
				false,
			);
		mode.chatContainer.addChild(component);
		return component;
	};
	const card = (customType, details) => {
		const component = new CustomMessageComponent(
			{ role: "custom", customType, content: "", details, display: true },
			renderers.get(customType),
			markdownTheme,
			1,
		);
		mode.chatContainer.addChild(component);
		return component;
	};
	const render = (width = 80) => plain(mode.chatContainer.render(width));
	return { mode, say, tool, card, render };
}

const thought = (text = "think") => ({ type: "thinking", thinking: text });
const said = (text) => ({ type: "text", text });

function click(container, width, row) {
	container.render(width);
	return container.handleMouse({
		type: "click",
		button: "left",
		x: 5,
		y: row,
		width,
		height: 1000,
		screenX: 5,
		screenY: row,
	});
}

const result = (id, state = "completed", text = "Ready.") => ({
	id: `${id}-0000-4000-8000-000000000000`,
	state,
	role: "worker",
	model: "openai/gpt-6-luna",
	thinking: "high",
	task: "Review the parser",
	elapsedMs: 62_000,
	text,
});

function mouse(container, width, type, row, x = 5) {
	container.render(width);
	return container.handleMouse({
		type,
		button: type === "move" ? "none" : "left",
		x,
		y: row,
		width,
		height: 1000,
		screenX: x,
		screenY: row,
	});
}

function openRun(container, render, label, width = 80) {
	const row = render(width).findIndex((line) => line.includes(`+ ${label}`));
	assert.ok(row >= 0, `missing closed run ${label}`);
	assert.ok(click(container, width, row)?.handled);
}

export {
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
};
