# ADR 0038: Pi 1.11.0 is the single Pi floor

## Status

Acceptance: approval and merge of the introducing PR.

## Decision

Issue: #479. Amends: ADR-0035, only the version of the single Pi floor, which rises from 1.10.0 to 1.11.0 for everything that floor covers. The rest of ADR 0035 stands, including that the package keeps no code for an older Pi.

Pi 1.11.0 replaced the shape of the child layout a Pi container keeps, which the chrome writes for the transcript and the Settings panel and reads from assistant messages. The chrome supports only the new shape, and `extensions/chrome-child-lines.ts` is the one module that knows it.

The transcript's manual scroll position across a width change is Pi's own: Pi 1.11.0 keeps the text at the top of the view in place and does not follow the end when a resize lands there, so the chrome no longer holds the position itself.

## Considered Options

- Keep the floor at 1.10.0 and support both shapes. Rejected: ADR 0035 excludes code for an older Pi, and only the pinned Pi is verified.
- Write a plain object with the new fields. Rejected: Pi calls methods of the layout, and an object without them fails as the old shape did. Pi's package index does not export the class, so the chrome takes it from a rendered container.
- Keep the chrome's own hold on the scroll position. Rejected: it restored the row index from before the resize one frame after Pi had moved the view to the same text.

## Consequences

Hosts and child Pi installations older than 1.11.0 must upgrade Pi before they upgrade the package.

Pi finds the text at the top by counting the characters above it, and to Pi the whole transcript is one component. Rows cut to the width, such as the rows of an opened work run, count differently at each width, so many of them above the view shift the position on a resize. Returning to the earlier width without scrolling restores the exact row.
