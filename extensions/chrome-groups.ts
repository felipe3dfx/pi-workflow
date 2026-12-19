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
	renderChat,
	shared,
	type Target,
} from "./chrome-group-render.ts";
import type { Margin } from "./chrome-messages.ts";
import { sameLines, steady } from "./chrome-message-layout.ts";
import { narrowScreen, spinnerMs, theme } from "./visual-language.ts";

export {
	markCard,
	markThought,
	markToggle,
	markToolStarted,
	toolKind,
} from "./chrome-group-render.ts";

const patched = new Set<Container>();
const hovered = new WeakMap<Container, number>();

type View = {
	width: number;
	margin: Margin;
	heads: Head[];
	targets: Target[];
	total: number;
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
	chat: ReturnType<typeof renderChat>,
	width: number,
	margin: Margin,
): Target[] {
	const { lines, mouse, heads, bodies } = chat;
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
					const next = heads.has(at) ? at : undefined;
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

function cursorAt(container: Container) {
	const cursor = cursors.get(container);
	const view = views.get(container);
	if (!cursor || !view) return -1;
	return view.heads.findIndex(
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
		if (!current || !view || view.heads.length === 0) return false;
		const at = cursorAt(current);
		const next =
			at < 0
				? view.heads.length - 1
				: Math.min(view.heads.length - 1, Math.max(0, at + delta));
		const head = view.heads[next];
		const entering = !cursors.has(current);
		cursors.set(current, head);
		viewports.get(current)?.reveal(head.row, view.total);
		if (entering) for (const listener of cursorListeners) listener();
		return true;
	},
	toggle(rowsOnly = false) {
		const view = current && views.get(current);
		if (!current || !view) return false;
		const selectedHead = view.heads[cursorAt(current)];
		if (rowsOnly && selectedHead?.kind === "group") return false;
		const line = selectedHead?.row;
		if (line === undefined) return false;
		const result = view.targets[line]?.component.handleMouse?.({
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
	inputs: readonly unknown[];
	parts: readonly (readonly string[])[];
	clock?: number;
	chat: ReturnType<typeof renderChat>;
	heads: Head[];
	painted?: { point?: number; cursor?: Head; lines: readonly string[] };
};

function regroups(
	grouped: Grouped,
	inputs: readonly unknown[],
	parts: readonly (readonly string[])[],
	clock: number,
) {
	return (
		(grouped.clock !== undefined && grouped.clock !== clock) ||
		grouped.inputs.length !== inputs.length ||
		inputs.some((input, i) => input !== grouped.inputs[i]) ||
		parts.some((lines, i) => !sameLines(lines, grouped.parts[i]))
	);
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
		const inputs = [
			width,
			margin.left,
			margin.width,
			narrowScreen(),
			shared.groupToggles,
			shared.startSequence,
			...children,
		];
		// The clock is an input only while a group header spins: an idle
		// transcript would otherwise regroup on every spinner tick.
		const clock = Math.floor(Date.now() / spinnerMs);
		current = container;
		if (!grouped || regroups(grouped, inputs, parts, clock)) {
			const chat = renderChat(children, parts, width, indent);
			const targets = rows(container, chat, width, margin);
			let at = 0;
			target.childLines = {
				width,
				children: targets.map(({ component }) => component),
				parts: targets.map(({ height }) => {
					at += height;
					return chat.lines.slice(at - height, at);
				}),
				lines: chat.lines,
			};
			const heads = [...chat.heads.values()];
			views.set(container, {
				width,
				margin,
				heads,
				targets,
				total: chat.lines.length,
			});
			grouped = {
				inputs,
				parts,
				clock: chat.spinning ? clock : undefined,
				chat,
				heads,
			};
		}
		const { chat, heads, painted } = grouped;
		const point = hovered.get(container);
		const cursorHead = cursors.get(container);
		if (painted && painted.point === point && painted.cursor === cursorHead)
			return painted.lines;
		const cursor = heads[cursorAt(container)]?.row;
		const edge = narrowScreen() ? margin.left + margin.width : width;
		const lines = chat.lines.map((line, i) => {
			if (i === cursor)
				return selected(
					pointAt(line, chat.heads.get(i)?.kind ?? "row"),
					chat.heads.get(i)?.kind === "group" &&
						/failed/.test(line) &&
						visibleWidth(line) > edge
						? visibleWidth(line)
						: edge,
				);
			return i === point && chat.heads.has(point)
				? pointAt(line, chat.heads.get(i)?.kind ?? "row")
				: line;
		});
		grouped.painted = { point, cursor: cursorHead, lines };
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
