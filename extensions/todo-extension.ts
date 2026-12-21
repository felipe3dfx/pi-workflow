import type {
	ExtensionAPI,
	ExtensionContext,
	ToolDefinition,
} from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

import { occupyAboveInput, seated } from "./shell.ts";
import { offerTool } from "./tool-offer.ts";
import {
	renderTodoBox,
	todoCapacity,
	type TaskExecutor,
	type TaskExecutors,
	type TodoBoxState,
	type TodoHitTarget,
	type TodoHitAction,
} from "./todo-header.ts";
import {
	createTodoList,
	TASK_STATES,
	type Task,
	type TaskState,
} from "./todo-list.ts";
import { narrowScreen } from "./visual-language.ts";

const TodoTaskState = Type.Union(
	TASK_STATES.map((state) => Type.Literal(state)),
	{
		description:
			"Task state; blocked means the task needs the parent's attention",
	},
);

const TodoWriteTask = Type.Object({
	id: Type.Optional(
		Type.Number({
			description:
				"The id of a listed task to keep, with its Task state unless state is given; omit it for a new task",
		}),
	),
	text: Type.String({ description: "Task text" }),
	state: Type.Optional(TodoTaskState),
});

const TodoParams = Type.Object({
	action: Type.Union(
		[
			Type.Literal("write"),
			Type.Literal("add"),
			Type.Literal("update"),
			Type.Literal("clear"),
			Type.Literal("list"),
		],
		{
			description:
				"write replaces the whole list: a task passed with the id of a listed task keeps the id, and any other task gets a new, increasing id; ids are never reused; use the ids it returns; add appends one task; update changes one task; clear empties the list; list reads it",
		},
	),
	tasks: Type.Optional(
		Type.Array(TodoWriteTask, {
			description: "The whole list, for action write",
		}),
	),
	text: Type.Optional(
		Type.String({ description: "Task text, for action add or update" }),
	),
	id: Type.Optional(Type.Number({ description: "Task id, for action update" })),
	state: Type.Optional(TodoTaskState),
});

function summarize(tasks: Task[]): string {
	if (tasks.length === 0) return "No session tasks";
	return tasks
		.map((task) => `[${task.state}] #${task.id}: ${task.text}`)
		.join("\n");
}

const TODO_ENTRY = "pi-workflow-todo";

export type TodoClaim = { reason: string } | { task: Task };

type UnsettledLink = TaskExecutor & { working: boolean };

type SessionEntries = ReturnType<
	ExtensionContext["sessionManager"]["getEntries"]
>;

function recordedTasks(entry: SessionEntries[number]): Task[] | undefined {
	if (entry.type === "custom" && entry.customType === TODO_ENTRY) {
		const data = entry.data as { tasks?: Task[] } | undefined;
		return data && Array.isArray(data.tasks) ? data.tasks : undefined;
	}
	if (entry.type !== "message") return undefined;
	const message = entry.message;
	if (
		message.role !== "toolResult" ||
		message.toolName !== "todo" ||
		message.isError
	)
		return undefined;
	const details = message.details as
		| { tasks?: Task[]; recorded?: boolean }
		| undefined;
	// Pi saves a message's tool results after all its calls ran, so this list can
	// be older than an entry another call of the message appended.
	if (details?.recorded) return undefined;
	return details && Array.isArray(details.tasks) ? details.tasks : undefined;
}

function replayTasks(entries: SessionEntries): Task[] {
	let tasks: Task[] = [];
	for (const entry of entries) tasks = recordedTasks(entry) ?? tasks;
	tasks = tasks.filter((task) => TASK_STATES.includes(task.state));
	return tasks.length > 0 && tasks.every((task) => task.state === "done")
		? []
		: tasks;
}

function highestId(entries: SessionEntries): number {
	let highest = 0;
	for (const entry of entries) {
		for (const task of recordedTasks(entry) ?? []) {
			if (typeof task.id === "number") highest = Math.max(highest, task.id);
		}
	}
	return highest;
}

export function registerSessionTodo(
	pi: ExtensionAPI,
	requestRender: () => void,
	executors: () => TaskExecutors,
	options: {
		attachUI?: boolean;
		unsettledLink?: (task: number) => UnsettledLink | undefined;
	} = {},
) {
	const todoList = createTodoList();

	function removalRefusal(action: "write" | "clear", removed: Task[]) {
		const links = removed.flatMap((task) => {
			const child = options.unsettledLink?.(task.id);
			if (!child) return [];
			return [
				`Task #${task.id} is linked to ${child.role} child ${child.id}, ${child.working ? "which is still working" : "whose result is pending"}.`,
			];
		});
		if (links.length === 0) return undefined;
		return {
			content: [
				{
					type: "text" as const,
					text: [
						...links,
						`${action} is refused and the list is unchanged. To keep a linked task, pass its id in write, or wait for its child's result.`,
					].join("\n"),
				},
			],
			details: { status: "refused" },
		};
	}
	const boxState: TodoBoxState = { collapsed: false, showDone: true };
	// The browsing position: `offset` is the first task of the page the user
	// chose, projected onto the page grid whenever density changes, so crossing
	// 60 columns and back restores that page (NS-02). `paging` is the current
	// page at the last paginated density and capacity; navigation moves it and
	// the offset together, before any repaint.
	type Paging = {
		page: number;
		narrow: boolean;
		capacity: number;
		pageCount: number;
	};
	let offset = 0;
	let paging: Paging | null = null;
	function turn(page: number) {
		if (paging === null || page === paging.page) return;
		paging = { ...paging, page };
		offset = (page - 1) * paging.capacity;
	}
	let targets: TodoHitTarget[] = [];
	function act(action: TodoHitAction) {
		targets = [];
		switch (action) {
			case "collapse":
				boxState.collapsed = true;
				break;
			case "expand":
				boxState.collapsed = false;
				break;
			case "filter":
				boxState.showDone = !boxState.showDone;
				offset = 0;
				if (paging !== null) paging = { ...paging, page: 1 };
				break;
			case "previous":
				if (paging !== null) turn(Math.max(1, paging.page - 1));
				break;
			case "next":
				if (paging !== null) turn(Math.min(paging.pageCount, paging.page + 1));
				break;
		}
		requestRender();
	}
	if (options.attachUI !== false) {
		occupyAboveInput(
			"todo",
			(width, theme, rows) => {
				const narrow = narrowScreen();
				const capacity = todoCapacity(rows);
				// A density change projects the saved offset; at the same density the
				// current page stands, and the renderer clamps it to the live count.
				const projected =
					capacity > 0 && (paging === null || paging.narrow !== narrow);
				const page = projected
					? Math.floor(offset / capacity) + 1
					: (paging?.page ?? 1);
				const layout = renderTodoBox(
					theme,
					todoList.list(),
					boxState,
					width,
					executors(),
					rows,
					page,
				);
				// Deferred layouts (collapsed, compact, empty) rewrite nothing.
				if (layout.pageCount !== null) {
					// The saved offset stands while its task is rendered on the page
					// shown; otherwise it moves to that page's first task.
					const start = (layout.page - 1) * capacity;
					if (offset < start || offset >= start + layout.shown) offset = start;
					paging = {
						page: layout.page,
						narrow,
						capacity,
						pageCount: layout.pageCount,
					};
				}
				targets = layout.targets;
				return layout.lines;
			},
			(event) => {
				if (event.type !== "click" || event.button !== "left") return undefined;
				const target = targets.find(
					({ row, start, end }) =>
						event.y === row && event.x >= start && event.x < end,
				);
				if (!target) return undefined;
				act(target.action);
				return { handled: true };
			},
		);
	}

	function record(): void {
		pi.appendEntry(TODO_ENTRY, { tasks: todoList.list() });
	}

	function listDetails() {
		return { tasks: todoList.list(), recorded: true };
	}

	function changed(): void {
		record();
		boxState.collapsed = false;
		targets = [];
		requestRender();
	}

	const tool: ToolDefinition<typeof TodoParams> = {
		name: "todo",
		label: "Todo",
		description:
			"Manage the current session's task list, shown in a box pinned above the input. Actions: write (replace the whole list), add, update, clear, list. Session-scoped only; never creates a file.",
		promptSnippet:
			"Track the session's todo list, shown above the input, with write/add/update/clear/list",
		promptGuidelines: [
			"Keep a todo list for multi-step work, without being asked, and when the user asks for one; single small edits and state checks need no list.",
			"Maintain it: todo write for the plan, passing the id of every existing task; todo update to move one task; set a task in progress when you start it and done only once verified; update the list before ending the turn.",
			"When spawn_child is available, link the delegated task by passing its id as spawn_child's todo; the harness moves its Task state when it consumes the child's result.",
		],
		parameters: TodoParams,
		async execute(_toolCallId, params, _signal, _onUpdate, _ctx) {
			if (!seated("todo", "above-input")) {
				return {
					content: [
						{
							type: "text" as const,
							text: "Todo is disabled. Enable it in /workflow:config.",
						},
					],
					details: { status: "refused" },
				};
			}
			switch (params.action) {
				case "write": {
					if (params.tasks === undefined) {
						throw new Error("tasks is required for write");
					}
					const kept = new Set(params.tasks.map((task) => task.id));
					const refused = removalRefusal(
						"write",
						todoList.list().filter((task) => !kept.has(task.id)),
					);
					if (refused) return refused;
					const tasks = todoList.write(params.tasks);
					changed();
					return {
						content: [{ type: "text", text: summarize(tasks) }],
						details: listDetails(),
					};
				}
				case "add": {
					if (!params.text) {
						throw new Error("text is required for add");
					}
					const task = todoList.add(params.text, params.state);
					changed();
					return {
						content: [
							{
								type: "text",
								text: `Added #${task.id}: ${task.text}\n${summarize(todoList.list())}`,
							},
						],
						details: listDetails(),
					};
				}
				case "update": {
					if (params.id === undefined) {
						throw new Error("id is required for update");
					}
					const task = todoList.update(params.id, {
						text: params.text,
						state: params.state,
					});
					if (!task) {
						throw new Error(`task #${params.id} not found`);
					}
					changed();
					return {
						content: [
							{
								type: "text",
								text: `Updated #${task.id}\n${summarize(todoList.list())}`,
							},
						],
						details: listDetails(),
					};
				}
				case "clear": {
					const refused = removalRefusal("clear", todoList.list());
					if (refused) return refused;
					todoList.clear();
					changed();
					return {
						content: [{ type: "text", text: "Cleared session tasks" }],
						details: listDetails(),
					};
				}
				case "list":
					return {
						content: [{ type: "text", text: summarize(todoList.list()) }],
						details: listDetails(),
					};
			}
		},
	};
	pi.registerTool(tool);

	if (options.attachUI !== false) {
		pi.registerShortcut("alt+shift+t", {
			description: "Collapse or expand the session task box above the input",
			handler: async (_ctx) => {
				act(boxState.collapsed ? "expand" : "collapse");
			},
		});

		pi.registerShortcut("alt+shift+h", {
			description: "Show or hide done session tasks above the input",
			handler: async (_ctx) => {
				act("filter");
			},
		});
		for (const [key, action] of [
			["alt+shift+p", "previous"],
			["alt+shift+n", "next"],
		] as const) {
			pi.registerShortcut(key, {
				description: `${action === "previous" ? "Previous" : "Next"} session task page`,
				handler: async () => act(action),
			});
		}
	}

	async function restoreFromBranch(_event: unknown, ctx: ExtensionContext) {
		todoList.restore(
			replayTasks(ctx.sessionManager.getBranch()),
			highestId(ctx.sessionManager.getEntries()),
		);
		targets = [];
		requestRender();
	}

	pi.on("session_start", restoreFromBranch);
	pi.on("session_tree", restoreFromBranch);

	function find(id: number): Task | undefined {
		return todoList.list().find((task) => task.id === id);
	}

	function claim(id: number): TodoClaim {
		if (!seated("todo", "above-input")) {
			return {
				reason: `Todo is disabled, so task #${id} cannot be linked. Enable it in /workflow:config.`,
			};
		}
		const task = find(id);
		if (!task) return { reason: `Task #${id} does not exist in the Todo.` };
		if (task.state === "done") {
			return {
				reason: `Task #${id} is done. Change its Task state before executing it again.`,
			};
		}
		return { task };
	}

	function has(id: number): boolean {
		return find(id) !== undefined;
	}

	function text(id: number): string | undefined {
		return find(id)?.text;
	}

	function set(id: number, state: TaskState): void {
		if (!todoList.update(id, { state })) return;
		record();
		targets = [];
		requestRender();
	}

	return {
		offer: () => offerTool(pi, tool, seated("todo", "above-input")),
		claim,
		has,
		text,
		set,
	};
}
