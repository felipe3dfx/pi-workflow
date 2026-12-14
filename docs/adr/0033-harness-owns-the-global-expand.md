# ADR 0033: Harness owns the global expand

## Status

Acceptance: approval and merge of the introducing PR.
Amended by [ADR 0035](0035-pi-1-10-0-is-the-single-pi-floor.md): the peer range rises to Pi 1.10.0, which covers this decision's rise to 1.8.0.

## Decision

Issue: #436. Specification: [Runtime notices inside the work run and global expand](../specs/transcript-notices-global-expand.md).

Supersedes: ADR-0006, only its clause "Opening and closing use Pi's global expand toggle." Compact tool rows, their one-line closed form, the thick bar of an open row, and `registerToolRenderer` stand. Amends: ADR-0023, only its statement of the host Pi floor: the host Pi, the SDK peers, and the README's Pi CLI requirement follow the peer range in `package.json`, raised for this decision. The child Pi floor of ADR 0023 does not change.

In the main editor, pi-workflow takes over Pi's `app.tools.expand` action. `ChromeEditor` keeps Pi's native handler aside and holds the harness handler in that action's slot of the editor's `actionHandlers` map, which Pi fills after the editor factory returns. The action keeps the user's keybindings and Pi's precedence for shared keys.

That action is the transcript's single global expand. It opens or closes the eligible transcript items one level each, writing each item's own open state; the specification names the eligible items and the decision rule. It never opens a tool row's detail: a row opens and closes only through its own row. The harness keeps no global expanded flag and never writes Pi's.

Native paths stay Pi's: a focused extension selector and `ctx.ui.setToolsExpanded` still run Pi's global toggle, and a focused overlay keeps its own key handling.

## Considered Options

- Keep Pi's native global toggle. Rejected: it opens tool rows hidden inside closed work runs and shows nothing there (accepted risk C15 of the work runs specification), so its hints promise an effect the operator cannot see.
- `pi.registerShortcut` on the expand key. Rejected: Pi refuses it, because `app.tools.expand` is reserved (spike `bad4d08`, case 0).
- A handler set in the editor factory. Rejected: Pi's handler copy overwrites it (case 1).
- Matching the key before the editor's own input handling. Rejected: it steals keys that Pi gives to history, model selection, and page-down when they share a binding (case 4).
- Patching Pi's toggle. Rejected: the editor slot reaches the action without a new patch.
- The editor's `actionHandlers` slot. Chosen: on Pi 1.8.0 it passed every case of the spike, kept rebinds and native precedence, and left Pi's flag and status untouched; per-instance `setExpanded` opened only the chosen items (case 9).

## Consequences

The takeover depends on Pi copying native handlers into the custom editor's public but undocumented `actionHandlers` map. If Pi changes that copy, the key silently falls back to Pi's native toggle. A regression test asserts the slot after Pi's wiring, and every Pi upgrade re-verifies it, as for the patches of ADR 0007.

The spike ran on Pi 1.8.0 only, so the peer range rises to it. Hosts on Pi 1.6.x and 1.7.x must upgrade.

Pi's `Tool output: expanded/collapsed` status no longer appears for the editor's expand key. Pi's `/hotkeys` text keeps its native description. A focused extension selector or `ctx.ui.setToolsExpanded` still opens every row detail, and new rows may start open after them. Startup resource sections and other extensions' custom entries stay outside the harness action.

Hints that named the expand key for a row detail now name the row's click; they change through `registerToolRenderer`, as ADR 0007 directs for tool rows.
