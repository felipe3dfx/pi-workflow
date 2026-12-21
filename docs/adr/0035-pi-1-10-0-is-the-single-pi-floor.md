# ADR 0035: Pi 1.10.0 is the single Pi floor

## Status

Acceptance: approval and merge of the introducing PR.
Amended by [ADR 0038](0038-pi-1-11-0-is-the-single-pi-floor.md): the single Pi floor rises to Pi 1.11.0.

## Decision

Issue: #451. Amends: ADR-0023, its statements of the child Pi floor and of the host Pi floor. Amends: ADR-0033, only its rise of the peer range to Pi 1.8.0, which `package.json` never carried; the floor below covers it.

The host Pi, the three Pi peers in `package.json` (`@earendil-works/pi-ai`, `@earendil-works/pi-coding-agent`, `@earendil-works/pi-tui`), the README's Pi CLI requirement and the Pi a child runs share one floor: Pi 1.10.0. A child still runs the parent's own executable when it is named `pi`, or else the first `pi` on PATH outside `node_modules/.bin`, and its launch is refused when that Pi is older than 1.10.0. The package validation refuses a workspace or packed `package.json` whose Pi peers name another range.

The package keeps no code for an older Pi: no feature detection of an API that Pi 1.10.0 always has, and no version branch.

## Considered Options

- Keep the host floor at 1.6.0 and the child floor at 1.4.0. Rejected: the package is validated only against the pinned Pi, the chrome copies Pi 1.10.0 internals, and the system prompt, `codemode` and MCP behavior the package relies on changed between 1.8.0 and 1.10.0, so the older floors claimed support that nothing verified.
- Keep a lower floor for a headless child. Rejected: a second floor needs its own verification on every upgrade, and a child on an older Pi than the host runs code paths the package never tested.

## Consequences

Hosts and child Pi installations older than 1.10.0 must upgrade Pi before they upgrade the package. An older `pi` earlier on PATH still masks a compatible one later, and the launch now refuses it. Every Pi upgrade re-verifies the floor, as ADR 0007 requires for the chrome.

Accepted risk ([#451](https://github.com/felipe3dfx/pi-workflow/issues/451#issuecomment-7705383456)): a child's Pi floor is verified when the child is created, in the child's worktree and with the environment it inherits. A launcher or version manager whose selection for that worktree changes between creation and launch may run an older Pi without notice. The package does not pin the concrete binary: what that binary is depends on the manager, and the resolved path of a mise shim, for example, is mise itself.

Accepted risk ([#451](https://github.com/felipe3dfx/pi-workflow/issues/451#issuecomment-7705990087)): the version check does not see the process-tree mark `PI_WORKFLOW_PROCESS_TREE`, which is added only at launch. Building the mark starts the parent's process-tree watchdog, and starting it before discovery broke cleanup: a refused first child left a dead watchdog, and later children survived the parent's death. No version manager selects a Pi by that variable.
