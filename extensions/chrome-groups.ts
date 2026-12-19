// Pi 1.10.0 internals: Container.childLines.
import {
	type Component,
	type Container,
	type TuiMouseEvent,
	truncateToWidth,
	visibleWidth,
} from "@earendil-works/pi-tui";
import {
	type ChildLines,
	type Head,
	type Indent,
	opensWindow,
	renderChat,
	shared,
	type Target,
} from "./chrome-group-render.ts";
import type { Margin } from "./chrome-messages.ts";
import { sameLines, steady } from "./chrome-message-layout.ts";
import { narrowScreen, spinnerMs, theme } from "./visual-language.ts";

const patched = new Set<Container>();
const hovered = new WeakMap<Container, number>();

type Window = {
	children: readonly Component[];
	parts: readonly (readonly string[])[];
	hinted: boolean;
	chat: ReturnType<typeof renderChat>;
	lines: readonly string[];
	targets: Target[];
	slices: readonly (readonly string[])[];
	offset: number;
};
type View = {
	width: number;
	margin: Margin;
	windows: readonly Window[];
	total: number;
	heads?: Head[];
};
export type Viewport = {
	reveal(line: number, total: number): void;
	restore(): void;
};

const views = new WeakMap<Container, View>();
const cursors = new WeakMap<Container, Head>();
const viewports = new WeakMap<Container, Viewport>();
let current: Container | undefined;
const cursorListeners = new Set<() => void>();

function pointAt(line: string, kind: Head["kind"]) {
	const at = line.search(kind === "group" ? /[+−]/ : /[◆◈]/);
	if (at < 0) return line;
	return `${line.slice(0, at)}${theme().fg("accent", "▸")}${line.slice(at + 1)}`;
}

function rows(
	container: Container,
	window: Window,
	width: number,
	margin: Margin,
): Target[] {
	const { lines, mouse, heads, bodies } = window.chat;
	const owners: { component: Component; y: number; height: number }[] = [];
	for (const { component, height } of mouse)
		for (let y = 0; y < height; y++) owners.push({ component, y, height });
	if (owners.length !== lines.length)
		return mouse.map(({ component, height }) => ({ component, height }));
	const target = (line: number) =>
		visibleWidth(lines[line] ?? "") === 0 && heads.has(line + 1)
			? line + 1
			: line;
	return owners.map((_, line) => ({
		height: 1,
		component: {
			render: () => [],
			invalidate() {},
			handleMouse(event: TuiMouseEvent) {
				const at = target(line);
				if (event.type === "move") {
					const next = heads.has(at) ? at + window.offset : undefined;
					if (hovered.get(container) === next) return undefined;
					if (next === undefined) hovered.delete(container);
					else hovered.set(container, next);
					return { handled: true, render: true };
				}
				if (bodies.has(at) && event.type !== "wheel") return undefined;
				if (
					narrowScreen() &&
					event.type !== "wheel" &&
					!margin.mouse({ ...event, width })
				)
					return undefined;
				const owner = owners[at];
				return owner.component.handleMouse?.({
					...event,
					x: Math.min(
						Math.max(event.x, margin.left),
						margin.left + Math.max(0, margin.width - 1),
					),
					y: owner.y,
					height: owner.height,
				});
			},
		},
	}));
}

function headsOf(view: View) {
	view.heads ??= view.windows.flatMap((window) =>
		[...window.chat.heads.values()].map((head) => ({
			...head,
			row: head.row + window.offset,
		})),
	);
	return view.heads;
}

function windowAt(view: View, row: number) {
	return view.windows.find(
		(window) =>
			row >= window.offset && row < window.offset + window.lines.length,
	);
}

function cursorAt(container: Container) {
	const cursor = cursors.get(container);
	const view = views.get(container);
	if (!cursor || !view) return -1;
	return headsOf(view).findIndex(
		(head) =>
			head.component === cursor.component &&
			head.ordinal === cursor.ordinal &&
			head.kind === cursor.kind,
	);
}

function selected(line: string, width: number) {
	const fitted =
		visibleWidth(line) > width ? truncateToWidth(line, width, "") : line;
	const pad = " ".repeat(Math.max(0, width - visibleWidth(fitted)));
	return theme().bg("selectedBg", fitted + pad);
}

export const transcriptCursor = {
	active() {
		return current !== undefined && cursors.has(current);
	},
	move(delta: -1 | 1) {
		const view = current && views.get(current);
		if (!current || !view) return false;
		const heads = headsOf(view);
		if (heads.length === 0) return false;
		const at = cursorAt(current);
		const next =
			at < 0
				? heads.length - 1
				: Math.min(heads.length - 1, Math.max(0, at + delta));
		const head = heads[next];
		const entering = !cursors.has(current);
		cursors.set(current, head);
		viewports.get(current)?.reveal(head.row, view.total);
		if (entering) for (const listener of cursorListeners) listener();
		return true;
	},
	toggle(rowsOnly = false) {
		const view = current && views.get(current);
		if (!current || !view) return false;
		const selectedHead = headsOf(view)[cursorAt(current)];
		if (rowsOnly && selectedHead?.kind === "group") return false;
		const line = selectedHead?.row;
		if (line === undefined) return false;
		const window = windowAt(view, line);
		const result = window?.targets[
			line - window.offset
		]?.component.handleMouse?.({
			type: "click",
			button: "left",
			x: view.margin.left + (selectedHead?.kind === "row" ? 2 : 0),
			y: 0,
			width: view.width,
			height: 1,
			screenX: view.margin.left + (selectedHead?.kind === "row" ? 2 : 0),
			screenY: 0,
			shift: false,
			alt: false,
			ctrl: false,
		});
		return result !== undefined;
	},
	leave() {
		if (!current || !cursors.has(current)) return;
		cursors.delete(current);
		viewports.get(current)?.restore();
		for (const listener of cursorListeners) listener();
	},
	subscribe(listener: () => void) {
		cursorListeners.add(listener);
		return () => {
			cursorListeners.delete(listener);
		};
	},
};

type Grouped = {
	layout: readonly unknown[];
	windows: readonly Window[];
	clock: number;
	startSequence?: number;
	lines: readonly string[];
	painted?: { point?: number; cursor?: Head; lines: readonly string[] };
};

const openers = new WeakMap<
	Component,
	{ lines: readonly string[]; opens: boolean }
>();

function opens(child: Component, lines: readonly string[]) {
	const known = openers.get(child);
	if (known && sameLines(known.lines, lines)) return known.opens;
	const value = opensWindow(child, lines);
	openers.set(child, { lines, opens: value });
	return value;
}

function stale(
	window: Window,
	children: readonly Component[],
	parts: readonly (readonly string[])[],
	from: number,
	to: number,
) {
	return (
		window.children.length !== to - from ||
		window.children.some(
			(child, i) =>
				child !== children[from + i] ||
				!sameLines(parts[from + i], window.parts[i]),
		)
	);
}

function build(
	container: Container,
	children: readonly Component[],
	parts: readonly (readonly string[])[],
	width: number,
	margin: Margin,
	indent: Indent,
	hinted: boolean,
): Window {
	const chat = renderChat(children, parts, width, indent, hinted);
	const window: Window = {
		children,
		parts,
		hinted,
		chat,
		lines: chat.lines,
		targets: [],
		slices: [],
		offset: 0,
	};
	window.targets = rows(container, window, width, margin);
	let at = 0;
	window.slices = window.targets.map(({ height }) => {
		at += height;
		return chat.lines.slice(at - height, at);
	});
	return window;
}

function repaint(window: Window, width: number) {
	let { lines, slices } = window;
	for (const { row, prefix, label } of window.chat.running) {
		const line = prefix + label.render(width)[0];
		if (line === lines[row]) continue;
		if (lines === window.lines) {
			lines = [...lines];
			slices = [...slices];
		}
		(lines as string[])[row] = line;
		(slices as (readonly string[])[])[row] = [line];
	}
	if (lines === window.lines) return false;
	window.lines = lines;
	window.slices = slices;
	return true;
}

function carried(window: Window, carry: string) {
	if (!carry || window.lines.length === 0) return window;
	const [first, ...rest] = window.slices;
	return {
		lines: [carry + window.lines[0], ...window.lines.slice(1)],
		slices: [[carry + first[0], ...first.slice(1)], ...rest],
	};
}

function unpatch(container: Container) {
	delete (container as Partial<{ render: unknown }>).render;
	delete (container as Partial<{ invalidate: unknown }>).invalidate;
	patched.delete(container);
}

export function patchChat(
	container: Container,
	indent: Indent,
	viewport?: Viewport,
) {
	if (viewport && !viewports.has(container)) viewports.set(container, viewport);
	if (patched.has(container)) return;
	patched.add(container);
	const target = container as unknown as {
		render(width: number): readonly string[];
		invalidate(): void;
		childLines?: ChildLines;
		children: Component[];
	};
	let grouped: Grouped | undefined;
	const paint = steady((width: number) => {
		const margin = indent(width);
		const { children } = target;
		const parts = children.map((child) => child.render(width));
		const layout = [
			width,
			margin.left,
			margin.width,
			narrowScreen(),
			shared.groupToggles,
		];
		const clock = Math.floor(Date.now() / spinnerMs);
		current = container;
		const reuse = layout.every((input, i) => input === grouped?.layout[i])
			? grouped
			: undefined;
		const previous = new Map(
			reuse?.windows.map((window) => [window.children[0], window]),
		);
		const starts = children.flatMap((child, i) =>
			i === 0 || opens(child, parts[i]) ? [i] : [],
		);
		const started = reuse?.startSequence !== shared.startSequence;
		const ticked = reuse?.clock !== clock;
		const windows: Window[] = [];
		let changed = reuse?.windows.length !== starts.length;
		// The latest thought's hint goes to the last window holding a candidate.
		let hint = true;
		for (let w = starts.length - 1; w >= 0; w--) {
			const from = starts[w];
			const to = starts[w + 1] ?? children.length;
			let window = previous.get(children[from]);
			if (
				!window ||
				stale(window, children, parts, from, to) ||
				(started && window.chat.waiting) ||
				(window.chat.candidate && window.hinted !== hint)
			) {
				window = build(
					container,
					children.slice(from, to),
					parts.slice(from, to),
					width,
					margin,
					indent,
					hint,
				);
				changed = true;
			} else if (ticked && repaint(window, width)) changed = true;
			if (window !== reuse?.windows[w]) changed = true;
			if (window.chat.candidate) hint = false;
			windows[w] = window;
		}
		let frame = reuse;
		if (changed || !frame) {
			const lines: string[] = [];
			const owners: Component[] = [];
			const slices: (readonly string[])[] = [];
			let carry = "";
			for (const window of windows) {
				window.offset = lines.length;
				const own = carried(window, carry);
				for (const line of own.lines) lines.push(line);
				for (const { component } of window.targets) owners.push(component);
				for (const slice of own.slices) slices.push(slice);
				carry =
					own.lines.length > 0 ? window.chat.carry : carry + window.chat.carry;
			}
			const last = slices.at(-1);
			if (carry && last?.length) {
				lines[lines.length - 1] += carry;
				slices[slices.length - 1] = [
					...last.slice(0, -1),
					last[last.length - 1] + carry,
				];
			}
			target.childLines = { width, children: owners, parts: slices, lines };
			views.set(container, { width, margin, windows, total: lines.length });
			frame = { layout, windows, clock, lines };
			grouped = frame;
		}
		frame.clock = clock;
		frame.startSequence = shared.startSequence;
		const { painted } = frame;
		const point = hovered.get(container);
		const cursorHead = cursors.get(container);
		if (painted && painted.point === point && painted.cursor === cursorHead)
			return painted.lines;
		const view = views.get(container) as View;
		const kindAt = (row: number) => {
			const window = windowAt(view, row);
			return window?.chat.heads.get(row - window.offset)?.kind;
		};
		const cursor = cursorHead
			? headsOf(view)[cursorAt(container)]?.row
			: undefined;
		const edge = narrowScreen() ? margin.left + margin.width : width;
		const lines = [...frame.lines];
		const pointed = point === undefined ? undefined : kindAt(point);
		if (point !== undefined && pointed)
			lines[point] = pointAt(lines[point], pointed);
		if (cursor !== undefined) {
			const line = frame.lines[cursor];
			const kind = kindAt(cursor);
			lines[cursor] = selected(
				pointAt(line, kind ?? "row"),
				kind === "group" && /failed/.test(line) && visibleWidth(line) > edge
					? visibleWidth(line)
					: edge,
			);
		}
		frame.painted = { point, cursor: cursorHead, lines };
		return lines;
	});
	const invalidate = target.invalidate;
	target.invalidate = () => {
		grouped = undefined;
		invalidate.call(container);
	};
	target.render = (width: number) => {
		try {
			return paint(width);
		} catch {
			unpatch(container);
			return target.render(width);
		}
	};
}

export function restoreChat() {
	for (const container of patched) {
		unpatch(container);
		cursors.delete(container);
	}
	patched.clear();
	current = undefined;
}
