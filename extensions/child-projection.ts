import { type Static, Type } from "typebox";

import type { Checkpoint } from "./child-checkpoint.ts";
import type { AuthorizationDecision } from "./action-authorization.ts";
import type { ChildRecord } from "./child-sessions.ts";
import { formatDuration } from "./visual-language.ts";
import { durableFindingInstruction } from "./parent-memory.ts";

export function childName(child: { role: string; id: string }) {
	return `${child.role} ${child.id.slice(0, 4)}`;
}

export function childElapsed(
	child: { createdAt: number; startedAt?: number; endedAt?: number },
	now: number,
) {
	return formatDuration(
		(child.endedAt ?? now) - (child.startedAt ?? child.createdAt),
	);
}

function childTaskLine(task: string) {
	return task.trim().split("\n")[0] ?? "";
}

function childModel(model: string) {
	const slash = model.indexOf("/");
	return slash === -1 ? model : model.slice(slash + 1);
}

export function childModelLine(child: { model: string; thinking?: string }) {
	return child.thinking
		? `${childModel(child.model)} (${child.thinking})`
		: childModel(child.model);
}

export function childStep(child: { step?: string; task: string }) {
	return child.step ?? childTaskLine(child.task);
}

const list = (description: string) =>
	Type.Array(Type.String(), { description });

const durableFindings = Type.Optional(
	list("Each durable project fact worth remembering, with its evidence."),
);

const reason = Type.Optional(
	Type.String({
		description:
			"One line on why the task reached this Verdict. Required unless the Verdict is done or pass.",
	}),
);

export const resultParameters = {
	worker: Type.Object(
		{
			verdict: Type.Union([
				Type.Literal("done"),
				Type.Literal("partial"),
				Type.Literal("blocked"),
			]),
			reason,
			files_changed: list("Each changed path with its change."),
			validation: list("Each exact command with its observed result."),
			left_undone: list("What remains; empty when nothing does."),
			durable_findings: durableFindings,
		},
		{ additionalProperties: false },
	),
	verify: Type.Object(
		{
			verdict: Type.Union([
				Type.Literal("pass"),
				Type.Literal("fail"),
				Type.Literal("blocked"),
			]),
			reason,
			findings: list("Each finding with its evidence."),
			unverified: list("What remained unverified."),
			durable_findings: durableFindings,
		},
		{ additionalProperties: false },
	),
};

export type ChildResult =
	| Static<typeof resultParameters.worker>
	| Static<typeof resultParameters.verify>;

export function reportsResult(
	role: string,
): role is keyof typeof resultParameters {
	return Object.hasOwn(resultParameters, role);
}

export function verdictSucceeded(verdict: string | undefined) {
	return verdict === "done" || verdict === "pass";
}

export function verdictNeedsNoReason(verdict: string | undefined) {
	return verdict === undefined || verdictSucceeded(verdict);
}

export function needsNoReason(
	state: string | undefined,
	verdict: string | undefined,
) {
	return state === "completed" && verdictNeedsNoReason(verdict);
}

function listFieldLines(field: string, items: string[]) {
	return [
		`${field}:`,
		...(items.length > 0 ? items : ["none"]).map((item) => `- ${item}`),
	];
}

export function resultFieldLines({
	verdict: _verdict,
	reason,
	...fields
}: ChildResult) {
	return [
		...(reason ? [`Reason: ${reason}`] : []),
		...Object.entries(fields).flatMap(([field, items]) =>
			listFieldLines(field, items),
		),
	];
}

function canRequestFindingDecisions(
	result: ChildResult | undefined,
	memoryReadToolsActive: boolean,
): result is ChildResult & { durable_findings: string[] } {
	return !!(memoryReadToolsActive && result?.durable_findings?.length);
}

export function pendingFindingLines(
	result: ChildResult | undefined,
	memoryReadToolsActive: boolean,
) {
	return canRequestFindingDecisions(result, memoryReadToolsActive)
		? [
				`${listFieldLines("durable_findings", result.durable_findings).join("\n")}\n\n${durableFindingInstruction}`,
			]
		: [];
}

function resultLines(result: ChildResult, memoryReadToolsActive: boolean) {
	return [
		`Verdict: ${result.verdict}.`,
		...resultFieldLines(result),
		...(canRequestFindingDecisions(result, memoryReadToolsActive)
			? ["", durableFindingInstruction]
			: []),
	].join("\n");
}

export function lastReportedResult(
	result: ChildResult,
	memoryReadToolsActive = false,
) {
	return `Last reported result:\n${resultLines(result, memoryReadToolsActive)}`;
}

export type PendingAuthorization = Extract<
	AuthorizationDecision,
	{ kind: "allow" | "deny" | "held" }
>;

export function projectPendingAuthorizations(
	decisions: readonly PendingAuthorization[],
) {
	return decisions.map((decision) => ({
		call: decision.call,
		action: decision.proposal?.action,
		reason: decision.reason,
	}));
}

// The parent is never told about the operator's Steers, and these fields do not name the sender.
export function publicRecord({
	steering: _steering,
	undelivered: _undelivered,
	...record
}: ChildRecord) {
	return record.pendingAuthorizations
		? {
				...record,
				pendingAuthorizations: projectPendingAuthorizations(
					record.pendingAuthorizations,
				),
			}
		: record;
}

export function childOutcome(
	child: {
		id?: string;
		state: string;
		role: string;
		text?: string;
		result?: ChildResult;
		checkpoints?: readonly Checkpoint[];
		pendingAuthorizations?: readonly PendingAuthorization[];
		unapplied?: readonly string[];
	},
	memoryReadToolsActive = false,
) {
	const pending = child.pendingAuthorizations?.length
		? `\n\nAuthorization remains pending; consult the parent/user and re-propose with current facts. No held action was authorized.\n${JSON.stringify(projectPendingAuthorizations(child.pendingAuthorizations))}`
		: "";
	const unapplied = child.unapplied?.length
		? `\n\n${unappliedSteers("The child", child.unapplied)}`
		: "";
	return `${childStateOutcome(child, memoryReadToolsActive)}${checkpointLines(child.checkpoints)}${pending}${unapplied}`;
}

export function unappliedSteers(child: string, steers: readonly string[]) {
	return `${child} ended without receiving these Steers, so they were not applied:\n${steers.map((text) => `- ${text}`).join("\n")}`;
}

export function checkpointLines(
	checkpoints: readonly Checkpoint[] | undefined,
) {
	if (!checkpoints?.length) return "";
	const recorded = checkpoints.map(
		({ sha, parent, base, branch }) =>
			`- ${sha} on ${branch} (parent ${parent}, base ${base})`,
	);
	return `\n\nHarness-recorded checkpoints:\n${recorded.join("\n")}`;
}

function childStateOutcome(
	child: {
		id?: string;
		state: string;
		role: string;
		text?: string;
		result?: ChildResult;
	},
	memoryReadToolsActive: boolean,
) {
	const name = child.id ? `Child ${child.id}` : "Child";
	if (child.state === "completed") {
		const verdict = !reportsResult(child.role)
			? ""
			: child.result
				? ` ${resultLines(child.result, memoryReadToolsActive)}`
				: " Verdict: absent.";
		return `${name} completed.${verdict}\n\n${child.text ?? ""}`;
	}
	if (child.state === "cancelled") return `${name} cancelled.`;
	const last =
		child.state === "timed out" && child.result
			? `\n\n${lastReportedResult(child.result, memoryReadToolsActive)}`
			: "";
	return `${name} ${child.state}: ${child.text ?? ""}${last}`;
}

export function projectChild(
	record: {
		id: string;
		state: string;
		role: string;
		model: string;
		thinking: string;
		task: string;
		text?: string;
		createdAt: number;
		startedAt?: number;
		endedAt?: number;
	},
	now = Date.now(),
) {
	return {
		id: record.id,
		state: record.state,
		role: record.role,
		model: record.model,
		thinking: record.thinking,
		task: childTaskLine(record.task),
		elapsedMs: (record.endedAt ?? now) - (record.startedAt ?? record.createdAt),
		text: record.text,
		name: childName(record),
		elapsed: childElapsed(record, now),
	};
}
