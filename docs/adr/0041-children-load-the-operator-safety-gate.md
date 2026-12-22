# ADR 0041: Children load the operator's safety gate

## Status

Acceptance: approval and merge of the introducing PR.

## Decision

Issue: #487. Amends: ADR-0023, only its clause that a child loads no discovered extension. The rest of ADR 0023 stands, and so does the git and gh policy of ADR 0013.

An operator can install a Pi extension that blocks tool calls reaching secrets, such as `.env` files and SSH or AWS keys. The parent discovers it; a child did not, so delegating a task removed the protection. Every child, whatever its role or model, now also receives `extensions/safety-gate.ts` from the agent directory when that entry exists. The file name is the contract. No other extension of the operator reaches a child.

A gate that cannot load fails closed. The entry counts as installed even when it is a link with a missing target, so Pi refuses to start and the child fails with the cause. A confirmation the gate asks for is cancelled, as every dialog of a child is, and the gate must treat that as a refusal.

## Considered Options

- Load every extension the operator installed. Rejected: extensions that change the interface or start agent turns would run in every child, which ADR 0023 excludes.
- Add the secret rules to this package. Rejected: the parent and its children would then follow two rule sets that can drift apart, and the operator owns which paths are secret.
- A setting that lists the extensions children receive. Rejected: only one extension needs it.
- Skip an entry that cannot be read. Rejected: the child would run without the protection and nobody would notice.

## Consequences

Without the file, a child launches as before. A gate that fails to load stops every child until the operator repairs or removes it. A file that loads without registering a handler does not protect the child, as in the parent. The entry is looked up when the child is launched, so a child already queued or running does not receive a gate installed later. The gate guides the model and is not a security boundary: a child still has the operator's file access, and a script it runs is not inspected.
