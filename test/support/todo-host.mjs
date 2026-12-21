import { capabilities } from "../../extensions/configure.ts";
import { replaceSelection } from "../../extensions/shell.ts";

export function seatTodo() {
	replaceSelection({
		schemaVersion: 1,
		capabilities: Object.fromEntries(
			capabilities.map((capability) => [capability, capability === "todo"]),
		),
		expectations: {},
	});
}

export function fakePi() {
	const tools = new Map();
	const shortcuts = new Map();
	const handlers = new Map();
	return {
		pi: {
			registerTool(definition) {
				tools.set(definition.name, definition);
			},
			registerShortcut(key, definition) {
				shortcuts.set(key, definition);
			},
			on(event, handler) {
				const list = handlers.get(event) ?? [];
				list.push(handler);
				handlers.set(event, list);
			},
		},
		tools,
		shortcuts,
		handlers,
	};
}

export function fakeCtx({ mode = "tui", branch = [], entries } = {}) {
	let currentBranch = branch;
	const getBranch = () => currentBranch;
	return {
		ctx: {
			mode,
			sessionManager: { getBranch, getEntries: () => entries ?? currentBranch },
		},
		setBranch: (next) => {
			currentBranch = next;
		},
	};
}

export function todoResultEntry(tasks, { isError = false } = {}) {
	return {
		type: "message",
		message: {
			role: "toolResult",
			toolName: "todo",
			isError,
			details: { tasks },
		},
	};
}

export async function execute(tools, action, params, ctx) {
	const tool = tools.get("todo");
	return tool.execute(
		"call-1",
		{ action, ...params },
		undefined,
		undefined,
		ctx ?? fakeCtx().ctx,
	);
}

export async function fireEvent(handlers, event, ctx) {
	for (const handler of handlers.get(event) ?? []) {
		await handler({}, ctx);
	}
}
