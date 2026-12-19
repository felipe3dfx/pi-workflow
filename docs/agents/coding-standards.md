# Coding Standards

This repository's own coding standards, read only by the review's Standards axis. The team's standards ship with `code-review`; record here only what is specific to this repository.

## Standards

- Code, identifiers, comments, tests, fixtures, and package documentation are written in English; stable identifiers, hashes, schema names, code symbols, and exact technical terms stay unchanged when translation would break identity.
- Runtime code never claims to prove professional-neutral Spanish through NLP, dictionaries, regionalism lists, foreign-word checks, or similar language heuristics.
- A component's `render(width)` returns the same array as its previous call when none of its inputs changed; `steady` in `extensions/chrome-message-layout.ts` gives that to a render that recomputes.
- Code that runs per frame, per keystroke or per streamed delta makes no pass over the whole session history, such as regrouping the transcript or projecting every session entry; it reads a value cached and keyed on what changes it. Work per component stays bounded by that component, as the previous rule allows. Known exception: in `chrome-groups`, a frame where one message changes, such as a streamed delta, or where a group header's spinner ticks still regroups the whole transcript, tracked in #465.
- Code that runs per streamed delta does no per-delta open, rename or mkdir cycle.
- A render-forcing animation subscribes to `spinnerClock` in `extensions/visual-language.ts` instead of starting its own timer.
- A change to chrome rendering, streaming or timers covers the touched component in `test/performance-budget.test.mjs` or in a count-based budget test of its own; budgets count calls, arrays or timers, never wall-clock time.
