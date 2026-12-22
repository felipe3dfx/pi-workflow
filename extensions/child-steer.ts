import type { ToolDefinition } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

import type { ChildHandle } from "./child-handle.ts";
import { textToolResult, unseatedChild } from "./child-launch-result.ts";
import type {
	Answerer,
	ChildRecord,
	createChildSessions,
} from "./child-sessions.ts";
import { errorMessage } from "./error-message.ts";

function parentAlternative({ state, question }: ChildRecord) {
	switch (state) {
		case "queued":
			return "To change its task, cancel it with cancel_child and launch it again.";
		case "waiting":
			return `Answer its question ${question} with reply_child.`;
		case "completed":
			return "Continue it with continue_child.";
		default:
			return "Launch a new child.";
	}
}

function notRunning(record: ChildRecord, by: Answerer) {
	const refusal = `Child ${record.id} is ${record.state}; only a running child can be steered.`;
	return by === "parent" ? `${refusal} ${parentAlternative(record)}` : refusal;
}

export type Steer = { text: string; by: Answerer; accepted: boolean };

type SteeredChild = {
	record: ChildRecord;
	handle: ChildHandle;
	steers: Steer[];
};

export async function steerChild(
	{ record, handle, steers }: SteeredChild,
	text: string,
	by: Answerer,
) {
	if (record.state !== "running") throw new Error(notRunning(record, by));
	if (!text.trim()) throw new Error("A Steer cannot be empty.");
	if (text.trim().startsWith("/")) {
		throw new Error("A Steer cannot begin with /.");
	}
	const steer: Steer = { text, by, accepted: false };
	steers.push(steer);
	let failure: string | undefined;
	try {
		await handle.steer(text);
		steer.accepted = true;
	} catch (error) {
		steers.splice(steers.indexOf(steer), 1);
		if (by === "operator") throw error;
		failure = errorMessage(error);
	}
	if (by === "operator") return;
	const reason =
		record.endedAt === undefined ? failure : notRunning(record, by);
	if (reason !== undefined)
		throw new Error(`The Steer was not delivered. ${reason}`);
}

// Pi queues Steers in the order sent, but its input handlers may rewrite their text, so accepted Steers match by position.
// An operator's Steer in flight may not have reached the queue; matching one identical to a parent's could hide the parent's.
export function endSteering({ record, handle, steers }: SteeredChild) {
	record.steering = undefined;
	const queued = handle.clearQueue();
	if (queued.length > 0) record.undelivered = [...queued];
	const fromParent = steers
		.filter(({ by }) => by === "parent")
		.map(({ text }) => text);
	return steers
		.toReversed()
		.filter(({ text, by, accepted }) => {
			const at = accepted
				? queued.length - 1
				: by === "parent" || !fromParent.includes(text)
					? queued.lastIndexOf(text)
					: -1;
			if (at >= 0) queued.splice(at, 1);
			return at >= 0 && by === "parent";
		})
		.map(({ text }) => text)
		.reverse();
}

const steerChildParameters = Type.Object({
	id: Type.String({ description: "The id of a running child." }),
	message: Type.String({
		description: "The new facts or the changed task, in English.",
	}),
});

export function createSteerChildTool(
	sessions: Pick<ReturnType<typeof createChildSessions>, "steer">,
): ToolDefinition<typeof steerChildParameters, Record<string, unknown>> {
	return {
		name: "steer_child",
		label: "Steer Child",
		description:
			"Queue an instruction for a running child session without cancelling it. The child receives it after its current turn's tool calls and keeps working. The result confirms that the Steer was queued, not that the child received it; if the child ends without receiving it, the child's result says so.",
		promptGuidelines: [
			"Use steer_child only to give a running child new facts or a changed task, never to ask for progress. Answer a waiting child with reply_child.",
			"A steer_child message does not change the child's surfaces, tools, checkpoint grant, or contract: for work outside its declared surfaces, launch another child.",
		],
		parameters: steerChildParameters,
		async execute(_toolCallId, params) {
			const unseated = unseatedChild();
			if (unseated) return unseated;
			await sessions.steer(params.id, params.message, "parent");
			return textToolResult(
				[
					`Steer queued for child ${params.id}. The child receives it after its current turn's tool calls.`,
				],
				{ id: params.id },
			);
		},
	};
}
