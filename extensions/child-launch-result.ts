import type { createChildSessions } from "./child-sessions.ts";
import {
	childOutcome,
	projectPendingAuthorizations,
	pendingFindingLines,
} from "./child-projection.ts";
import { seated } from "./shell.ts";

type Outcome = {
	warning: string;
	reason: string;
	warnings?: string[];
};

export const noStandInLine =
	"Do not stand in for the child with another agent process, such as Pi or another model CLI started from the shell. Tell the operator that no child ran and why; any work you then do yourself is yours, not a child's or an independent agent's.";

export function withNote(outcome: string, note: string | undefined) {
	return note ? `${outcome}\n\n${note}` : outcome;
}

export function textToolResult(
	lines: string[],
	details: Record<string, unknown>,
) {
	return {
		content: [{ type: "text" as const, text: lines.join("\n") }],
		details,
	};
}

export function unseatedChild(...extra: string[]) {
	if (seated("child-session", "overlay")) return undefined;
	return textToolResult(
		["Child session is disabled. Enable it in /workflow:config.", ...extra],
		{ status: "refused" },
	);
}

export function notLaunched(status: string, outcome: Outcome) {
	return textToolResult(
		[
			...(outcome.warnings ?? []),
			outcome.warning,
			`Reason: ${outcome.reason}`,
			noStandInLine,
		],
		{
			status,
			reason: outcome.reason,
		},
	);
}

export function launched(
	started: Awaited<ReturnType<ReturnType<typeof createChildSessions>["start"]>>,
	warnings: string[],
	selection?: {
		role: string;
		memoryReadToolsActive: boolean;
	},
	note?: string,
) {
	if (started.status === "pending" && "pendingAuthorizations" in started) {
		const pendingAuthorizations = projectPendingAuthorizations(
			started.pendingAuthorizations,
		);
		return textToolResult(
			[
				...warnings,
				started.warning,
				JSON.stringify(pendingAuthorizations),
				...pendingFindingLines(
					started.result,
					selection?.memoryReadToolsActive ?? false,
				),
			],
			{ ...started, pendingAuthorizations, warnings },
		);
	}
	if (started.status === "refused") {
		return notLaunched(started.status, { ...started, warnings });
	}
	const selected = selection ? { role: selection.role } : {};
	const selectionLine = selection
		? `Launched as ${selection.role}.`
		: undefined;
	if (started.status === "completed") {
		const outcome = selection
			? childOutcome(
					{
						role: selection.role,
						state: "completed",
						text: started.text,
						result: started.result,
						checkpoints: started.checkpoints,
					},
					selection.memoryReadToolsActive,
				)
			: started.text;
		return textToolResult([...warnings, withNote(outcome, note)], {
			status: "completed",
			...(selection
				? { verdict: started.result?.verdict, result: started.result }
				: {}),
			...(started.checkpoints.length > 0
				? { checkpoints: started.checkpoints }
				: {}),
			...selected,
		});
	}
	return textToolResult(
		[
			...warnings,
			`Child ${started.id} is queued in the background. Its result arrives later as a message. End your turn and do not poll; the result wakes you.`,
			...(selectionLine ? [selectionLine] : []),
			...(note ? [note] : []),
		],
		{ status: started.status, id: started.id, ...selected },
	);
}
