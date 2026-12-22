import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, realpath, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { fakeChild, scratch } from "./support/fake-rpc-child.mjs";

const childRuntime = fileURLToPath(
	new URL("../extensions/child-runtime.ts", import.meta.url),
);

test("an RPC child runs on the agent directory its parent passes, not the process's", async (t) => {
	const agentDir = await scratch(t);
	const { handle, launched } = await fakeChild(
		t,
		"complete",
		{},
		{ agentDirectory: agentDir },
	);
	await handle.run("Say done.");
	assert.equal(launched().agentDir, agentDir);
});

async function agentWith(t, packages) {
	const agentDir = await scratch(t);
	const previousPrefix = process.env.npm_config_prefix;
	process.env.npm_config_prefix = join(agentDir, "global");
	t.after(() => {
		if (previousPrefix === undefined) delete process.env.npm_config_prefix;
		else process.env.npm_config_prefix = previousPrefix;
	});
	const modules = join(agentDir, "npm", "node_modules");
	for (const [name, manifest] of Object.entries(packages)) {
		await mkdir(join(modules, name, "src"), { recursive: true });
		await writeFile(
			join(modules, name, "package.json"),
			JSON.stringify({ name, ...manifest }),
		);
		if (manifest.pi)
			await writeFile(
				join(modules, name, "src", "index.ts"),
				"export default () => {};\n",
			);
	}
	await writeFile(
		join(agentDir, "settings.json"),
		JSON.stringify({
			packages: Object.keys(packages).map((name) => `npm:${name}`),
		}),
	);
	const launch = (spec) =>
		fakeChild(t, "complete", spec, { agentDirectory: agentDir });
	return { agentDir, modules, launch };
}

const bridgeManifest = {
	version: "0.9.3",
	repository: {
		type: "git",
		url: "git+https://github.com/elidickinson/pi-claude-bridge.git",
	},
	pi: { extensions: ["./src/index.ts"] },
};
const extensionsOf = (argv) =>
	argv.flatMap((arg, index) =>
		arg === "--extension" ? [argv[index + 1]] : [],
	);

test("an explorer RPC child receives the pi-web-access extension and other roles do not", async (t) => {
	const { modules, launch } = await agentWith(t, {
		"pi-web-access": { pi: { extensions: ["./src/index.ts"] } },
	});
	const explorer = await launch({ role: "explore" });
	await explorer.handle.run("Say done.");
	assert.deepEqual(extensionsOf(explorer.launched().argv).slice(1), [
		join(modules, "pi-web-access", "src", "index.ts"),
		childRuntime,
	]);
	const worker = await fakeChild(t, "complete");
	await worker.handle.run("Say done.");
	assert.deepEqual(extensionsOf(worker.launched().argv), [
		"builtin:mcp",
		childRuntime,
	]);
});

test("a Claude Bridge RPC child receives the official provider extension and a native model child does not", async (t) => {
	const { modules, launch } = await agentWith(t, {
		"pi-claude-bridge": bridgeManifest,
	});
	const bridge = await launch({
		role: "worker",
		model: "claude-bridge/claude-haiku-4-5",
	});
	await bridge.handle.run("Say done.");
	assert.deepEqual(extensionsOf(bridge.launched().argv).slice(1), [
		await realpath(join(modules, "pi-claude-bridge", "src", "index.ts")),
		childRuntime,
	]);
	const native = await fakeChild(t, "complete");
	await native.handle.run("Say done.");
	assert.deepEqual(extensionsOf(native.launched().argv), [
		"builtin:mcp",
		childRuntime,
	]);
});

test("every RPC child receives the operator's safety gate and no other extension of the operator", async (t) => {
	const { agentDir, modules, launch } = await agentWith(t, {
		"pi-web-access": { pi: { extensions: ["./src/index.ts"] } },
		"pi-claude-bridge": bridgeManifest,
	});
	const extensions = join(agentDir, "extensions");
	await mkdir(extensions);
	await writeFile(join(extensions, "other.ts"), "export default () => {};\n");
	const gate = join(extensions, "safety-gate.ts");
	await symlink(join(agentDir, "missing.ts"), gate);
	const worker = await launch({ role: "worker" });
	await worker.handle.run("Say done.");
	assert.deepEqual(extensionsOf(worker.launched().argv), [
		"builtin:mcp",
		gate,
		childRuntime,
	]);
	const explorer = await launch({ role: "explore" });
	await explorer.handle.run("Say done.");
	assert.deepEqual(extensionsOf(explorer.launched().argv), [
		"builtin:mcp",
		join(modules, "pi-web-access", "src", "index.ts"),
		gate,
		childRuntime,
	]);
	const bridge = await launch({ model: "claude-bridge/claude-haiku-4-5" });
	await bridge.handle.run("Say done.");
	assert.deepEqual(extensionsOf(bridge.launched().argv), [
		"builtin:mcp",
		await realpath(join(modules, "pi-claude-bridge", "src", "index.ts")),
		gate,
		childRuntime,
	]);
	const contextual = await launch({ authorization: {} });
	await contextual.handle.run("Say done.");
	assert.deepEqual(extensionsOf(contextual.launched().argv), [
		"builtin:mcp",
		"builtin:tool-search",
		gate,
		childRuntime,
	]);
});

test("a Claude Bridge RPC child launches while another process holds the settings lock", async (t) => {
	const { agentDir, modules, launch } = await agentWith(t, {
		"pi-claude-bridge": bridgeManifest,
	});
	await mkdir(join(agentDir, "settings.json.lock"));
	const bridge = await launch({
		role: "worker",
		model: "claude-bridge/claude-haiku-4-5",
	});
	await bridge.handle.run("Say done.");
	assert.deepEqual(extensionsOf(bridge.launched().argv).slice(1), [
		await realpath(join(modules, "pi-claude-bridge", "src", "index.ts")),
		childRuntime,
	]);
});

test("a missing pi-web-access or Claude Bridge package fails the launch with its cause", async (t) => {
	const { launch } = await agentWith(t, {});
	await assert.rejects(
		launch({ role: "explore" }),
		/pi-web-access is not installed locally, so the explorer has no web tools/,
	);
	await assert.rejects(
		launch({
			role: "worker",
			model: "claude-bridge/claude-haiku-4-5",
		}),
		/official pi-claude-bridge package is not installed and configured/,
	);
});

test("a pi-web-access package without an extension fails the launch with its cause", async (t) => {
	const { launch } = await agentWith(t, { "pi-web-access": {} });
	await assert.rejects(
		launch({ role: "explore" }),
		/pi-web-access could not be loaded, so the explorer has no web tools/,
	);
});
