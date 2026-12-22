import test from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import process from "node:process";

import { createChildLauncher } from "../extensions/child-launcher.ts";
import { createSteerChildTool } from "../extensions/child-steer.ts";
import { eventually } from "./support/eventually.mjs";
import { piSkip, piVersion } from "./support/installed-pi.mjs";
import {
	background,
	fixture,
	install,
	registry,
	repository,
} from "./support/rpc-child-pi.mjs";
import { seat } from "./support/workflow-parent.mjs";

const parentSteer = (core, id, message) =>
	createSteerChildTool(core).execute("call", { id, message });

test("the parent's Steers reach a real Pi child after its turn's tool results, in the order sent with the operator's, without cancelling it", {
	skip: piSkip,
	timeout: 60_000,
}, async (t) => {
	seat();
	const steered = Promise.withResolvers();
	const scene = await fixture(t, async ({ messages }) => {
		if (messages.some((message) => message.role === "tool")) return "DONE";
		await steered.promise;
		return { tool: "read", args: { path: "README.md" } };
	});
	const repo = await repository(scene.dir, "repo", {});
	const core = registry(scene);
	const { id } = await background(core, repo, scene, "worker", ["read"]);
	await eventually(() => scene.endpoint.requests.length === 1);

	const queued = await parentSteer(core, id, "First, from the parent.");
	await core.steer(id, "Second, from the operator.", "operator");
	await parentSteer(core, id, "Third, from the parent.");
	assert.match(queued.content[0].text, /^Steer queued for child /);
	assert.equal(core.get(id).state, "running");
	steered.resolve();

	await eventually(
		() => core.get(id).state,
		(state) => state === "completed",
	);
	const said = scene.endpoint.requests
		.at(-1)
		.messages.filter(({ role }) => role !== "system" && role !== "assistant")
		.map(({ role, content }) =>
			role === "tool"
				? role
				: typeof content === "string"
					? content
					: content.map((part) => part.text).join(""),
		);
	assert.deepEqual(said, [
		"Do the task.",
		"tool",
		"First, from the parent.",
		"Second, from the operator.",
		"Third, from the parent.",
	]);
});

test("the parent's Steer reaches a child on the installed Claude Bridge while it works, and its Verdict covers the change", {
	skip:
		piSkip ||
		(process.env.PI_WORKFLOW_BRIDGE_LIVE !== "1" &&
			"Set PI_WORKFLOW_BRIDGE_LIVE=1 to run real Claude Bridge API delivery checks."),
	timeout: 180_000,
}, async (t) => {
	seat();
	const scene = await fixture(t);
	await install(scene);
	await writeFile(
		join(scene.agentDir, "settings.json"),
		JSON.stringify({ packages: ["npm:pi-claude-bridge"] }),
	);
	const repo = await repository(scene.dir, "repo", {});
	const core = registry(scene);
	const plan = await createChildLauncher({
		modelProfiles: { load: () => ({ status: "absent" }) },
	}).prepareLaunch(
		{
			role: "worker",
			task: "Run the bash command `sleep 10` once and wait for it. Then write exactly ALPHA to answer.txt and report done, naming the word you wrote in the Verdict reason.",
		},
		{
			cwd: repo,
			model: {
				provider: "claude-bridge",
				id: "claude-haiku-4-5",
				reasoning: true,
			},
			thinkingLevel: "low",
			modelRegistry: {
				getApiKeyForProvider: async () => undefined,
				getAvailable: () => [],
			},
		},
	);
	assert.equal(plan.kind, "ready", plan.reason);
	const { id } = await core.start(plan, {
		background: true,
		project: () => ({ cwd: repo, trusted: false }),
		shell: () => ({}),
	});
	await eventually(
		() => core.get(id),
		({ state, step, text }) => {
			assert.notEqual(state, "failed", text);
			return /sleep 10/.test(step ?? "");
		},
		12_000,
	);

	const queued = await parentSteer(
		core,
		id,
		"The requirement changed: write BRAVO to answer.txt instead of ALPHA.",
	);
	assert.match(queued.content[0].text, /^Steer queued for child /);
	assert.equal(core.get(id).state, "running");
	const ended = await eventually(
		() => core.get(id),
		({ state }) => state !== "running",
		24_000,
	);

	const { version } = JSON.parse(
		await readFile(
			join(scene.agentDir, "npm/node_modules/pi-claude-bridge/package.json"),
			"utf8",
		),
	);
	t.diagnostic(
		`Pi ${piVersion}, pi-claude-bridge ${version}, ${ended.model}: ${ended.state}; ${JSON.stringify(ended.result)}`,
	);
	assert.equal(ended.state, "completed", ended.text);
	assert.equal(ended.undelivered, undefined);
	assert.equal(
		(await readFile(join(repo, "answer.txt"), "utf8")).trim(),
		"BRAVO",
	);
	assert.equal(ended.result.verdict, "done");
	assert.match(JSON.stringify(ended.result), /BRAVO/);
});
