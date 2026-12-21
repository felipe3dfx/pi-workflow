export const TASK_STATES = [
	"pending",
	"in progress",
	"done",
	"blocked",
] as const;

export type TaskState = (typeof TASK_STATES)[number];

export interface Task {
	id: number;
	text: string;
	state: TaskState;
}

interface TodoWriteInput {
	id?: number;
	text: string;
	state?: TaskState;
}

interface TodoUpdateInput {
	text?: string;
	state?: TaskState;
}

export interface TodoList {
	list(): Task[];
	write(tasks: TodoWriteInput[]): Task[];
	add(text: string, state?: TaskState): Task;
	update(id: number, changes: TodoUpdateInput): Task | undefined;
	clear(): void;
	restore(tasks: Task[], highestId: number): void;
}

export function createTodoList(): TodoList {
	let tasks: Task[] = [];
	let nextId = 1;

	const list = (): Task[] => tasks.map((task) => ({ ...task }));

	return {
		list,
		write(input) {
			const ids = input.flatMap((entry) =>
				entry.id === undefined ? [] : [entry.id],
			);
			const repeated = ids.find((id, index) => ids.indexOf(id) !== index);
			if (repeated !== undefined) {
				throw new Error(
					`task #${repeated} appears more than once in write; the list is unchanged`,
				);
			}
			const listed = new Map(tasks.map((task) => [task.id, task]));
			tasks = input.map((entry) => {
				const kept = entry.id === undefined ? undefined : listed.get(entry.id);
				return {
					id: kept?.id ?? nextId++,
					text: entry.text,
					state: entry.state ?? kept?.state ?? "pending",
				};
			});
			return list();
		},
		add(text, state = "pending") {
			const task: Task = { id: nextId++, text, state };
			tasks.push(task);
			return { ...task };
		},
		update(id, changes) {
			const task = tasks.find((candidate) => candidate.id === id);
			if (!task) return undefined;
			if (changes.text !== undefined) task.text = changes.text;
			if (changes.state !== undefined) task.state = changes.state;
			return { ...task };
		},
		clear() {
			tasks = [];
		},
		restore(restored, highestId) {
			tasks = restored.map((task) => ({ ...task }));
			nextId = tasks.reduce(
				(max, task) => Math.max(max, task.id + 1),
				Math.max(nextId, highestId + 1),
			);
		},
	};
}
