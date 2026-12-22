import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { createRpcChildSession } from "../../extensions/rpc-child.ts";

export const fakePi = fileURLToPath(new URL("./fake-pi.mjs", import.meta.url));

export async function scratch(t) {
	const dir = await mkdtemp(join(tmpdir(), "pi-workflow-rpc-child-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	return dir;
}

export function workerSpec(cwd, overrides = {}) {
	return {
		cwd,
		project: { cwd, trusted: false },
		role: "worker",
		model: "fake/echo",
		thinking: "off",
		prompt: "",
		tools: [],
		shell: {},
		onEvent() {},
		notify() {},
		ask: async () => "",
		report() {},
		checkpointed() {},
		...overrides,
	};
}

export async function fakeChild(t, scenario, spec = {}, options = {}) {
	const dir = await scratch(t);
	const record = join(dir, "record.json");
	process.env.FAKE_PI_SCENARIO = scenario;
	process.env.FAKE_PI_RECORD = record;
	t.after(() => {
		delete process.env.FAKE_PI_SCENARIO;
		delete process.env.FAKE_PI_RECORD;
		delete process.env.FAKE_PI_DELIVER;
		delete process.env.FAKE_PI_BACKLOG;
		delete process.env.FAKE_PI_WITHDRAW_MS;
		delete process.env.FAKE_PI_LINGER_MS;
		delete process.env.FAKE_PI_FRAME_BYTES;
		delete process.env.FAKE_PI_LACKS;
		delete process.env.FAKE_PI_MALFORMED;
		delete process.env.FAKE_PI_MALFORMED_ON;
		delete process.env.FAKE_PI_STATS;
	});
	const events = [];
	const notes = [];
	const create = createRpcChildSession({
		agentDirectory: dir,
		command: [process.execPath, fakePi],
		sessionRoot: join(dir, "sessions"),
		...options,
	});
	const handle = await create(
		workerSpec(dir, {
			prompt: "You are a child.",
			tools: ["read", "grep", "codemode", "mcp__*", "bash", "ask_parent"],
			onEvent: (event) => events.push(event),
			notify: (message) => notes.push(message),
			ask: async () => "answer",
			...spec,
		}),
	);
	t.after(() => handle.dispose());
	const launched = () => JSON.parse(readFileSync(record, "utf8"));
	return { handle, events, notes, launched, record, dir };
}
