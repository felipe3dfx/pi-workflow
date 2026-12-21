import test from "node:test";
import assert from "node:assert/strict";

import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";
import { createCodemodeExtension } from "@earendil-works/pi-coding-agent";

import { withAgentDirectory } from "./support/agent-directory.mjs";
import { realParent, seat } from "./support/workflow-parent.mjs";

const calls = (...toolCalls) =>
	fauxAssistantMessage(toolCalls, { stopReason: "toolUse" });

const script = (code) => fauxToolCall("codemode", { code }, { id: "script" });

async function listedAfterReload(t, changes) {
	const dir = withAgentDirectory(t);
	seat();
	const { session } = await realParent(
		t,
		dir,
		[
			...changes,
			fauxAssistantMessage("Planned."),
			calls(fauxToolCall("todo", { action: "list" }, { id: "after-reload" })),
			fauxAssistantMessage("Listed."),
		],
		{ extensionFactories: [createCodemodeExtension({ models: false })] },
	);
	session.setActiveToolsByName([...session.getActiveToolNames(), "codemode"]);
	await session.prompt("Plan the work");
	const ran = session.messages.find(
		(message) => message.toolCallId === "script",
	);
	assert.equal(ran.isError, false, JSON.stringify(ran.content));
	await session.reload();
	await session.prompt("List the plan");
	return session.messages.find(
		(message) => message.toolCallId === "after-reload",
	).content[0].text;
}

test("in a real Pi session, a Todo written by a codemode script is restored after a reload", async (t) => {
	const listed = await listedAfterReload(t, [
		calls(
			script(
				'await tools.todo({ action: "write", tasks: [{ text: "Fix the parser" }, { text: "Ship it" }] }); await tools.todo({ action: "update", id: 1, state: "in progress" });',
			),
		),
	]);
	assert.equal(
		listed,
		"[in progress] #1: Fix the parser\n[pending] #2: Ship it",
	);
});

test("in a real Pi session, a reload keeps the change a codemode script made after a direct todo call of the same message", async (t) => {
	const listed = await listedAfterReload(t, [
		calls(
			fauxToolCall(
				"todo",
				{ action: "write", tasks: [{ text: "Fix the parser" }] },
				{ id: "direct" },
			),
			script('await tools.todo({ action: "add", text: "Ship it" });'),
		),
	]);
	assert.equal(listed, "[pending] #1: Fix the parser\n[pending] #2: Ship it");
});
