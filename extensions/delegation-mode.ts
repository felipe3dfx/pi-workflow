import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

import { seated } from "./shell.ts";
import type { DelegationMode } from "./workflow-settings.ts";

function orchestratorInstruction(
	contextual: boolean,
	advisorOffered: boolean,
): string {
	const keep = [
		"conversing with the operator",
		"launching, steering, and answering children with the child tools",
		"reading their results",
		...(seated("todo", "above-input") ? ["planning with the todo tool"] : []),
		...(seated("operator-questions", "overlay")
			? [
					"asking the operator questions with ask_user_choice or ask_user_question",
				]
			: []),
		...(advisorOffered ? ["consulting the advisor with the advisor tool"] : []),
	];
	return [
		"# Delegation mode: orchestrator",
		"",
		"Delegate all work to child sessions, reading included: do not read, search, edit, write, or run commands for the work yourself.",
		`Keep to ${keep.slice(0, -1).join(", ")}, and ${keep.at(-1)}.`,
		...(contextual
			? [
					"The task and applicable instructions determine authority in every session. Common tools grant no permission. Preserve mandatory procedure discovery, signing, scope, others' work and applicable confirmations; retain unresolved actions rather than executing them.",
				]
			: [
					"These stay with you: the mutating and publishing git and gh operations, such as a commit, a push, or opening a pull request, and the git reads they need, except the signed checkpoint commits of a worker you grant checkpoint in an isolated worktree you created, which you verify before you integrate them; reading AGENTS.md, GLOSSARY.md, and docs/agents/*.md; and the project memory calls that the project memory section asks for.",
				]),
		"When a launch is refused, such as by the Launch limit, follow the refusal and tell the operator why. Do not retry silently or do the work yourself unannounced.",
	].join("\n");
}

export function registerDelegationMode(
	pi: ExtensionAPI,
	mode: Pick<DelegationMode, "current">,
	childToolsOffered: () => boolean,
	advisorOffered: () => boolean,
	contextual = false,
) {
	pi.on("context_with_system", (event) => {
		const [system, ...rest] = event.messages;
		if (
			system?.role !== "system" ||
			mode.current() !== "orchestrator" ||
			!childToolsOffered()
		) {
			return;
		}
		return {
			messages: [
				{
					...system,
					sections: {
						...system.sections,
						"pi-workflow-delegation-mode": orchestratorInstruction(
							contextual,
							advisorOffered(),
						),
					},
				},
				...rest,
			],
		};
	});
}
