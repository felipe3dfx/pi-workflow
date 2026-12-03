import test from "node:test";
import assert from "node:assert/strict";

import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";

import { withAgentDirectory } from "./support/agent-directory.mjs";
import { eventually } from "./support/eventually.mjs";
import { fakeChildren } from "./support/fake-children.mjs";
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

function heldDisposal() {
	const gate = Promise.withResolvers();
	const stopping = Promise.withResolvers();
	const children = fakeChildren({
		dispose: async (child) => {
			stopping.resolve(child);
			await gate.promise;
		},
	});
	return {
		children,
		create: () => children.create,
		stopping: stopping.promise,
		release: () => gate.resolve(),
	};
}

async function spendWhileStopping(session, held) {
	const child = await held.stopping;
	finish(child, assistant("anthropic", "claude-a", spend(7, 0, 0.25)));
	await tick();
	assert.deepEqual(recorded(session), []);
	held.release();
}

async function recordedOnce(session, record) {
	await eventually(
		() => recorded(session),
		(records) => records.length > 0,
	);
	await tick();
	assert.deepEqual(recorded(session), [record]);
}

const recordedStopSpendOnce = (session) =>
	recordedOnce(session, subagent("anthropic", "claude-a", spend(18, 0, 0.75)));

const quit = (session) =>
	session.extensionRunner.emit({ type: "session_shutdown", reason: "quit" });

async function cancelledChild(t) {
	const dir = withAgentDirectory(t);
	seat();
	const held = heldDisposal();
	const [spawn] = spawnThenWait();
	const parent = await realParent(
		t,
		dir,
		[
			spawn,
			(context) => {
				const spawned = context.messages.find(
					(message) =>
						message.role === "toolResult" && message.toolName === "spawn_child",
				);
				finish(
					held.children.created[0],
					assistant("anthropic", "claude-a", spend(11, 0, 0.5)),
				);
				return fauxAssistantMessage(
					fauxToolCall(
						"cancel_child",
						{ id: spawned.details.id },
						{ id: "cancel" },
					),
					{ stopReason: "toolUse" },
				);
			},
			fauxAssistantMessage("The child was cancelled."),
		],
		{ create: held.create },
	);
	await parent.session.prompt("Read README.md and tell me what it installs");
	return { session: parent.session, held };
}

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
	finish(
		child,
		assistant("anthropic", "claude-a", {
			input: 100,
			output: 20,
			cacheRead: 40,
			cacheWrite: 10,
			cacheWrite1h: 4,
			reasoning: 6,
			totalTokens: 170,
			cost: {
				input: 0.25,
				output: 0.5,
				cacheRead: 0.125,
				cacheWrite: 0.0625,
				total: 0.9375,
			},
		}),
	);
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
		assistant("anthropic", "claude-a", {
			input: 30,
			output: 5,
			cacheRead: 8,
			cacheWrite: 2,
			imageOutput: 1,
			totalTokens: 45,
			cost: {
				input: 0.5,
				output: 0.25,
				cacheRead: 0.25,
				cacheWrite: 0.125,
				total: 1.125,
			},
		}),
	);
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

	const entries = recorded(session);
	const entry = (provider, model) =>
		entries.find(
			(record) => record.provider === provider && record.model === model,
		);
	assert.equal(entries.length, 2);
	assert.deepEqual(
		entry("anthropic", "claude-a"),
		subagent("anthropic", "claude-a", {
			input: 130,
			output: 25,
			cacheRead: 48,
			cacheWrite: 12,
			cacheWrite1h: 4,
			reasoning: 6,
			imageOutput: 1,
			totalTokens: 215,
			cost: {
				input: 0.75,
				output: 0.75,
				cacheRead: 0.375,
				cacheWrite: 0.1875,
				total: 2.0625,
			},
		}),
	);
	assert.deepEqual(
		entry("openai", "gpt-dated"),
		subagent("openai", "gpt-dated", spend(300, 40, 1.25)),
	);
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

	await recordedOnce(
		parent.session,
		subagent("anthropic", "claude-a", spend(35, 0, 0.2)),
	);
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
	await recordedOnce(
		parent.session,
		subagent("faux", "parent", billed[0].usage),
	);
});

test("cancel_child records a child's spend, including what it reports while stopping, once after it stops", async (t) => {
	const { session, held } = await cancelledChild(t);

	await spendWhileStopping(session, held);
	await recordedStopSpendOnce(session);
});

test("quitting the parent while a cancelled child is still stopping records its spend, including what it reports while stopping, once before shutdown ends", async (t) => {
	const { session, held } = await cancelledChild(t);
	const shutdown = quit(session);

	await spendWhileStopping(session, held);
	await shutdown;
	assert.deepEqual(recorded(session), [
		subagent("anthropic", "claude-a", spend(18, 0, 0.75)),
	]);
});

test("quitting the parent while a cancelled child stops past the shutdown deadline records the spend reported so far before shutdown ends, and nothing after", async (t) => {
	const { session, held } = await cancelledChild(t);
	const child = await held.stopping;
	const reported = subagent("anthropic", "claude-a", spend(18, 0, 0.75));
	const shutdown = quit(session);

	await tick();
	finish(child, assistant("anthropic", "claude-a", spend(7, 0, 0.25)));
	await shutdown;
	assert.deepEqual(recorded(session), [reported]);

	finish(child, assistant("anthropic", "claude-a", spend(5, 0, 0.125)));
	held.release();
	await tick();
	assert.deepEqual(recorded(session), [reported]);
});

test("aborting the parent records its foreground child's spend, including what it reports while stopping, once after it stops", async (t) => {
	const dir = withAgentDirectory(t);
	seat();
	const held = heldDisposal();
	const [spawn] = spawnThenWait();
	const parent = await realParent(
		t,
		dir,
		[spawn, fauxAssistantMessage("Stopped.")],
		{ mode: "print", create: held.create },
	);
	const prompted = parent.session.prompt(
		"Read README.md and tell me what it installs",
	);
	const child = await eventually(
		() => held.children.created[0],
		(created) => created?.tasks.length === 1,
	);
	finish(child, assistant("anthropic", "claude-a", spend(11, 0, 0.5)));
	await parent.session.abort();
	await prompted;

	await spendWhileStopping(parent.session, held);
	await recordedStopSpendOnce(parent.session);
});

test("quitting the parent records a working child's spend, including what it reports while stopping, once before shutdown ends", async (t) => {
	const dir = withAgentDirectory(t);
	seat();
	const held = heldDisposal();
	const parent = await realParent(t, dir, spawnThenWait(), {
		create: held.create,
	});
	await parent.session.prompt("Read README.md and tell me what it installs");
	finish(
		held.children.created[0],
		assistant("anthropic", "claude-a", spend(11, 0, 0.5)),
	);
	const shutdown = quit(parent.session);

	await spendWhileStopping(parent.session, held);
	await shutdown;
	assert.deepEqual(recorded(parent.session), [
		subagent("anthropic", "claude-a", spend(18, 0, 0.75)),
	]);
});
