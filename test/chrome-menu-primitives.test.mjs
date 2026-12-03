import test from "node:test";
import assert from "node:assert/strict";

import { initTheme } from "@earendil-works/pi-coding-agent";
import { stripTerminalSequences, visibleWidth } from "@earendil-works/pi-tui";

import { displayKey } from "../extensions/chrome-key-hints.ts";
import {
	hintRows,
	menuRow,
	modalFrame,
	sectionRule,
} from "../extensions/chrome-menus.ts";

initTheme("dark", false);
const theme = globalThis[Symbol.for("@earendil-works/pi-coding-agent:theme")];
const plain = (lines) => lines.map((line) => stripTerminalSequences(line));

test("the modal frame puts the title and a dim [×] on a square border and fits every width", () => {
	const body = (inner) => [
		sectionRule(theme, "Profiles", inner),
		menuRow(theme, "default", "active", true, inner, true),
		...hintRows(
			theme,
			[
				["Enter", "open"],
				["Esc", "exit"],
			],
			inner,
		).lines,
	];
	const lines = plain(modalFrame(theme, "Models", body(36), 42));
	assert.deepEqual(lines, [
		`┌─ Models ${"─".repeat(25)} [×] ─┐`,
		`│   Profiles ${"─".repeat(26)}  │`,
		`│  ▸ default${" ".repeat(18)}active ›   │`,
		`│        Enter open  |  Esc exit         │`,
		`└${"─".repeat(40)}┘`,
	]);
	for (let width = 4; width <= 160; width++) {
		for (const line of modalFrame(
			theme,
			"Model profiles",
			body(Math.max(0, width - 6)),
			width,
		)) {
			assert.ok(
				visibleWidth(line) <= width,
				`${width}: ${JSON.stringify(line)}`,
			);
		}
	}
});

test("hint keys use one casing", () => {
	assert.equal(displayKey("↑↓"), "↑/↓");
	assert.equal(displayKey("enter"), "Enter");
	assert.equal(displayKey("escape/ctrl+c"), "Esc/Ctrl+C");
	assert.equal(displayKey("Ctrl+S"), "Ctrl+S");
});
