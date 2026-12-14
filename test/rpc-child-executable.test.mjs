import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { chmod, mkdir, writeFile } from "node:fs/promises";
import { delimiter, join } from "node:path";
import process from "node:process";

import {
	createRpcChildSession,
	installedPi,
	readinessDeadline,
} from "../extensions/rpc-child.ts";
import {
	fakeChild,
	fakePi,
	scratch,
	workerSpec,
} from "./support/fake-rpc-child.mjs";

test("a child runs the parent's own Pi executable when the parent is Pi", (t) => {
	const parentPi = "/opt/pi/1.10.0/pi";
	asParent(t, parentPi);
	assert.equal(installedPi(), parentPi);
});

test("a child of a parent that is not Pi runs the installed Pi from PATH, never a package's node_modules/.bin", async (t) => {
	const dir = await scratch(t);
	const packageBin = join(dir, "node_modules", ".bin");
	const installed = join(dir, "installed");
	for (const directory of [packageBin, installed]) {
		await mkdir(directory, { recursive: true });
		await writeFile(join(directory, "pi"), "#!/bin/sh\n");
		await chmod(join(directory, "pi"), 0o755);
	}
	const path = process.env.PATH;
	process.env.PATH = [packageBin, installed].join(delimiter);
	t.after(() => {
		process.env.PATH = path;
	});
	assert.equal(installedPi(), join(installed, "pi"));
	process.env.PATH = packageBin;
	assert.throws(() => installedPi(), /Pi was not found on PATH/);
});

test("an RPC child refuses construction when Pi is not installed", async (t) => {
	const previous = process.env.PATH;
	process.env.PATH = await scratch(t);
	t.after(() => {
		process.env.PATH = previous;
	});
	const create = createRpcChildSession();
	await assert.rejects(
		create({
			cwd: "/tmp",
			project: { cwd: "/tmp", trusted: false },
			model: "fake/echo",
			thinking: "off",
			tools: [],
			prompt: "",
		}),
		/Pi was not found on PATH/,
	);
});

async function versionedPi(
	t,
	version,
	{ status = 0, olderWhen, launch = true } = {},
) {
	const dir = await scratch(t);
	const checks = join(dir, "version-checks");
	const launches = join(dir, "launches");
	const older = olderWhen
		? `if ${olderWhen}; then echo 1.9.1; exit 0; fi; `
		: "";
	const rpc = launch ? `exec "${process.execPath}" "${fakePi}" "$@"` : "exit 1";
	await writeFile(
		join(dir, "pi"),
		`#!/bin/sh\nif [ "$1" = "--version" ]; then echo >> "${checks}"; ${older}echo "${version}"; exit ${status}; fi\necho >> "${launches}"\n${rpc}\n`,
	);
	await chmod(join(dir, "pi"), 0o755);
	const count = (file) =>
		existsSync(file) ? readFileSync(file, "utf8").length : 0;
	return {
		dir,
		pi: join(dir, "pi"),
		checks: () => count(checks),
		launches: () => count(launches),
	};
}

function onPath(t, dir) {
	const path = process.env.PATH;
	process.env.PATH = [dir, path].join(delimiter);
	t.after(() => {
		process.env.PATH = path;
	});
}

function asParent(t, pi) {
	const execPath = process.execPath;
	process.execPath = pi;
	t.after(() => {
		process.execPath = execPath;
	});
}

async function piOnPath(t, version, options) {
	const installed = await versionedPi(t, version, options);
	onPath(t, installed.dir);
	return installed;
}

for (const version of ["1.10.1", "1.30.0", "2.0.0"]) {
	test(`a child accepts a Pi ${version} on PATH inside the supported range`, async (t) => {
		await piOnPath(t, version);
		const { handle } = await fakeChild(
			t,
			"complete",
			{},
			{ command: undefined },
		);
		assert.equal(await handle.run("Say done."), "DONE");
	});
}

for (const version of ["0.9.0", "1.4.0", "1.9.1"]) {
	test(`a child refuses a Pi ${version} on PATH, naming the version found and the supported range`, async (t) => {
		const { pi } = await piOnPath(t, version);
		await assert.rejects(fakeChild(t, "complete", {}, { command: undefined }), {
			message: `The Pi on PATH at ${pi} is version ${version}, but a child requires Pi >=1.10.0.`,
		});
	});
}

test("a child refuses the parent's own Pi 1.9.1 before launch, naming the version found and the supported range", async (t) => {
	const { pi, checks } = await piOnPath(t, "1.9.1");
	asParent(t, pi);
	await assert.rejects(fakeChild(t, "complete", {}, { command: undefined }), {
		message: `The parent's Pi at ${pi} is version 1.9.1, but a child requires Pi >=1.10.0.`,
	});
	assert.equal(checks(), 1);
});

test("a child of a parent on Pi 1.10.0 runs the parent's Pi, not an older Pi on PATH", async (t) => {
	await piOnPath(t, "1.9.1", { launch: false });
	const parentPi = await versionedPi(t, "1.10.0");
	asParent(t, parentPi.pi);
	const { handle } = await fakeChild(t, "complete", {}, { command: undefined });
	assert.equal(await handle.run("Say done."), "DONE");
});

test("a child refuses before launch an older Pi that its launch environment's process-tree mark selects", async (t) => {
	const mark = process.env.PI_WORKFLOW_PROCESS_TREE;
	delete process.env.PI_WORKFLOW_PROCESS_TREE;
	t.after(() => {
		if (mark !== undefined) process.env.PI_WORKFLOW_PROCESS_TREE = mark;
	});
	const { pi, launches } = await piOnPath(t, "1.10.0", {
		olderWhen: '[ -n "$PI_WORKFLOW_PROCESS_TREE" ]',
	});
	await assert.rejects(fakeChild(t, "complete", {}, { command: undefined }), {
		message: `The Pi on PATH at ${pi} is version 1.9.1, but a child requires Pi >=1.10.0.`,
	});
	assert.equal(launches(), 0);
});

for (const [name, output, status, reported] of [
	[
		"reports an unreadable version",
		"pi unknown",
		0,
		'reported version "pi unknown", which is not readable',
	],
	["fails its version check", "", 1, "has no readable version"],
]) {
	test(`a child refuses a Pi on PATH that ${name}, naming the supported range`, async (t) => {
		const { pi } = await piOnPath(t, output, { status });
		await assert.rejects(fakeChild(t, "complete", {}, { command: undefined }), {
			message: `The Pi on PATH at ${pi} ${reported}, but a child requires Pi >=1.10.0.`,
		});
	});
}

function scenario(t, name, record) {
	process.env.FAKE_PI_SCENARIO = name;
	if (record) process.env.FAKE_PI_RECORD = record;
	t.after(() => {
		delete process.env.FAKE_PI_SCENARIO;
		delete process.env.FAKE_PI_RECORD;
	});
}

test("one factory checks the Pi each child's worktree resolves, refuses an older one there before launch, and launches with the checked worktree and environment", async (t) => {
	const dir = await scratch(t);
	const launches = join(dir, "launches");
	await writeFile(
		join(dir, "pi"),
		`#!/bin/sh\nif [ "$1" = "--version" ]; then if [ -e older-pi ]; then echo 1.9.1; else echo 1.10.0; fi; exit 0; fi\necho >> "${launches}"\nexec "${process.execPath}" "${fakePi}" "$@"\n`,
	);
	await chmod(join(dir, "pi"), 0o755);
	onPath(t, dir);
	const compatible = await scratch(t);
	const older = await scratch(t);
	await writeFile(join(older, "older-pi"), "");
	const record = join(dir, "record.json");
	scenario(t, "complete", record);
	const create = createRpcChildSession({
		sessionRoot: join(dir, "sessions"),
	});

	const handle = await create(workerSpec(compatible));
	t.after(() => handle.dispose());
	process.env.FAKE_PI_SCENARIO = "silent";
	await assert.rejects(create(workerSpec(older)), {
		message: `The Pi on PATH at ${join(dir, "pi")} is version 1.9.1, but a child requires Pi >=1.10.0.`,
	});
	assert.equal(existsSync(launches), false);

	assert.equal(await handle.run("Say done."), "DONE");
	assert.equal(readFileSync(launches, "utf8").length, 1);
	assert.equal(
		JSON.parse(readFileSync(record, "utf8")).cwd,
		realpathSync(compatible),
	);
});

test("a readiness timeout names the executable and its version", async (t) => {
	const { pi } = await piOnPath(t, "1.10.0");
	const create = createRpcChildSession({
		sessionRoot: join(await scratch(t), "sessions"),
		schedule(run, ms) {
			if (ms === readinessDeadline) setImmediate(run);
			return () => {};
		},
	});
	scenario(t, "silent");
	const handle = await create(workerSpec(await scratch(t)));
	t.after(() => handle.dispose());
	await assert.rejects(handle.run("Say done."), {
		message: `The child Pi process ${pi} (Pi 1.10.0) did not become ready within ${readinessDeadline} ms.`,
	});
});
