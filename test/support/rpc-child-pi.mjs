import { execFileSync } from "node:child_process";
import {
	mkdir,
	mkdtemp,
	realpath,
	rm,
	symlink,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { createChildAudit } from "../../extensions/child-audit.ts";
import { createChildSessions } from "../../extensions/child-sessions.ts";
import { createRpcChildSession } from "../../extensions/rpc-child.ts";
import { operatorAgentDir } from "./child-session.mjs";
import { modelEndpoint } from "./model-endpoint.mjs";

const mcpFixture = fileURLToPath(
	new URL("./mcp-fixture-server.mjs", import.meta.url),
);

export const git = (cwd, ...args) =>
	execFileSync(
		"git",
		[
			"-c",
			"user.name=Fixture",
			"-c",
			"user.email=fixture@example.com",
			"-c",
			"commit.gpgsign=false",
			...args,
		],
		{ cwd, stdio: "pipe" },
	);

export function server(name, evidence, scenario = "roots", delayMs = 0) {
	return {
		command: process.execPath,
		args: [mcpFixture, name, evidence, String(delayMs), scenario],
	};
}

export async function fixture(t, answer, { delayMs } = {}) {
	const dir = await realpath(
		await mkdtemp(join(tmpdir(), "pi-workflow-rpc-child-pi-")),
	);
	const agentDir = join(dir, "agent");
	const evidence = join(dir, "evidence");
	await mkdir(agentDir);
	await mkdir(evidence);
	await writeFile(
		join(agentDir, "mcp.json"),
		JSON.stringify({
			mcpServers: { global: server("global", evidence, "roots", delayMs) },
		}),
	);
	const endpoint = await modelEndpoint(agentDir, answer);
	// node:test runs t.after hooks in registration order; the scene's children must end before its directory goes.
	const teardown = [];
	t.after(async () => {
		for (const step of teardown.reverse()) await step();
		await endpoint.close();
		await rm(dir, { recursive: true, force: true });
	});
	return {
		dir,
		agentDir,
		evidence,
		endpoint,
		after: (step) => teardown.push(step),
	};
}

export async function repository(dir, name, files) {
	const repo = join(dir, name);
	await mkdir(join(repo, ".pi"), { recursive: true });
	git(repo, "init", "--quiet", "-b", "main");
	await writeFile(join(repo, "README.md"), "fixture\n");
	for (const [path, content] of Object.entries(files))
		await writeFile(join(repo, path), content);
	git(repo, "add", ".");
	git(repo, "commit", "--quiet", "-m", "fixture");
	return repo;
}

export async function install(scene) {
	await mkdir(join(scene.agentDir, "npm"), { recursive: true });
	await symlink(
		join(operatorAgentDir, "npm", "node_modules"),
		join(scene.agentDir, "npm", "node_modules"),
		"dir",
	);
}

export function registry(scene, sent = []) {
	const core = createChildSessions({
		create: createRpcChildSession({
			agentDirectory: scene.agentDir,
			sessionRoot: join(scene.dir, "sessions"),
		}),
		send: (message) => sent.push(message),
		idle: () => false,
		trace() {},
		report() {},
		audit: createChildAudit({ root: "", parent: () => undefined }),
	});
	scene.after(() => core.disposeAll());
	return core;
}

export function background(core, repo, scene, role, tools) {
	return core.start(
		{
			role,
			contract: { prompt: "You are a child session.", tools },
			task: "Do the task.",
			worktree: repo,
			model: scene.endpoint.model,
			thinking: "off",
			chosenBy: "parent",
			references: [],
		},
		{
			background: true,
			project: () => ({ cwd: repo, trusted: false }),
			shell: () => ({}),
		},
	);
}
