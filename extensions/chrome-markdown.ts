// Replicates the logic of Pi 1.8.0 (Markdown.renderList and the code case of Markdown.renderToken).
import {
	type Markdown,
	type MarkdownTheme,
	visibleWidth,
	wrapTextWithAnsi,
} from "@earendil-works/pi-tui";

import type { PatchMethod } from "./chrome-patch.ts";
import { initializedTheme, narrowScreen, themeVar } from "./visual-language.ts";

const COMPACT = Symbol.for("pi-workflow:chrome-messages:compact-markdown");

// The mark keeps the density of the last render, which Pi's render cache
// does not key on.
// tableShrink is the width the compact list prefixes save over Pi's around
// the item token being rendered; only its tables give it back.
type CompactMark = { narrow?: boolean; tableShrink?: number };

function compactMark(markdown: unknown) {
	return (markdown as Record<symbol, CompactMark> | undefined)?.[COMPACT];
}

export function markCompactMarkdown(markdown: Markdown) {
	(markdown as unknown as Record<symbol, CompactMark>)[COMPACT] = {};
	return markdown;
}

function shouldCompactMarkdown(markdown: unknown) {
	return narrowScreen() && compactMark(markdown) !== undefined;
}

const headingColors = [
	themeVar("heading1", "mdHeading"),
	themeVar("blue", "mdHeading"),
	themeVar("heading3", "mdHeading"),
	themeVar("muted", "mdHeading"),
	themeVar("faint", "mdHeading"),
	themeVar("heading6", "mdHeading"),
];

type MarkdownToken = { type?: string; depth?: number };
type CodeToken = { text: string; lang?: string };
type ListItem = { task?: boolean; checked?: boolean; tokens: MarkdownToken[] };
type ListToken = {
	items: ListItem[];
	ordered?: boolean;
	start?: number | "";
	loose?: boolean;
};
type MarkdownSelf = {
	theme: MarkdownTheme;
	renderToken(
		token: MarkdownToken,
		width: number,
		nextTokenType?: string,
		styleContext?: unknown,
	): string[];
	renderList(
		token: ListToken,
		depth: number,
		width: number,
		styleContext?: unknown,
	): string[];
};

const codeRail = "▎";

// Pi draws the code rows, highlighted or not, without indent and without a
// successor; only its two fence rows are dropped.
function railedCode(
	self: MarkdownSelf,
	render: (...args: unknown[]) => unknown,
	token: CodeToken,
	width: number,
	nextTokenType: string | undefined,
	styleContext: unknown,
) {
	const saved = self.theme;
	let code: string[];
	try {
		self.theme = { ...saved, codeBlockIndent: "" };
		code = (
			render.call(self, token, width, undefined, styleContext) as string[]
		).slice(1, -1);
	} finally {
		self.theme = saved;
	}
	// Each code line drops the rail's space, then the rail, rather than leave
	// a double-width character on a row wider than the room beside it.
	const rails = [
		`${saved.codeBlockBorder(codeRail)} `,
		saved.codeBlockBorder(codeRail),
	];
	const lines = code.flatMap((line) => {
		for (const rail of rails) {
			const room = width - visibleWidth(rail);
			if (room < 1) continue;
			const rows = wrapTextWithAnsi(line, room);
			if (rows.every((row) => visibleWidth(row) <= room))
				return rows.map((row) => rail + row);
		}
		return wrapTextWithAnsi(line, Math.max(1, width));
	});
	if (nextTokenType && nextTokenType !== "space") lines.push("");
	return lines;
}

function compactList(
	this: MarkdownSelf,
	token: ListToken,
	depth: number,
	width: number,
	styleContext?: { stylePrefix?: string },
) {
	// Only the assistant Markdown built here compacts, and it never asks Pi to
	// preserve the source list markers.
	const lines: string[] = [];
	const mark = compactMark(this) as CompactMark;
	const outerShrink = mark.tableShrink ?? 0;
	const indent = "  ".repeat(depth);
	const startNumber = typeof token.start === "number" ? token.start : 1;
	token.items.forEach((item, i) => {
		const bullet = token.ordered ? `${startNumber + i}. ` : "- ";
		const marker = bullet + (item.task ? `[${item.checked ? "x" : " "}] ` : "");
		const firstPrefix =
			indent +
			this.theme.listBullet(marker) +
			(styleContext?.stylePrefix ?? "");
		const continuationPrefix = indent + " ".repeat(visibleWidth(marker));
		const itemWidth = Math.max(1, width - visibleWidth(firstPrefix));
		let renderedAnyLine = false;
		for (const itemToken of item.tokens) {
			if (itemToken.type === "list") {
				lines.push(
					...this.renderList(
						itemToken as unknown as ListToken,
						depth + 1,
						width,
						styleContext,
					),
				);
				renderedAnyLine = true;
				continue;
			}
			// Tables, quoted or not, keep the width Pi gives them at 4 columns
			// per level.
			let rendered: string[];
			mark.tableShrink = outerShrink + 2 * depth;
			try {
				rendered = this.renderToken(
					itemToken,
					itemWidth,
					undefined,
					styleContext,
				);
			} finally {
				mark.tableShrink = outerShrink;
			}
			for (const line of rendered)
				for (const wrapped of wrapTextWithAnsi(line, itemWidth)) {
					lines.push(
						(renderedAnyLine ? continuationPrefix : firstPrefix) + wrapped,
					);
					renderedAnyLine = true;
				}
		}
		if (!renderedAnyLine) lines.push(firstPrefix);
		if (token.loose && i < token.items.length - 1) lines.push("");
	});
	return lines;
}

export function wrapMarkdownRender(original: PatchMethod) {
	const render = original as (this: Markdown, width: number) => string[];
	return function (this: Markdown, width: number) {
		const mark = compactMark(this);
		if (mark) {
			const narrow = narrowScreen();
			if (mark.narrow !== undefined && mark.narrow !== narrow)
				this.invalidate();
			mark.narrow = narrow;
		}
		return render.call(this, width);
	} as PatchMethod;
}

export function wrapRenderList(original: PatchMethod) {
	return function (
		this: MarkdownSelf,
		...args: Parameters<typeof compactList>
	) {
		const render = shouldCompactMarkdown(this)
			? compactList
			: (original as unknown as typeof compactList);
		return render.apply(this, args);
	} as PatchMethod;
}

export function wrapRenderToken(original: PatchMethod) {
	return function (
		this: MarkdownSelf,
		token: MarkdownToken,
		...rest: unknown[]
	) {
		const render = original as (...args: unknown[]) => unknown;
		if (token?.type === "code" && shouldCompactMarkdown(this))
			return railedCode(
				this,
				render,
				token as CodeToken,
				rest[0] as number,
				rest[1] as string | undefined,
				rest[2],
			);
		const shrink = compactMark(this)?.tableShrink;
		if (token?.type === "table" && shrink && shouldCompactMarkdown(this))
			return render.call(
				this,
				token,
				Math.max(1, (rest[0] as number) - shrink),
				...rest.slice(1),
			);
		const palette = initializedTheme();
		const saved = this.theme;
		if (
			token?.type !== "heading" ||
			!palette ||
			saved.heading("\0") !== palette.fg("mdHeading", "\0")
		)
			return render.call(this, token, ...rest);
		const color = headingColors[Math.min(Math.max(token.depth ?? 1, 1), 6) - 1];
		try {
			this.theme = { ...saved, heading: (text) => color(text, palette) };
			return render.call(this, token, ...rest);
		} finally {
			this.theme = saved;
		}
	} as PatchMethod;
}
