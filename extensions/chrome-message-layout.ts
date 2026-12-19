import {
	Box,
	type Component,
	Container,
	type TuiMouseEvent,
	stripTerminalSequences,
	truncateToWidth,
	visibleWidth,
	wrapTextWithAnsi,
} from "@earendil-works/pi-tui";
import { narrowScreen, theme } from "./visual-language.ts";

const minTextWidth = 20;
const stampGap = 2;
export const assistantInset = 3;
export const blockRight = 1;

function edgeFor(edge: number, outer: number) {
	return Math.min(edge, Math.max(0, Math.floor((outer - minTextWidth) / 2)));
}

export type Pointer = { x: number; width: number };

export type Margin = {
	left: number;
	right: number;
	width: number;
	mouse<E extends Pointer>(event: E): E | undefined;
};

export function blockMargin(
	edge: number,
	outer: number,
	narrowRight = blockRight,
): Margin {
	const side = edgeFor(edge, outer);
	const narrow = narrowScreen();
	const left = narrow ? 0 : side;
	const right = narrow ? narrowRight : side;
	return {
		left,
		right,
		width: Math.max(0, outer - left - right),
		mouse(event) {
			const width = event.width - left - right;
			const x = event.x - left;
			if (x < 0 || x >= width) return undefined;
			return { ...event, x, width };
		},
	};
}

export function sameLines(a: readonly string[], b: readonly string[]) {
	return (
		a === b || (a.length === b.length && a.every((line, i) => line === b[i]))
	);
}

export function steady<Lines extends readonly string[]>(
	render: (width: number) => Lines,
) {
	let last: Lines | undefined;
	return (width: number) => {
		const lines = render(width);
		if (!last || !sameLines(last, lines)) last = lines;
		return last;
	};
}

export function lane() {
	return narrowScreen() ? "  " : "";
}

type Frame = { first: string; rest: string; stamp?: string; trail?: number };

// Where the last narrow render floated the stamp: its row, its first column
// and whether that row is one of its own below the text.
type Placement = { width: number; row: number; x: number; ownRow: boolean };

// Below 60 columns a message's text blocks show one stamp, on the last block
// that renders text at this width, which its source alone cannot tell. The
// first block renders the whole group each frame and the rest reuse its rows.
export class StampGroup {
	blocks: Framed[] = [];
	rows = new Map<Framed, readonly string[]>();
	width?: number;
	recipient?: Framed;

	take(block: Framed, width: number) {
		if (
			block === this.blocks[0] ||
			this.width !== width ||
			!this.rows.has(block)
		)
			this.prepare(width);
		const rows = this.rows.get(block) ?? [];
		this.rows.delete(block);
		return { rows, carries: this.recipient === block };
	}

	prepare(width: number) {
		this.width = width;
		this.rows.clear();
		for (const block of this.blocks)
			this.rows.set(block, block.child.render(block.geometry(width).inner));
		this.recipient = this.blocks.findLast((block) =>
			this.rows.get(block)?.some(visibleRow),
		);
	}
}

export class Framed implements Component {
	child: Component;
	host = new Container();
	frame: () => Frame;
	edge: number;
	narrowRight: number;
	placement?: Placement;
	stampGroup?: StampGroup;
	inside?: { key: unknown[]; lines: string[]; placement?: Placement };
	outside?: { left: number; inside: string[]; lines: string[] };

	constructor(child: Component, frame: () => Frame, edge = 0, narrowRight = 0) {
		this.child = child;
		this.host.addChild(child);
		this.frame = frame;
		this.edge = edge;
		this.narrowRight = narrowRight;
	}

	render(outer: number) {
		const { left, width } = blockMargin(this.edge, outer, this.narrowRight);
		const inside = this.renderInside(width);
		if (left === 0) return inside;
		if (this.outside?.left !== left || this.outside.inside !== inside) {
			const margin = " ".repeat(left);
			this.outside = {
				left,
				inside,
				lines: inside.map((line) => margin + line),
			};
		}
		return this.outside.lines;
	}

	// Rendering and clicks share this geometry: the content starts after the
	// prefix unless the width cannot hold it, and only wide screens reserve the
	// stamp's columns beside the first line.
	geometry(width: number) {
		const { first, rest, stamp = "", trail = 0 } = this.frame();
		const prefix = visibleWidth(first);
		const fits = width - prefix >= 1;
		const offset = fits ? prefix : 0;
		const reserve = stamp ? stampGap + visibleWidth(stamp) + trail : 0;
		const narrow = narrowScreen();
		const reserved =
			!narrow && reserve > 0 && width - prefix - reserve >= minTextWidth;
		const inner = width - offset - (reserved ? reserve : 0);
		return { first, rest, stamp, trail, fits, offset, inner, narrow, reserved };
	}

	renderInside(width: number) {
		const frame = this.geometry(width);
		const { first, rest, stamp, trail, fits, offset, inner, narrow } = frame;
		const floats = narrow && fits && stamp !== "";
		const { rows, carries } =
			floats && this.stampGroup
				? this.stampGroup.take(this, width)
				: { rows: this.child.render(inner), carries: true };
		const key = [width, narrow, first, rest, stamp, trail, rows, carries];
		const cached = this.inside;
		if (cached?.key.every((part, i) => part === key[i])) {
			this.placement = cached.placement;
			return cached.lines;
		}
		this.placement = undefined;
		const lines = rows.map((line, i) =>
			fits ? (i === 0 ? first : rest) + line : line,
		);
		const tail = `${stamp}${" ".repeat(trail)}`;
		if (frame.reserved && lines.length > 0) {
			const pad = Math.max(0, offset + inner - visibleWidth(lines[0]));
			lines[0] += `${" ".repeat(pad + stampGap)}${tail}`;
		} else if (floats && carries) {
			const x = width - visibleWidth(tail);
			if (x >= 0) this.placement = placeFloatingStamp(lines, tail, x, width);
		}
		this.inside = {
			key,
			lines: lines.map((line) => truncateToWidth(line, width)),
			placement: this.placement,
		};
		return this.inside.lines;
	}

	handleMouse(event: TuiMouseEvent) {
		const inside = blockMargin(this.edge, event.width, this.narrowRight).mouse(
			event,
		);
		if (!inside) return undefined;
		const { width } = inside;
		const { offset, inner, narrow } = this.geometry(width);
		const x = inside.x - offset;
		if (x < 0 || x >= inner || event.y < 0 || event.y >= event.height)
			return undefined;
		const placement = this.placement;
		if (
			narrow &&
			placement?.width === width &&
			event.y === placement.row &&
			inside.x >= placement.x
		)
			return undefined;
		return this.host.handleMouse({ ...inside, x, width: inner });
	}

	invalidate() {
		this.inside = undefined;
		this.outside = undefined;
		this.child.invalidate?.();
	}
}

function visibleRow(line: string) {
	return stripTerminalSequences(line).trim() !== "";
}

function placeFloatingStamp(
	lines: string[],
	tail: string,
	x: number,
	width: number,
): Placement | undefined {
	const last = lines.findLastIndex(visibleRow);
	if (last < 0) return undefined;
	const text = lines[last].trimEnd();
	const used = visibleWidth(text);
	const ownRow = used + stampGap > x;
	const row = ownRow ? last + 1 : last;
	if (ownRow) lines.splice(row, 0, `${" ".repeat(x)}${tail}`);
	else lines[row] = `${text}${" ".repeat(x - used)}${tail}`;
	return { width, row, x, ownRow };
}

function clock(timestamp: number | undefined) {
	if (timestamp === undefined || !Number.isFinite(timestamp)) return "";
	const date = new Date(timestamp);
	const hours = date.getHours();
	const minutes = String(date.getMinutes()).padStart(2, "0");
	return `${hours % 12 || 12}:${minutes} ${hours < 12 ? "AM" : "PM"}`;
}

export function stamp(timestamp: number | undefined) {
	const text = clock(timestamp);
	return text ? theme().fg("dim", text) : "";
}

const narrowUserPadding = 1;
const userBand = 1;

function promptLines(text: string, width: number) {
	const lines = text.replace(/\t/g, "   ").trimEnd().split("\n");
	const indents = lines
		.slice(1)
		.filter((line) => line.trim())
		.map((line) => line.length - line.trimStart().length);
	const cut = indents.length > 0 ? Math.min(...indents) : 0;
	return lines.flatMap((line, i) => {
		const body = i === 0 ? line : line.slice(cut);
		const content = body.trimStart();
		if (!content) return [""];
		const pad = " ".repeat(
			Math.max(0, Math.min(body.length - content.length, 8, width - 1)),
		);
		return wrapTextWithAnsi(content, Math.max(1, width - pad.length)).map(
			(part) => pad + theme().fg("text", part),
		);
	});
}

export class DensityAwareBox extends Box {
	widePaddingX: number;
	appliedPaddingX: number;
	prompt: Framed;
	trimmed?: { from: readonly string[]; lines: readonly string[] };

	constructor(
		widePaddingX: number,
		bg: (text: string) => string,
		prompt: Framed,
	) {
		super(widePaddingX, userBand, bg);
		this.widePaddingX = widePaddingX;
		this.appliedPaddingX = widePaddingX;
		this.prompt = prompt;
		this.addChild(prompt);
	}

	render(width: number) {
		const pad = narrowScreen() ? narrowUserPadding : this.widePaddingX;
		if (pad !== this.appliedPaddingX) {
			this.appliedPaddingX = pad;
			this.setPaddingX(pad);
		}
		const lines = super.render(width);
		// A stamp on a row of its own takes the bottom background row's place.
		if (!this.prompt.placement?.ownRow) return lines;
		if (this.trimmed?.from !== lines)
			this.trimmed = {
				from: lines,
				lines: lines.slice(0, lines.length - userBand),
			};
		return this.trimmed.lines;
	}
}

export class PromptText implements Component {
	readonly text: string;
	cache?: { width: number; lines: string[] };

	constructor(text: string) {
		this.text = text;
	}

	render(width: number) {
		if (this.cache?.width !== width)
			this.cache = { width, lines: promptLines(this.text, width) };
		return this.cache.lines;
	}

	invalidate() {
		this.cache = undefined;
	}
}
