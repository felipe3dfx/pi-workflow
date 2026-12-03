import test from "node:test";
import assert from "node:assert/strict";

import { fauxAssistantMessage } from "@earendil-works/pi-ai";

import { withAgentDirectory } from "./support/agent-directory.mjs";
import { eventually } from "./support/eventually.mjs";
import { runtimeChild } from "./support/runtime-child.mjs";
import { realParent, seat, spawnThenWait } from "./support/workflow-parent.mjs";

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
	...fauxAssistantMessage("Reading."),
	provider,
	model,
	usage,
	...extra,
});

const usageEntries = (entries) =>
	entries.filter(({ type }) => type === "usage");

const recorded = (session) =>
	usageEntries(session.sessionManager.getEntries()).map(
		({ kind, provider, model, usage, note }) => ({
			kind,
			provider,
			model,
			usage,
			note,
		}),
	);

const subagent = (provider, model, usage) => ({
	kind: "subagent",
	provider,
	model,
	usage,
	note: "explore",
});

const resultDelivered = ({ session }, id) =>
	eventually(
		() =>
			session.messages.some(
				(message) =>
					message.customType === "pi-workflow-child-result" &&
					message.details?.id === id,
			),
		Boolean,
	);

const tick = () => new Promise((resolve) => setImmediate(resolve));

async function launchedChild(t) {
	const dir = withAgentDirectory(t);
	seat();
	const parent = await realParent(t, dir, spawnThenWait());
	await parent.session.prompt("Read README.md and tell me what it installs");
	assert.equal(parent.children.created.length, 1);
	const spawned = parent.session.messages.find(
		(message) =>
			message.role === "toolResult" && message.toolName === "spawn_child",
	);
	return {
		...parent,
		child: parent.children.created[0],
		id: spawned.details.id,
	};
}

test("a background child's spend is recorded in the parent once its run settles, one entry per model combining its responses", async (t) => {
	const parent = await launchedChild(t);
	const { session, child, id } = parent;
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
	finish(child, assistant("anthropic", "claude-a", spend(30, 5, 0.25)));
	finish(
		child,
		assistant("openai", "gpt-alias", spend(300, 40, 1.25), {
			responseModel: "gpt-dated",
		}),
	);
	await tick();
	assert.deepEqual(recorded(session), []);

	child.result.resolve("README.md installs the harness.");
	await resultDelivered(parent, id);

	assert.deepEqual(recorded(session), [
		subagent("anthropic", "claude-a", spend(130, 25, 0.75)),
		subagent("openai", "gpt-dated", spend(300, 40, 1.25)),
	]);
});

test("a child's successful compaction spend is recorded once under the child's model and role", async (t) => {
	const parent = await launchedChild(t);
	const { session, child, id } = parent;
	child.spec.onEvent({
		type: "compaction_end",
		reason: "threshold",
		result: {
			summary: "Earlier work.",
			firstKeptEntryId: "entry-0",
			tokensBefore: 900,
			usage: spend(70, 10, 0.3),
		},
		aborted: false,
		willRetry: false,
	});
	child.spec.onEvent({
		type: "compaction_end",
		reason: "threshold",
		result: undefined,
		aborted: true,
		willRetry: false,
	});
	child.result.resolve("README.md installs the harness.");
	await resultDelivered(parent, id);

	assert.deepEqual(recorded(session), [
		subagent("faux", "parent", spend(70, 10, 0.3)),
	]);
});

test("a child that fails after spending keeps the spend of the responses it finished", async (t) => {
	const parent = await launchedChild(t);
	const { session, child, id } = parent;
	finish(
		child,
		assistant("anthropic", "claude-a", spend(50, 0, 0.1), {
			stopReason: "aborted",
		}),
	);
	child.result.reject(new Error("The child process exited."));
	await resultDelivered(parent, id);

	assert.deepEqual(recorded(session), [
		subagent("anthropic", "claude-a", spend(50, 0, 0.1)),
	]);
});

test("a foreground child's spend reaches the parent exactly once, after its run settles", async (t) => {
	const dir = withAgentDirectory(t);
	seat();
	const [spawn] = spawnThenWait();
	const parent = await realParent(
		t,
		dir,
		[spawn, fauxAssistantMessage("It installs the harness.")],
		{ mode: "print" },
	);
	const prompted = parent.session.prompt(
		"Read README.md and tell me what it installs",
	);
	const child = await eventually(
		() => parent.children.created[0],
		(created) => created !== undefined,
	);
	finish(child, assistant("anthropic", "claude-a", spend(35, 0, 0.2)));
	await tick();
	assert.deepEqual(recorded(parent.session), []);

	child.result.resolve("README.md installs the harness.");
	await prompted;

	assert.deepEqual(recorded(parent.session), [
		subagent("anthropic", "claude-a", spend(35, 0, 0.2)),
	]);
});

test("a real Pi child keeps its billed response without a usage entry, and the parent records that spend once", async (t) => {
	const dir = withAgentDirectory(t);
	seat();
	const [spawn] = spawnThenWait();
	const handles = [];
	const parent = await realParent(
		t,
		dir,
		[
			spawn,
			fauxAssistantMessage("README.md installs the harness."),
			fauxAssistantMessage("It installs the harness."),
		],
		{
			mode: "print",
			create: (runtime) => async (spec) => {
				const handle = await runtimeChild(runtime)(spec);
				handles.push(handle);
				return handle;
			},
		},
	);
	await parent.session.prompt("Read README.md and tell me what it installs");

	assert.equal(handles.length, 1);
	const entries = handles[0].entries();
	assert.deepEqual(usageEntries(entries), []);
	const billed = entries
		.filter(
			({ type, message }) => type === "message" && message.role === "assistant",
		)
		.map(({ message }) => message);
	assert.equal(billed.length, 1);
	assert.ok(billed[0].usage.totalTokens > 0);
	assert.deepEqual(recorded(parent.session), [
		{
			kind: "subagent",
			provider: "faux",
			model: "parent",
			usage: billed[0].usage,
			note: "explore",
		},
	]);
});
