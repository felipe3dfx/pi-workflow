import test from "node:test";
import assert from "node:assert/strict";

import {
	createChildQueryTools,
	createContinueChildTool,
} from "../extensions/child-sessions.ts";
import { eventually } from "./support/eventually.mjs";
import { recordingCore } from "./support/fake-children.mjs";
import { fakeChild } from "./support/fake-rpc-child.mjs";
import { manualClock } from "./support/manual-clock.mjs";
import { seat } from "./support/workflow-parent.mjs";

const minutes = (count) => count * 60_000;
const notApplied = (...texts) =>
	[
		"\n\nThe child ended without receiving these Steers, so they were not applied:",
		...texts.map((text) => `- ${text}`),
	].join("\n");

function parentOf(options) {
	seat();
	const host = recordingCore(options);
	const tools = createChildQueryTools(host.core);
	const use = (name, args) =>
		tools.find((tool) => tool.name === name).execute("call", args);
	const text = async (name, args) =>
		(await use(name, args)).content.map((part) => part.text).join("\n");
	const reaches = (id, state) =>
		eventually(() => host.core.get(id).state === state);
	return { ...host, use, text, reaches };
}

test("a child that times out before reading its Steers reports the parent's as not applied, and nothing the parent receives mentions the operator's", async () => {
	const clock = manualClock();
	const { core, sent, launch, use, reaches } = parentOf({
		schedule: clock.schedule,
	});
	const { id } = await launch();
	await use("steer_child", { id, message: "Use tabs." });
	await core.steer(id, "Skip the docs.", "operator");
	const working = [
		await use("child_status", { id }),
		await use("list_children", {}),
	];

	clock.fire(minutes(4));
	await reaches(id, "timed out");
	core.atBoundary();
	const read = await use("child_result", { id });

	const outcome = `Child ${id} timed out: ${core.get(id).text}${notApplied("Use tabs.")}`;
	assert.equal(sent.length, 1);
	assert.equal(sent[0].content, outcome);
	assert.equal(read.content[0].text, outcome);
	const received = JSON.stringify([
		working,
		sent,
		read,
		await use("child_status", { id }),
		await use("list_children", {}),
	]);
	assert.equal(received.includes("Skip the docs."), false);
});

for (const [state, end, outcome] of [
	[
		"completed",
		({ child }) => child.result.resolve("Done."),
		"completed. Verdict: absent.\n\nDone.",
	],
	[
		"failed",
		({ child }) => child.result.reject(new Error("Provider down.")),
		"failed: Provider down.",
	],
	[
		"timed out",
		({ clock }) => clock.fire(minutes(4)),
		"timed out: no activity for 4 minutes.",
	],
	["cancelled", ({ core, id }) => core.cancel(id, true), "cancelled."],
]) {
	test(`a Steer accepted right before its child ends ${state} is reported in the delivered result, and one the child received is not`, async () => {
		const clock = manualClock();
		const host = parentOf({ schedule: clock.schedule });
		const { id, child } = await host.launch();
		await host.use("steer_child", { id, message: "Use tabs." });
		child.deliver();
		await host.use("steer_child", { id, message: "Then rerun the tests." });

		end({ ...host, id, child, clock });
		await host.reaches(id, state);
		host.core.atBoundary();

		assert.deepEqual(
			host.sent.map(({ content }) => content),
			[`Child ${id} ${outcome}${notApplied("Then rerun the tests.")}`],
		);
	});
}

test("a Steer still in flight when its child ends is refused and not reported, even when it had reached the queue", async () => {
	const request = Promise.withResolvers();
	const { launch, use, text, reaches } = parentOf({
		steered: () => request.promise,
	});
	const { id, child } = await launch();
	const steered = use("steer_child", { id, message: "Use tabs." });
	steered.catch(() => {});
	child.result.resolve("Done.");
	await reaches(id, "completed");
	const before = await text("child_result", { id });
	request.reject(new Error("The child Pi process exited."));

	await assert.rejects(steered, /^Error: The Steer was not delivered\./);
	assert.equal(before, `Child ${id} completed. Verdict: absent.\n\nDone.`);
	assert.equal(await text("child_result", { id }), before);
});

for (const [name, senders, received, reported] of [
	["both unread", ["parent", "operator"], 0, 1],
	["the parent's read and the operator's not", ["parent", "operator"], 1, 0],
	["the operator's read and the parent's not", ["operator", "parent"], 1, 1],
	["the first of the parent's two read", ["parent", "parent"], 1, 1],
	["both of the parent's read", ["parent", "parent"], 2, 0],
]) {
	test(`identical Steers, ${name}, report only the parent's unread ones`, async () => {
		const { core, launch, text, reaches } = parentOf();
		const { id, child } = await launch();
		for (const sender of senders) await core.steer(id, "Use tabs.", sender);
		for (let i = 0; i < received; i++) child.deliver();
		child.result.resolve("Done.");
		await reaches(id, "completed");

		assert.equal(
			await text("child_result", { id }),
			`Child ${id} completed. Verdict: absent.\n\nDone.${reported ? notApplied("Use tabs.") : ""}`,
		);
	});
}

test("an operator's identical Steer still in flight at the end does not hide the parent's unread one", async () => {
	const held = Promise.withResolvers();
	let requests = 0;
	const { core, launch, text, reaches } = parentOf({
		steer: () => (++requests === 2 ? held.promise : undefined),
	});
	const { id, child } = await launch();
	await core.steer(id, "Use tabs.", "parent");
	const operator = core.steer(id, "Use tabs.", "operator");
	child.result.resolve("Done.");
	await reaches(id, "completed");
	held.resolve();
	await operator;

	assert.ok(
		(await text("child_result", { id })).endsWith(notApplied("Use tabs.")),
	);
});

test("a parent's unread Steer is reported when the operator's, sent later, was accepted and received first", async () => {
	const held = Promise.withResolvers();
	const { core, launch, use, text, reaches } = parentOf({
		steer: (message) => (message === "Use tabs." ? held.promise : undefined),
	});
	const { id, child } = await launch();
	const parent = use("steer_child", { id, message: "Use tabs." });
	await core.steer(id, "Skip the docs.", "operator");
	held.resolve();
	await parent;
	child.deliver();
	child.result.resolve("Done.");
	await reaches(id, "completed");

	assert.equal(
		await text("child_result", { id }),
		`Child ${id} completed. Verdict: absent.\n\nDone.${notApplied("Use tabs.")}`,
	);
});

test("a parent's Steer whose request failed is not reported when the operator's identical one goes unread", async () => {
	let requests = 0;
	const { core, launch, text, reaches } = parentOf({
		steer: async () => {
			if (++requests === 2) throw new Error("The child Pi process refused it.");
		},
	});
	const { id, child } = await launch();
	await core.steer(id, "Use tabs.", "operator");
	await assert.rejects(core.steer(id, "Use tabs.", "parent"));
	child.result.resolve("Done.");
	await reaches(id, "completed");

	assert.equal(
		await text("child_result", { id }),
		`Child ${id} completed. Verdict: absent.\n\nDone.`,
	);
});

test("every unread Steer of the parent's is reported, in the order sent", async () => {
	const { launch, use, text, reaches } = parentOf();
	const { id, child } = await launch();
	await use("steer_child", { id, message: "Use tabs." });
	await use("steer_child", { id, message: "Then rerun the tests." });
	child.result.resolve("Done.");
	await reaches(id, "completed");

	assert.equal(
		await text("child_result", { id }),
		`Child ${id} completed. Verdict: absent.\n\nDone.${notApplied("Use tabs.", "Then rerun the tests.")}`,
	);
});

test("an unread Steer the child's Pi queued with a rewritten text is reported as the parent sent it", async () => {
	const { launch, use, text, reaches } = parentOf();
	const { id, child } = await launch();
	await use("steer_child", { id, message: "Read." });
	child.deliver();
	await use("steer_child", { id, message: "Use tabs." });
	child.queue[0] = "[12:00] Use tabs.";
	child.result.resolve("Done.");
	await reaches(id, "completed");

	assert.equal(
		await text("child_result", { id }),
		`Child ${id} completed. Verdict: absent.\n\nDone.${notApplied("Use tabs.")}`,
	);
});

for (const sender of ["parent", "operator"]) {
	test(`a Steer of the ${sender}'s still in flight at the end, identical to the operator's unread one, does not hide the parent's unread one`, async () => {
		const held = Promise.withResolvers();
		let requests = 0;
		const { core, launch, text, reaches } = parentOf({
			steer: () => (++requests === 3 ? held.promise : undefined),
		});
		const { id, child } = await launch();
		await core.steer(id, "Use tabs.", "parent");
		await core.steer(id, "Rerun.", "operator");
		const last = core.steer(id, "Rerun.", sender);
		last.catch(() => {});
		child.result.resolve("Done.");
		await reaches(id, "completed");
		held.reject(new Error("The child Pi process exited."));
		await assert.rejects(last);

		assert.equal(
			await text("child_result", { id }),
			`Child ${id} completed. Verdict: absent.\n\nDone.${notApplied("Use tabs.")}`,
		);
	});
}

test("cancel_child answers as before with a Steer unread, and child_result then reports it", async () => {
	const { launch, use, text } = parentOf();
	const { id } = await launch();
	await use("steer_child", { id, message: "Use tabs." });

	const cancelled = await use("cancel_child", { id });

	assert.deepEqual(cancelled.content, [
		{ type: "text", text: `Child ${id} cancelled.` },
	]);
	assert.deepEqual(cancelled.details, { id, state: "cancelled" });
	assert.equal(
		await text("child_result", { id }),
		`Child ${id} cancelled.${notApplied("Use tabs.")}`,
	);
});

test("a continued child reports only its own unread Steers, not those of the child it continues", async () => {
	const { core, children, launch, use, text, reaches } = parentOf();
	const { id, child } = await launch();
	await use("steer_child", { id, message: "Use tabs." });
	child.result.resolve("Done.");
	await reaches(id, "completed");
	const { id: next } = await core.resume(id, "Use tabs after all.", {
		project: () => ({ cwd: "/tmp", trusted: false }),
		shell: () => ({}),
	});
	await reaches(next, "running");
	await use("steer_child", { id: next, message: "Then rerun the tests." });
	children.created.at(-1).result.resolve("Tabs.");
	await reaches(next, "completed");

	assert.equal(
		await text("child_result", { id: next }),
		`Child ${next} completed. Verdict: absent.\n\nTabs.${notApplied("Then rerun the tests.")}`,
	);
});

test("continue_child lists the parent's unread Steers of the pending result it consumes, and not those of a result already read", async () => {
	const { core, sent, launch, use, text, reaches } = parentOf();
	const continueChild = async (id) =>
		(
			await createContinueChildTool(core, () => ({})).execute(
				"call",
				{ id, task: "Rerun the tests." },
				undefined,
				undefined,
				{ cwd: "/tmp", isProjectTrusted: () => false },
			)
		).content[0].text;
	const ended = async () => {
		const { id, child } = await launch();
		await use("steer_child", { id, message: "Use tabs." });
		await core.steer(id, "Skip the docs.", "operator");
		child.result.resolve("Done.");
		await reaches(id, "completed");
		return id;
	};
	await launch();
	const pending = await ended();
	const read = await ended();
	await text("child_result", { id: read });

	const continued = await continueChild(pending);
	const continuedAfterReading = await continueChild(read);

	assert.deepEqual(sent, []);
	assert.ok(
		continued.endsWith(
			`\nChild ${pending} ended without receiving these Steers, so they were not applied:\n- Use tabs.`,
		),
		continued,
	);
	assert.match(continuedAfterReading, /is queued in the background/);
	assert.doesNotMatch(continuedAfterReading, /not applied/);
});

for (const [when, received, ended] of [
	["received after a reload", true, false],
	["unread after a reload", false, false],
	["left unread by a child that ended before a reload", false, true],
]) {
	test(`a parent's Steer ${when} is ${received ? "delivered once and not reported" : "reported once"}`, async () => {
		const before = parentOf();
		const { id, child } = await before.launch();
		const working = await before.launch();
		await before.use("steer_child", { id, message: "Use tabs." });
		await before.core.steer(id, "Skip the docs.", "operator");
		if (ended) {
			child.result.resolve("Done.");
			await before.reaches(id, "completed");
		}

		const resident = await before.core.detach();
		const after = parentOf();
		after.core.adopt(resident);
		if (received) child.deliver();
		child.result.resolve("Done.");
		await after.reaches(id, "completed");
		working.child.result.resolve("Done too.");
		await after.reaches(working.id, "completed");
		after.core.atBoundary();

		assert.deepEqual(child.steered, ["Use tabs.", "Skip the docs."]);
		assert.deepEqual(before.sent, []);
		assert.equal(after.sent.length, 1);
		assert.equal(
			after.sent[0].content.split("- Use tabs.").length - 1,
			received ? 0 : 1,
		);
		assert.equal(JSON.stringify(after.sent).includes("Skip the docs."), false);
	});
}

test("a Steer a child process accepts behind a backlog of streamed text is in its queue once the request returns", async (t) => {
	process.env.FAKE_PI_BACKLOG = "20";
	const { handle, events } = await fakeChild(t, "steer");
	const run = handle.run("Wait.");
	run.catch(() => {});
	await eventually(() => events.some(({ type }) => type === "message_end"));

	await handle.steer("Use tabs.");

	assert.deepEqual(handle.clearQueue(), ["Use tabs."]);
});

test("a Steer a child process handles without queueing it is refused", async (t) => {
	const { handle, events } = await fakeChild(t, "context");
	const run = handle.run("Wait.");
	run.catch(() => {});
	await eventually(() => events.some(({ type }) => type === "message_end"));

	await assert.rejects(handle.steer("handled"), /queued nothing/);
});
