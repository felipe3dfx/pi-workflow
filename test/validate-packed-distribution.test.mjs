import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { cp, readFile, symlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import process from "node:process";
import { promisify } from "node:util";

import { validatePackedFiles } from "../scripts/validate-packed-distribution.mjs";
import { withAgentDirectory } from "./support/agent-directory.mjs";

test("packed file validation rejects retired workflow paths", () => {
	const errors = validatePackedFiles([
		"package.json",
		"skills/define-product/SKILL.md",
		"extensions/interactive-decisions.ts",
	]);
	assert.match(errors.join("\n"), /skills\/define-product\/SKILL.md/);
	assert.match(errors.join("\n"), /interactive-decisions.ts/);
	assert.match(errors.join("\n"), /missing README.md/);
});

test("packed file validation requires the child contracts and still rejects retired resources", () => {
	const missing = validatePackedFiles(["package.json"]).join("\n");
	for (const role of ["explore", "worker", "verify"]) {
		assert.match(missing, new RegExp(`missing assets/contracts/${role}.md`));
	}

	const retired = validatePackedFiles([
		"assets/contracts/worker.md",
		"skills/tdd/SKILL.md",
		"prompts/review.md",
		"assets/agents/worker.md",
	]).join("\n");
	assert.doesNotMatch(retired, /include assets\/contracts/);
	assert.match(retired, /include skills\/tdd\/SKILL.md/);
	assert.match(retired, /include prompts\/review.md/);
	assert.match(retired, /include assets\/agents\/worker.md/);
});

test("packing a package whose Pi peer is below the floor fails validation naming the floor", async (t) => {
	const packageRoot = withAgentDirectory(t);
	for (const path of [
		"README.md",
		"LICENSE",
		"assets",
		"extensions",
		"scripts",
		"themes",
		"tools/pi-sandbox.mjs",
	]) {
		await cp(path, join(packageRoot, path), { recursive: true });
	}
	await symlink(resolve("node_modules"), join(packageRoot, "node_modules"));
	const packageJson = JSON.parse(await readFile("package.json", "utf8"));
	packageJson.peerDependencies["@earendil-works/pi-ai"] = ">=1.10.0";
	await writeFile(
		join(packageRoot, "package.json"),
		JSON.stringify(packageJson),
	);
	await assert.rejects(
		promisify(execFile)(
			process.execPath,
			[resolve("scripts/validate-packed-distribution.mjs")],
			{ cwd: packageRoot },
		),
		(error) => {
			assert.equal(error.code, 1);
			assert.match(
				error.stderr,
				/^Error: peerDependencies @earendil-works\/pi-ai must be >=1\.11\.0$/m,
			);
			assert.doesNotMatch(error.stderr, /packed distribution|themes\//);
			return true;
		},
	);
});
