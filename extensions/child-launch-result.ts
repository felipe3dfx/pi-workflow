import type { createChildSessions } from "./child-sessions.ts";
import {
	type childOutcome,
	projectPendingAuthorizations,
	resultLines,
} from "./child-projection.ts";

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

export function report(lines: string[], details: Record<string, unknown>) {
	return {
		content: [{ type: "text" as const, text: lines.join("\n") }],
		details,
	};
}

export function notLaunched(status: string, outcome: Outcome) {
	return report(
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
		outcome: typeof childOutcome;
		memoryReadToolsActive?: () => boolean;
	},
	note?: string,
) {
	if (started.status === "pending" && "pendingAuthorizations" in started) {
		const pendingAuthorizations = projectPendingAuthorizations(
			started.pendingAuthorizations,
		);
		return report(
			[
				...warnings,
				started.warning,
				JSON.stringify(pendingAuthorizations),
				...(started.result?.durable_findings?.length &&
				selection?.memoryReadToolsActive?.()
					? [resultLines(started.result, true)]
					: []),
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
			? selection.outcome({
					...selection,
					state: "completed",
					text: started.text,
					result: started.result,
					checkpoints: started.checkpoints,
				})
			: started.text;
		return report([...warnings, withNote(outcome, note)], {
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
	return report(
		[
			...warnings,
			`Child ${started.id} is queued in the background. Its result arrives later as a message. End your turn and do not poll; the result wakes you.`,
			...(selectionLine ? [selectionLine] : []),
			...(note ? [note] : []),
		],
		{ status: started.status, id: started.id, ...selected },
	);
}
