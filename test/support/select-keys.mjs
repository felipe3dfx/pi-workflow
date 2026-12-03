import {
	getKeybindings,
	KeybindingsManager,
	setKeybindings,
	TUI_KEYBINDINGS,
} from "@earendil-works/pi-tui";

function bind({ confirm = "enter", cancel = "escape" }) {
	const previous = getKeybindings();
	setKeybindings(
		new KeybindingsManager(TUI_KEYBINDINGS, {
			"tui.select.confirm": confirm,
			"tui.select.cancel": cancel,
		}),
	);
	return () => setKeybindings(previous);
}

export function selectKeys(t, keys = {}) {
	t.after(bind(keys));
}

export function withSelectKeys(run, keys = {}) {
	const restore = bind(keys);
	try {
		return run();
	} finally {
		restore();
	}
}
