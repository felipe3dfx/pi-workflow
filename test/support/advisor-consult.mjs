import {
	fauxAssistantMessage,
	fauxText,
	fauxToolCall,
} from "@earendil-works/pi-ai";

import { createDelegationMode } from "../../extensions/workflow-settings.ts";
import { writeAdvisorModel } from "./advisor-model.mjs";
import { withAgentDirectory } from "./agent-directory.mjs";
import { within } from "./deadline.mjs";
import { modelEndpoint } from "./model-endpoint.mjs";
import { realParent, seat } from "./workflow-parent.mjs";

export const echoModel = { model: "fake/echo", thinking: "off" };

export const plan = "I plan to rewrite the parser before touching the lexer.";
export const consultCall = (...before) =>
	fauxAssistantMessage(
		[fauxText(plan), ...before, fauxToolCall("advisor", {}, { id: "consult" })],
		{ stopReason: "toolUse" },
	);

const fixtureTool = {
	name: "fixture",
	label: "Fixture",
	description: "Return a fixture.",
	parameters: {
		type: "object",
		properties: { topic: { type: "string" } },
	},
	async execute(_id, params) {
		if (params.topic === "before")
			return {
				content: [{ type: "text", text: "BEFORE-THE-ADVISOR" }],
				details: {},
			};
		return {
			content: [
				{ type: "text", text: `long-start ${"x".repeat(3_000)} long-end` },
				{ type: "image", data: "aW1hZ2UtYnl0ZXM=", mimeType: "image/png" },
			],
			details: {},
		};
	},
};

export async function consult(
	t,
	{
		answer = "Keep the plan.",
		model = echoModel,
		call = consultCall(),
		before = [],
		after = [],
		mode,
		prepare,
	} = {},
) {
	t.after(() => seat());
	seat();
	const dir = withAgentDirectory(t);
	const log = [];
	const endpoint = await modelEndpoint(
		dir,
		typeof answer === "function"
			? (body) => {
					log.push("request");
					return answer(body, dir);
				}
			: () => {
					log.push("request");
					return answer;
				},
	);
	t.after(endpoint.close);
	if (model) writeAdvisorModel(dir, model);
	if (mode) createDelegationMode(dir).set(mode);
	const parent = await realParent(
		t,
		dir,
		[
			...before,
			typeof call === "function" ? () => call(dir) : call,
			...after,
			fauxAssistantMessage("Done."),
		],
		{
			models: true,
			settings: { compaction: { keepRecentTokens: 1 } },
			extensionFactories: [(pi) => pi.registerTool(fixtureTool)],
		},
	);
	const updates = [];
	parent.session.subscribe((event) => {
		if (
			event.type === "tool_execution_update" &&
			event.toolName === "advisor"
		) {
			log.push("update");
			updates.push(event.partialResult);
		}
	});
	if (prepare) await prepare(parent, dir);
	await within(
		parent.session.prompt("Review my plan with the advisor"),
		"the consultation finishing",
	);
	const result = parent.session.messages.find(
		(message) =>
			message.role === "toolResult" && message.toolName === "advisor",
	);
	return { dir, parent, endpoint, result, updates, log };
}
