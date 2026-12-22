// Pi 1.11.0 internals: InteractiveMode.chatContainer, whose child lines,
// handleMouse and invalidate this module replaces.
import {
	type Component,
	type Container,
	type TuiMouseEvent,
	truncateToWidth,
	visibleWidth,
} from "@earendil-works/pi-tui";
import {
	type ChildLines,
	createChildLines,
	replaceChildLines,
	restoreChildLines,
	withLine,
} from "./chrome-child-lines.ts";
import {
	type Head,
	type Indent,
	enterAfter,
	renderChat,
	shared,
} from "./chrome-group-render.ts";
import type { Margin } from "./chrome-messages.ts";
import { sameLines } from "./chrome-message-layout.ts";
import { narrowScreen, theme } from "./visual-language.ts";

const patched = new Set<Container>();
const hovered = new WeakMap<Container, number>();

type Window = {
	children: readonly Component[];
	parts: readonly (readonly string[])[];
	hinted: boolean;
	enter: boolean;
	chat: ReturnType<typeof renderChat>;
	offset: number;
};
type View = {
	width: number;
	margin: Margin;
	windows: readonly Window[];
	parts: readonly ChildLines[];
	layout: ChildLines;
	heads?: Head[];
	painted?: { point?: number; cursor?: Head; layout: ChildLines };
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

function spot(view: View, line: number) {
	const window = view.windows.find(
		({ offset, chat }) => line >= offset && line < offset + chat.layout.height,
	);
	return window && { window, row: line - window.offset };
}

function lineAt(view: View, line: number) {
	const at = spot(view, line);
	return at?.window.chat.layout.joinLines()[at.row] ?? "";
}

function kindAt(view: View, line: number) {
	const at = spot(view, line);
	return at?.window.chat.heads.get(at.row)?.kind;
}

function route(container: Container, line: number, event: TuiMouseEvent) {
	const view = views.get(container);
	if (!view) return undefined;
	const below = spot(view, line + 1);
	const at =
		visibleWidth(lineAt(view, line)) === 0 &&
		below?.window.chat.heads.has(below.row)
			? below
			: spot(view, line);
	if (!at) return undefined;
	const { heads, bodies, mouse } = at.window.chat;
	if (event.type === "move") {
		const next = heads.has(at.row) ? at.window.offset + at.row : undefined;
		if (hovered.get(container) === next) return undefined;
		if (next === undefined) hovered.delete(container);
		else hovered.set(container, next);
		return { handled: true, render: true };
	}
	if (bodies.has(at.row) && event.type !== "wheel") return undefined;
	const { margin, width } = view;
	if (
		narrowScreen() &&
		event.type !== "wheel" &&
		!margin.mouse({ ...event, width })
	)
		return undefined;
	let y = at.row;
	for (const { component, height } of mouse) {
		if (y >= height) {
			y -= height;
			continue;
		}
		return component.handleMouse?.({
			...event,
			x: Math.min(
				Math.max(event.x, margin.left),
				margin.left + Math.max(0, margin.width - 1),
			),
			y,
			height,
		});
	}
	return undefined;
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
		viewports.get(current)?.reveal(head.row, view.layout.height);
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
		const result = route(current, line, {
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

type EnterCache = WeakMap<
	Component,
	{ lines: readonly string[]; enter: boolean | undefined }
>;

function cachedEnter(
	enterCache: EnterCache,
	child: Component,
	lines: readonly string[],
) {
	const known = enterCache.get(child);
	if (known && sameLines(known.lines, lines)) return known.enter;
	const value = enterAfter(child, lines);
	enterCache.set(child, { lines, enter: value });
	return value;
}

function stale(
	window: Window,
	children: readonly Component[],
	parts: readonly (readonly string[])[],
	from: number,
	to: number,
	changed: ReadonlySet<Component>,
) {
	return (
		window.children.length !== to - from ||
		window.children.some(
			(child, i) =>
				child !== children[from + i] ||
				changed.has(child) ||
				!sameLines(parts[from + i], window.parts[i]),
		)
	);
}

function build(
	children: readonly Component[],
	parts: readonly (readonly string[])[],
	width: number,
	indent: Indent,
	hinted: boolean,
	enter: boolean,
): Window {
	return {
		children,
		parts,
		hinted,
		enter,
		chat: renderChat(children, parts, width, indent, hinted, enter),
		offset: 0,
	};
}

function repaint({ chat }: Window, width: number) {
	for (const { row, prefix, suffix, label } of chat.running) {
		const line = prefix + label.render(width)[0] + suffix;
		if (line !== chat.layout.joinLines()[row])
			chat.layout = withLine(chat.layout, row, line);
	}
}

function unpatch(container: Container) {
	restoreChildLines(container);
	delete (container as Partial<{ handleMouse: unknown }>).handleMouse;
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
		handleMouse(event: TuiMouseEvent): unknown;
		invalidate(): void;
		children: Component[];
	};
	let layout: readonly unknown[] = [];
	let known = new WeakMap<Component, Window>();
	let enterCache: EnterCache = new WeakMap();
	let view: View | undefined;
	const paint = (width: number) => {
		const margin = indent(width);
		const { children } = target;
		const parts = children.map((child) => child.render(width));
		const inputs = [
			width,
			margin.left,
			margin.width,
			narrowScreen(),
			shared.groupToggles,
		];
		current = container;
		if (inputs.some((input, i) => input !== layout[i])) {
			layout = inputs;
			known = new WeakMap();
			enterCache = new WeakMap();
			view = undefined;
		}
		const changed = new Set(
			children.filter((child) => shared.changedTools?.delete(child)),
		);
		for (const child of changed) enterCache.delete(child);
		const enters = new Map<number, boolean>();
		const ends = children.flatMap((child, i) => {
			const enter = cachedEnter(enterCache, child, parts[i]);
			if (enter !== undefined) enters.set(i + 1, enter);
			return i === children.length - 1 || enter !== undefined ? [i + 1] : [];
		});
		const windows: Window[] = [];
		let hint = true;
		for (let w = ends.length - 1; w >= 0; w--) {
			const from = ends[w - 1] ?? 0;
			const enter = enters.get(from) ?? false;
			let window = known.get(children[from]);
			if (
				!window ||
				window.enter !== enter ||
				stale(window, children, parts, from, ends[w], changed) ||
				(window.chat.hintable && window.hinted !== hint)
			) {
				window = build(
					children.slice(from, ends[w]),
					parts.slice(from, ends[w]),
					width,
					indent,
					hint,
					enter,
				);
				known.set(children[from], window);
			} else repaint(window, width);
			if (window.chat.hintable) hint = false;
			windows[w] = window;
		}
		const shown = view?.parts;
		if (
			!view ||
			shown?.length !== windows.length ||
			windows.some(({ chat }, w) => chat.layout !== shown[w])
		) {
			let height = 0;
			for (const window of windows) {
				window.offset = height;
				height += window.chat.layout.height;
			}
			const layouts = windows.map(({ chat }) => chat.layout);
			view = {
				width,
				margin,
				windows,
				parts: layouts,
				layout: createChildLines(
					width,
					windows.map((window) => window.children[0]),
					layouts,
				),
			};
			views.set(container, view);
		}
		const { painted } = view;
		const point = hovered.get(container);
		const cursorHead = cursors.get(container);
		if (painted && painted.point === point && painted.cursor === cursorHead)
			return painted.layout;
		const cursor = cursorHead
			? headsOf(view)[cursorAt(container)]?.row
			: undefined;
		const edge = narrowScreen() ? margin.left + margin.width : width;
		let painting = view.layout;
		const pointed = point === undefined ? undefined : kindAt(view, point);
		if (point !== undefined && pointed)
			painting = withLine(
				painting,
				point,
				pointAt(lineAt(view, point), pointed),
			);
		if (cursor !== undefined) {
			const line = lineAt(view, cursor);
			const kind = kindAt(view, cursor);
			painting = withLine(
				painting,
				cursor,
				selected(
					pointAt(line, kind ?? "row"),
					kind === "group" && /failed/.test(line) && visibleWidth(line) > edge
						? visibleWidth(line)
						: edge,
				),
			);
		}
		view.painted = { point, cursor: cursorHead, layout: painting };
		return painting;
	};
	if (!replaceChildLines(container, paint, () => unpatch(container))) return;
	const invalidate = target.invalidate;
	target.invalidate = () => {
		known = new WeakMap();
		enterCache = new WeakMap();
		view = undefined;
		invalidate.call(container);
	};
	target.handleMouse = (event) =>
		event.y < 0 || event.y >= event.height
			? undefined
			: route(container, event.y, event);
}

export function restoreChat() {
	for (const container of patched) {
		unpatch(container);
		cursors.delete(container);
	}
	patched.clear();
	current = undefined;
}
