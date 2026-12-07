import { createRequire } from "node:module";
import { stripVTControlCharacters } from "node:util";

import { ToolExecutionComponent } from "@earendil-works/pi-coding-agent";

import { loadThemeFromPath } from "../../node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/theme/theme.js";
import {
	patchMessages,
	restoreMessages,
} from "../../extensions/chrome-messages.ts";
import { compactToolRenderers } from "../../extensions/compact-tools.ts";
import { withAgentDirectory } from "./agent-directory.mjs";
import { writeAdvisorModel } from "./advisor-model.mjs";
import { parentSession, seat } from "./workflow-parent.mjs";

const piTui = await import(
	createRequire(import.meta.resolve("@earendil-works/pi-coding-agent")).resolve(
		"@earendil-works/pi-tui",
	)
);
export const themeKey = Symbol.for("@earendil-works/pi-coding-agent:theme");
export const model = { model: "anthropic/claude-opus-5", thinking: "high" };
export const advice = [
	"## Risks",
	"",
	"- The cache key ignores the locale.",
	"- The retry loop never backs off.",
	"",
	"Verify with a test per locale.",
].join("\n");

export const right = (left, elapsed, width = 97) =>
	`${left}${" ".repeat(width - [...left].length - elapsed.length)}${elapsed}`;

export const hinted = (left, elapsed, width = 97, key = "ctrl+o") => {
	const hint = `(${key} to expand)`;
	return `${right(left, elapsed, width - hint.length - 2)}  ${hint}`;
};

export async function advisorCard(t, { expand } = {}) {
	const previous = globalThis[themeKey];
	globalThis[themeKey] = loadThemeFromPath(
		new URL("../../themes/pi-workflow.json", import.meta.url).pathname,
		"truecolor",
	);
	piTui.setKeybindings(
		new piTui.KeybindingsManager({
			...piTui.TUI_KEYBINDINGS,
			"app.tools.expand": { defaultKeys: "ctrl+o" },
		}),
	);
	if (expand)
		piTui.getKeybindings().setUserBindings({ "app.tools.expand": expand });
	patchMessages();
	t.after(() => {
		restoreMessages();
		globalThis[themeKey] = previous;
		piTui.setKeybindings(new piTui.KeybindingsManager(piTui.TUI_KEYBINDINGS));
		seat();
	});
	seat();
	const dir = withAgentDirectory(t);
	writeAdvisorModel(dir, model);
	const tool = (await parentSession(dir)).tools.findLast(
		(entry) => entry.name === "advisor",
	);
	let calls = 0;
	return (steps = {}) => {
		const component = new ToolExecutionComponent(
			"advisor",
			`advisor-${++calls}`,
			{},
			{ showImages: false },
			compactToolRenderers("advisor", () => tool),
			{ requestRender() {} },
			"/",
		);
		component.markExecutionStarted();
		component.setArgsComplete();
		if (steps.partial !== undefined)
			component.updateResult(
				{ content: [], details: steps.partial, isError: false },
				true,
			);
		if (steps.final !== undefined)
			component.updateResult(
				{
					content: [{ type: "text", text: steps.final.text }],
					details: steps.final.details,
					isError: steps.final.isError ?? false,
					durationMs: steps.final.durationMs,
				},
				false,
			);
		return component;
	};
}

export const theme = () => globalThis[themeKey];

export const plain = (component, width = 100) =>
	component
		.render(width)
		.map((line) => stripVTControlCharacters(line).trimEnd());

export const done = (text, durationMs = 42_000) => ({
	partial: model,
	final: { text, details: model, durationMs },
});

export const failed = (failure, text, details = { ...model, failure }) => ({
	partial:
		details.model &&
		["overflow", "provider", "empty", "aborted"].includes(failure)
			? model
			: undefined,
	final: {
		text,
		details,
		isError: failure !== "refused",
		durationMs: 3_000,
	},
});
