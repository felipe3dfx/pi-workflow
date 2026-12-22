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

function host(parent, worktree) {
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
	const text = async (name, args) =>
		(await use(name, args)).content.map((part) => part.text).join("\n");
	return { use, text, list: () => text("todo", { action: "list" }) };
}

const workDone = {
	verdict: "done",
	reason: "The work is done.",
	files_changed: ["src/a.ts: fixed the parser"],
	validation: ["npm test: 12 passed"],
	left_undone: [],
};

function end(child, report = workDone) {
	child.spec.report(report);
	child.result.resolve("Done.");
}

async function ended(text, id) {
	await eventually(async () =>
		/completed/.test(await text("child_status", { id })),
	);
}

function resultEntry(result) {
	return {
		type: "message",
		message: {
			role: "toolResult",
			toolName: "todo",
			isError: false,
			details: result.details,
		},
	};
}

test("a rewrite passing a linked task's id keeps it in progress, and the child's result still applies its final Task state", async (t) => {
	const dir = withAgentDirectory(t);
	seat();
	const worktree = await gitRepository(dir);
	const children = fakeChildren();
	const parent = await parentSession(dir, { create: children.create });
	const { use, list } = host(parent, worktree);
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

test("a write omitting, or a clear removing, a task whose background child works is refused, naming the task and the child, and the list is unchanged", async (t) => {
	const dir = withAgentDirectory(t);
	seat();
	const worktree = await gitRepository(dir);
	const children = fakeChildren();
	const parent = await parentSession(dir, { create: children.create });
	const { use, text, list } = host(parent, worktree);
	await use("todo", {
		action: "write",
		tasks: [{ text: "Fix the parser" }, { text: "Ship it" }],
	});
	const { id } = (
		await use("spawn_child", {
			role: "worker",
			task: "Fix the parser",
			todo: 1,
			surfaces: ["parser"],
		})
	).details;
	await eventually(() => children.created.length > 0);

	for (const call of [
		{ action: "write", tasks: [{ id: 2, text: "Ship it" }] },
		{ action: "clear" },
	]) {
		const refused = await text("todo", call);
		assert.match(refused, new RegExp(`Task #1 .*worker child ${id}.*working`));
		assert.match(refused, /id in write/);
		assert.match(refused, /wait for .*result/);
		assert.doesNotMatch(refused, /#2/);
		assert.equal(
			await list(),
			"[in progress] #1: Fix the parser\n[pending] #2: Ship it",
		);
	}
	await parent.fire("session_shutdown", { reason: "quit" });
});

test("removing a task whose background child ended is refused while its result is pending, and the same call succeeds once the result is consumed", async (t) => {
	const dir = withAgentDirectory(t);
	seat();
	const worktree = await gitRepository(dir);
	const children = fakeChildren();
	const parent = await parentSession(dir, { create: children.create });
	const { use, text, list } = host(parent, worktree);
	await use("todo", {
		action: "write",
		tasks: [{ text: "Fix the parser" }, { text: "Ship it" }],
	});
	const { id } = (
		await use("spawn_child", {
			role: "worker",
			task: "Fix the parser",
			todo: 1,
			surfaces: ["parser"],
		})
	).details;
	await eventually(() => children.created.length > 0);
	end(children.created[0]);
	await ended(text, id);
	const rewrite = { action: "write", tasks: [{ id: 2, text: "Ship it" }] };

	assert.match(
		await text("todo", rewrite),
		new RegExp(`Task #1 .*worker child ${id}.*result is pending`),
	);
	assert.match(await text("todo", { action: "clear" }), /Task #1 /);
	assert.equal(
		await list(),
		"[in progress] #1: Fix the parser\n[pending] #2: Ship it",
	);

	assert.match(await text("child_result", { id }), /Task #1 is now done\./);
	assert.equal(await text("todo", rewrite), "[pending] #2: Ship it");
});

test("a task whose latest linked child has delivered its result is removed even while an earlier child linked to it still works", async (t) => {
	const dir = withAgentDirectory(t);
	seat();
	const worktree = await gitRepository(dir);
	const children = fakeChildren();
	const parent = await parentSession(dir, { create: children.create });
	const { use, text, list } = host(parent, worktree);
	await use("todo", { action: "write", tasks: [{ text: "Fix the parser" }] });
	const earlier = (
		await use("spawn_child", {
			role: "worker",
			task: "Fix the parser",
			todo: 1,
			surfaces: ["parser"],
		})
	).details.id;
	const later = (
		await use("spawn_child", { role: "verify", task: "Check it", todo: 1 })
	).details.id;
	await eventually(() => children.created.length > 1);
	end(children.created[1], {
		verdict: "pass",
		reason: "The check is pass.",
		findings: [],
		unverified: [],
	});
	await ended(text, later);
	assert.match(await text("child_result", { id: later }), /Task #1 is now/);
	assert.match(await text("child_status", { id: earlier }), /running/);

	await use("todo", { action: "write", tasks: [{ text: "New plan" }] });
	assert.equal(await list(), "[pending] #2: New plan");
	await parent.fire("session_shutdown", { reason: "quit" });
});

test("after a reload the refusal still holds for an adopted working child and an adopted pending result, and the refused call leaves the restored list as it was", async (t) => {
	const dir = withAgentDirectory(t);
	seat();
	const worktree = await gitRepository(dir);
	const children = fakeChildren();
	const before = await parentSession(dir, { create: children.create });
	const tools = host(before, worktree);
	const written = await tools.use("todo", {
		action: "write",
		tasks: [
			{ text: "Fix the parser" },
			{ text: "Ship it" },
			{ text: "Write the changelog" },
		],
	});
	const launch = async (todo, surface) =>
		(
			await tools.use("spawn_child", {
				role: "worker",
				task: `Task ${todo}`,
				todo,
				surfaces: [surface],
			})
		).details.id;
	const working = await launch(1, "parser");
	const pending = await launch(2, "release");
	await eventually(() => children.created.length > 1);
	end(children.created[1]);
	await ended(tools.text, pending);
	const refused = await tools.use("todo", { action: "clear" });
	const listed =
		"[in progress] #1: Fix the parser\n[in progress] #2: Ship it\n[pending] #3: Write the changelog";
	assert.equal(await tools.list(), listed);

	await before.fire("session_shutdown", { reason: "reload" });
	const after = await parentSession(dir, {
		create: children.create,
		branch: [
			resultEntry(written),
			...before.entries.map(({ customType, data }) => ({
				type: "custom",
				customType,
				data,
			})),
			resultEntry(refused),
		],
	});
	const reloaded = host(after, worktree);
	assert.equal(await reloaded.list(), listed);
	const again = await reloaded.text("todo", { action: "clear" });
	assert.match(again, new RegExp(`Task #1 .*child ${working}.*working`));
	assert.match(
		again,
		new RegExp(`Task #2 .*child ${pending}.*result is pending`),
	);
	assert.equal(await reloaded.list(), listed);
	await after.fire("session_shutdown", { reason: "quit" });
});

test("a done child that left the parent's Steer unread still waits for its sibling, is delivered once, and completes its Todo task", async (t) => {
	const dir = withAgentDirectory(t);
	seat();
	const worktree = await gitRepository(dir);
	const children = fakeChildren();
	const parent = await parentSession(dir, { create: children.create });
	const { use, text, list } = host(parent, worktree);
	await use("todo", { action: "write", tasks: [{ text: "Fix the parser" }] });
	const launch = async (surface, todo) =>
		(
			await use("spawn_child", {
				role: "worker",
				task: "Fix the parser",
				surfaces: [surface],
				...(todo ? { todo } : {}),
			})
		).details.id;
	const linked = await launch("parser", 1);
	const sibling = await launch("docs");
	await eventually(() => children.created[1]?.tasks.length === 1);

	await use("steer_child", { id: linked, message: "Use tabs." });
	end(children.created[0]);
	await ended(text, linked);
	await parent.fire("turn_end");
	assert.deepEqual(parent.sent, []);
	end(children.created[1]);
	await ended(text, sibling);
	await parent.fire("turn_end");
	await parent.fire("turn_end");

	assert.equal(parent.sent.length, 1);
	assert.match(
		parent.sent[0].message.content,
		/they were not applied:\n- Use tabs\.\n\nTask #1 is now done\./,
	);
	assert.equal(await list(), "[done] #1: Fix the parser");
});

test("continuing a linked child whose pending result has an unread parent Steer reports both the Steer and the Task state", async (t) => {
	const dir = withAgentDirectory(t);
	seat();
	const worktree = await gitRepository(dir);
	const children = fakeChildren();
	const parent = await parentSession(dir, { create: children.create });
	const { use, text } = host(parent, worktree);
	await use("todo", { action: "write", tasks: [{ text: "Fix the parser" }] });
	const { id } = (
		await use("spawn_child", {
			role: "worker",
			task: "Fix the parser",
			todo: 1,
			surfaces: ["parser"],
		})
	).details;
	await eventually(() => children.created[0]?.tasks.length === 1);
	await use("steer_child", { id, message: "Use tabs." });
	end(children.created[0]);
	await ended(text, id);

	const continued = await text("continue_child", { id, task: "Add a test." });

	assert.ok(
		continued.endsWith(
			`\nChild ${id} ended without receiving these Steers, so they were not applied:\n- Use tabs.\n\nTask #1 is now in progress.`,
		),
		continued,
	);
	await parent.fire("session_shutdown", { reason: "quit" });
});
