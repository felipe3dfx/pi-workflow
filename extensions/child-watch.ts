import type { AgentSessionEvent } from "@earendil-works/pi-coding-agent";

import type { Schedule } from "./clock.ts";

const stallMs = 4 * 60_000;
const toolStallMs = 30 * 60_000;

export function createWatch(
	schedule: Schedule,
	onStall: (reason: string) => void,
) {
	const tools = new Map<string, string>();
	let cancel: (() => void) | undefined;
	function arm() {
		cancel?.();
		const tool: string | undefined = tools.values().next().value;
		const ms = tool === undefined ? stallMs : toolStallMs;
		const reason =
			tool === undefined
				? `no activity for ${ms / 60_000} minutes.`
				: `the tool ${tool} ran for ${ms / 60_000} minutes without finishing.`;
		cancel = schedule(() => {
			cancel = undefined;
			onStall(reason);
		}, ms);
	}
	return {
		start: arm,
		event(event: AgentSessionEvent) {
			if (event.type === "tool_execution_start") {
				tools.set(event.toolCallId, event.toolName);
			} else if (event.type === "tool_execution_end") {
				tools.delete(event.toolCallId);
			}
			if (cancel) arm();
		},
		stop() {
			cancel?.();
			cancel = undefined;
		},
	};
}
