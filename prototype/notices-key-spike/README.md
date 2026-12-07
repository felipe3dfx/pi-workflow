# Spike #436: harness takeover of `app.tools.expand` and selective expansion

Technical spike, `prototype` skill. Disposition recommended: **reference-only** (user-confirmed disposition: pending).

## Question

In installed Pi 1.8.0, can pi-workflow's `ChromeEditor` (installed with `ctx.ui.setEditorComponent`, `extensions/chrome.ts:575`) take over the editor action `app.tools.expand` (default `ctrl+o`) while keeping Pi's native key precedence and the user's rebinds? Can the harness open and close selected chat components one at a time without touching Pi's global tools-expanded flag (`InteractiveMode.toolOutputExpanded`)?

## Success criterion

Executed scripts that use the real `CustomEditor`, the real `KeybindingsManager`, the real TUI input path (`TuiMainScreen.handleTerminalInput`), and Pi's own wiring (`InteractiveMode.prototype.setupKeyHandlers` and `setCustomEditorComponent`) show all of the following:

- the harness handler receives the action on its configured key, or no key when the binding is empty;
- each collision has the same winner as the native editor;
- Pi's global flag and its `Tool output: …` status stay unchanged;
- per-instance `setExpanded` opens only the selected components.

Scope: evidence only. No production file changes.

Fidelity: real Pi 1.8.0 modules on a fake terminal. No pty and no live Pi process. The mock inventory lists the substitutes.

## Verdict

**Yes, on Pi 1.8.0, for both questions.** The editor's `actionHandlers` map is the only tested insertion point that passed every case. Two candidate insertion points failed, and they serve as negative controls:

- A factory-time `onAction` is overwritten by Pi's handler copy (case 1).
- A raw `keybindings.matches()` check before `super.handleInput` takes keys from history, model selection, and page-down (cases 4a, 4b, 4c, 4e).

`pi.registerShortcut("ctrl+o")` is refused by Pi because `app.tools.expand` is a reserved action (case 0).

Per-instance `setExpanded` is selective for all seven requested component kinds. The ordinary tool row stays closed, the global flag stays `false`, and Pi posts no status message (case 9).

The takeover does not cover every surface:

- While an extension selector has focus, `ctrl+o` still runs Pi's native global toggle (case 6). The harness cannot reach it without a patch.
- The global toggle, from the selector or from `ctx.ui.setToolsExpanded`, still calls `setExpanded` on every chat child. This overrides any selective state.

## Recommended insertion point

`InteractiveMode.setCustomEditorComponent` (`interactive-mode.js:2400-2452`) runs the extension's factory first. It then copies every native handler with `customEditor.actionHandlers.set(action, handler)`, in the order of `setupKeyHandlers`.

The recommended map intercepts that `set` call for `app.tools.expand`:

- It keeps Pi's handler aside as `native`, which the harness can still call.
- It stores the harness handler in the same map slot.

`CustomEditor.handleInput` (`custom-editor.js:62-131`) keeps every check that runs before its action loop, and the loop keeps the native insertion order. Native precedence is therefore preserved by construction.

Production sketch for `extensions/chrome-editor.ts` (not applied):

```ts
import type { AppKeybinding } from "@earendil-works/pi-coding-agent";

const EXPAND: AppKeybinding = "app.tools.expand";

// Pi copies its native action handlers into a custom editor after the factory
// returns (InteractiveMode.setCustomEditorComponent). Keeping the native
// expand handler aside and storing ours in its slot keeps Pi's precedence and
// the user's keybindings: the key still resolves through keybindings.matches,
// in Pi's own order.
class ExpandSlot extends Map<AppKeybinding, () => void> {
	native?: () => void;
	onExpand: (native: () => void) => void;
	readonly takeover = () => this.onExpand(() => this.native?.());
	// No parameter properties: the repo runs .ts through Node type stripping.
	constructor(onExpand: (native: () => void) => void) {
		super();
		this.onExpand = onExpand;
	}
	override set(action: AppKeybinding, handler: () => void) {
		if (action === EXPAND && handler !== this.takeover) {
			this.native = handler;
			return super.set(action, this.takeover);
		}
		return super.set(action, handler);
	}
}

// in ChromeEditor's constructor, after super(...):
//   this.actionHandlers = new ExpandSlot(chrome.onExpand);
// and while the transcript cursor is active (case 5b), in navigate(), after the
// move and toggle keys and before transcriptCursor.leave():
//   if (this.bindings.matches(data, EXPAND)) return transcriptCursor.toggle() || true;
// (CustomEditor.keybindings is private in the .d.ts; keep the constructor's
// keybindings argument as this.bindings.)
```

The executed equivalent is `ExpandTakeover` in `harness.mjs`. The `takeover` factory in that file assigns it on a real `createChromeEditor` instance before the factory returns.

## Per-case results

The two commands below produced every result in this section. They ran from the worktree root after `npm ci`.

```bash
node --test prototype/notices-key-spike/keys.test.mjs   > prototype/notices-key-spike/evidence/keys.txt 2>&1    # exit 0
node --test prototype/notices-key-spike/expand.test.mjs > prototype/notices-key-spike/evidence/expand.txt 2>&1  # exit 0
```

Final summaries: `keys.txt` reports `ℹ tests 13`, `ℹ pass 13`, `ℹ fail 0`. `expand.txt` reports `ℹ tests 2`, `ℹ pass 2`, `ℹ fail 0`. The full output is in `evidence/`, and the lines below are copied from it.

The case-4 scenarios run three variants:

- `native`: Pi's default `CustomEditor`, with no custom editor installed.
- `takeover`: the recommended map.
- `earlyMatch`: the negative control with a raw early match.

### Case 0 (rejected alternative): `pi.registerShortcut("ctrl+o")`: PASS (refused)

```
CASE 0 shortcuts: []
CASE 0 diagnostics: ["Extension shortcut 'ctrl+o' from pi-workflow conflicts with built-in shortcut. Skipping."]
```

### Case 1: default `ctrl+o` reaches the harness: PASS

```
CASE 1 native (no custom editor): {"actions":[],"toolsExpanded":true,"statuses":["Tool output: expanded"],...}
CASE 1 ChromeEditor today: {"actions":[],"toolsExpanded":true,"statuses":["Tool output: expanded"],...}
CASE 1 control factory-time onAction: {...,"toolsExpanded":true,"statuses":["Tool output: expanded"],...,"harness":[]}
CASE 1 takeover: {"actions":[],"toolsExpanded":false,"statuses":[],"text":"","autocomplete":false,"harness":["harness"]}
```

The factory-time `onAction` handler is lost when Pi copies its handlers. With the takeover, the harness runs, Pi's flag stays `false`, and Pi posts no status.

### Case 2: rebind `app.tools.expand` to `ctrl+y`: PASS

```
CASE 2 native: {"afterCtrlO":false,"afterCtrlY":true}
CASE 2 takeover ctrl+o: {"harness":[],"actions":[],"toolsExpanded":false,...}
CASE 2 takeover ctrl+y: {"harness":["harness"],"actions":[],"toolsExpanded":false,...}
```

### Case 3: empty binding (`"app.tools.expand": []`): PASS

```
CASE 3 native: {"actions":[],"toolsExpanded":false,"statuses":[],...}
CASE 3 takeover: {"actions":[],"toolsExpanded":false,"statuses":[],...,"harness":[]}
```

### Case 4: collisions keep the native winner: PASS (takeover); FAIL (earlyMatch)

| Scenario | Native winner | Takeover | earlyMatch |
| --- | --- | --- | --- |
| 4a: `ctrl+p` bound to history and expand | history (`text: "earlier prompt"`) | same | harness takes the key (`text: ""`) |
| 4b: as 4a, autocomplete open | history; autocomplete closes | same | harness; autocomplete stays open |
| 4c: `ctrl+l` bound to `app.model.select` (default) and expand | `showModelSelector` (earlier in map order) | same | harness |
| 4d: default `ctrl+o`, autocomplete open | native global toggle (`toolsExpanded: true`) | harness (flag stays false) | harness |
| 4e: `pageDown` bound to select page-down (default) and expand, autocomplete open | selection moves (`selectedAfter: 1`) | same (`selectedAfter: 1`) | harness (`selectedAfter: 0`) |

Excerpt:

```
CASE 4a ... takeover: {"autocompleteBefore":false,"harness":[],"toolsExpanded":false,"actions":[],"text":"earlier prompt",...}
CASE 4a ... earlyMatch: {"autocompleteBefore":false,"harness":["harness"],...,"text":"",...}
CASE 4c ... native: {...,"actions":["showModelSelector"],...}
CASE 4c ... takeover: {...,"harness":[],...,"actions":["showModelSelector"],...}
CASE 4e ... native: {...,"selectedBefore":0,"selectedAfter":1}
CASE 4e ... takeover: {...,"harness":[],...,"selectedBefore":0,"selectedAfter":1}
CASE 4e ... earlyMatch: {...,"harness":["harness"],...,"selectedAfter":0}
```

### Case 5: transcript cursor active: PASS (behavior defined)

```
CASE 5a ChromeEditor.navigate as is: {"activeBefore":true,"activeAfterCtrlO":false,"harness":["harness"],"toolsExpanded":false,"altJAfterReentry":true}
CASE 5b navigate maps app.tools.expand to toggle: {"activeAfterCtrlO":true,"harness":[],"toolsExpanded":false,"rowsBefore":["▸ 2 commands, 1 read"],"rowsAfterCtrlO":["▸ 2 commands, 1 read","◆ Run ls","◆ Read main.ts","◆ Run pwd"],"activeAfterAltK":true}
```

- 5a, current `navigate()`: `ctrl+o` is not a navigation key, so `navigate()` calls `transcriptCursor.leave()`. The key then reaches the harness, and the harness no longer sees a selection. `alt+k` and `alt+j` work again after re-entry.
- 5b, recommended: `navigate()` maps `app.tools.expand` to `transcriptCursor.toggle()`. The selected run opens and the cursor stays active. The global flag stays `false`.

### Case 6: focus in an extension selector or overlay: PASS (native unchanged)

```
CASE 6 selector focused, ctrl+o: {"focused":"ExtensionSelectorComponent","harness":[],"actions":[],"toolsExpanded":true,"statuses":["Tool output: expanded"],...}
CASE 6 after selector closes: {"focused":"ChromeEditor","harness":["harness"],"toolsExpanded":true}
CASE 6 overlay focused, ctrl+o: {"focused":true,"overlayReceived":["\"\\u000f\""],"harness":[],"toolsExpanded":false}
```

Pi's real `showExtensionSelector` builds the selector with `onToggleToolsExpanded: () => this.toggleToolOutputExpansion()`. With that selector focused, `ctrl+o` runs Pi's global toggle and posts a status. The harness is not involved.

A focused overlay receives the raw `\x0f`. Neither the harness nor Pi's toggle runs.

After the selector closes, focus returns to the `ChromeEditor` and `ctrl+o` reaches the harness again.

### Case 7: kitty key release and repeat: PASS

```
CASE 7 native toggle count after press/release/repeat: [1,1,2]
CASE 7 harness count after press/release/repeat/direct-release: {"press":1,"release":1,"repeat":2,"directReleaseBypassingTui":3,"wantsKeyRelease":false}
```

- The TUI drops release events (`tui.js:871`) because `ChromeEditor` does not set `wantsKeyRelease`, so a release never runs the harness a second time.
- A repeat event runs the action again, as it does natively.
- A release passed straight to `editor.handleInput`, bypassing the TUI, would match. No Pi path does this.

### Case 8: Pi's handler copy and re-install: PASS

```
CASE 8: {"copied":{"isTakeover":true,"nativeKept":"function","slotIsHarness":true,"order":[...16 actions, identical to nativeOrder...]},"defaultEditorBetween":true,"nativeToggleBetween":true,"freshInstances":true,"harnessCount":3,"toolsExpandedAtEnd":false,"defaultEditorUntouched":true}
```

- After Pi's handler copy, the map holds the native handler aside and the harness handler in its slot. The key order matches the default editor's order.
- The test simulates `/reload` the way Pi runs it: `resetExtensionUI()` calls `setCustomEditorComponent(undefined)`, so the native toggle is back between installs. `session_start` then installs the editor again. A second install without the reset also works.
- Each install builds a fresh map, and each key press runs the harness once.
- The default editor's map stays unchanged.

### Case 9: per-instance `setExpanded`: PASS

```
CASE 9 collapsed rows: {"ordinary":15,"advisor":2,"compaction":5,"childResult":2,"branchSummary":5,"userBash":26,"skill":3,"runtimeNotice":2}
CASE 9 after per-instance setExpanded(true): {"ordinary":{"rows":15,"expanded":false},"advisor":{"rows":9,"expanded":true},"compaction":{"rows":10,"expanded":true},"childResult":{"rows":10,"expanded":true},"branchSummary":{"rows":9,"expanded":true},"userBash":{"rows":38,"expanded":true},"skill":{"rows":8,"expanded":true},"runtimeNotice":{"rows":3,"expanded":true}}
CASE 9 global flag and status: {"toolsExpanded":false,"statuses":[]}
CASE 9 after per-instance setExpanded(false): {"ordinary":15,"advisor":2,"compaction":5,"childResult":2,"branchSummary":5,"userBash":26,"skill":3,"runtimeNotice":2}
CASE 9 control: Pi setToolsExpanded(true): {"ordinary":true,"ordinaryRows":18,"toolsExpanded":true,"statuses":["Tool output: expanded"]}
```

| Row | Component |
| --- | --- |
| `advisor` | `ToolExecutionComponent` with pi-workflow's advisor renderer |
| `compaction` | `CompactionSummaryMessageComponent` |
| `childResult` | `CustomMessageComponent` with `extensions/child-result-card.ts` |
| `branchSummary` | `BranchSummaryMessageComponent` |
| `userBash` | `BashExecutionComponent` for `!seq 1 30` |
| `skill` | `SkillInvocationMessageComponent` |
| `runtimeNotice` | `CustomMessageComponent` with the context-backstop `RuntimeNoticeCard` |
| `ordinary` | Extension tool with `renderCall` and no `renderResult`, resolved through `compactToolRenderers` |

The ordinary row is expandable: Pi's global control grows it from 15 to 18 rows. With per-instance `setExpanded`, it stays closed.

## Answer (a): changing Pi's fallback hint without a prototype patch: yes

```
A1 Pi fallback via compactToolRenderers today: ["... (4 more lines, ctrl+o to expand)"]
A2 same fallback with app.tools.expand rebound to ctrl+y: ["... (4 more lines, ctrl+y to expand)"]
A3 with a renderResult-filling resolver: ["lookup x","(ctrl+o to open the 14 lines)"]
A4 no definition: hint rows: []
```

- Pi prints the hint from `createResultFallback` (`tool-execution.js:102-114`). It reaches that method only when a tool definition exists and has no `renderResult` (or its `renderResult` throws). A tool with no definition renders through `formatToolExecution`, which has no truncation and no hint (A4).
- The key text comes from `keyText("app.tools.expand")`, so it follows the user's binding with no harness work (A2).
- The wording can change through `pi.registerToolRenderer`, which is public API. pi-workflow already uses it in `compactToolRenderers` (`extensions/compact-tools.ts:397-405`), and ADR 0007 directs tool-row rendering there rather than to a patch. A resolver that supplies `renderResult` for the remaining cases means Pi never reaches `createResultFallback` (A3).
- Today `usesFallback()` (`compact-tools.ts:265`) leaves tools that have a `renderCall` and no `renderResult` on Pi's fallback, which is why A1 still shows Pi's hint.
- No new prototype patch is needed. If a resolver copies Pi's preview logic (10 lines, `FALLBACK_PREVIEW_LINES`), ADR 0032 requires a source note in the module that holds the copy.

Other Pi texts that still describe a global toggle are out of reach without a patch: the compaction summary's `(… to expand)` and the startup header's "to expand tools". They are not covered here.

## Answer (b): Pi version coverage

- **Executed:** Pi 1.8.0 only (`@earendil-works/pi-coding-agent` and `pi-tui` 1.8.0 in `node_modules`; `pi --version` prints `1.8.0`).
- **Static comparison with 1.6.0, not executed.** The peer range in `package.json` is `>=1.6.0`. The 1.6.0 tarballs were in the local npm cache and were extracted with `npm pack @earendil-works/pi-coding-agent@1.6.0 @earendil-works/pi-tui@1.6.0 --offline` into a fresh `/tmp` directory, read, then removed. Compared with 1.8.0:
  - `custom-editor.js` differs only by the `app.message.followUp` branch that 1.8.0 adds before the action loop. The extension-shortcut, page-key, paste, interrupt, exit, and history precedence is the same, and so is the action loop.
  - These `InteractiveMode` methods are byte-identical: `setCustomEditorComponent`, `setupKeyHandlers`, `toggleToolOutputExpansion`, `setToolsExpanded`, `resetExtensionUI`, and `getRegisteredToolDefinition`. `showExtensionSelector` differs only in its blocked-status argument; its `onToggleToolsExpanded` wiring is the same.
  - Init order is the same: `setupKeyHandlers()` (line 856) runs before `rebindCurrentSession()` (line 860).
  - These files are identical: `tool-execution.js`, `extension-selector.js`, `keybinding-hints.js`, and the list of reserved shortcuts.
  - pi-tui 1.6.0 has the same key-release filter (`tui.js:871`).
- **1.7.x:** no copy found locally. Not verified.
- **Newer than 1.8.0:** not verified.

## Mock inventory

| Mocked or simulated | Real counterpart / replacement boundary |
| --- | --- |
| `InteractiveMode` host: `Object.create(InteractiveMode.prototype)` with the fields its methods read (`ui`, `defaultEditor`, `editorContainer`, containers, `toolOutputExpanded`, `extensionDialogs`, `programStatus`, `runtimeHost.session`) | A real `InteractiveMode` instance; the real prototype methods run on it |
| Recorder stubs for native actions other than expand (`showModelSelector`, `cycleModel`, …), and a `showStatus` spy | Pi's real handlers; replaced to observe which action won |
| Fake terminal (no-op output, 100×40) under a real `TuiMainScreen` | `ProcessTerminal` |
| Harness `onExpand` spy | The harness selection policy (not designed here) |
| `slashProvider` autocomplete stub | Pi's `CombinedAutocompleteProvider` |
| Cursor entered with `transcriptCursor.move(-1)` | `chrome.ts`'s `alt+k` `registerShortcut`. The host does not wire `onExtensionShortcut`. |
| Case 0: a fake `ExtensionRunner` holding one extension's shortcut map; the real `getShortcuts()` runs | A real `ExtensionRunner` |
| Case 9: components built directly with a pass-through markdown theme; the advisor row comes from `test/support/advisor-card.mjs` (a real parent session on a faux model) | Components created by `InteractiveMode.addMessageToChat` / `renderSessionEntries` |
| Answer A3: resolver passed through the real `getRegisteredToolDefinition` with a fake session | `ExtensionRunner.resolveToolRenderers` |
| No pty, no live Pi process | An end-to-end check in a real Pi TUI |

## Discovered behavior and risks

1. **Undocumented field.** The insertion relies on the public but undocumented `CustomEditor.actionHandlers` and on Pi copying handlers with `.set()` after the factory returns. If Pi switches to assigning a new map or to `onAction` with a different store, the takeover is silently lost and native behavior returns. That failure mode is safe, but a regression test should assert the installed editor's map type and slot after `setCustomEditorComponent`.
2. **Selector focus (case 6).** Pressing `ctrl+o` while an extension selector has focus still toggles Pi's global flag, and Pi's `setToolsExpanded` then calls `setExpanded` on every chat child. Harness-selected open or closed states are overwritten. `ctx.ui.setToolsExpanded` and new tool rows (which start at `toolOutputExpanded`) behave the same way.
3. **Local open state (static reading, not executed).** Harness cards keep a local open state: `open() = expanded || opened.get(...)`, at `runtime-notice-card.ts:83-85` and `child-result-card.ts:290`. `setExpanded(false)` does not close a card that was opened by a click; only a click-equivalent does.
4. **Autocomplete open.** With autocomplete open, `ctrl+o` reaches the harness (4d), as the native toggle does today. The harness has to decide what that means.
5. **Cursor mode.** Today `ctrl+o` leaves cursor mode before the harness sees the selection (5a). The 5b mapping is needed if `ctrl+o` should act on the selected row. `navigate()` also hard-codes `k`, `j`, `up`, `down`, `space`, and `enter` while the cursor is active; that behavior already exists and is unchanged.
6. **Key repeat.** A held key repeats the action (case 7), the same as native.
7. **Help texts.** Footer hints (`chrome.ts:307-329`) and Pi's startup header still describe `app.tools.expand` as a global "expand".

## Proposed falsifiable contract

- With `ChromeEditor` installed through `setEditorComponent`, any key that resolves to `app.tools.expand` and reaches the editor's action loop calls the harness handler exactly once per press. In that case Pi's `toolOutputExpanded` does not change and no `Tool output:` status appears. The loop runs only after the extension-shortcut, page-key, paste, interrupt, exit, and history checks, and earlier app actions in Pi's order still win.
- With the binding empty, no key calls the harness handler.
- With the transcript cursor active, the `app.tools.expand` key toggles the selected row and the cursor stays active.
- With an extension selector or overlay focused, behavior is Pi's native behavior.
- Harness selective expansion calls `setExpanded` only on the chosen components and never calls `ctx.ui.setToolsExpanded`.

## Proposed brief delta

- Insertion point: the `ChromeEditor` `actionHandlers` slot. Rejected: `registerShortcut`, a factory-time `onAction`, and an early `keybindings.matches`.
- Open decisions for the feature:
  - what the harness does with `ctrl+o` when nothing is selected (call `native`, or do nothing);
  - whether autocomplete-open `ctrl+o` is acted on;
  - how to live with Pi's global toggle from selectors and from `setToolsExpanded` overwriting selective state.
- Fallback-hint wording goes through `compactToolRenderers` (registerToolRenderer). No new patch.

## Files

- `harness.mjs`: the `ExpandTakeover` insertion, the factories (`chrome`, `takeover`, and the negative controls `factoryTime` and `earlyMatch`), and the host built on InteractiveMode's real prototype methods.
- `keys.test.mjs`: cases 0 to 8.
- `expand.test.mjs`: case 9 and answer (a).
- `evidence/keys.txt`, `evidence/expand.txt`: full output of the runs above.
