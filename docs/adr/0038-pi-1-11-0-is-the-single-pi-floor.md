# ADR 0038: Pi 1.11.0 is the single Pi floor

## Status

Acceptance: approval and merge of the introducing PR.
Superseded in part by [ADR 0039](0039-chrome-keeps-the-scroll-position-across-a-resize.md): the scroll position across a resize, its NS-02 exception and its accepted risk.

## Decision

Issue: #479. Amends: ADR-0035, only the version of the single Pi floor, which rises from 1.10.0 to 1.11.0 for everything that floor covers. The rest of ADR 0035 stands, including that the package keeps no code for an older Pi. Amends: NS-02 of [`docs/specs/narrow-screens.md`](../specs/narrow-screens.md), only its scroll position across a resize, which is excepted under the accepted risk below; expanded blocks, the selection and the focus still survive.

Pi 1.11.0 replaced the shape of the child layout a Pi container keeps, which the chrome writes for the transcript and the Settings panel and reads from assistant messages. The chrome supports only the new shape, and `extensions/chrome-child-lines.ts` is the one module that knows it.

The transcript's manual scroll position across a width change is Pi's own: Pi 1.11.0 aims to keep the text at the top of the view in place, within the accepted risk below, and does not follow the end when a resize lands there, so the chrome no longer holds the position itself.

## Considered Options

- Keep the floor at 1.10.0 and support both shapes. Rejected: ADR 0035 excludes code for an older Pi, and only the pinned Pi is verified.
- Write a plain object with the new fields. Rejected: Pi calls methods of the layout, and an object without them fails as the old shape did. Pi's package index does not export the class, so the chrome takes it from a rendered container.
- Keep the chrome's own hold on the scroll position. Rejected: it restored the row index from before the resize one frame after Pi had moved the view to the same text.

## Consequences

Hosts and child Pi installations older than 1.11.0 must upgrade Pi before they upgrade the package.

Accepted risk ([#479](https://github.com/felipe3dfx/pi-workflow/issues/479#issuecomment-7929505465)): a resize may move a transcript scrolled away from its end. Pi finds the text at the top by counting the characters above it, and to Pi the whole transcript is one leaf. Opened tool rows are cut to the width, so they count differently at each width and skew the position: 3 to 14 rows were measured with 10 opened rows above the view, and up to 61 with 120. Any change to the transcript's content between two resizes also drops the anchor Pi saved, so returning to the earlier width restores the exact row only when nothing changed in between; otherwise it was measured 1 to 6 rows off. No content is lost, and scrolling again recovers the place. [#482](https://github.com/felipe3dfx/pi-workflow/issues/482) tracks the complete solution.
