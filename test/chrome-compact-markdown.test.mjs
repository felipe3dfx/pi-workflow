import test from "node:test";
import assert from "node:assert/strict";
import { stripVTControlCharacters } from "node:util";

import { AssistantMessageComponent } from "@earendil-works/pi-coding-agent";

import {
	patchMessages,
	restoreMessages,
} from "../extensions/chrome-messages.ts";

import { densityTerminal } from "./support/density-terminal.mjs";

const colors = [];
const code = (name) => {
	if (!colors.includes(name)) colors.push(name);
	return colors.indexOf(name) + 16;
};
globalThis[Symbol.for("@earendil-works/pi-coding-agent:theme")] = {
	fg: (color, text) => `\x1b[38;5;${code(color)}m${text}\x1b[39m`,
	bg: (color, text) => `\x1b[48;5;${code(color)}m${text}\x1b[49m`,
	bold: (text) => `\x1b[1m${text}\x1b[22m`,
	italic: (text) => `\x1b[3m${text}\x1b[23m`,
};

const identity = (text) => text;
const plainMarkdown = {
	heading: identity,
	link: identity,
	linkUrl: identity,
	code: identity,
	codeBlock: identity,
	codeBlockBorder: identity,
	quote: identity,
	quoteBorder: identity,
	hr: identity,
	listBullet: identity,
	bold: identity,
	italic: identity,
	underline: identity,
	strikethrough: identity,
};

function patched(t) {
	patchMessages();
	t.after(restoreMessages);
}

function assistant(content, overrides = {}) {
	return { role: "assistant", content, stopReason: "stop", ...overrides };
}

function markdownAnswer(theme) {
	return new AssistantMessageComponent(
		undefined,
		true,
		theme,
		"Thinking...",
		1,
		[],
	);
}

function trimmed(lines) {
	return lines.map((line) => stripVTControlCharacters(line).trimEnd());
}

test("below 60 terminal columns assistant Markdown keeps ordered numbers, task boxes and loose spacing at 2 columns per level", (t) => {
	patched(t);
	densityTerminal(t, 44);
	const component = markdownAnswer(plainMarkdown);
	component.updateContent(
		assistant(
			[
				{
					type: "text",
					text: "3. first\n4. second\n   - [x] done\n   - [ ] open\n\nThen:\n\n- a\n\n- b",
				},
			],
			{ timestamp: undefined },
		),
		false,
	);
	assert.deepEqual(trimmed(component.render(43)), [
		"",
		"  3. first",
		"  4. second",
		"    - [x] done",
		"    - [ ] open",
		"",
		"  Then:",
		"",
		"  - a",
		"",
		"  - b",
	]);
});

test("below 60 terminal columns a table inside a compact list, quoted or not, keeps the width Pi gives it at 4 columns per level", (t) => {
	patched(t);
	densityTerminal(t, 44);
	const component = markdownAnswer(plainMarkdown);
	component.updateContent(
		assistant(
			[
				{
					type: "text",
					text: "- one\n  - two\n\n    | Number of trial participants | Total amount of time elapsed |\n    | --- | --- |\n    | 12 | 3 hours |",
				},
			],
			{ timestamp: undefined },
		),
		false,
	);
	assert.deepEqual(trimmed(component.render(43)), [
		"",
		"  - one",
		"    - two",
		"",
		"      ┌──────────────────┬─────────────┐",
		"      │ Number of trial  │ Total       │",
		"      │ participants     │ amount of   │",
		"      │                  │ time        │",
		"      │                  │ elapsed     │",
		"      ├──────────────────┼─────────────┤",
		"      │ 12               │ 3 hours     │",
		"      └──────────────────┴─────────────┘",
	]);
	component.updateContent(
		assistant(
			[
				{
					type: "text",
					text: "- one\n  - two\n\n    > | Number of trial participants | Total amount of time elapsed |\n    > | --- | --- |\n    > | 12 | 3 hours |",
				},
			],
			{ timestamp: undefined },
		),
		false,
	);
	assert.deepEqual(trimmed(component.render(43)), [
		"",
		"  - one",
		"    - two",
		"",
		"      │ ┌─────────────────┬────────────┐",
		"      │ │ Number of trial │ Total      │",
		"      │ │ participants    │ amount of  │",
		"      │ │                 │ time       │",
		"      │ │                 │ elapsed    │",
		"      │ ├─────────────────┼────────────┤",
		"      │ │ 12              │ 3 hours    │",
		"      │ └─────────────────┴────────────┘",
	]);
});

test("below 60 terminal columns a quoted compact list item keeps the quote style after its bullet", (t) => {
	patched(t);
	densityTerminal(t, 44);
	const component = markdownAnswer({
		...plainMarkdown,
		quote: (text) => `\x1b[33m${text}\x1b[39m`,
		listBullet: (text) => `\x1b[36m${text}\x1b[39m`,
	});
	component.updateContent(
		assistant([{ type: "text", text: "> - quoted item" }], {
			timestamp: undefined,
		}),
		false,
	);
	const row = component.render(43).find((line) => line.includes("quoted"));
	const item = "\x1b[33mquoted item";
	assert.ok(
		[`\x1b[36m- ${item}`, `\x1b[36m- \x1b[39m${item}`].some((styled) =>
			row.includes(styled),
		),
		JSON.stringify(row),
	);
});
