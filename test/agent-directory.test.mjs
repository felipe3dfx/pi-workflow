import assert from "node:assert/strict";
import {
	chmodSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { writeJsonAtomically } from "../extensions/agent-directory.ts";

function withDirectory(t) {
	const dir = mkdtempSync(join(tmpdir(), "pi-workflow-agent-directory-"));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	return dir;
}

test("a write creates the document and its directory", (t) => {
	const path = join(withDirectory(t), "nested", "doc.json");
	writeJsonAtomically(path, { a: 1 });
	assert.equal(readFileSync(path, "utf8"), '{\n  "a": 1\n}\n');
});

test("a replacing write keeps the file mode and leaves no temporary file", (t) => {
	const dir = withDirectory(t);
	const path = join(dir, "doc.json");
	writeFileSync(path, "{}");
	chmodSync(path, 0o640);
	writeJsonAtomically(path, { a: 2 });
	assert.equal(statSync(path).mode & 0o777, 0o640);
	assert.deepEqual(readdirSync(dir), ["doc.json"]);
});

test("a replacing write over an unreadable file leaves it readable by its owner only", (t) => {
	const path = join(withDirectory(t), "doc.json");
	writeFileSync(path, "{}");
	chmodSync(path, 0o000);
	writeJsonAtomically(path, { a: 7 });
	assert.equal(statSync(path).mode & 0o777, 0o400);
	assert.equal(readFileSync(path, "utf8"), '{\n  "a": 7\n}\n');
});

test("a replacing write over a write-only file adds only owner read", (t) => {
	const path = join(withDirectory(t), "doc.json");
	writeFileSync(path, "{}");
	chmodSync(path, 0o200);
	writeJsonAtomically(path, { a: 8 });
	assert.equal(statSync(path).mode & 0o777, 0o600);
	assert.equal(readFileSync(path, "utf8"), '{\n  "a": 8\n}\n');
});

test("a write through a symbolic link updates the target and keeps the link", (t) => {
	const dir = withDirectory(t);
	const target = join(dir, "real.json");
	const link = join(dir, "link.json");
	writeFileSync(target, "{}");
	symlinkSync(target, link);
	writeJsonAtomically(link, { a: 3 });
	assert.equal(readFileSync(target, "utf8"), '{\n  "a": 3\n}\n');
	assert.equal(readdirSync(dir).sort().join(), "link.json,real.json");
	assert.equal(statSync(link).isFile(), true);
});

test("a write without replacement refuses a target that appeared and leaves nothing behind", (t) => {
	const dir = withDirectory(t);
	const path = join(dir, "doc.json");
	writeFileSync(path, '{"kept":true}');
	assert.throws(() => writeJsonAtomically(path, { a: 4 }, { replace: false }), {
		code: "EEXIST",
	});
	assert.equal(readFileSync(path, "utf8"), '{"kept":true}');
	assert.deepEqual(readdirSync(dir), ["doc.json"]);
});

test("a write without replacement creates an absent target and leaves no temporary file", (t) => {
	const dir = withDirectory(t);
	const path = join(dir, "doc.json");
	writeJsonAtomically(path, { a: 5 }, { replace: false });
	assert.equal(readFileSync(path, "utf8"), '{\n  "a": 5\n}\n');
	assert.deepEqual(readdirSync(dir), ["doc.json"]);
});

test("a failed write leaves no temporary file", (t) => {
	const dir = withDirectory(t);
	const path = join(dir, "doc.json");
	mkdirSync(path);
	assert.throws(() => writeJsonAtomically(path, { a: 6 }));
	assert.deepEqual(readdirSync(dir), ["doc.json"]);
});
