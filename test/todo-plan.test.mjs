import test from "node:test";
import assert from "node:assert/strict";

import { validateToolArguments } from "@earendil-works/pi-ai";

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

function todoSession() {
	let tool;
	registerSessionTodo(
		{ registerTool: (registered) => (tool = registered), on() {} },
		() => {},
		() => new Map(),
		{ attachUI: false },
	);
	return {
		tool,
		execute: (action, params = {}) =>
			tool.execute("call", { action, ...params }, undefined, undefined, {}),
	};
}

test("the todo guidelines are three bullets: keep a list for multi-step work, rewrite it passing existing ids, and link delegated tasks when spawn_child is available", () => {
	const { tool } = todoSession();
	assert.equal(tool.promptGuidelines.length, 3);
	const [use, maintain, link] = tool.promptGuidelines;
	assert.match(use, /multi-step work/);
	assert.match(use, /when the user asks/);
	assert.match(use, /single small edits and state checks need no list/);
	assert.match(maintain, /write/);
	assert.match(maintain, /id of every existing task/);
	assert.match(maintain, /update/);
	assert.match(maintain, /in progress/);
	assert.match(maintain, /done only \w+ verified/);
	assert.match(maintain, /before ending the turn/);
	assert.match(link, /^When spawn_child is available/);
	assert.match(link, /link the delegated task .*\btodo\b/);
	assert.match(link, /harness moves its Task state/);
	assert.match(tool.description, /never creates a file/);
});

test("the write action description says listed ids are kept, other tasks get new ids, and ids are never reused", () => {
	const { tool } = todoSession();
	const description = tool.parameters.properties.action.description;
	assert.doesNotMatch(description, /replaces the whole list with new/);
	assert.match(description, /keeps the id/);
	assert.match(description, /new, increasing id/);
	assert.match(description, /never reused/);
});

test("write keeps the id and Task state of each listed task passed by id, unless it gives a Task state", async () => {
	const { execute } = todoSession();
	await execute("write", {
		tasks: [
			{ text: "alpha", state: "in progress" },
			{ text: "beta", state: "blocked" },
			{ text: "gamma" },
		],
	});
	const result = await execute("write", {
		tasks: [
			{ id: 2, text: "beta, renamed" },
			{ id: 1, text: "alpha" },
			{ id: 3, text: "gamma", state: "done" },
		],
	});
	assert.deepEqual(result.details.tasks, [
		{ id: 2, text: "beta, renamed", state: "blocked" },
		{ id: 1, text: "alpha", state: "in progress" },
		{ id: 3, text: "gamma", state: "done" },
	]);
});

test("write keeps the listed task a model-shaped call names by id once Pi has validated its arguments", async () => {
	const { tool, execute } = todoSession();
	await execute("write", { tasks: [{ text: "alpha" }, { text: "beta" }] });
	const args = validateToolArguments(tool, {
		type: "toolCall",
		id: "call",
		name: "todo",
		arguments: { action: "write", tasks: [{ id: "2", text: "beta" }] },
	});
	const result = await execute(args.action, { tasks: args.tasks });
	assert.deepEqual(result.details.tasks, [
		{ id: 2, text: "beta", state: "pending" },
	]);
});

test("write gives a new id to a task without an id or with an id not in the list, never reusing an id", async () => {
	const { execute } = todoSession();
	await execute("write", {
		tasks: [{ text: "alpha" }, { text: "beta", state: "in progress" }],
	});
	const result = await execute("write", {
		tasks: [
			{ id: 2, text: "beta" },
			{ text: "delta" },
			{ id: 1, text: "alpha again" },
			{ id: 9, text: "epsilon", state: "blocked" },
		],
	});
	assert.deepEqual(result.details.tasks, [
		{ id: 2, text: "beta", state: "in progress" },
		{ id: 3, text: "delta", state: "pending" },
		{ id: 1, text: "alpha again", state: "pending" },
		{ id: 4, text: "epsilon", state: "blocked" },
	]);
	const dropped = await execute("write", {
		tasks: [
			{ id: 2, text: "beta" },
			{ id: 1, text: "alpha" },
		],
	});
	assert.deepEqual(
		dropped.details.tasks.map((task) => task.id),
		[2, 1],
	);
	const added = await execute("add", { text: "zeta" });
	assert.match(added.content[0].text, /Added #5: zeta/);
});

test("write refuses a repeated id and leaves the list unchanged", async () => {
	const { execute } = todoSession();
	await execute("write", {
		tasks: [{ text: "alpha", state: "in progress" }, { text: "beta" }],
	});
	await assert.rejects(
		() =>
			execute("write", {
				tasks: [
					{ id: 1, text: "alpha" },
					{ id: 1, text: "alpha twice" },
					{ text: "gamma" },
				],
			}),
		/#1 appears more than once/,
	);
	await assert.rejects(
		() =>
			execute("write", {
				tasks: [
					{ id: 7, text: "new" },
					{ id: 7, text: "new twice" },
				],
			}),
		/#7 appears more than once/,
	);
	const listed = await execute("list");
	assert.deepEqual(listed.details.tasks, [
		{ id: 1, text: "alpha", state: "in progress" },
		{ id: 2, text: "beta", state: "pending" },
	]);
	const added = await execute("add", { text: "gamma" });
	assert.match(added.content[0].text, /Added #3: gamma/);
});
