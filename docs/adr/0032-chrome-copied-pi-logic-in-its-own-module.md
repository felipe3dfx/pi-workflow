# ADR 0032: Chrome keeps copied Pi logic in its own modules

## Status

Acceptance: approval and merge of the introducing PR.

## Decision

Logic copied from Pi lives in the module that carries its source note, and that module is not necessarily a patch registration module. Compact Markdown rendering (the replacement for `Markdown.renderList` and the code case of `Markdown.renderToken`) lives in `extensions/chrome-markdown.ts`, with its own source note naming the Pi version it replicates. Registering the Markdown patch targets stays in `extensions/chrome-messages.ts`, in the existing message patch set. Formatting of key hints from Pi's configured keybindings lives in `extensions/chrome-key-hints.ts`; it reads Pi's public keybinding API, copies no Pi logic, and needs no source note.

Every module that holds copied Pi logic carries a source note beside that logic. As of this decision they are `extensions/chrome-messages.ts`, `extensions/chrome-menus.ts`, and `extensions/chrome-markdown.ts`. The note in each module is the authority for the Pi version and the Pi functions it replicates; this ADR does not copy them. The "Files stay small" standard in `.agents/skills/code-review/references/standards.md` governs why the patch modules do not take new copied logic.

Supersedes: ADR-0007, only its clauses that place the source notes in the message and menu patch modules (Decision: "each patch module's source note"; Consequences: the two named patch modules). The rest of ADR 0007 stands: the patches, their idempotence, restore on quit, and no Pi version guard.

## Considered Options

- Keep the copied Markdown logic and the key-hint formatting in the message and menu patch modules. Rejected: both already exceed the file-size standard and must not grow.
- Move the logic but keep its source note in the patch modules. Rejected: the note would sit apart from the logic that every Pi upgrade re-verifies, which is what ADR 0007 avoided.
- Move the logic with its own source note. Chosen.

## Consequences

Re-verifying the chrome on a Pi upgrade covers the three modules above, each through its own source note. A later module that copies Pi logic carries its own source note too. `docs/specs/deep-harness-modules.md` names these modules in its Chrome patching decisions.
