import test from "node:test";
import assert from "node:assert/strict";

import { eventually } from "./support/eventually.mjs";
import { piSkip as skip } from "./support/installed-pi.mjs";
import {
	background,
	fixture,
	registry,
	repository,
} from "./support/rpc-child-pi.mjs";

const marker = "PI_WORKFLOW_CODEMODE_LISTING ";
const listing = `console.log(${JSON.stringify(marker)} + JSON.stringify({ tools: Object.keys(tools).sort(), models: typeof models }));`;

function listingResult(requests) {
	const messages = requests.at(-1).messages;
	const call = messages
		.flatMap((message) => message.tool_calls ?? [])
		.find((call) => JSON.parse(call.function.arguments).code === listing);
	assert.ok(call, "the listing codemode call was recorded");
	const result = messages.find(
		(message) => message.role === "tool" && message.tool_call_id === call.id,
	);
	assert.ok(result, `the tool result of ${call.id} was recorded`);
	const line = result.content
		.split("\n")
		.find((entry) => entry.startsWith(marker));
	assert.ok(line, `the tool result of ${call.id} carries the listing line`);
	return JSON.parse(line.slice(marker.length));
}

test("a real Pi child's codemode exposes no models API and only the child's allowlisted tools", {
	skip,
	timeout: 60_000,
}, async (t) => {
	// A script sees the tools registered when it starts, and only an api() lookup naming a connecting
	// MCP server waits for it, so one script waits and the next lists.
	const scene = await fixture(
		t,
		[
			{
				tool: "codemode",
				args: {
					code: 'await api("mcp__global");',
				},
			},
			{ tool: "codemode", args: { code: listing } },
			"DONE",
		],
		{ delayMs: 1000 },
	);
	const repo = await repository(scene.dir, "repo", {});
	const core = registry(scene);
	const started = await background(core, repo, scene, "worker", [
		"read",
		"grep",
		"find",
		"ls",
		"codemode",
	]);
	assert.equal(started.status, "queued", started.reason);
	await eventually(
		() => core.get(started.id),
		(child) => child?.state === "completed",
	);
	const exposed = listingResult(scene.endpoint.requests);
	assert.equal(exposed.models, "undefined");
	assert.deepEqual(
		new Set(exposed.tools),
		new Set([
			"ask_parent",
			"find",
			"grep",
			"list_mcp_resource_templates",
			"list_mcp_resources",
			"ls",
			"mcp__global__echo",
			"read",
			"read_mcp_resource",
			"report_result",
		]),
	);
	t.diagnostic(`codemode tools: ${exposed.tools.join(", ")}`);
});
