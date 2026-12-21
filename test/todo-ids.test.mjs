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

function harnessEntry(tasks) {
	return { type: "custom", customType: "pi-workflow-todo", data: { tasks } };
}

const pending = (id) => ({ id, text: `task ${id}`, state: "pending" });
const done = (id) => ({ id, text: `task ${id}`, state: "done" });

function todoSession() {
	const { pi, tools, handlers } = fakePi();
	registerSessionTodo(
		pi,
		() => {},
		() => new Map(),
	);
	return {
		fire: (event, branch, entries = branch) =>
			fireEvent(handlers, event, fakeCtx({ branch, entries }).ctx),
		add: async (text) => {
			const result = await execute(tools, "add", { text });
			return Number(
				result.content[0].text.match(
					new RegExp(`^\\[pending\\] #(\\d+): ${text}$`, "m"),
				)[1],
			);
		},
		write: async (texts) => {
			const result = await execute(tools, "write", {
				tasks: texts.map((text) => ({ text })),
			});
			return Array.from(
				result.content[0].text.matchAll(/^\[pending\] #(\d+): /gm),
				(match) => Number(match[1]),
			);
		},
	};
}

test("after a reload of a cleared Todo, a new task's id exceeds every id the session used", async () => {
	const todo = todoSession();
	await todo.fire("session_start", [
		todoResultEntry([pending(1), pending(2), pending(3)]),
		todoResultEntry([]),
	]);

	assert.equal(await todo.add("after the clear"), 4);
});

test("after a reload of an all-done Todo, which restores empty, a new task's id exceeds every id the session used", async () => {
	const todo = todoSession();
	await todo.fire("session_start", [todoResultEntry([done(1), done(2)])]);

	assert.deepEqual(await todo.write(["first", "second"]), [3, 4]);
});

test("on session_start and on a move to another branch, ids recorded off the branch are never reused", async () => {
	for (const event of ["session_start", "session_tree"]) {
		for (const offBranch of [
			todoResultEntry([pending(6)]),
			harnessEntry([pending(6)]),
			todoResultEntry([
				{ id: 6, text: "saved before Task states", done: false },
			]),
		]) {
			const todo = todoSession();
			const branch = [todoResultEntry([pending(1)])];
			await todo.fire(event, branch, [offBranch, ...branch]);

			assert.equal(await todo.add("new"), 7);
		}
	}
});
