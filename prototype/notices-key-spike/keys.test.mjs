// Cases 1-8 of the #436 key spike. Run: node --test prototype/notices-key-spike/keys.test.mjs
import assert from "node:assert/strict";
import test from "node:test";

import { Text } from "@earendil-works/pi-tui";
import { ExtensionRunner } from "../../node_modules/@earendil-works/pi-coding-agent/dist/core/extensions/runner.js";
import { InteractiveMode } from "@earendil-works/pi-coding-agent";

import { transcriptCursor } from "../../extensions/chrome-groups.ts";
import { chat } from "../../test/support/chrome-groups.mjs";
import {
	EXPAND,
	ExpandTakeover,
	factories,
	keys,
	mount,
	report,
	slashProvider,
	tick,
} from "./harness.mjs";

function harnessSpy() {
	const fired = [];
	const onExpand = () => fired.push("harness");
	return { fired, onExpand };
}

test("case 0 (rejected alternative): pi.registerShortcut('ctrl+o') is refused by Pi", () => {
	const h = mount();
	const runner = Object.create(ExtensionRunner.prototype);
	Object.assign(runner, {
		extensions: [
			{
				shortcuts: new Map([
					["ctrl+o", { extensionPath: "pi-workflow", handler() {} }],
				]),
			},
		],
		hasUI: () => true,
	});
	const shortcuts = runner.getShortcuts(h.keybindings.getResolvedBindings());
	const diagnostics = runner.getShortcutDiagnostics().map((d) => d.message);
	report("CASE 0 shortcuts", [...shortcuts.keys()]);
	report("CASE 0 diagnostics", diagnostics);
	assert.equal(shortcuts.size, 0);
	assert.match(diagnostics[0], /conflicts with built-in shortcut\. Skipping/);
});

test("case 1: default ctrl+o reaches the harness; native toggle does not run", () => {
	const native = mount();
	native.press(keys.ctrlO);
	report("CASE 1 native (no custom editor)", native.state());
	assert.equal(native.state().toolsExpanded, true);

	const chromeToday = mount();
	chromeToday.install(factories.chrome());
	chromeToday.press(keys.ctrlO);
	report("CASE 1 ChromeEditor today", chromeToday.state());
	assert.equal(chromeToday.state().toolsExpanded, true);

	const control = mount();
	const lost = harnessSpy();
	control.install(factories.factoryTime(lost.onExpand));
	control.press(keys.ctrlO);
	report("CASE 1 control factory-time onAction", {
		...control.state(),
		harness: lost.fired,
	});
	assert.deepEqual(lost.fired, []);
	assert.equal(control.state().toolsExpanded, true);

	const h = mount();
	const spy = harnessSpy();
	h.install(factories.takeover(spy.onExpand));
	h.press(keys.ctrlO);
	const state = h.state();
	report("CASE 1 takeover", { ...state, harness: spy.fired });
	assert.deepEqual(spy.fired, ["harness"]);
	assert.equal(state.toolsExpanded, false);
	assert.deepEqual(state.statuses, []);
	assert.deepEqual(state.actions, []);
});

test("case 2: rebound app.tools.expand reaches the harness on the new key only", () => {
	const bindings = { [EXPAND]: "ctrl+y" };
	const native = mount({ bindings });
	native.press(keys.ctrlO);
	const afterCtrlO = native.state().toolsExpanded;
	native.press(keys.ctrlY);
	report("CASE 2 native", { afterCtrlO, afterCtrlY: native.state().toolsExpanded });

	const h = mount({ bindings });
	const spy = harnessSpy();
	h.install(factories.takeover(spy.onExpand));
	h.press(keys.ctrlO);
	const ctrlO = { harness: [...spy.fired], ...h.state() };
	h.press(keys.ctrlY);
	const ctrlY = { harness: [...spy.fired], ...h.state() };
	report("CASE 2 takeover ctrl+o", ctrlO);
	report("CASE 2 takeover ctrl+y", ctrlY);
	assert.equal(afterCtrlO, false);
	assert.deepEqual(ctrlO.harness, []);
	assert.deepEqual(ctrlY.harness, ["harness"]);
	assert.equal(ctrlY.toolsExpanded, false);
});

test("case 3: empty binding disables the action; nothing fires", () => {
	const bindings = { [EXPAND]: [] };
	const native = mount({ bindings });
	native.press(keys.ctrlO);
	report("CASE 3 native", native.state());
	const h = mount({ bindings });
	const spy = harnessSpy();
	h.install(factories.takeover(spy.onExpand));
	h.press(keys.ctrlO);
	report("CASE 3 takeover", { ...h.state(), harness: spy.fired });
	assert.equal(native.state().toolsExpanded, false);
	assert.deepEqual(spy.fired, []);
	assert.equal(h.state().toolsExpanded, false);
	assert.deepEqual(h.state().actions, []);
});

async function outcome(variant, { bindings, history, provider, type, key }) {
	const h = mount({ bindings, history, provider });
	const spy = harnessSpy();
	if (variant !== "native") h.install(factories[variant](spy.onExpand));
	for (const ch of type ?? []) h.press(ch);
	if (type) await tick();
	const before = h.state();
	h.press(key);
	await tick();
	const after = h.state();
	return {
		autocompleteBefore: before.autocomplete,
		harness: spy.fired,
		toolsExpanded: after.toolsExpanded,
		actions: after.actions,
		text: after.text,
		autocompleteAfter: after.autocomplete,
		selectedBefore: before.selected,
		selectedAfter: after.selected,
	};
}

const winner = ({ harness, toolsExpanded, actions, text, selectedAfter }) => ({
	expandAction: harness.length > 0 || toolsExpanded,
	actions,
	text,
	selectedAfter,
});

const collisions = {
	"4a history vs expand on ctrl+p": {
		bindings: { [EXPAND]: "ctrl+p", "tui.editor.historyPrevious": "ctrl+p" },
		history: ["earlier prompt"],
		key: keys.ctrlP,
	},
	"4b history vs expand on ctrl+p, autocomplete open": {
		bindings: { [EXPAND]: "ctrl+p", "tui.editor.historyPrevious": "ctrl+p" },
		history: ["earlier prompt"],
		provider: slashProvider,
		type: ["/"],
		key: keys.ctrlP,
	},
	"4c model.select vs expand on ctrl+l": {
		bindings: { [EXPAND]: "ctrl+l" },
		key: keys.ctrlL,
	},
	"4d default ctrl+o, autocomplete open": {
		provider: slashProvider,
		type: ["/"],
		key: keys.ctrlO,
	},
	"4e select.pageDown vs expand on pageDown, autocomplete open": {
		bindings: { [EXPAND]: "pageDown" },
		provider: slashProvider,
		type: ["/"],
		key: "\x1b[6~",
	},
};

for (const [name, scenario] of Object.entries(collisions)) {
	test(`case ${name}: takeover keeps the native winner`, async () => {
		const native = await outcome("native", scenario);
		const takeover = await outcome("takeover", scenario);
		const early = await outcome("earlyMatch", scenario);
		report(`CASE ${name} native`, native);
		report(`CASE ${name} takeover`, takeover);
		report(`CASE ${name} earlyMatch`, early);
		assert.deepEqual(winner(takeover), winner(native));
		assert.equal(takeover.toolsExpanded, false);
		assert.equal(takeover.autocompleteAfter, native.autocompleteAfter);
		report(
			`CASE ${name} earlyMatch same winner as native`,
			JSON.stringify(winner(early)) === JSON.stringify(winner(native)),
		);
	});
}

test("case 5: transcript cursor active; ctrl+o is defined and alt+k/alt+j keep working", (t) => {
	const { tool, render } = chat(t);
	t.after(() => transcriptCursor.leave());
	tool("bash", { command: "ls" }, { text: "one" });
	tool("read", { path: "main.ts" });
	tool("bash", { command: "pwd" }, { text: "/" });
	render();
	// Today ChromeEditor (5a): the harness is reached after navigate() leaves the cursor.
	const h = mount();
	const spy = harnessSpy();
	h.install(factories.takeover(spy.onExpand));
	assert.ok(transcriptCursor.move(-1)); // what chrome.ts's alt+k shortcut does
	h.press(keys.altK);
	render();
	const beforeA = transcriptCursor.active();
	h.press(keys.ctrlO);
	const a = {
		activeBefore: beforeA,
		activeAfterCtrlO: transcriptCursor.active(),
		harness: [...spy.fired],
		toolsExpanded: h.state().toolsExpanded,
	};
	assert.ok(transcriptCursor.move(-1));
	h.press(keys.altJ);
	a.altJAfterReentry = transcriptCursor.active();
	report("CASE 5a ChromeEditor.navigate as is", a);
	assert.deepEqual(a.harness, ["harness"]);
	assert.equal(a.activeAfterCtrlO, false);
	assert.equal(a.toolsExpanded, false);
	assert.equal(a.altJAfterReentry, true);

	// Variant 5b: navigate() maps app.tools.expand to toggle(), keeping the cursor.
	const v = mount();
	const vs = harnessSpy();
	v.install(factories.takeover(vs.onExpand));
	const editor = v.mode.editor;
	const navigate = editor.navigate.bind(editor);
	editor.navigate = (data) =>
		v.keybindings.matches(data, EXPAND)
			? transcriptCursor.toggle() || true
			: navigate(data);
	render();
	assert.ok(transcriptCursor.active());
	const rows = () => render().filter((line) => /[▸◆+−-] /.test(line)).map((l) => l.trim());
	const beforeB = rows();
	v.press(keys.ctrlO);
	const afterB = rows();
	v.press(keys.altK);
	const b = {
		activeAfterCtrlO: transcriptCursor.active(),
		harness: vs.fired,
		toolsExpanded: v.state().toolsExpanded,
		rowsBefore: beforeB,
		rowsAfterCtrlO: afterB,
		activeAfterAltK: transcriptCursor.active(),
	};
	report("CASE 5b navigate maps app.tools.expand to toggle", b);
	assert.equal(b.activeAfterCtrlO, true);
	assert.deepEqual(b.harness, []);
	assert.notDeepEqual(afterB, beforeB);
	assert.equal(b.toolsExpanded, false);
});

test("case 6: focus in an extension selector or overlay keeps native ctrl+o behavior", async () => {
	const h = mount();
	const spy = harnessSpy();
	h.install(factories.takeover(spy.onExpand));
	const chosen = InteractiveMode.prototype.showExtensionSelector.call(
		h.mode,
		"Pick one",
		["a", "b"],
	);
	const focusedSelector = h.tui.focusedComponent?.constructor.name;
	h.press(keys.ctrlO);
	const selector = {
		focused: focusedSelector,
		harness: [...spy.fired],
		...h.state(),
	};
	h.press("\x1b"); // escape: cancel the selector
	await new Promise((resolve) => setTimeout(resolve, 80));
	const result = await chosen;
	const back = h.tui.focusedComponent?.constructor.name;
	h.press(keys.ctrlO);
	report("CASE 6 selector focused, ctrl+o", selector);
	report("CASE 6 after selector closes", {
		result,
		focused: back,
		harness: spy.fired,
		toolsExpanded: h.state().toolsExpanded,
	});
	assert.equal(selector.focused, "ExtensionSelectorComponent");
	assert.deepEqual(selector.harness, []);
	assert.equal(selector.toolsExpanded, true);
	assert.deepEqual(spy.fired, ["harness"]);

	const o = mount();
	const os = harnessSpy();
	o.install(factories.takeover(os.onExpand));
	const received = [];
	const overlay = new Text("overlay", 0, 0);
	overlay.handleInput = (data) => received.push(JSON.stringify(data));
	o.tui.showOverlay(overlay);
	o.press(keys.ctrlO);
	report("CASE 6 overlay focused, ctrl+o", {
		focused: o.tui.focusedComponent === overlay,
		overlayReceived: received,
		harness: os.fired,
		toolsExpanded: o.state().toolsExpanded,
	});
	assert.deepEqual(os.fired, []);
	assert.equal(o.state().toolsExpanded, false);
});

test("case 7: kitty key release and repeat events", () => {
	const n = mount();
	const toggles = [];
	for (const key of [keys.kittyCtrlOPress, keys.kittyCtrlORelease, keys.kittyCtrlORepeat]) {
		n.press(key);
		toggles.push(n.state().statuses.length);
	}
	report("CASE 7 native toggle count after press/release/repeat", toggles);
	assert.deepEqual(toggles, [1, 1, 2]);
	const h = mount();
	const spy = harnessSpy();
	h.install(factories.takeover(spy.onExpand));
	h.press(keys.kittyCtrlOPress);
	const press = spy.fired.length;
	h.press(keys.kittyCtrlORelease);
	const release = spy.fired.length;
	h.press(keys.kittyCtrlORepeat);
	const repeat = spy.fired.length;
	// Bypassing the TUI filter, straight into the editor:
	h.mode.editor.handleInput(keys.kittyCtrlORelease);
	const direct = spy.fired.length;
	report("CASE 7 harness count after press/release/repeat/direct-release", {
		press,
		release,
		repeat,
		directReleaseBypassingTui: direct,
		wantsKeyRelease: h.mode.editor.wantsKeyRelease ?? false,
	});
	assert.equal(press, 1);
	assert.equal(release, 1);
	assert.equal(repeat, 2); // same as native: a held key repeats the action
});

test("case 8: insertion survives Pi's callback copy and a re-install", () => {
	const h = mount();
	const spy = harnessSpy();
	const factory = factories.takeover(spy.onExpand);
	h.install(factory);
	const first = h.mode.editor;
	const copied = {
		isTakeover: first.actionHandlers instanceof ExpandTakeover,
		nativeKept: typeof first.actionHandlers.native,
		slotIsHarness:
			first.actionHandlers.get(EXPAND) === first.actionHandlers.takeover,
		order: [...first.actionHandlers.keys()],
		nativeOrder: [...h.mode.defaultEditor.actionHandlers.keys()],
	};
	h.press(keys.ctrlO);
	// /reload: resetExtensionUI() restores the default editor, then session_start installs again.
	h.install(undefined);
	const between = h.mode.editor === h.mode.defaultEditor;
	h.press(keys.ctrlO);
	const nativeBetween = h.state().toolsExpanded;
	InteractiveMode.prototype.setToolsExpanded.call(h.mode, false);
	h.install(factory);
	const second = h.mode.editor;
	h.press(keys.ctrlO);
	// setEditorComponent called again without a reset.
	h.install(factory);
	const third = h.mode.editor;
	h.press(keys.ctrlO);
	const result = {
		copied,
		defaultEditorBetween: between,
		nativeToggleBetween: nativeBetween,
		freshInstances: first !== second && second !== third,
		harnessCount: spy.fired.length,
		toolsExpandedAtEnd: h.state().toolsExpanded,
		defaultEditorUntouched:
			h.mode.defaultEditor.actionHandlers.get(EXPAND) === first.actionHandlers.native &&
			!(h.mode.defaultEditor.actionHandlers instanceof ExpandTakeover),
	};
	report("CASE 8", result);
	assert.equal(copied.isTakeover, true);
	assert.equal(copied.nativeKept, "function");
	assert.equal(copied.slotIsHarness, true);
	assert.deepEqual(copied.order, copied.nativeOrder);
	assert.equal(result.harnessCount, 3);
	assert.equal(result.toolsExpandedAtEnd, false);
	assert.equal(result.defaultEditorUntouched, true);
});
