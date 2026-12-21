import test from "node:test";
import assert from "node:assert/strict";

import { capabilities } from "../extensions/configure.ts";
import { replaceSelection } from "../extensions/shell.ts";
import { registerSessionTodo } from "../extensions/todo-extension.ts";

replaceSelection({
	schemaVersion: 1,
	capabilities: Object.fromEntries(
		capabilities.map((capability) => [capability, capability === "todo"]),
	),
	expectations: {},
});

function todoResult(tasks) {
	return {
		type: "message",
		message: { role: "toolResult", toolName: "todo", details: { tasks } },
	};
}

function harnessEntry(tasks) {
	return { type: "custom", customType: "pi-workflow-todo", data: { tasks } };
}

const pending = (id) => ({ id, text: `task ${id}`, state: "pending" });
const done = (id) => ({ id, text: `task ${id}`, state: "done" });

function todoSession() {
	const tools = new Map();
	const handlers = new Map();
	registerSessionTodo(
		{
			registerTool: (tool) => tools.set(tool.name, tool),
			registerShortcut() {},
			on: (event, handler) => handlers.set(event, handler),
		},
		() => {},
		() => new Map(),
	);
	const run = (action, params = {}) =>
		tools.get("todo").execute("call", { action, ...params });
	return {
		fire: (event, branch, entries = branch) =>
			handlers.get(event)(
				{},
				{
					sessionManager: {
						getBranch: () => branch,
						getEntries: () => entries,
					},
				},
			),
		add: async (text) =>
			(await run("add", { text })).details.tasks.find(
				(task) => task.text === text,
			).id,
		write: async (texts) =>
			(await run("write", { tasks: texts.map((text) => ({ text })) })).details
				.tasks,
	};
}

test("after a reload of a cleared Todo, a new task's id exceeds every id the session used", async () => {
	const todo = todoSession();
	await todo.fire("session_start", [
		todoResult([pending(1), pending(2), pending(3)]),
		todoResult([]),
	]);

	assert.equal(await todo.add("after the clear"), 4);
});

test("after a reload of an all-done Todo, which restores empty, a new task's id exceeds every id the session used", async () => {
	const todo = todoSession();
	await todo.fire("session_start", [todoResult([done(1), done(2)])]);

	assert.deepEqual(
		(await todo.write(["first", "second"])).map((task) => task.id),
		[3, 4],
	);
});

test("on session_start and on a move to another branch, ids recorded off the branch are never reused", async () => {
	for (const event of ["session_start", "session_tree"]) {
		for (const offBranch of [
			todoResult([pending(6)]),
			harnessEntry([pending(6)]),
			todoResult([{ id: 6, text: "saved before Task states", done: false }]),
		]) {
			const todo = todoSession();
			const branch = [todoResult([pending(1)])];
			await todo.fire(event, branch, [offBranch, ...branch]);

			assert.equal(await todo.add("new"), 7);
		}
	}
});
