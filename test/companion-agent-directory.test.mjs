import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { createCompanionWorkflow } from "../extensions/companion-workflow.ts";

test("status reads a companion's installed version from the workflow's agent directory", async (t) => {
	const dir = await mkdtemp(join(tmpdir(), "companion-agent-directory-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const metadataPath = join(dir, "companions.json");
	await writeFile(
		metadataPath,
		JSON.stringify({
			schemaVersion: 1,
			companions: [{ package: "fixture-companion" }],
		}),
	);
	const installed = join(dir, "npm", "node_modules", "fixture-companion");
	await mkdir(installed, { recursive: true });
	await writeFile(
		join(installed, "package.json"),
		JSON.stringify({ name: "fixture-companion", version: "3.2.1" }),
	);
	const workflow = createCompanionWorkflow({
		agentDirectory: dir,
		catalog: { metadataPath },
	});
	const { states } = await workflow.inspect();
	assert.deepEqual(
		states.map(({ package: name, status, installedVersion }) => ({
			name,
			status,
			installedVersion,
		})),
		[
			{
				name: "fixture-companion",
				status: "installed",
				installedVersion: "3.2.1",
			},
		],
	);
});
