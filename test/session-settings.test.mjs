import test from "node:test";
import assert from "node:assert/strict";
import { deflateSync, crc32 } from "node:zlib";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { syncCompactTools } from "../extensions/compact-tools.ts";

function chunk(type, data) {
	const body = Buffer.concat([Buffer.from(type), data]);
	const head = Buffer.alloc(4);
	head.writeUInt32BE(data.length);
	const tail = Buffer.alloc(4);
	tail.writeUInt32BE(crc32(body));
	return Buffer.concat([head, body, tail]);
}

function tallPng(height) {
	const header = Buffer.alloc(13);
	header.writeUInt32BE(1, 0);
	header.writeUInt32BE(height, 4);
	header[8] = 8;
	header[9] = 0;
	return Buffer.concat([
		Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
		chunk("IHDR", header),
		chunk("IDAT", deflateSync(Buffer.alloc(height * 2))),
		chunk("IEND", Buffer.alloc(0)),
	]);
}

test("the read tool takes autoResizeImages from the session's settings", async (t) => {
	const cwd = await mkdtemp(join(tmpdir(), "session-settings-"));
	t.after(() => rm(cwd, { recursive: true, force: true }));
	await writeFile(join(cwd, "tall.png"), tallPng(9000));
	const tools = new Map();
	syncCompactTools(
		{
			registerTool: (tool) => tools.set(tool.name, tool),
			getSettings: () => ({ images: { autoResize: false } }),
		},
		{ cwd, isProjectTrusted: () => false },
	);
	const result = await tools
		.get("read")
		.execute("call-1", { path: "tall.png" }, undefined, undefined, {
			cwd,
			isProjectTrusted: () => false,
			sessionManager: {
				getSessionId: () => "session-1",
				getSessionFile: () => undefined,
			},
		});
	assert.ok(result.content.some((block) => block.type === "image"));
});
