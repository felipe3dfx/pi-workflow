// Pi 1.11.0 internals: Container.childLines, the ChildLines class it holds,
// that class's entries and anchors, and Container's method under the symbol
// described as "renderChildLines".
import { type Component, Container } from "@earendil-works/pi-tui";

type Entry =
	| { kind: "lines"; lines: readonly string[] }
	| { kind: "nested"; childLines: ChildLines };
// Pi keeps the one it laid out last to find the top row again after a resize,
// so none changes once a render has returned it.
export type ChildLines = {
	readonly width: number;
	readonly height: number;
	readonly children: readonly Component[];
	readonly entries: readonly Entry[];
	joinLines(): readonly string[];
	anchorAt(row: number): Anchor | undefined;
	rowOf(anchor: Anchor): number | undefined;
};
export type Anchor = { path: readonly number[]; component: Component };
type ChildLinesClass = new (
	width: number,
	children: readonly Component[],
	entries: readonly Entry[],
) => ChildLines;
type Host = { childLines?: ChildLines };
type Render = (width: number) => ChildLines;

let childLinesClass: ChildLinesClass | undefined;

// pi-tui's index does not export the class, and Pi calls its methods, so a
// plain object of the same shape is not enough.
function resolveClass() {
	if (!childLinesClass) {
		const probe = new Container();
		probe.render(1);
		childLinesClass = (probe as unknown as Required<Host>).childLines
			.constructor as ChildLinesClass;
	}
	return childLinesClass;
}

const renderSymbol = Object.getOwnPropertySymbols(Container.prototype).find(
	({ description }) => description === "renderChildLines",
);

function heightOf(entry: Entry) {
	return entry.kind === "nested" ? entry.childLines.height : entry.lines.length;
}

export function createChildLines(
	width: number,
	children: readonly Component[],
	parts: readonly (readonly string[] | ChildLines)[],
) {
	return new (resolveClass())(
		width,
		children,
		parts.map((part) =>
			"joinLines" in part
				? { kind: "nested", childLines: part }
				: { kind: "lines", lines: part },
		),
	);
}

export function withLine(
	layout: ChildLines,
	row: number,
	line: string,
): ChildLines {
	let at = row;
	const index = layout.entries.findIndex((entry) => {
		const height = heightOf(entry);
		if (at < height) return true;
		at -= height;
		return false;
	});
	const entry = layout.entries[index];
	const changed: Entry =
		entry.kind === "nested"
			? { kind: "nested", childLines: withLine(entry.childLines, at, line) }
			: { kind: "lines", lines: entry.lines.with(at, line) };
	return new (resolveClass())(
		layout.width,
		layout.children,
		layout.entries.with(index, changed),
	);
}

// Pi takes a container's child lines, instead of its whole output as one block,
// only while its render is Container's own.
export function replaceChildLines(
	container: Container,
	render: Render,
	restore: () => void,
) {
	if (!renderSymbol) return false;
	const host = container as unknown as Host & Record<symbol, Render>;
	host[renderSymbol] = (width) => {
		try {
			host.childLines = render(width);
			return host.childLines;
		} catch {
			restore();
			return host[renderSymbol](width);
		}
	};
	return true;
}

export function restoreChildLines(container: Container) {
	if (renderSymbol)
		delete (container as unknown as Partial<Record<symbol, Render>>)[
			renderSymbol
		];
}

export function writeChildLines(
	container: object,
	width: number,
	children: readonly Component[],
	parts: readonly (readonly string[])[],
) {
	(container as Host).childLines = createChildLines(width, children, parts);
}

export function childLinesOf(container: object | undefined) {
	return (container as Host | undefined)?.childLines;
}

function pathTo(
	layout: ChildLines,
	component: Component,
): number[] | undefined {
	for (const [index, entry] of layout.entries.entries()) {
		if (entry.kind === "nested") {
			const below = pathTo(entry.childLines, component);
			if (below) return [index, ...below];
		} else if (layout.children[index] === component) return [index];
	}
	return undefined;
}

export function moveAnchor(layout: ChildLines, anchor: Anchor | undefined) {
	if (!anchor || layout.rowOf(anchor) !== undefined) return anchor;
	const path = pathTo(layout, anchor.component);
	return path && { ...anchor, path };
}

export function readChildLines(container: object) {
	const layout = childLinesOf(container);
	if (!layout) return undefined;
	return {
		height: layout.height,
		children: layout.children.map((component, index) => ({
			component,
			height: heightOf(layout.entries[index]),
		})),
	};
}
