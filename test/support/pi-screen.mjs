import { stripVTControlCharacters } from "node:util";

import { getKeybindings, TuiAltScreen } from "@earendil-works/pi-tui";

import { setDensityTerminal } from "../../extensions/visual-language.ts";

function fakeTerminal(columns, rows) {
	return {
		start() {},
		stop() {},
		async drainInput() {},
		write() {},
		columns,
		rows,
		moveBy() {},
		hideCursor() {},
		showCursor() {},
		clearLine() {},
		clearFromCursor() {},
		clearScreen() {},
		setTitle() {},
		setProgress() {},
		kittyProtocolActive: false,
		getBufferedInput: () => "",
		hasPendingInput: () => false,
	};
}

export function piScreen(t, columns, { rows = 40, theme } = {}) {
	const terminal = fakeTerminal(columns, rows);
	let input;
	terminal.start = (onInput) => {
		input = onInput;
	};
	const pointer = (button, x, y, final) =>
		input(`\x1b[<${button};${x + 1};${y + 1}${final}`);
	const tui = new TuiAltScreen(terminal, false);
	tui.start();
	setDensityTerminal(terminal, tui);
	t.after(() => {
		setDensityTerminal(undefined);
		tui.stop();
	});
	const opened = [];
	const custom = (factory, options) =>
		new Promise((resolve) => {
			const entry = { options, closed: false };
			entry.panel = factory(tui, theme, getKeybindings(), (value) => {
				entry.closed = true;
				entry.handle?.hide();
				resolve(value);
			});
			if (options?.overlay && !entry.closed) {
				entry.handle = tui.showOverlay(entry.panel, options.overlayOptions);
				options.onHandle?.(entry.handle);
			}
			opened.push(entry);
		});
	return {
		terminal,
		tui,
		opened,
		custom,
		move: (x, y) => pointer(35, x, y, "M"),
		click(x, y) {
			pointer(0, x, y, "M");
			pointer(0, x, y, "m");
		},
		async frame() {
			tui.requestRender(true);
			await new Promise((resolve) => setImmediate(resolve));
			return tui
				.getScreenLines()
				.map((line) => stripVTControlCharacters(line).trimEnd());
		},
	};
}
