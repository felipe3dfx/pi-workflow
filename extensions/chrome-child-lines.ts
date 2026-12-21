// Pi 1.11.0 internals: Container.childLines, the ChildLines class it holds and
// that class's entries.
import { type Component, Container } from "@earendil-works/pi-tui";

type Entry =
	| { kind: "lines"; lines: readonly string[] }
	| { kind: "nested"; childLines: ChildLines };
type ChildLines = {
	height: number;
	children: readonly Component[];
	entries: readonly Entry[];
};
type ChildLinesClass = new (
	width: number,
	children: readonly Component[],
	entries: readonly Entry[],
) => ChildLines;
type Host = { childLines?: ChildLines };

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

export function writeChildLines(
	container: object,
	width: number,
	children: readonly Component[],
	parts: readonly (readonly string[])[],
) {
	(container as Host).childLines = new (resolveClass())(
		width,
		children,
		parts.map((lines) => ({ kind: "lines", lines })),
	);
}

export function readChildLines(container: object) {
	const layout = (container as Host).childLines;
	if (!layout) return undefined;
	return {
		height: layout.height,
		children: layout.children.map((component, index) => {
			const entry = layout.entries[index];
			return {
				component,
				height:
					entry.kind === "nested"
						? entry.childLines.height
						: entry.lines.length,
			};
		}),
	};
}
