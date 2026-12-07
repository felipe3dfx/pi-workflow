// Spike support for pi-workflow #436 (reference-only). Not production code.
//
// Real pieces: Pi 1.8.0 CustomEditor, KeybindingsManager, TuiMainScreen input
// routing (handleTerminalInput), InteractiveMode.prototype.setupKeyHandlers,
// setCustomEditorComponent, toggleToolOutputExpansion, setToolsExpanded,
// showExtensionSelector, and pi-workflow's createChromeEditor.
// Mocked: the InteractiveMode host object (fields only), the fake terminal,
// and recorder stubs for native actions other than app.tools.expand.
import {
	CustomEditor,
	InteractiveMode,
	initTheme,
} from "@earendil-works/pi-coding-agent";
// Type-only in the package index; load Pi's own module by path.
import { KeybindingsManager } from "../../node_modules/@earendil-works/pi-coding-agent/dist/core/keybindings.js";
import { Container, setKeybindings, TuiMainScreen } from "@earendil-works/pi-tui";

import { createChromeEditor } from "../../extensions/chrome-editor.ts";

export const EXPAND = "app.tools.expand";

// ---------------------------------------------------------------------------
// Recommended insertion point: the editor's own actionHandlers map.
// InteractiveMode copies native handlers with `actionHandlers.set(action, h)`
// after the factory returns; this map keeps the native handler for
// app.tools.expand aside and stores the harness handler in its slot. Map
// insertion order is the copy order, so CustomEditor.handleInput's iteration
// order (and every earlier precedence check) is unchanged.
// ---------------------------------------------------------------------------
export class ExpandTakeover extends Map {
	constructor(onExpand) {
		super();
		this.onExpand = onExpand;
		this.native = undefined;
		this.takeover = () => this.onExpand(() => this.native?.());
	}
	set(action, handler) {
		if (action === EXPAND && handler !== this.takeover) {
			this.native = handler;
			return super.set(action, this.takeover);
		}
		return super.set(action, handler);
	}
}

const terminal = () => ({
	start() {},
	stop() {},
	async drainInput() {},
	write() {},
	columns: 100,
	rows: 40,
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
});

const chromeOptions = {
	theme: () => ({ fg: (_c, x) => x, bold: (x) => x, bg: (_c, x) => x }),
	label: () => "m",
};

// Factories passed to setCustomEditorComponent, as chrome.ts:575 does.
export const factories = {
	// pi-workflow today: ChromeEditor, no takeover.
	chrome: () => (tui, theme, keybindings) =>
		createChromeEditor(tui, theme, keybindings, chromeOptions),
	// Recommended: ChromeEditor whose actionHandlers is an ExpandTakeover.
	takeover: (onExpand) => (tui, theme, keybindings) => {
		const editor = createChromeEditor(tui, theme, keybindings, chromeOptions);
		if (editor.actionHandlers.size !== 0)
			throw new Error("factory-time handlers unexpectedly present");
		editor.actionHandlers = new ExpandTakeover(onExpand);
		return editor;
	},
	// Negative control 1: factory-time onAction (overwritten by Pi's copy).
	factoryTime: (onExpand) => (tui, theme, keybindings) => {
		const editor = createChromeEditor(tui, theme, keybindings, chromeOptions);
		editor.onAction(EXPAND, () => onExpand(() => {}));
		return editor;
	},
	// Negative control 2: raw early keybindings.matches() before super.handleInput.
	earlyMatch: (onExpand) => (tui, theme, keybindings) => {
		const editor = createChromeEditor(tui, theme, keybindings, chromeOptions);
		const handle = editor.handleInput.bind(editor);
		editor.handleInput = (data) => {
			if (keybindings.matches(data, EXPAND)) return onExpand(() => {});
			handle(data);
		};
		return editor;
	},
};

const recorded = [
	"handleCtrlC",
	"handleCtrlD",
	"handleCtrlZ",
	"cycleThinkingLevel",
	"cycleModel",
	"handleDebugCommand",
	"showModelSelector",
	"toggleThinkingBlockVisibility",
	"handleOpenExternalEditor",
	"handleCopyCommand",
	"handleFollowUp",
	"handleDequeue",
	"handleClearCommand",
	"showTreeSelector",
	"showUserMessageSelector",
	"showSessionSelector",
	"handleClipboardPaste",
	"updateEditorBorderColor",
];

/**
 * A host for InteractiveMode's real prototype methods. `bindings` are the
 * user's keybindings.json content. Returns the host, the TUI, an input
 * function routed through TuiMainScreen.handleTerminalInput, and logs.
 */
export function mount({ bindings = {}, history = [], provider } = {}) {
	initTheme("dark", false);
	const keybindings = new KeybindingsManager(bindings);
	setKeybindings(keybindings);
	const tui = new TuiMainScreen(terminal(), false);
	const log = [];
	const statuses = [];
	const mode = Object.create(InteractiveMode.prototype);
	Object.assign(mode, {
		ui: tui,
		keybindings,
		runtimeHost: {
			session: { isStreaming: false, isBashRunning: false },
		},
		isBashMode: false,
		toolOutputExpanded: false,
		extensionDialogs: [],
		editorContainer: new Container(),
		chatContainer: new Container(),
		loadedResourcesContainer: new Container(),
		pendingMessagesContainer: new Container(),
		statusContainer: new Container(),
		autocompleteProvider: provider,
		programStatus: { setBlocked() {} },
		showStatus: (message) => statuses.push(message),
	});
	for (const name of recorded)
		mode[name] = (...args) => log.push(args.length ? `${name}:${args[0]}` : name);
	mode.defaultEditor = new CustomEditor(tui, {
		borderColor: (x) => x,
		selectList: {
			selectedPrefix: (x) => x,
			selectedText: (x) => x,
			description: (x) => x,
			scrollInfo: (x) => x,
			noMatch: (x) => x,
		},
	}, keybindings);
	if (provider) mode.defaultEditor.setAutocompleteProvider(provider);
	for (const text of history) mode.defaultEditor.addToHistory(text);
	mode.editor = mode.defaultEditor;
	mode.editorContainer.addChild(mode.editor);
	tui.addChild(mode.editorContainer);
	// Real Pi wiring, in Pi's order: key handlers first (interactive-mode.js:898),
	// extensions' session_start (setEditorComponent) later (:901).
	InteractiveMode.prototype.setupKeyHandlers.call(mode);
	tui.setFocus(mode.editor);
	const install = (factory) => {
		InteractiveMode.prototype.setCustomEditorComponent.call(mode, factory);
		if (factory) for (const text of history) mode.editor.addToHistory(text);
	};
	const press = (data) => tui.handleTerminalInput(data);
	const state = () => ({
		actions: [...log],
		toolsExpanded: mode.toolOutputExpanded,
		statuses: [...statuses],
		text: mode.editor.getText(),
		autocomplete: mode.editor.isShowingAutocomplete?.() ?? false,
		selected: mode.editor.autocompleteList?.selectedIndex,
	});
	const reset = () => {
		log.length = 0;
		statuses.length = 0;
	};
	return { mode, tui, keybindings, install, press, state, log, reset };
}

export const keys = {
	ctrlO: "\x0f",
	ctrlP: "\x10",
	ctrlY: "\x19",
	ctrlL: "\x0c",
	altK: "\x1bk",
	altJ: "\x1bj",
	up: "\x1b[A",
	kittyCtrlOPress: "\x1b[111;5u",
	kittyCtrlORepeat: "\x1b[111;5:2u",
	kittyCtrlORelease: "\x1b[111;5:3u",
};

export const slashProvider = {
	getSuggestions: async () => ({
		items: [
			{ value: "alpha", label: "alpha", description: "first" },
			{ value: "beta", label: "beta", description: "second" },
		],
		prefix: "/",
	}),
	applyCompletion: (_lines, cursorLine, _cursorCol, item) => ({
		lines: [`/${item.value} `],
		cursorLine,
		cursorCol: item.value.length + 2,
	}),
};

export const tick = () => new Promise((resolve) => setTimeout(resolve, 20));

export function report(label, value) {
	console.log(`${label}: ${JSON.stringify(value)}`);
}
