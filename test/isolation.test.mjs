import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { getAgentDir } from "@earendil-works/pi-coding-agent";

test("each test process starts in its own empty agent directory, never the operator's", () => {
	const agentDir = process.env.PI_CODING_AGENT_DIR;
	assert.ok(agentDir, "PI_CODING_AGENT_DIR is not set");
	assert.notEqual(agentDir, join(homedir(), ".pi", "agent"));
	assert.equal(getAgentDir(), agentDir);
	assert.ok(existsSync(agentDir));
	assert.deepEqual(readdirSync(agentDir), []);
});

test("the quality gate runs the tests through npm test", () => {
	const { scripts } = JSON.parse(
		readFileSync(new URL("../package.json", import.meta.url), "utf8"),
	);
	assert.match(scripts.check, /(?:^|&&\s*)npm test(?:\s*&&|$)/);
});
