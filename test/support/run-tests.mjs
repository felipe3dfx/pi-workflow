import { spawnSync } from "node:child_process";

const args = process.argv.slice(2);
// Bare `node --test` would also run test/support and the fixtures.
const files = args.some((arg) => /\.test\.mjs$/.test(arg))
	? []
	: ["test/*.test.mjs"];
const { status } = spawnSync(
	process.execPath,
	[
		"--import",
		new URL("./isolate.mjs", import.meta.url).href,
		"--test",
		...args,
		...files,
	],
	{ stdio: "inherit" },
);
process.exitCode = status ?? 1;
