const colors = [];
export const paletteIndex = (name) => {
	if (!colors.includes(name)) colors.push(name);
	return colors.indexOf(name) + 16;
};

export const ansiTheme = {
	fg: (color, text) => `\x1b[38;5;${paletteIndex(color)}m${text}\x1b[39m`,
	bg: (color, text) => `\x1b[48;5;${paletteIndex(color)}m${text}\x1b[49m`,
	bold: (text) => `\x1b[1m${text}\x1b[22m`,
	italic: (text) => `\x1b[3m${text}\x1b[23m`,
};

const identity = (text) => text;
export const plainMarkdown = {
	heading: identity,
	link: identity,
	linkUrl: identity,
	code: identity,
	codeBlock: identity,
	codeBlockBorder: identity,
	quote: identity,
	quoteBorder: identity,
	hr: identity,
	listBullet: identity,
	bold: identity,
	italic: identity,
	underline: identity,
	strikethrough: identity,
};
