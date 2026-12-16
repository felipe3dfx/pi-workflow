import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import process from "node:process";

import {
	fauxAssistantMessage,
	fauxProvider,
	fauxToolCall,
} from "@earendil-works/pi-ai";
import { ModelRegistry, ModelRuntime } from "@earendil-works/pi-coding-agent";

import { childOutcome } from "../extensions/child-projection.ts";
import { withAgentDirectory } from "./support/agent-directory.mjs";
import { fakeChildren } from "./support/fake-children.mjs";
import { runtimeChild } from "./support/runtime-child.mjs";
import { assertSentence } from "./support/sentence.mjs";
import {
	gitRepository,
	parentSession,
	seat,
} from "./support/workflow-parent.mjs";

test("memory decisions accompany only displayed findings", () => {
	const result = {
		verdict: "done",
		files_changed: [],
		validation: [],
		left_undone: [],
		durable_findings: ["A durable fact with evidence"],
	};
	const completed = childOutcome(
		{ role: "worker", state: "completed", result },
		true,
	);
	assert.match(completed, /A durable fact with evidence/);
	assert.match(completed, /saved or updated.*discarded.*reason/);
	const failed = childOutcome(
		{ role: "worker", state: "failed", result },
		true,
	);
	assert.doesNotMatch(failed, /durable finding/i);
});

async function spawnTool(t, create) {
	const agentDir = withAgentDirectory(t);
	process.env.PI_CODING_AGENT_DIR = agentDir;
	process.env.npm_config_prefix = join(agentDir, "global");
	t.after(() => {
		delete process.env.PI_CODING_AGENT_DIR;
		delete process.env.npm_config_prefix;
	});
	seat();
	const worktree = await gitRepository(agentDir);
	const { tools } = await parentSession(agentDir, {
		create: await create(agentDir),
	});
	const tool = tools.find(({ name }) => name === "spawn_child");
	const context = {
		mode: "print",
		hasUI: false,
		cwd: worktree,
		isProjectTrusted: () => false,
		model: { provider: "session", id: "model", reasoning: true },
		thinkingLevel: "medium",
		modelRegistry: { getAvailable: () => [] },
	};
	const spawn = (role, extra = {}) =>
		tool.execute(
			`call-${role}`,
			{
				role,
				task: "Check the parser",
				...(role === "worker" ? { surfaces: [`surface-${role}`] } : {}),
			},
			undefined,
			undefined,
			{ ...context, ...extra },
		);
	return { tool, spawn };
}

async function fauxChildModel(agentDir, responses) {
	const runtime = await ModelRuntime.create({
		authPath: join(agentDir, "auth.json"),
		modelsPath: null,
		refreshOnCreate: false,
	});
	const faux = fauxProvider({
		provider: "faux",
		models: [{ id: "child", reasoning: true }],
	});
	runtime.registerNativeProvider(faux.provider);
	const requests = [];
	faux.setResponses(
		responses.map((response) => (context) => {
			requests.push(context);
			return response;
		}),
	);
	return {
		runtime,
		requests,
		context: {
			model: faux.getModel(),
			thinkingLevel: "high",
			modelRegistry: new ModelRegistry(runtime),
		},
	};
}

const text = (result) => result.content.map((part) => part.text).join("\n");

test("the harness's static tool allowlist gives no child role a mem_* tool", async (t) => {
	const children = fakeChildren();
	const { spawn } = await spawnTool(t, () => children.create);
	for (const role of ["explore", "worker", "verify"])
		await spawn(role, { mode: "tui", hasUI: true });
	assert.deepEqual(
		children.created.map(({ spec }) => spec.role),
		["explore", "worker", "verify"],
	);
	for (const { spec } of children.created) {
		assert.ok(spec.tools.includes("read"), spec.role);
		assert.deepEqual(
			spec.tools.filter((name) => /(^|__)mem_/.test(name)),
			[],
			spec.role,
		);
	}
});

test("spawn_child asks for the verified memory conclusions a child needs, with their observation IDs", async (t) => {
	const { tool } = await spawnTool(t, () => fakeChildren().create);
	const guidance = tool.promptGuidelines.join("\n");
	assertSentence(
		guidance,
		/\bcomplete brief\b/,
		/\bverified memory conclusions\b/,
		/\bobservation IDs\b/,
	);
	assert.match(guidance, /\bharness provides children no memory tools\b/i);
});

const durable = [
	"Engram v0.8.0 saves a dir_basename project silently: index.ts:2026",
	"The parser rejects trailing commas: test/parser.test.mjs:12",
];

for (const [role, result] of [
	[
		"worker",
		{
			verdict: "done",
			reason: "The work is done.",
			files_changed: ["src/a.ts: fixed the parser"],
			validation: ["npm test: 12 passed"],
			left_undone: [],
		},
	],
	[
		"verify",
		{
			verdict: "pass",
			reason: "The check is pass.",
			findings: [],
			unverified: [],
		},
	],
]) {
	for (const findings of [durable, undefined]) {
		test(`a ${role} on a real agent session ${findings ? "reports durable findings, which the parent sees in the delivered result" : "without durable findings delivers none"}`, async (t) => {
			const reported = findings
				? { ...result, durable_findings: findings }
				: result;
			let child;
			const { spawn } = await spawnTool(t, async (agentDir) => {
				child = await fauxChildModel(agentDir, [
					fauxAssistantMessage(fauxToolCall("report_result", reported), {
						stopReason: "toolUse",
					}),
					fauxAssistantMessage("Finished."),
				]);
				return runtimeChild(child.runtime);
			});

			const delivered = await spawn(role, child.context);

			const reportedTool = child.requests[1].messages.at(-1);
			assert.equal(reportedTool.toolName, "report_result");
			assert.equal(reportedTool.isError, false);
			assert.deepEqual(delivered.details.result, reported);
			const lines = text(delivered).split("\n");
			if (findings) {
				assert.ok(lines.includes("durable_findings:"), text(delivered));
				for (const finding of findings)
					assert.ok(lines.includes(`- ${finding}`), text(delivered));
			} else assert.doesNotMatch(text(delivered), /durable_findings/);
		});
	}
}
