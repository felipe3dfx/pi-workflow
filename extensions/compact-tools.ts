import {
	createBashToolDefinition,
	createEditToolDefinition,
	createFindToolDefinition,
	createGrepToolDefinition,
	createLsToolDefinition,
	createReadToolDefinition,
	createWriteToolDefinition,
	type ExtensionAPI,
	type ExtensionContext,
	type ToolDefinition,
	type ToolRenderers,
} from "@earendil-works/pi-coding-agent";
import {
	type Component,
	Text,
	TruncatedText,
	visibleWidth,
} from "@earendil-works/pi-tui";

import { steady } from "./chrome-message-layout.ts";
import { seated } from "./shell.ts";
import { settings, shellOptions } from "./shell-settings.ts";
import {
	theme as activeTheme,
	narrowScreen,
	runStateMark,
	themeBgVar,
	themeVar,
} from "./visual-language.ts";

type Theme = Parameters<NonNullable<ToolDefinition["renderCall"]>>[1];
type RenderContext = Parameters<NonNullable<ToolDefinition["renderCall"]>>[2];
type ScriptCall = { name: string };

export const hidden: Component = { render: () => [], invalidate() {} };

const diffBands = [
	["toolDiffAdded", "+", themeBgVar("diffAddedBg")],
	["toolDiffRemoved", "-", themeBgVar("diffRemovedBg")],
] as const;

function bandDiff(lines: readonly string[], width: number) {
	const palette = activeTheme();
	let current: (typeof diffBands)[number] | undefined;
	return lines.map((line) => {
		const content = line.replace(/^ */, "");
		const signed = diffBands.find(([token, sign]) =>
			content.startsWith(`${palette.getFgAnsi(token)}${sign}`),
		);
		if (signed) current = signed;
		else if (
			!visibleWidth(content.trim()) ||
			content.startsWith(palette.getFgAnsi("toolDiffContext"))
		)
			current = undefined;
		if (!current) return line;
		return current[2](
			`${line}${" ".repeat(Math.max(0, width - visibleWidth(line)))}`,
			palette,
		);
	});
}

class View implements Component {
	readonly own: Component;
	private readonly closed: Component;
	private readonly bar: string | undefined;
	private readonly bands: boolean;

	constructor(
		own: Component,
		closed: Component,
		bar: string | undefined,
		bands = false,
	) {
		this.own = own;
		this.closed = closed;
		this.bar = bar;
		this.bands = bands;
	}

	readonly render = steady((width: number) => {
		if (this.bar === undefined) return this.closed.render(width);
		const inner = Math.max(1, width - 2);
		const lines = this.own.render(inner);
		return (this.bands ? bandDiff(lines, inner) : lines).map(
			(line) => `${this.bar} ${line}`,
		);
	});

	invalidate() {
		this.own.invalidate();
	}
}

export function isCompactToolView(component: unknown): boolean {
	return component instanceof View;
}

const verbs: Record<string, string> = {
	read: "Read",
	bash: "Run",
	grep: "Search",
	find: "Find",
	ls: "List",
	edit: "Edit",
	write: "Write",
};

const pathTools = new Set(["read", "ls", "edit", "write"]);
const running = themeVar("cyan", "dim");
const pathDetail = themeVar("orange", "dim");

type Status = {
	isError: boolean;
	isPartial: boolean;
	executionStarted?: boolean;
};

// A streamed call waits muted until Pi starts executing it; a result wins.
function runState(status: Status) {
	if (status.isError) return "failed";
	if (!status.isPartial) return "completed";
	return status.executionStarted ? "running" : "queued";
}

function toolRow(
	theme: Theme,
	status: Status,
	label: string,
	detail = "",
	path = false,
) {
	// The glyph stays ◆ in every state; narrow, only its colour follows the scale (NS-15).
	const glyph = narrowScreen()
		? runStateMark(runState(status)).paint(theme, "◆")
		: status.isError
			? theme.fg("error", "◆")
			: status.isPartial
				? running("◆", theme)
				: theme.fg("toolTitle", "◆");
	const head = theme.bold(theme.fg("muted", label));
	if (!detail) return `${glyph} ${head}`;
	return `${glyph} ${head} ${path ? pathDetail(detail, theme) : theme.fg("dim", detail)}`;
}

function title(name: string, args: unknown, theme: Theme, status: Status) {
	const [label] = toolLabel(name, args);
	const detail = compactToolLabel(name, args).slice(label.length + 1);
	return toolRow(theme, status, label, detail, pathTools.has(name));
}

function titleCase(value: string) {
	return value
		.split(/[_\-\s]+/)
		.filter(Boolean)
		.map((word) => word[0].toUpperCase() + word.slice(1))
		.join(" ");
}

export function toolLabel(name: string, args: unknown) {
	const fields = (args ?? {}) as Record<string, unknown>;
	if (name.startsWith("mcp__")) {
		const [server, ...action] = name.slice(5).split("__");
		return [titleCase(server), titleCase(action.join(" "))];
	}
	const verb = verbs[name];
	const subject = (
		verb
			? [fields.command, fields.pattern, fields.path, fields.file_path]
			: Object.values(fields)
	).find(
		(value): value is string =>
			typeof value === "string" && value.trim().length > 0,
	);
	return [verb ?? titleCase(name), subject?.trim().split("\n")[0] ?? ""];
}

export function outputText(result: {
	content: { type: string; text?: string }[];
}) {
	return result.content
		.filter((part) => part.type === "text")
		.map((part) => part.text ?? "")
		.join("\n")
		.trim();
}

function bar(theme: Theme, expanded: boolean) {
	return expanded ? theme.fg("borderMuted", "┃") : undefined;
}

function compact<
	TParams extends ToolDefinition["parameters"],
	TDetails,
	TState,
>(
	name: string,
	create: (cwd: string) => ToolDefinition<TParams, TDetails, TState>,
	session: ExtensionContext,
): ToolDefinition<TParams, TDetails, TState> {
	const builtIn = create(session.cwd);
	return {
		...builtIn,
		renderShell: "self",
		execute: (toolCallId, params, signal, onUpdate, ctx) =>
			create(ctx.cwd).execute(toolCallId, params, signal, onUpdate, ctx),
		renderCall(args, theme, context) {
			if (!seated("compact-rendering", "message-stream")) {
				return builtIn.renderCall?.(args, theme, context) ?? hidden;
			}
			const previous =
				context.lastComponent instanceof View
					? context.lastComponent.own
					: undefined;
			const own =
				builtIn.renderCall?.(args, theme, {
					...context,
					lastComponent: previous,
				}) ?? hidden;
			return new View(
				own,
				live(() => title(name, args, theme, context)),
				bar(theme, context.expanded),
				name === "edit",
			);
		},
		renderResult(result, options, theme, context) {
			if (!seated("compact-rendering", "message-stream")) {
				return (
					builtIn.renderResult?.(result, options, theme, context) ?? hidden
				);
			}
			const previous =
				context.lastComponent instanceof View
					? context.lastComponent.own
					: undefined;
			const own =
				builtIn.renderResult?.(result, options, theme, {
					...context,
					lastComponent: previous,
				}) ?? hidden;
			return new View(
				own,
				hidden,
				bar(theme, context.expanded),
				name === "edit",
			);
		},
	};
}

// Painted on every render, never cached at call time, so an existing row
// follows the density of the width it is drawn at after a resize (NS-02).
function live(paint: () => string): Component {
	let last: { width: number; text: string; lines: string[] } | undefined;
	return {
		render(width) {
			const text = paint();
			if (last?.width !== width || last.text !== text)
				last = { width, text, lines: new TruncatedText(text).render(width) };
			return last.lines;
		},
		invalidate() {},
	};
}

function usesFallback(toolName: string, own: ToolRenderers | undefined) {
	return (
		toolName.startsWith("mcp__") || toolName === "codemode" || !own?.renderCall
	);
}

function unwrapped(context: RenderContext) {
	return {
		...context,
		lastComponent:
			context.lastComponent instanceof View
				? context.lastComponent.own
				: undefined,
	};
}

function callName(name: string) {
	return name.startsWith("mcp__")
		? titleCase(name.slice(5).replace(/__/g, " "))
		: name;
}

function scriptDetail(code: unknown, calls: ScriptCall[]) {
	if (calls.length > 0) {
		const names = [...new Set(calls.map((call) => callName(call.name)))];
		const shown =
			names.slice(0, 2).join(", ") + (names.length > 2 ? ", …" : "");
		return `${shown} · ${calls.length} tool call${calls.length === 1 ? "" : "s"}`;
	}
	if (typeof code !== "string") return "";
	return (
		code
			.split("\n")
			.map((line) => line.trim())
			.find((line) => line && !line.startsWith("// @options")) ?? ""
	);
}

export function compactToolLabel(
	name: string,
	args: unknown,
	calls: ScriptCall[] = [],
): string {
	const [label, detail] =
		name === "codemode"
			? [
					"Run script",
					scriptDetail((args as { code?: unknown } | undefined)?.code, calls),
				]
			: toolLabel(name, args);
	return detail ? `${label} ${detail}` : label;
}

function scriptRenderers(definition: ToolRenderers | undefined) {
	return {
		renderCall(args: unknown, theme: Theme, context: RenderContext): Component {
			const state = context.state as { calls?: ScriptCall[] };
			const own =
				definition?.renderCall?.(args, theme, unwrapped(context)) ?? hidden;
			const head = live(() =>
				toolRow(
					theme,
					context,
					"Run script",
					compactToolLabel("codemode", args, state.calls ?? []).slice(
						"Run script".length + 1,
					),
				),
			);
			return new View(own, head, bar(theme, context.expanded));
		},
		renderResult(
			result: { content: { type: string; text?: string }[]; details?: unknown },
			options: { expanded: boolean; isPartial: boolean },
			theme: Theme,
			context: RenderContext,
		): Component {
			const details = result.details as { calls?: ScriptCall[] } | undefined;
			(context.state as { calls?: ScriptCall[] }).calls = details?.calls;
			const own =
				definition?.renderResult?.(
					result as Parameters<NonNullable<ToolDefinition["renderResult"]>>[0],
					options,
					theme,
					unwrapped(context),
				) ?? hidden;
			return new View(own, hidden, bar(theme, context.expanded));
		},
	};
}

function fallbackRenderers(toolName: string, own: ToolRenderers | undefined) {
	if (toolName === "codemode") return scriptRenderers(own);
	return {
		renderCall(
			args: unknown,
			theme: Theme,
			context: Status & { expanded: boolean },
		): Component {
			const head = () => title(toolName, args, theme, context);
			const body = theme.fg("dim", JSON.stringify(args ?? {}, null, 2));
			// One Text kept across redraws: setText with the freshly painted head
			// keeps the live ◆ while unchanged text reuses Pi's wrapping cache.
			const open = new Text("", 0, 0);
			return new View(
				{
					render(width) {
						open.setText(`${head()}\n${body}`);
						return open.render(width);
					},
					invalidate: () => open.invalidate(),
				},
				live(head),
				bar(theme, context.expanded),
			);
		},
		renderResult(
			result: { content: { type: string; text?: string }[] },
			_options: unknown,
			theme: Theme,
			context: { expanded: boolean },
		): Component {
			const output = outputText(result);
			return new View(
				output ? new Text(theme.fg("toolOutput", output), 0, 0) : hidden,
				hidden,
				bar(theme, context.expanded),
			);
		},
	};
}

export function compactToolRenderers(
	toolName: string,
	next: () => ToolRenderers | undefined,
): ToolRenderers | undefined {
	if (!seated("compact-rendering", "message-stream")) return next();
	const own = next();
	if (!usesFallback(toolName, own)) return own;
	return { ...own, renderShell: "self", ...fallbackRenderers(toolName, own) };
}

// The options mirror what Pi's session passes when it builds its own base tools.
export function syncCompactTools(pi: ExtensionAPI, ctx?: ExtensionContext) {
	if (!ctx?.cwd) return;
	const on = seated("compact-rendering", "message-stream");
	const register = (name: string, create: (cwd: string) => object) => {
		const tool = (
			on
				? compact(name, create as Parameters<typeof compact>[1], ctx)
				: create(ctx.cwd)
		) as Parameters<ExtensionAPI["registerTool"]>[0];
		pi.registerTool(tool);
	};
	register("read", (cwd) =>
		createReadToolDefinition(cwd, {
			autoResizeImages: settings(pi).getImageAutoResize(),
		}),
	);
	register("bash", (cwd) => createBashToolDefinition(cwd, shellOptions(pi)));
	register("grep", (cwd) => createGrepToolDefinition(cwd));
	register("find", (cwd) => createFindToolDefinition(cwd));
	register("ls", (cwd) => createLsToolDefinition(cwd));
	register("edit", (cwd) => createEditToolDefinition(cwd));
	register("write", (cwd) => createWriteToolDefinition(cwd));
}

export function registerCompactTools(pi: ExtensionAPI) {
	pi.registerToolRenderer(compactToolRenderers);
	syncCompactTools(pi);
}
