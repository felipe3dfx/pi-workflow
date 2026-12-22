# ADR 0039: The chrome keeps the scroll position across a resize

## Status

Acceptance: approval and merge of the introducing PR.

## Decision

Issue: #482. Supersedes: ADR-0038, only its statement that the transcript's manual scroll position across a width change is Pi's own and the chrome no longer holds it, its exception to NS-02 of [`docs/specs/narrow-screens.md`](../specs/narrow-screens.md), and its accepted risk. NS-02 again requires that the scroll position survive a resize. The rest of ADR 0038 stands.

Pi still finds the place, moves the view, clamps it and decides whether to follow the end. The chrome gives Pi what it needs to do so:

- The transcript reaches Pi as one block per work-run header and per message, thought or row, not as a single block. The head and the body of an opened thought, card or advisor row are two blocks, so a head that changes its text does not move the body. A block keeps its identity each time the chrome lays out its rows again, because Pi recognises a place by the identity of its component. Text cut at the width then only affects the block that holds it.
- The place Pi saved at a resize outlives changes to the content. Only a manual scroll or the disappearance of its block discards it, and while it is held only a manual scroll starts following the end.

`extensions/chrome-child-lines.ts` remains the one module that knows the child layout's shape, and `extensions/chrome-scroll-anchor.ts` is the one that knows how a scroll view saves its place.

## Considered Options

- Deliver the blocks and leave the saved place to Pi. Rejected: Pi discards it on any change to the content, so returning to the earlier width lands on the start of the row's text instead of the same row.
- Hold the position entirely in the chrome. Rejected: it would repeat Pi's search, clamping and follow-end rules, and a second mechanism beside Pi's is what #479 removed.

## Consequences

After a one-way resize the block at the top stays at the top, and returning to the earlier width restores the same line. Inside one long message the first resize can still land some rows away, because Pi counts characters and a message's stamp, list markers and cut code lines differ between densities.

When content above the view changes height between two resizes, the next resize returns to the text that was being read, not to the row index.

The transcript depends on two more Pi internals, the method that renders a container's child lines and the scroll view's saved place, which every Pi upgrade re-verifies. The scroll view change applies to every Pi scroll view, not only the transcript.
