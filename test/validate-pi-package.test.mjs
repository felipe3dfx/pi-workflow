import test from "node:test";
import assert from "node:assert/strict";
import { cp, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import {
	commands,
	validateCommandSurface,
	validatePiPackage,
} from "../scripts/validate-pi-package.mjs";
import { withAgentDirectory } from "./support/agent-directory.mjs";

test("the workspace package matches the thin harness contract", async () => {
	assert.deepEqual(await validatePiPackage(), []);
});

test("the command validator requires subagents and rejects obsolete configure/settings registrations", () => {
	assert.deepEqual(
		validateCommandSurface(
			commands
				.map((command) => `pi.registerCommand("${command}", {});`)
				.join(" "),
		),
		[],
	);
	for (const obsolete of ["workflow:configure", "workflow:settings"]) {
		const extension = [...commands, obsolete]
			.map((command) => `pi.registerCommand("${command}", {});`)
			.join(" ");
		assert.deepEqual(validateCommandSurface(extension), [
			`extension must not register obsolete ${obsolete}`,
		]);
	}
});

test("the command validator requires the advisor command", () => {
	const extension = [
		"workflow:status",
		"workflow:doctor",
		"workflow:config",
		"workflow:models",
		"workflow:subagents",
	]
		.map((command) => `pi.registerCommand("${command}", {});`)
		.join(" ");
	assert.deepEqual(validateCommandSurface(extension), [
		"extension must register workflow:advisor",
	]);
});

for (const [name, peer, range] of [
	["below the floor", "@earendil-works/pi-ai", ">=1.10.0"],
	["below the floor", "@earendil-works/pi-coding-agent", ">=1.10.0"],
	["missing", "@earendil-works/pi-tui", undefined],
]) {
	test(`a package whose Pi peer ${peer} is ${name} fails validation naming the floor`, async (t) => {
		const packageRoot = withAgentDirectory(t);
		for (const path of [
			"assets/companions.json",
			"assets/mcp-servers.json",
			"assets/settings.json",
			"extensions/pi-workflow.ts",
			"extensions/companion-workflow.ts",
			"themes/pi-workflow.json",
		]) {
			await cp(path, join(packageRoot, path));
		}
		const packageJson = JSON.parse(await readFile("package.json", "utf8"));
		packageJson.peerDependencies[peer] = range;
		await writeFile(
			join(packageRoot, "package.json"),
			JSON.stringify(packageJson),
		);
		assert.deepEqual(await validatePiPackage(packageRoot), [
			`peerDependencies ${peer} must be >=1.11.0`,
		]);
	});
}
