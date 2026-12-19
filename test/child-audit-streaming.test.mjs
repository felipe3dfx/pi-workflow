import test from "node:test";
import assert from "node:assert/strict";
import {
	mkdir,
	open,
	opendir,
	readFile,
	rename,
	stat,
	unlink,
} from "node:fs/promises";
import { join } from "node:path";
import { setImmediate as tick } from "node:timers/promises";

import { createChildAudit, windowSize } from "../extensions/child-audit.ts";
import { withAgentDirectory } from "./support/agent-directory.mjs";
import { within } from "./support/deadline.mjs";

const deltas = 1000;
const pages = Math.ceil(deltas / windowSize) + 1;

function countedFiles() {
	const calls = { mkdir: 0, open: 0, rename: 0, close: 0, write: 0, read: 0 };
	let inflight = 0;
	let held;
	const counted =
		(name, call) =>
		async (...args) => {
			calls[name] += 1;
			inflight += 1;
			try {
				return await call(...args);
			} finally {
				inflight -= 1;
			}
		};
	return {
		calls,
		schedule(task) {
			inflight += 1;
			setImmediate(() => {
				inflight -= 1;
				task();
			});
		},
		async idle() {
			while (inflight > 0) await tick();
		},
		holdRename() {
			held = Promise.withResolvers();
			held.reached = Promise.withResolvers();
			return held;
		},
		mkdir: counted("mkdir", mkdir),
		rename: counted("rename", async (...args) => {
			if (held && !held.passed) {
				held.passed = true;
				held.reached.resolve();
				await held.promise;
			}
			return rename(...args);
		}),
		stat,
		unlink,
		opendir: (path) => opendir(path, { bufferSize: 32 }),
		open: counted("open", async (...args) => {
			const handle = await open(...args);
			return {
				write: counted("write", (...rest) => handle.write(...rest)),
				read: counted("read", (...rest) => handle.read(...rest)),
				close: counted("close", () => handle.close()),
			};
		}),
	};
}

const message = { role: "assistant", content: [] };
const update = (n) => ({
	type: "message_update",
	message,
	assistantMessageEvent: {
		type: "text_delta",
		contentIndex: 0,
		delta: `word ${n} `,
	},
});

function manualTimer() {
	const pending = new Set();
	return {
		timer(task, ms) {
			const entry = { task, ms };
			pending.add(entry);
			return () => pending.delete(entry);
		},
		fire(ms) {
			for (const entry of [...pending])
				if (entry.ms === ms) {
					pending.delete(entry);
					entry.task();
				}
		},
	};
}

async function streaming(t, clock = manualTimer()) {
	const root = withAgentDirectory(t);
	const files = countedFiles();
	const audit = createChildAudit({
		root,
		parent: () => "parent-1",
		files,
		schedule: files.schedule,
		timer: clock.timer,
	});
	t.after(() => audit.close());
	const capture = audit.begin({
		child: "child-1",
		role: "worker",
		task: "Stream",
		references: [],
		instructions: "",
		tools: [],
		model: "p/m",
		thinking: "low",
		worktree: "/tmp",
		createdAt: 0,
	});
	audit.execution("child-1", "running");
	capture.event({ type: "message_start", message });
	await files.idle();
	for (const name in files.calls) files.calls[name] = 0;
	for (let n = 0; n < deltas; n++) {
		capture.event(update(n));
		await files.idle();
	}
	return { root, files, audit, capture };
}

const index = (root) => join(root, "parent-1", "child-1.index");
const head = async (root) =>
	JSON.parse(await readFile(join(index(root), "head.json"), "utf8"));

function streamed(window) {
	return window.observations.filter(
		(entry) => entry.kind === "message" && entry.phase === "update",
	);
}

async function updatesOf(audit) {
	let total = 0;
	const warnings = new Set();
	let window = await audit.read("child-1");
	for (let i = 0; i < 100; i++) {
		total += streamed(window).length;
		if (window.warning) warnings.add(window.warning);
		const next = await audit.read("child-1", window.next);
		if (
			next.next.from === window.next.from &&
			next.next.offset === window.next.offset
		)
			break;
		window = next;
	}
	return { total, warnings: [...warnings] };
}

test("a streamed message costs file-system work per index page, not per delta", async (t) => {
	const { files } = await streaming(t);
	const { mkdir: dirs, open: opened, rename: renamed } = files.calls;
	assert.ok(renamed <= 2 * pages, `${renamed} renames for ${deltas} deltas`);
	assert.ok(opened <= 2 * pages, `${opened} opens for ${deltas} deltas`);
	assert.ok(dirs <= pages, `${dirs} directories made for ${deltas} deltas`);
});

test("a message's end brings the index up to every streamed delta", async (t) => {
	const { root, files, audit, capture } = await streaming(t);
	capture.event({ type: "message_end", message });
	await files.idle();
	const { health } = await audit.read("child-1");
	assert.equal((await head(root)).committed, health.received);
});

test("a reader after the parent dies mid-stream still sees every streamed delta", async (t) => {
	const { root, audit } = await streaming(t);
	const { health } = await audit.read("child-1");
	assert.ok((await head(root)).committed < health.received);
	const later = createChildAudit({ root, parent: () => "parent-1" });
	assert.deepEqual(await updatesOf(later), { total: deltas, warnings: [] });
});

test("closing mid-stream seals an index that covers every delta and leaves no file open", async (t) => {
	const { root, files, audit } = await streaming(t);
	const { health } = await audit.read("child-1");
	await audit.close();
	const { committed } = await head(root);
	assert.equal(committed, health.received);
	assert.equal(files.calls.close, files.calls.open);
	const later = createChildAudit({ root, parent: () => "parent-1" });
	assert.equal((await updatesOf(later)).total, deltas);
});

test("a delta arriving while a mid-stream close is being sealed voids the seal", async (t) => {
	const { root, files, audit, capture } = await streaming(t);
	const hold = files.holdRename();
	const closing = audit.close();
	await within(hold.reached.promise, "the seal's index write", 2000);
	capture.event(update(deltas));
	hold.resolve();
	await closing;
	await files.idle();
	const later = createChildAudit({ root, parent: () => "parent-1" });
	const { records } = await later.list();
	const record = records.find(({ child }) => child === "child-1");
	assert.equal(record.health.closed, false);
	assert.match(record.health.warning, /arrived after the record was closed/);
});

test("a pause in the stream closes the journal, and the next delta reopens it", async (t) => {
	const clock = manualTimer();
	const { files, audit, capture } = await streaming(t, clock);
	clock.fire(1000);
	await files.idle();
	assert.equal(files.calls.close, files.calls.open);
	capture.event(update(deltas));
	await files.idle();
	const { health } = await audit.read("child-1");
	assert.equal(health.written, health.received);
});
