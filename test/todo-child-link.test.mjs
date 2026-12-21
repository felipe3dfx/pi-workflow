import test from "node:test";
import assert from "node:assert/strict";

import { withAgentDirectory } from "./support/agent-directory.mjs";
import { eventually } from "./support/eventually.mjs";
import { fakeChildren } from "./support/fake-children.mjs";
import {
	gitRepository,
	parentSession,
	seat,
} from "./support/workflow-parent.mjs";

test("a rewrite passing a linked task's id keeps it in progress, and the child's result still applies its final Task state", async (t) => {
	const dir = withAgentDirectory(t);
	seat();
	const worktree = await gitRepository(dir);
	const children = fakeChildren();
	const parent = await parentSession(dir, { create: children.create });
	const use = (name, args) =>
		parent.tools
			.find((tool) => tool.name === name)
			.execute("call", args, undefined, undefined, {
				cwd: worktree,
				mode: "tui",
				hasUI: true,
				isProjectTrusted: () => false,
				model: { provider: "session", id: "model", reasoning: true },
				thinkingLevel: "medium",
				modelRegistry: { getAvailable: () => [] },
			});
	const list = async () =>
		(await use("todo", { action: "list" })).content[0].text;
	await use("todo", {
		action: "write",
		tasks: [{ text: "Fix the parser" }, { text: "Ship it" }],
	});
	const started = await use("spawn_child", {
		role: "worker",
		task: "Fix the parser",
		todo: 1,
		surfaces: ["parser"],
	});
	await eventually(() => children.created.length > 0);
	await use("todo", {
		action: "write",
		tasks: [{ id: 1, text: "Fix the parser" }, { text: "Write the changelog" }],
	});
	assert.equal(
		await list(),
		"[in progress] #1: Fix the parser\n[pending] #3: Write the changelog",
	);

	children.created[0].spec.report({
		verdict: "done",
		reason: "The work is done.",
		files_changed: ["src/a.ts: fixed the parser"],
		validation: ["npm test: 12 passed"],
		left_undone: [],
	});
	children.created[0].result.resolve("Fixed.");
	await eventually(async () =>
		/Task #1 is now done\./.test(
			(await use("child_result", { id: started.details.id })).content
				.map((part) => part.text)
				.join("\n"),
		),
	);
	assert.equal(
		await list(),
		"[done] #1: Fix the parser\n[pending] #3: Write the changelog",
	);
});
