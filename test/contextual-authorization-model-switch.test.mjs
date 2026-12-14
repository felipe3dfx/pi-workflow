import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { parent } from "./support/authorization-parent.mjs";

const known = {
	commit: false,
	scope: "within",
	effects: "ordinary",
	ownership: "assigned",
	restriction: "none",
	confirmed: false,
	reason: "Necessary assigned correction",
};
const authority = () => ({
	assignment: "Correct assigned.txt",
	instructions: ["Do not change protected.txt"],
});

test("after a mid-session model switch an authorized action is evaluated with the switched model's instructions", async (t) => {
	const seen = [];
	const run = await parent(t, {
		authority,
		classify: async (proposal) => {
			seen.push(proposal);
			return known;
		},
	});
	const before = join(run.agentDir, "before.txt");
	assert.equal(
		(await run.call({ path: before, content: "BEFORE" }, "write")).isError,
		false,
	);
	await run.session.setModel(run.provider.getModel("model-after-switch"));
	const path = join(run.agentDir, "assigned.txt");
	const result = await run.call({ path, content: "AFTER_SWITCH" }, "write");
	assert.equal(result.isError, false, result.content[0]?.text);
	assert.equal(readFileSync(path, "utf8"), "AFTER_SWITCH");
	assert.equal(seen.length, 2);
	assert.doesNotMatch(seen[0].context.systemPrompt, /model-after-switch/);
	assert.match(seen[1].context.systemPrompt, /model-after-switch/);
});
