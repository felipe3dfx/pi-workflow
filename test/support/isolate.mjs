import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isMainThread } from "node:worker_threads";

// Node runs preloads in worker threads too; a worker keeps its process's directory.
if (isMainThread) {
	const agentDir = mkdtempSync(join(tmpdir(), "pi-workflow-test-process-"));
	process.env.PI_CODING_AGENT_DIR = agentDir;
	process.on("exit", () => rmSync(agentDir, { recursive: true, force: true }));
}
