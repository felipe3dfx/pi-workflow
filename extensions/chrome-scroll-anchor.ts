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

function liveAnchor(scroll: ScrollState) {
	const { contentLines, resizeAnchor, currentScrollTop, followingEnd } = scroll;
	const content = childLinesOf(scroll.child);
	if (!content || followingEnd) return undefined;
	try {
		const held = moveAnchor(content, resizeAnchor);
		if (held || !contentLines || content.width === contentLines.width)
			return held;
		return moveAnchor(content, contentLines.anchorAt(currentScrollTop));
	} catch {
		// Without these internals Pi's own anchor stands.
		return resizeAnchor;
	}
}

// Pi looks for the top row's block only at its old path, and forgets the anchor
// when the content changes at the same width. A manual scroll clears the anchor
// or starts following the end before the next layout, so none is held through
// one, and only that scroll may start following while the anchor's block lasts.
export function wrapUpdateLayout(original: PatchMethod) {
	const layOut = original as (this: ScrollState, ...args: unknown[]) => void;
	return function (this: ScrollState, ...args: unknown[]) {
		const live = liveAnchor(this);
		if (live || this.resizeAnchor)
			this.followSuppressedAtEnd = live !== undefined;
		this.resizeAnchor = live;
		layOut.apply(this, args);
		if (live) this.resizeAnchor = live;
	} as PatchMethod;
}
