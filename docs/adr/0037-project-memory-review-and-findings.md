# ADR 0037: Project memory review and child findings

## Status

Acceptance: approval and merge of the introducing PR.

## Decision

Issue: #459.

Supersedes: ADR-0036. Its decisions remain in force except as refined here; project memory remains owned by the parent.

Before the first exploration, the parent searches the resolved project's memory by topic, area, or module without the identifier, and separately by identifier when one exists. Separate searches prevent default AND matching from dropping topic-only memories. For a review list, it supplies an explicit positive limit and raises it and repeats when the result count reaches that limit, until the list is not truncated. This prevents a truncated `mem_review` list from hiding stale memories.

When durable findings are visible in a child result and memory reads are active, the parent accounts for each finding in its reply: what it saved or updated or discarded, and why. This makes silently ignored durable findings visible.
