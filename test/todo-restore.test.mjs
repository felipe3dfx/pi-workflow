import test from "node:test";
import assert from "node:assert/strict";

import { registerSessionTodo } from "../extensions/todo-extension.ts";
import {
	execute,
	fakeCtx,
	fakePi,
	fireEvent,
	todoResultEntry,
} from "./support/todo-host.mjs";
import { seat } from "./support/workflow-parent.mjs";

seat(["todo"]);

const linkedTo = (linked) => (task) =>
	task === linked ? { role: "worker", id: "w1", working: true } : undefined;

async function todoSession({ branch = [], unsettledLink } = {}) {
	const { pi, tools, handlers, entries } = fakePi();
	registerSessionTodo(
		pi,
		() => {},
		() => new Map(),
		{ unsettledLink },
	);
	await fireEvent(handlers, "session_start", fakeCtx({ branch }).ctx);
	const use = (action, params) => execute(tools, action, params);
	return {
		use,
		list: async () => (await use("list")).content[0].text,
		// No todo tool result follows these entries, as when a codemode script makes the calls.
		restored: () => todoSession({ branch: [...branch, ...entries] }),
	};
}

test("a Todo emptied without a todo tool result is restored empty, and a new task's id exceeds every id it used", async () => {
	for (const empty of [["clear"], ["write", { tasks: [] }]]) {
		const todo = await todoSession({
			branch: [
				todoResultEntry([{ id: 1, text: "saved before", state: "pending" }]),
			],
		});
		await todo.use("add", { text: "scripted" });
		await todo.use(...empty);

		const restored = await todo.restored();
		assert.equal(await restored.list(), "No session tasks");
		await restored.use("add", { text: "new" });
		assert.equal(await restored.list(), "[pending] #3: new");
	}
});

test("a rejected change leaves the restored Todo as the last accepted change left it", async (t) => {
	const todo = await todoSession({ unsettledLink: linkedTo(1) });
	await todo.use("write", { tasks: [{ text: "alpha" }, { text: "beta" }] });
	const accepted = "[pending] #1: alpha\n[pending] #2: beta";

	assert.equal((await todo.use("clear")).details.status, "refused");
	assert.equal(
		(await todo.use("write", { tasks: [{ text: "gamma" }] })).details.status,
		"refused",
	);
	const repeated = [
		{ id: 1, text: "alpha" },
		{ id: 1, text: "alpha twice" },
	];
	await assert.rejects(() => todo.use("write", { tasks: repeated }));
	await assert.rejects(() => todo.use("update", { id: 9, state: "done" }));
	await assert.rejects(() => todo.use("add", {}));
	t.after(() => seat(["todo"]));
	seat([]);
	assert.equal(
		(await todo.use("add", { text: "gamma" })).details.status,
		"refused",
	);
	seat(["todo"]);

	assert.equal(await (await todo.restored()).list(), accepted);
});
