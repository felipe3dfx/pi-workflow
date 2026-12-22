import test from "node:test";
import assert from "node:assert/strict";

import { capabilities } from "../extensions/configure.ts";
import { withAgentDirectory } from "./support/agent-directory.mjs";
import { eventually } from "./support/eventually.mjs";
import { fakeChildren, recordingCore } from "./support/fake-children.mjs";
import { manualClock } from "./support/manual-clock.mjs";
import { assertSentence } from "./support/sentence.mjs";
import {
	gitRepository,
	parentSession,
	seat,
} from "./support/workflow-parent.mjs";

const minutes = (count) => count * 60_000;

async function steerable(t, { steer } = {}) {
	const dir = withAgentDirectory(t);
	seat();
	const worktree = await gitRepository(dir);
	const children = fakeChildren({ steer });
	const clock = manualClock();
	const parent = await parentSession(dir, {
		create: children.create,
		schedule: clock.schedule,
	});
	const tool = (name) => parent.tools.findLast((tool) => tool.name === name);
	const use = (name, args) => {
		const found = tool(name);
		assert.ok(found, `${name} is not registered`);
		return found.execute("call", args, undefined, undefined, {
			cwd: worktree,
			mode: "tui",
			hasUI: true,
			isProjectTrusted: () => false,
			model: { provider: "session", id: "model", reasoning: true },
			thinkingLevel: "medium",
			modelRegistry: { getAvailable: () => [] },
		});
	};
	const text = async (name, args) =>
		(await use(name, args)).content.map((part) => part.text).join("\n");
	let launches = 0;
	const launch = async () => {
		const { id } = (
			await use("spawn_child", {
				role: "worker",
				task: "Fix the parser",
				surfaces: [`surface-${launches++}`],
			})
		).details;
		return id;
	};
	const reaches = (id, state) =>
		eventually(async () =>
			(await text("child_status", { id })).includes(` ${state} `),
		);
	return { parent, children, clock, tool, use, text, launch, reaches };
}

async function running(t, options) {
	const host = await steerable(t, options);
	const id = await host.launch();
	await host.reaches(id, "running");
	return { ...host, id, child: host.children.created[0] };
}

test("the parent's Steers are queued in order for a running child, which keeps running", async (t) => {
	const { id, child, text, reaches } = await running(t);

	assert.equal(
		await text("steer_child", { id, message: "Use tabs." }),
		`Steer queued for child ${id}. The child receives it after its current turn's tool calls.`,
	);
	await text("steer_child", { id, message: "Then rerun the tests." });

	assert.deepEqual(child.steered, ["Use tabs.", "Then rerun the tests."]);
	assert.equal(child.aborts, 0);
	await reaches(id, "running");
});

test("a Steer for a child that is not running is refused with its Run state and what fits instead, and the child gets nothing", async (t) => {
	const { children, clock, text, use, launch, reaches } = await steerable(t);
	const ids = [];
	for (let i = 0; i < 6; i++) ids.push(await launch());
	const [completed, failed, timedOut, cancelled, waiting, queued] = ids;
	const ended = "only a running child can be steered.";
	const refused = (id, reason) =>
		assert.rejects(use("steer_child", { id, message: "Use tabs." }), {
			message: reason,
		});

	await refused("nope", "No child nope in this session.");
	await reaches(queued, "queued");
	await refused(
		queued,
		`Child ${queued} is queued; ${ended} To change its task, cancel it with cancel_child and launch it again.`,
	);

	children.created[4].spec.ask("Which file?").catch(() => {});
	await refused(
		waiting,
		`Child ${waiting} is waiting; ${ended} Answer its question 1 with reply_child.`,
	);

	children.created[0].result.resolve("Done.");
	await reaches(completed, "completed");
	await refused(
		completed,
		`Child ${completed} is completed; ${ended} Continue it with continue_child.`,
	);
	children.created[1].result.reject(new Error("Provider down."));
	await reaches(failed, "failed");
	await text("cancel_child", { id: cancelled });
	clock.fire(minutes(4));
	for (const [id, state] of [
		[failed, "failed"],
		[cancelled, "cancelled"],
		[timedOut, "timed out"],
	]) {
		await reaches(id, state);
		await refused(id, `Child ${id} is ${state}; ${ended} Launch a new child.`);
	}
	for (const child of children.created) assert.deepEqual(child.steered, []);
});

test("an empty Steer and one beginning with / are refused with the reason, and the child keeps running", async (t) => {
	const { id, child, use, reaches } = await running(t);
	for (const [message, reason] of [
		["", "A Steer cannot be empty."],
		[" \n\t", "A Steer cannot be empty."],
		["/mcp", "A Steer cannot begin with /."],
		["  /mcp", "A Steer cannot begin with /."],
	])
		await assert.rejects(use("steer_child", { id, message }), {
			message: reason,
		});
	assert.deepEqual(child.steered, []);
	await reaches(id, "running");
});

test("steer_child is refused while child session is unseated, and the child gets nothing", async (t) => {
	const { id, child, use } = await running(t);
	t.after(() => seat());
	seat(capabilities.filter((capability) => capability !== "child-session"));
	const refused = await use("steer_child", { id, message: "Use tabs." });
	assert.equal(refused.details.status, "refused");
	assert.match(refused.content[0].text, /Child session is disabled\./);
	assert.deepEqual(child.steered, []);
});

for (const accepted of [true, false]) {
	for (const [state, end, alternative] of [
		[
			"completed",
			({ child }) => child.result.resolve("Done."),
			"Continue it with continue_child.",
		],
		[
			"failed",
			({ child }) => child.result.reject(new Error("Provider down.")),
			"Launch a new child.",
		],
		["timed out", ({ clock }) => clock.fire(minutes(4)), "Launch a new child."],
		[
			"cancelled",
			({ id, use }) => use("cancel_child", { id }),
			"Launch a new child.",
		],
	]) {
		test(`a Steer in flight when its child ends ${state} is reported as not delivered when the request then ${accepted ? "succeeds" : "fails"}`, async (t) => {
			const request = Promise.withResolvers();
			const host = await running(t, { steer: () => request.promise });
			const { id, use, reaches } = host;
			const steered = use("steer_child", { id, message: "Use tabs." });
			steered.catch(() => {});

			end(host);
			await reaches(id, state);
			if (accepted) request.resolve();
			else request.reject(new Error("The child Pi process exited."));

			await assert.rejects(steered, {
				message: `The Steer was not delivered. Child ${id} is ${state}; only a running child can be steered. ${alternative}`,
			});
		});
	}
}

test("a Steer whose request fails while its child still runs is reported as not delivered, with the cause", async (t) => {
	const { id, use, reaches } = await running(t, {
		steer: async () => {
			throw new Error("The child Pi process refused it.");
		},
	});
	await assert.rejects(use("steer_child", { id, message: "Use tabs." }), {
		message: "The Steer was not delivered. The child Pi process refused it.",
	});
	await reaches(id, "running");
});

test("an operator's Steer whose request fails after its child completed is refused with the request's own cause", async () => {
	const request = Promise.withResolvers();
	const { core, launch } = recordingCore({ steer: () => request.promise });
	const { id, child } = await launch();
	const steered = core.steer(id, "Use tabs.", "operator");
	steered.catch(() => {});

	child.result.resolve("Done.");
	await eventually(() => core.get(id).state === "completed");
	request.reject(new Error("The child Pi process exited."));

	await assert.rejects(steered, { message: "The child Pi process exited." });
});

test("a Steer accepted after its child stopped to ask is queued, because the child still works", async (t) => {
	const request = Promise.withResolvers();
	const { id, child, text, reaches } = await running(t, {
		steer: () => request.promise,
	});
	const steered = text("steer_child", { id, message: "Use tabs." });
	child.spec.ask("Which file?").catch(() => {});
	await reaches(id, "waiting");
	request.resolve();
	assert.match(await steered, /^Steer queued for child /);
	assert.deepEqual(child.steered, ["Use tabs."]);
});

test("the parent's guidance reserves a Steer for new facts or a changed task and names the tool that fits otherwise", async (t) => {
	const { tool } = await steerable(t);
	const steer = tool("steer_child").promptGuidelines.join("\n");
	assertSentence(
		steer,
		/\bsteer_child\b/,
		/\bnew facts or a changed task\b/,
		/\bnever to ask for progress\b/,
	);
	assertSentence(steer, /\bwaiting child\b/, /\breply_child\b/);
	assertSentence(
		steer,
		/\bdoes not change\b/,
		/\bsurfaces\b/,
		/\boutside\b/,
		/\blaunch another child\b/,
	);

	const spawn = tool("spawn_child").promptGuidelines.join("\n");
	assert.doesNotMatch(spawn, /no channel to a running child/);
	assertSentence(spawn, /\brunning child\b/, /\bsteer_child\b/);
	assertSentence(
		spawn,
		/Do not ask the child for intermediate progress reports/,
	);
});
