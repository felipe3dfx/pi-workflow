import test from "node:test";
import assert from "node:assert/strict";

import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";

import { withAgentDirectory } from "./support/agent-directory.mjs";
import { eventually } from "./support/eventually.mjs";
import { realParent, seat } from "./support/workflow-parent.mjs";

const spawnThenWait = () => [
	fauxAssistantMessage(
		fauxToolCall(
			"spawn_child",
			{ role: "explore", task: "Read README.md and report what it installs." },
			{ id: "spawn" },
		),
		{ stopReason: "toolUse" },
	),
	fauxAssistantMessage("Waiting for the child."),
	fauxAssistantMessage("It installs the harness."),
];

function spend(input, output, total) {
	return {
		input,
		output,
		cacheRead: 0,
		cacheWrite: 0,
		totalTokens: input + output,
		cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total },
	};
}

function finish(child, message) {
	child.spec.onEvent({ type: "message_start", message });
	child.spec.onEvent({ type: "message_end", message });
}

const assistant = (provider, model, usage, extra = {}) => ({
	role: "assistant",
	content: [{ type: "text", text: "Reading." }],
	provider,
	model,
	usage,
	stopReason: "stop",
	timestamp: 0,
	...extra,
});

const recorded = (session) =>
	session.sessionManager
		.getEntries()
		.filter((entry) => entry.type === "usage")
		.map(({ kind, provider, model, usage, note }) => ({
			kind,
			provider,
			model,
			usage,
			note,
		}));

const woken = ({ session, requests }) =>
	eventually(() => requests.length === 3 && !session.isStreaming, Boolean);

async function launchedChild(t) {
	const dir = withAgentDirectory(t);
	seat();
	const parent = await realParent(t, dir, spawnThenWait());
	await parent.session.prompt("Read README.md and tell me what it installs");
	assert.equal(parent.children.created.length, 1);
	return { ...parent, child: parent.children.created[0] };
}

test("each assistant message a child finishes is recorded once in the parent session as subagent usage of its model and role", async (t) => {
	const parent = await launchedChild(t);
	const { session, child } = parent;
	finish(child, {
		role: "user",
		content: [{ type: "text", text: "Read README.md" }],
	});
	finish(child, assistant("anthropic", "claude-a", spend(100, 20, 0.5)));
	finish(child, {
		role: "toolResult",
		toolCallId: "read-1",
		toolName: "read",
		content: [{ type: "text", text: "Installs the harness." }],
		isError: false,
		timestamp: 0,
	});
	finish(
		child,
		assistant("openai", "gpt-alias", spend(300, 40, 1.25), {
			responseModel: "gpt-dated",
		}),
	);
	child.result.resolve("README.md installs the harness.");
	await woken(parent);

	assert.deepEqual(recorded(session), [
		{
			kind: "subagent",
			provider: "anthropic",
			model: "claude-a",
			usage: spend(100, 20, 0.5),
			note: "explore",
		},
		{
			kind: "subagent",
			provider: "openai",
			model: "gpt-dated",
			usage: spend(300, 40, 1.25),
			note: "explore",
		},
	]);
});

test("a child that fails after spending keeps the usage of the messages it finished", async (t) => {
	const parent = await launchedChild(t);
	const { session, child } = parent;
	finish(
		child,
		assistant("anthropic", "claude-a", spend(50, 0, 0.1), {
			stopReason: "aborted",
		}),
	);
	child.result.reject(new Error("The child process exited."));
	await woken(parent);

	assert.deepEqual(recorded(session), [
		{
			kind: "subagent",
			provider: "anthropic",
			model: "claude-a",
			usage: spend(50, 0, 0.1),
			note: "explore",
		},
	]);
});
