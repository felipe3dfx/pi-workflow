import { homedir } from "node:os";

import {
	type ExtensionAPI,
	type ExtensionContext,
	keyText,
	sessionEntryToContextMessages,
	type Theme,
} from "@earendil-works/pi-coding-agent";
import {
	type Keybinding,
	stripTerminalSequences,
	truncateToWidth,
	visibleWidth,
} from "@earendil-works/pi-tui";

import { createChromeEditor, marginFor } from "./chrome-editor.ts";
import { transcriptCursor } from "./chrome-groups.ts";
import { displayKey } from "./chrome-key-hints.ts";
import { patchMenus, restoreMenus } from "./chrome-menus.ts";
import { steady } from "./chrome-message-layout.ts";
import {
	patchMessages,
	registerMessages,
	restoreMessages,
} from "./chrome-messages.ts";
import { type Schedule, scheduleTimer } from "./clock.ts";
import { fixHeader } from "./fixed-header.ts";
import { readHeader, watchHeader } from "./shell.ts";
import { terminalSafeLine } from "./terminal-safe-text.ts";
import {
	formatDuration,
	narrowScreen,
	spinnerClock,
	spread,
	setDensityTerminal,
	workingFrames,
} from "./visual-language.ts";

export type ChromeTheme = Pick<Theme, "fg" | "bold" | "bg">;
export type Hint = { key: string; action: string };
export type KeyResolver = (binding: Keybinding) => string;

const STATUS_WIDGET = "pi-workflow-status";
const phaseTimerMinWidth = 60;

function plainText(text: string) {
	return terminalSafeLine(stripTerminalSequences(text));
}

export function createFooterHints() {
	let panel: Hint[] | undefined;
	const listeners = new Set<() => void>();
	return {
		get: () => panel,
		set(hints: Hint[] | undefined) {
			if (JSON.stringify(hints) === JSON.stringify(panel)) return;
			panel = hints;
			for (const listener of listeners) listener();
		},
		subscribe(listener: () => void) {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
	};
}

export type FooterHints = ReturnType<typeof createFooterHints>;

export function shortenPath(path: string, home: string) {
	const clean = terminalSafeLine(path);
	const inHome =
		home !== "" && (clean === home || clean.startsWith(`${home}/`));
	const rest = inHome ? clean.slice(home.length) : clean;
	const root = inHome ? "~" : rest.startsWith("/") ? "" : undefined;
	const parts = rest.split("/").filter(Boolean);
	const short = parts.map((part, i) =>
		i >= parts.length - 2 ? part : (part.match(/^\.*[^.]/)?.[0] ?? part),
	);
	if (root === undefined) return short.join("/");
	return [root, ...short].join("/") || "/";
}

export function formatContextTokens(tokens: number) {
	if (tokens < 1_000) return String(tokens);
	if (tokens < 10_000) return `${(tokens / 1_000).toFixed(1)}K`;
	if (tokens < 1_000_000) return `${Math.floor(tokens / 1_000)}K`;
	if (tokens < 10_000_000) return `${(tokens / 1_000_000).toFixed(1)}M`;
	return `${Math.floor(tokens / 1_000_000)}M`;
}

export function formatOutputTokens(tokens: number) {
	if (tokens < 1_000) return String(tokens);
	if (tokens < 10_000) return `${(tokens / 1_000).toFixed(2)}k`;
	if (tokens < 100_000) return `${(tokens / 1_000).toFixed(1)}k`;
	if (tokens < 1_000_000) return `${Math.floor(tokens / 1_000)}k`;
	if (tokens < 10_000_000) return `${(tokens / 1_000_000).toFixed(2)}m`;
	return `${(tokens / 1_000_000).toFixed(1)}m`;
}

export interface HeaderData {
	branch: string | null | undefined;
	cwd: string;
	home: string;
	working: number;
	usage: { tokens: number | null; contextWindow: number } | undefined;
}

function usageColor(percent: number) {
	if (percent >= 95) return "error";
	if (percent >= 75) return "warning";
	return "text";
}

function indented(lines: string[], width: number, extra = 0) {
	const pad = " ".repeat(marginFor(width) + extra);
	return lines.map((line) => pad + line);
}

type Color = Parameters<ChromeTheme["fg"]>[0];
export type Segment = [Color | null, string][];

const brand = "π-workflow";
const meterCells = 8;

export function paintSegments(theme: ChromeTheme, segments: Segment[]) {
	return segments
		.map((segment) =>
			segment
				.map(([color, text]) => (color ? theme.fg(color, text) : text))
				.join(" "),
		)
		.join(theme.fg("borderAccent", " · "));
}

function contextSegments(usage: HeaderData["usage"], bar: boolean): Segment[] {
	const { tokens, contextWindow } = usage ?? {};
	if (!contextWindow || contextWindow <= 0) return [];
	const window: Segment = [["dim", formatContextTokens(contextWindow)]];
	if (tokens == null)
		return [
			[
				["dim", "ctx"],
				["dim", "?"],
			],
			window,
		];
	return [occupancySegment(tokens, contextWindow, bar), window];
}

export function occupancySegment(
	tokens: number,
	contextWindow: number,
	bar: boolean,
): Segment {
	const percent = Math.round((tokens / contextWindow) * 100);
	const color = usageColor(percent);
	const filled = Math.min(
		meterCells,
		Math.max(0, Math.round((percent / 100) * meterCells)),
	);
	const meter: Segment = [["dim", "ctx"]];
	if (bar)
		meter.push(
			[
				color,
				[...("▰".repeat(filled) + "▱".repeat(meterCells - filled))].join(" "),
			],
			[null, ""],
		);
	meter.push([color, `${percent}%`]);
	return meter;
}

function keepEnd(text: string, width: number) {
	const chars = [...text];
	while (chars.length > 0 && visibleWidth(`…${chars.join("")}`) > width)
		chars.shift();
	return `…${chars.join("")}`;
}

export function renderHeader(
	theme: ChromeTheme,
	data: HeaderData,
	width: number,
) {
	const room = width - marginFor(width) * 2;
	const cwd = shortenPath(data.cwd, data.home);
	const branch = data.branch ? terminalSafeLine(data.branch) : "";
	const left = (withBrand: boolean, path: string): Segment[] => [
		...(withBrand ? [[["accent", brand]] as Segment] : []),
		[["text", path]],
		...(branch ? [[["dim", branch]] as Segment] : []),
	];
	const right = (bar: boolean): Segment[] => [
		...(data.working > 0 ? [[["accent", `◆ ${data.working}`]] as Segment] : []),
		...contextSegments(data.usage, bar),
	];
	const needed = (l: Segment[], r: Segment[]) =>
		visibleWidth(paintSegments(theme, l)) +
		(r.length ? 1 + visibleWidth(paintSegments(theme, r)) : 0);
	const line = (l: Segment[], r: Segment[]) => {
		if (!r.length) return paintSegments(theme, l);
		const gap = Math.max(1, room - needed(l, r) + 1);
		return `${paintSegments(theme, l)}${" ".repeat(gap)}${paintSegments(theme, r)}`;
	};
	for (const [withBrand, bar] of [
		[true, true],
		[false, true],
		[false, false],
	]) {
		const l = left(withBrand, cwd);
		const r = right(bar);
		if (needed(l, r) <= room) return indented([line(l, r)], width);
	}
	const r = right(false);
	const path = keepEnd(cwd, room - needed(left(false, ""), r));
	return indented([truncateToWidth(line(left(false, path), r), room)], width);
}

export interface StatusData {
	frame: number;
	label: string;
	tool?: string;
	stepMs?: number;
	turnMs?: number;
	outputTokens?: number;
}

export function renderStatusRow(
	theme: ChromeTheme,
	data: StatusData,
	width: number,
) {
	const narrow = narrowScreen();
	const indent = !narrow && marginFor(width) ? 2 : 0;
	const room = narrow
		? Math.max(0, width - 1)
		: width - marginFor(width) * 2 - indent;
	const spinner = workingFrames[data.frame % workingFrames.length];
	const name = terminalSafeLine(data.tool ?? data.label);
	const step =
		data.stepMs !== undefined && room >= phaseTimerMinWidth
			? formatDuration(data.stepMs)
			: "";
	const phase = step ? theme.fg("dim", ` ${step}`) : "";
	const turn = data.turnMs !== undefined ? formatDuration(data.turnMs) : "";
	const tokens = data.outputTokens
		? `⇣${formatOutputTokens(data.outputTokens)}`
		: "";
	const left = (run: boolean, shown = name) =>
		`${theme.fg("text", spinner)} ${data.tool && run ? theme.fg("dim", "Run ") : ""}${theme.fg("text", shown)}${phase}`;
	const right = (counted: boolean) =>
		[turn, counted ? tokens : ""].filter(Boolean).join(" ");
	const needed = (l: string, r: string) =>
		visibleWidth(l) + (r ? 1 + visibleWidth(r) : 0);
	const fits = needed(left(true), right(true)) <= room;
	// Only the minute and hour formats grew, and only they hold a space; the
	// base wrote `1m 05s` as `1m5s` and `1h 05m` as `1h5m`.
	const legacy = (text: string) => text.replace(/ 0?/, "");
	const grownBy =
		visibleWidth(`${step}${turn}`) - visibleWidth(legacy(step) + legacy(turn));
	const whole = phase ? fits : visibleWidth(right(true)) < room;
	// Wide, only a row that a longer timer pushes past its room gives up fields;
	// any other keeps them all and both timers, cutting the name as the base did.
	const cascade = narrow
		? grownBy > 0 || !whole
		: !fits && needed(left(true), right(true)) - grownBy <= room;
	// Without a step timer to keep, the painted row is cut as the base cut it.
	const kept =
		narrow || fits || !phase
			? left(true)
			: left(
					true,
					truncateToWidth(
						name,
						Math.max(0, room - needed(left(true, ""), right(true))),
					),
				);
	const [l, r] =
		!(phase || turn) || !cascade
			? [kept, right(true)]
			: // Overflow from a longer timer keeps both timers whole: spare space, then `Run `, then the tokens, then the name.
				([
					[left(true), right(true)],
					[left(false), right(true)],
					[left(false), right(false)],
				].find(([l, r]) => needed(l, r) <= room) ?? [
					left(
						false,
						truncateToWidth(
							name,
							Math.max(0, room - needed(left(false, ""), right(false))),
							"…",
						),
					),
					right(false),
				]);
	const line = r
		? spread(l, theme.fg("dim", r), room)
		: truncateToWidth(l, room);
	return narrow ? [line] : indented([line], width, indent);
}

const idleHints: [Keybinding, string][] = [
	["app.thinking.cycle", "thinking"],
	["app.model.cycleForward", "model"],
	["app.tools.expand", "expand"],
	["app.clear", "clear"],
];

const workingHints: [Keybinding, string][] = [
	["app.interrupt", "interrupt"],
	["tui.input.submit", "steer"],
	["app.message.followUp", "follow-up"],
	["app.tools.expand", "expand"],
];

// Narrow footers fit two or three hints, so they lead with the ones that matter most (NS-26).
const narrowIdleHints: [Keybinding, string][] = [
	["app.tools.expand", "expand"],
	["app.model.cycleForward", "model"],
	["app.thinking.cycle", "thinking"],
	["app.clear", "clear"],
];

const narrowWorkingHints: [Keybinding, string][] = [
	["app.interrupt", "interrupt"],
	["tui.input.submit", "steer"],
	["app.tools.expand", "expand"],
	["app.message.followUp", "follow-up"],
];

export function footerHints(
	working: boolean,
	panel: Hint[] | undefined,
	keys: KeyResolver,
): Hint[] {
	if (panel) return panel;
	const narrow = narrowScreen();
	const order = working
		? narrow
			? narrowWorkingHints
			: workingHints
		: narrow
			? narrowIdleHints
			: idleHints;
	return order.flatMap(([binding, action]) => {
		const key = displayKey(keys(binding).split("/")[0] ?? "");
		return key ? [{ key, action }] : [];
	});
}

// Narrow hint rows read `Key action`, joined by ` · ` and wrapped between hints (NS-12).
export function keyHintRows(theme: ChromeTheme, hints: Hint[], width: number) {
	const separator = " · ";
	const rows: string[] = [];
	let line = "";
	let used = 0;
	for (const hint of hints) {
		const key = terminalSafeLine(hint.key);
		const action = terminalSafeLine(hint.action);
		const size = visibleWidth(`${key} ${action}`);
		const painted = `${theme.bold(theme.fg("text", key))}${theme.fg("dim", ` ${action}`)}`;
		if (line && used + separator.length + size <= width) {
			line += theme.fg("borderAccent", separator) + painted;
			used += separator.length + size;
			continue;
		}
		if (line) rows.push(line);
		line = size > width ? truncateToWidth(painted, width, "…") : painted;
		used = Math.min(size, width);
	}
	return line ? [...rows, line] : rows;
}

export function renderFooter(
	theme: ChromeTheme,
	hints: Hint[],
	width: number,
	statuses: string[] = [],
) {
	const narrow = narrowScreen();
	const room = narrow ? width : width - marginFor(width) * 2;
	const separator = theme.fg("borderAccent", "  │  ");
	let line = narrow ? (keyHintRows(theme, hints, room)[0] ?? "") : "";
	let used = visibleWidth(line);
	for (const hint of narrow ? [] : hints) {
		const key = terminalSafeLine(hint.key);
		const action = terminalSafeLine(hint.action);
		const gap = line ? 5 : 0;
		const size = gap + visibleWidth(key) + 1 + visibleWidth(action);
		if (used + size > room) break;
		line += `${line ? separator : ""}${theme.bold(theme.fg("text", key))}${theme.fg("dim", `:${action}`)}`;
		used += size;
	}
	let right = "";
	let rightUsed = 0;
	for (const status of statuses) {
		const text = plainText(status);
		if (!text) continue;
		const size = (rightUsed ? 2 : 0) + visibleWidth(text);
		if (used + 2 + rightUsed + size > room) continue;
		right += `${rightUsed ? "  " : ""}${theme.fg("dim", text)}`;
		rightUsed += size;
	}
	const shown = right ? spread(line, right, room) : truncateToWidth(line, room);
	return narrow ? [shown] : indented([shown], width);
}

export function registerChrome(
	pi: ExtensionAPI,
	hints: FooterHints,
	schedule: Schedule = scheduleTimer,
) {
	let ctx: ExtensionContext | undefined;
	const animate = spinnerClock(schedule);
	const renders = new Set<{ requestRender(): void }>();
	let branch: () => string | null | undefined = () => undefined;
	let working = false;
	let turnStart = 0;
	let stepStart = 0;
	let label = "Waiting for response…";
	let tool: string | undefined;
	const running = new Map<string, { name: string; start: number }>();
	let doneTokens = 0;
	let liveTokens = 0;
	let frame = 0;
	let stopTick: (() => void) | undefined;
	let unsubscribe: (() => void)[] = [];
	let fixed: ReturnType<typeof fixHeader> | undefined;
	registerMessages(pi);

	function requestRender() {
		for (const tui of renders) tui.requestRender();
	}

	const navigationHints: Hint[] = [
		{ key: "↑/↓", action: "move" },
		{ key: "enter", action: "toggle" },
		{ key: "esc", action: "back to input" },
	];
	function showNavigation() {
		if (transcriptCursor.active()) {
			if (hints.get() === undefined) hints.set(navigationHints);
		} else if (hints.get() === navigationHints) hints.set(undefined);
		requestRender();
	}
	for (const [key, delta, description] of [
		["alt+k", -1, "Select the previous transcript row"],
		["alt+j", 1, "Select the next transcript row"],
	] as const)
		pi.registerShortcut(key, {
			description,
			handler: () => {
				if (transcriptCursor.move(delta)) requestRender();
			},
		});

	function step(next: string, nextTool?: string) {
		label = next;
		tool = nextTool;
		stepStart = Date.now();
		requestRender();
	}

	function syncTool() {
		const latest = [...running.values()].at(-1);
		if (!latest) {
			step("Waiting for response…");
			return;
		}
		tool = latest.name;
		stepStart = latest.start;
		requestRender();
	}

	function statusData(): StatusData | undefined {
		const now = Date.now();
		if (!working) return undefined;
		return {
			frame,
			label,
			tool,
			stepMs: stepStart === turnStart ? undefined : now - stepStart,
			turnMs: now - turnStart,
			outputTokens: doneTokens + liveTokens,
		};
	}

	function stop() {
		stopTick?.();
		stopTick = undefined;
		for (const off of unsubscribe) off();
		unsubscribe = [];
		fixed?.stop();
		fixed = undefined;
		renders.clear();
		setDensityTerminal(undefined);
		running.clear();
		working = false;
	}

	pi.on("session_start", async (_event, startCtx) => {
		stop();
		if (startCtx.mode !== "tui") return;
		ctx = startCtx;
		patchMessages();
		patchMenus();
		const ui = startCtx.ui;
		ui.setWorkingVisible(false);
		const usage = contextUsage(startCtx);
		ui.setHeader((tui, theme) => {
			renders.add(tui);
			const header = {
				render: steady((width: number) =>
					renderHeader(
						theme,
						{
							branch: branch(),
							cwd: startCtx.cwd,
							home: homedir(),
							working: readHeader(),
							usage: usage(),
						},
						width,
					),
				),
				invalidate() {},
			};
			fixed?.stop();
			const slot = fixHeader(tui, header);
			fixed = slot;
			return {
				render: (width: number) => (slot.active() ? [] : header.render(width)),
				invalidate() {},
				dispose: () => slot.stop(),
			};
		});
		ui.setFooter((tui, theme, footerData) => {
			renders.add(tui);
			branch = () => footerData.getGitBranch();
			const offBranch = footerData.onBranchChange(() => tui.requestRender());
			return {
				render: (width: number) =>
					renderFooter(
						theme,
						footerHints(working, hints.get(), keyText),
						width,
						[...footerData.getExtensionStatuses().values()],
					),
				invalidate() {},
				dispose: offBranch,
			};
		});
		ui.setWidget(
			STATUS_WIDGET,
			(tui, theme) => {
				renders.add(tui);
				setDensityTerminal(tui.terminal, tui);
				return {
					render: (width: number) => {
						const data = statusData();
						return data ? renderStatusRow(theme, data, width) : [];
					},
					invalidate() {},
				};
			},
			{ placement: "aboveEditor" },
		);
		ui.setEditorComponent((tui, editorTheme, keybindings) => {
			renders.add(tui);
			const input = createChromeEditor(tui, editorTheme, keybindings, {
				theme: () => startCtx.ui.theme,
				label: () => modelLabel(startCtx, startCtx.ui.theme),
			});
			for (const text of userHistory(startCtx.sessionManager))
				input.addToHistory(text);
			return input;
		});
		unsubscribe = [
			watchHeader(requestRender),
			hints.subscribe(requestRender),
			transcriptCursor.subscribe(showNavigation),
		];
	});

	pi.on("agent_start", async () => {
		working = true;
		running.clear();
		doneTokens = 0;
		liveTokens = 0;
		step("Waiting for response…");
		turnStart = stepStart;
		if (ctx)
			stopTick ??= animate(() => {
				frame += 1;
				requestRender();
			});
	});
	pi.on("message_update", async (event) => {
		const update = event.assistantMessageEvent;
		if (event.message.role === "assistant")
			liveTokens = event.message.usage?.output ?? 0;
		if (tool) return;
		if (update.type === "thinking_start") step("Thinking…");
		else if (update.type === "text_start") step("Responding…");
	});
	pi.on("message_end", async (event) => {
		if (event.message.role !== "assistant") return;
		doneTokens += event.message.usage?.output ?? 0;
		liveTokens = 0;
	});
	pi.on("tool_execution_start", async (event) => {
		running.set(event.toolCallId, {
			name: event.toolName,
			start: Date.now(),
		});
		syncTool();
	});
	pi.on("tool_execution_end", async (event) => {
		running.delete(event.toolCallId);
		syncTool();
	});
	pi.on("agent_end", async () => {
		working = false;
		stopTick?.();
		stopTick = undefined;
		running.clear();
		tool = undefined;
		requestRender();
	});
	pi.on("model_select", async () => requestRender());
	pi.on("thinking_level_select", async () => requestRender());
	pi.on("session_shutdown", async (event) => {
		stop();
		if (event.reason === "quit") {
			restoreMessages();
			restoreMenus();
		}
		ctx?.ui.setWorkingVisible(true);
		ctx?.ui.setWorkingIndicator();
		ctx?.ui.setWorkingMessage();
		ctx = undefined;
	});
}

function contextUsage(ctx: ExtensionContext) {
	let key: unknown[] | undefined;
	let usage: ReturnType<ExtensionContext["getContextUsage"]>;
	return () => {
		const next = [ctx.sessionManager.getLeafId(), ctx.model];
		if (key?.every((part, i) => part === next[i])) return usage;
		key = next;
		usage = ctx.getContextUsage();
		return usage;
	};
}

function userHistory(
	sessionManager: Pick<
		ExtensionContext["sessionManager"],
		"buildContextEntries"
	>,
) {
	return sessionManager
		.buildContextEntries()
		.flatMap(sessionEntryToContextMessages)
		.flatMap((message) => {
			if (message.role !== "user") return [];
			const text =
				typeof message.content === "string"
					? message.content
					: message.content
							.filter((block) => block.type === "text")
							.map((block) => block.text)
							.join("");
			return text ? [text] : [];
		});
}

const thinkingTokens = {
	off: "thinkingOff",
	minimal: "thinkingMinimal",
	low: "thinkingLow",
	medium: "thinkingMedium",
	high: "thinkingHigh",
	xhigh: "thinkingXhigh",
	max: "thinkingMax",
} as const;

export function modelLabel(
	ctx: Pick<ExtensionContext, "model" | "thinkingLevel">,
	theme: ChromeTheme,
) {
	const model = ctx.model;
	if (!model) return "";
	const narrow = narrowScreen();
	// Narrow captions drop the provider, including the `claude-` the model id repeats (NS-27; owner, #415).
	const id = narrow
		? plainText(model.id)
				.replace(/^.*\//, "")
				.replace(/^claude-/, "")
		: plainText(model.id);
	const level = ctx.thinkingLevel;
	if (!model.reasoning || !level) return theme.fg("dim", id);
	return (
		theme.fg(thinkingTokens[level], id) +
		theme.fg("dim", narrow ? ` · ${level}` : ` (${level})`)
	);
}
