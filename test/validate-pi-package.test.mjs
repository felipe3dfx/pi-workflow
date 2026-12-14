import test from "node:test";
import assert from "node:assert/strict";

import {
	commands,
	validateCommandSurface,
	validatePiPackage,
	validatePiPeers,
} from "../scripts/validate-pi-package.mjs";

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

test("the Pi peers must keep the 1.10.0 floor", () => {
	const floor = {
		"@earendil-works/pi-ai": ">=1.10.0",
		"@earendil-works/pi-coding-agent": ">=1.10.0",
		"@earendil-works/pi-tui": ">=1.10.0",
		typebox: "*",
	};
	assert.deepEqual(validatePiPeers(floor), []);
	assert.deepEqual(
		validatePiPeers({
			...floor,
			"@earendil-works/pi-ai": ">=1.6.0",
			"@earendil-works/pi-tui": undefined,
		}),
		[
			"peerDependencies @earendil-works/pi-ai must be >=1.10.0",
			"peerDependencies @earendil-works/pi-tui must be >=1.10.0",
		],
	);
	assert.equal(validatePiPeers(undefined).length, 3);
});
