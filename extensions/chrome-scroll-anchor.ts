// Pi 1.11.0 internals: ScrollView.updateLayout, child, contentLines,
// resizeAnchor, currentScrollTop, followingEnd and followSuppressedAtEnd.
import {
	type Anchor,
	type ChildLines,
	childLinesOf,
	moveAnchor,
} from "./chrome-child-lines.ts";
import type { PatchMethod } from "./chrome-patch.ts";

type ScrollState = {
	child?: object;
	contentLines?: ChildLines;
	resizeAnchor?: Anchor;
	currentScrollTop: number;
	followingEnd: boolean;
	followSuppressedAtEnd: boolean;
};

function anchorIn(content: ChildLines, scroll: ScrollState) {
	const { contentLines, resizeAnchor, currentScrollTop } = scroll;
	return (
		moveAnchor(content, resizeAnchor) ??
		moveAnchor(content, contentLines?.anchorAt(currentScrollTop))
	);
}

// Pi looks for the top row's block only at its old path, and forgets the anchor
// when the content changes at the same width. A manual scroll clears the anchor
// or starts following the end before the next layout, so none is held through
// one, and only that scroll may start following while one is held.
export function wrapUpdateLayout(original: PatchMethod) {
	const layOut = original as (this: ScrollState, ...args: unknown[]) => void;
	return function (this: ScrollState, ...args: unknown[]) {
		const held = this.resizeAnchor;
		const previous = this.contentLines;
		const content = childLinesOf(this.child);
		const resized = previous !== undefined && content?.width !== previous.width;
		if (resized && content && !this.followingEnd) {
			try {
				this.resizeAnchor = anchorIn(content, this);
			} catch {
				// Without these internals Pi's own anchor stands.
			}
		}
		if (this.resizeAnchor && !this.followingEnd)
			this.followSuppressedAtEnd = true;
		layOut.apply(this, args);
		if (!resized && !this.followingEnd) this.resizeAnchor ??= held;
	} as PatchMethod;
}
