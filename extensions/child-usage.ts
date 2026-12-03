import type { Usage } from "@earendil-works/pi-ai";
import type {
	AgentSessionEvent,
	UsageRecord,
} from "@earendil-works/pi-coding-agent";

type Sink = (record: UsageRecord) => void;

const optional = ["cacheWrite1h", "reasoning", "imageOutput"] as const;

function sum(a: Usage, b: Usage): Usage {
	const total: Usage = {
		input: a.input + b.input,
		output: a.output + b.output,
		cacheRead: a.cacheRead + b.cacheRead,
		cacheWrite: a.cacheWrite + b.cacheWrite,
		totalTokens: a.totalTokens + b.totalTokens,
		cost: {
			input: a.cost.input + b.cost.input,
			output: a.cost.output + b.cost.output,
			cacheRead: a.cost.cacheRead + b.cost.cacheRead,
			cacheWrite: a.cost.cacheWrite + b.cost.cacheWrite,
			total: a.cost.total + b.cost.total,
			...(a.cost.totalFromProvider && b.cost.totalFromProvider
				? { totalFromProvider: true }
				: {}),
		},
	};
	for (const field of optional) {
		if (a[field] !== undefined || b[field] !== undefined)
			total[field] = (a[field] ?? 0) + (b[field] ?? 0);
	}
	return total;
}

export function createChildUsage(role: string, model: string) {
	const slash = model.indexOf("/");
	const runModel = {
		provider: model.slice(0, slash),
		model: model.slice(slash + 1),
	};
	const totals = new Map<string, UsageRecord>();
	let settled = false;
	function add(provider: string, model: string, usage: Usage | undefined) {
		if (!usage || settled) return;
		const key = JSON.stringify([provider, model]);
		const total = totals.get(key);
		totals.set(key, {
			kind: "subagent",
			provider,
			model,
			usage: total ? sum(total.usage, usage) : usage,
			note: role,
		});
	}
	return {
		event(event: AgentSessionEvent) {
			if (event.type === "message_end" && event.message.role === "assistant") {
				const { message } = event;
				add(
					message.provider,
					message.responseModel ?? message.model,
					message.usage,
				);
			} else if (
				event.type === "compaction_end" &&
				!event.aborted &&
				event.result?.usage
			) {
				add(runModel.provider, runModel.model, event.result.usage);
			}
		},
		settle(to: Sink) {
			if (settled) return;
			settled = true;
			for (const record of totals.values()) to(record);
		},
	};
}
