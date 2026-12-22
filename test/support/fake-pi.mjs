import { spawn } from "node:child_process";
import {
	appendFileSync,
	mkdirSync,
	readFileSync,
	writeFileSync,
} from "node:fs";
import { Socket } from "node:net";
import { join } from "node:path";

const argv = process.argv.slice(2);
const flag = (name) => {
	const index = argv.indexOf(name);
	return index < 0 ? undefined : argv[index + 1];
};
const scenario = process.env.FAKE_PI_SCENARIO ?? "complete";
if (flag("--session-dir")) {
	mkdirSync(flag("--session-dir"), { recursive: true });
	writeFileSync(join(flag("--session-dir"), "session.jsonl"), "");
}
if (process.env.FAKE_PI_RECORD) {
	writeFileSync(
		process.env.FAKE_PI_RECORD,
		JSON.stringify({
			argv,
			cwd: process.cwd(),
			pid: process.pid,
			agentDir: process.env.PI_CODING_AGENT_DIR,
		}),
	);
	appendFileSync(`${process.env.FAKE_PI_RECORD}.launches`, `${process.pid}\n`);
}
if (process.env.FAKE_PI_TREE) {
	const tree = process.env.FAKE_PI_TREE;
	const server = spawn(
		process.execPath,
		["-e", "setInterval(() => {}, 1000)"],
		{ detached: true, stdio: "ignore" },
	);
	const shell = spawn(
		"/bin/sh",
		["-c", 'sleep 300 & echo $! >> "$1"; wait', "sh", tree],
		{ detached: true, stdio: "ignore" },
	);
	appendFileSync(tree, `${server.pid}\n${shell.pid}\n`);
	while (readFileSync(tree, "utf8").trim().split("\n").length < 3)
		Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
}
if (scenario === "linger") setInterval(() => {}, 1000);
if (scenario === "refuse") {
	process.stderr.write("fake pi refused to start\n");
	process.exit(3);
}

const channel = new Socket({ fd: 3, readable: true, writable: true });
const tell = (frame) => channel.write(`${JSON.stringify(frame)}\n`);
const replies = new Map();
let inbound = "";
channel.setEncoding("utf8");
channel.on("data", (chunk) => {
	inbound += chunk;
	for (
		let newline = inbound.indexOf("\n");
		newline >= 0;
		newline = inbound.indexOf("\n")
	) {
		const reply = JSON.parse(inbound.slice(0, newline));
		inbound = inbound.slice(newline + 1);
		replies.get(reply.id)?.(reply);
	}
});
channel.on("error", () => {});
if (scenario !== "no-runtime") {
	const tools = (flag("--tools") ?? "").split(",");
	tell({
		type: "ready",
		tools: tools.filter((tool) => tool !== process.env.FAKE_PI_LACKS),
	});
}
const consult = (frame) =>
	new Promise((resolve) => {
		replies.set(frame.id, resolve);
		tell(frame);
	});

const [provider, id] = (flag("--model") ?? "/").split("/");
const entries = [];
let steering = [];
let settle;
const write = (record) => process.stdout.write(`${JSON.stringify(record)}\n`);
const response = (command, data) => ({
	id: command.id,
	type: "response",
	command: command.type,
	success: true,
	data,
});
const respond = (command, data) => write(response(command, data));
const stats = JSON.parse(process.env.FAKE_PI_STATS ?? "[{}]");
const held = [];
const compacted = (success, aborted = false) => ({
	type: "compaction_end",
	reason: "manual",
	result: success
		? { summary: "Summary.", firstKeptEntryId: "e1", tokensBefore: 150000 }
		: undefined,
	aborted,
	willRetry: false,
	...(success ? {} : { errorMessage: "Compaction failed." }),
});

function act(action) {
	if (action === "reply") {
		const message = {
			role: "assistant",
			content: [{ type: "text", text: "Working." }],
			stopReason: "toolUse",
		};
		write({ type: "message_start", message });
		write({ type: "message_end", message });
	} else if (action === "compact") write(compacted(true));
	else if (action === "compact-failed") write(compacted(false));
	else if (action === "compact-aborted") write(compacted(false, true));
	else if (
		action === "release" ||
		action === "compact-release" ||
		action === "release-compact"
	) {
		const records = held.splice(0);
		if (action === "compact-release") records.unshift(compacted(true));
		if (action === "release-compact") records.push(compacted(true));
		process.stdout.write(
			records.map((record) => `${JSON.stringify(record)}\n`).join(""),
		);
	} else if (action === "die") process.exit(9);
	else if (action === "finish") settle?.();
}
const entry = (message) => {
	const added = { type: "message", id: `e${entries.length + 1}`, message };
	entries.push(added);
};

function run(task) {
	const user = { role: "user", content: [{ type: "text", text: task }] };
	write({ type: "agent_start" });
	write({ type: "message_start", message: user });
	write({ type: "message_end", message: user });
	entry(user);
	if (scenario === "crash") process.exit(7);
	if (scenario === "ask" || scenario === "ask-consultation") {
		consult({
			type: "ask",
			id: 1,
			question: "Which file?",
			...(scenario === "ask-consultation" ? { consultation: "q12345678" } : {}),
		}).then((reply) =>
			finish(
				"stop",
				reply.error === undefined
					? `ANSWER ${reply.answer}`
					: `ERROR ${reply.error}`,
			),
		);
		return;
	}
	if (scenario === "withdraw") {
		tell({ type: "ask", id: 1, question: "Which file?" });
		setTimeout(
			() => {
				tell({ type: "withdraw", id: 1 });
				setTimeout(
					() => finish("stop", "DONE"),
					Number(process.env.FAKE_PI_LINGER_MS ?? 0),
				);
			},
			Number(process.env.FAKE_PI_WITHDRAW_MS ?? 0),
		);
		return;
	}
	if (scenario === "report") {
		consult({
			type: "report",
			id: 1,
			result: {
				verdict: "done",
				files_changed: ["a.ts: added"],
				validation: [],
				left_undone: [],
			},
		}).then((reply) =>
			finish(
				"stop",
				reply.error === undefined ? "DONE" : `ERROR ${reply.error}`,
			),
		);
		return;
	}
	if (scenario === "policy") {
		(async () => {
			const authority = await consult({
				type: "policy",
				id: 1,
				method: "authority",
			});
			const classified = await consult({
				type: "policy",
				id: 2,
				method: "classify",
				value: { action: { tool: "write" } },
			});
			const decision = {
				kind: "held",
				reason: "The scope is unknown.",
				call: "call-1",
			};
			const delivered = await consult({
				type: "policy",
				id: 3,
				method: "decision",
				value: decision,
			});
			write({
				type: "entry_appended",
				entry: {
					type: "custom",
					id: "held",
					customType: "pi-workflow-authorization",
					data: decision,
				},
			});
			finish("stop", JSON.stringify([authority, classified, delivered]));
		})();
		return;
	}
	if (scenario === "checkpoint") {
		consult({
			type: "checkpoint",
			id: 1,
			checkpoint: {
				sha: "c0ffee",
				parent: "base",
				base: "base",
				branch: "feature",
			},
		}).then((reply) =>
			finish(
				"stop",
				reply.error === undefined ? "DONE" : `ERROR ${reply.error}`,
			),
		);
		return;
	}
	if (scenario === "oversize") {
		channel.write("x".repeat(Number(process.env.FAKE_PI_FRAME_BYTES)));
		settle = () => finish("stop", "SETTLED");
		return;
	}
	if (scenario === "malformed") {
		const stream =
			process.env.FAKE_PI_MALFORMED_ON === "channel" ? channel : process.stdout;
		stream.write(`${process.env.FAKE_PI_MALFORMED}\n`);
		settle = () => finish("stop", "SETTLED");
		return;
	}
	if (scenario === "hang" || scenario === "steer" || scenario === "context") {
		settle = () => finish("stop", "SETTLED");
		return;
	}
	finish(scenario === "error" ? "error" : "stop", "DONE");
}

function finish(stopReason, text) {
	const start = {
		role: "assistant",
		content: [{ type: "text", text: text.slice(0, 2) }],
		stopReason: "pending",
	};
	write({ type: "message_start", message: start });
	write({
		type: "message_update",
		assistantMessageEvent: { type: "text_start", contentIndex: 0 },
	});
	write({
		type: "message_update",
		assistantMessageEvent: {
			type: "text_delta",
			contentIndex: 0,
			delta: text.slice(0, 2),
		},
	});
	write({
		type: "message_update",
		assistantMessageEvent: {
			type: "text_delta",
			contentIndex: 0,
			delta: text.slice(2),
		},
	});
	write({
		type: "message_update",
		assistantMessageEvent: { type: "text_end", contentIndex: 0, content: text },
	});
	const end = {
		role: "assistant",
		content: [{ type: "text", text }],
		stopReason,
		...(stopReason === "error" ? { errorMessage: "provider failed" } : {}),
	};
	write({ type: "message_end", message: end });
	entry(end);
	write({ type: "agent_end", messages: [end], willRetry: false });
	write({ type: "agent_settled", aborted: scenario === "abort-settles" });
}

const handlers = {
	get_state: (command) => {
		if (scenario === "silent") return;
		respond(command, {
			sessionId: scenario === "other-session" ? "other" : flag("--session-id"),
			model: { provider, id: scenario === "other-model" ? "other" : id },
			thinkingLevel: flag("--thinking"),
			isStreaming: false,
		});
	},
	get_entries: (command) => {
		if (scenario === "entries-fail" && entries.length > 0) {
			write({
				id: command.id,
				type: "response",
				command: command.type,
				success: false,
				error: "entries unavailable",
			});
			return;
		}
		const since = entries.findIndex((item) => item.id === command.since);
		respond(command, {
			entries: entries.slice(since + 1),
			leafId: entries.at(-1)?.id ?? null,
		});
	},
	prompt: (command) => {
		respond(command, {
			disposition: scenario === "handled" ? "handled" : "started",
		});
		if (scenario !== "handled") run(command.message);
	},
	get_session_stats: (command) => {
		const step = stats.length > 1 ? stats.shift() : stats[0];
		if (step?.hold) held.push(response(command, step.hold));
		else if (step === "fail") {
			write({
				id: command.id,
				type: "response",
				command: command.type,
				success: false,
				error: "stats unavailable",
			});
		} else respond(command, step);
	},
	steer: (command) => {
		if (scenario === "context") {
			respond(command);
			act(command.message);
			return;
		}
		steering = [...steering, command.message];
		const delta = { type: "text_delta", contentIndex: 0, delta: "." };
		process.stdout.write(
			[
				...Array(Number(process.env.FAKE_PI_BACKLOG ?? 0)).fill({
					type: "message_update",
					assistantMessageEvent: delta,
				}),
				{ type: "queue_update", steering, followUp: [] },
				response(command),
			]
				.map((record) => `${JSON.stringify(record)}\n`)
				.join(""),
		);
		if (scenario === "steer" && process.env.FAKE_PI_DELIVER === "1") {
			steering = [];
			write({ type: "queue_update", steering, followUp: [] });
			settle?.();
		}
	},
	clear_queue: (command) => {
		respond(command, { steering, followUp: [] });
		steering = [];
	},
	abort: (command) => {
		respond(command);
		if (settle) {
			settle = undefined;
			write({ type: "agent_settled", aborted: true });
		}
	},
	get_last_assistant_text: (command) => {
		const last = entries.findLast((item) => item.message.role === "assistant");
		respond(command, { text: last?.message.content[0].text ?? null });
	},
};

let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
	buffer += chunk;
	for (
		let newline = buffer.indexOf("\n");
		newline >= 0;
		newline = buffer.indexOf("\n")
	) {
		const command = JSON.parse(buffer.slice(0, newline));
		buffer = buffer.slice(newline + 1);
		if (process.env.FAKE_PI_COMMANDS)
			appendFileSync(process.env.FAKE_PI_COMMANDS, `${command.type}\n`);
		handlers[command.type]?.(command);
	}
});
process.stdin.on("end", () => {
	if (scenario !== "linger") process.exit(0);
});
