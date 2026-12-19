import {
	DefaultPackageManager,
	SettingsManager,
} from "@earendil-works/pi-coding-agent";
import process from "node:process";
import assert from "node:assert/strict";
import { homedir } from "node:os";
import { join } from "node:path";

export const workerTools = [
	"read",
	"bash",
	"edit",
	"write",
	"grep",
	"find",
	"ls",
	"codemode",
];
export const spawnedTools = [...workerTools, "ask_parent", "report_result"];

export function installedPackagePath(agentDir, source, scope = "user") {
	return new DefaultPackageManager({
		cwd: process.cwd(),
		agentDir,
		settingsManager: SettingsManager.create(process.cwd(), agentDir, {
			projectTrusted: false,
		}),
	}).getInstalledPath(source, scope);
}

export const operatorAgentDir = join(homedir(), ".pi", "agent");

export const companionsSkip =
	process.env.PI_WORKFLOW_INSTALLED_COMPANIONS !== "1" &&
	`Set PI_WORKFLOW_INSTALLED_COMPANIONS=1 to check the companions installed in ${operatorAgentDir}.`;

export function installedCompanion(t, name) {
	if (companionsSkip) {
		t.skip(companionsSkip);
		return undefined;
	}
	const installed = installedPackagePath(operatorAgentDir, `npm:${name}`);
	assert.ok(installed, `${name} is not installed in ${operatorAgentDir}`);
	return installed;
}
