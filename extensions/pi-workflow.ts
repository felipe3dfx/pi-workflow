import { join } from "node:path";
import {
	createMcpExtension,
	getAgentDir,
} from "@earendil-works/pi-coding-agent";

import type {
	ExtensionAPI,
	ExtensionCommandContext,
	ExtensionContext,
	ExtensionFactory,
} from "@earendil-works/pi-coding-agent";

import {
	createAskUserChoiceTool,
	createAskUserQuestionTool,
	syncAskUserTools,
} from "./ask-user-panel.ts";
import {
	companionMetadataPath,
	createCompanionWorkflow,
	type CompanionWorkflowOptions,
	loadCompanionsFromPath,
	resolveCompanionStates,
} from "./companion-workflow.ts";
import { guideSelection } from "./configure-guide.ts";
import { createSeating } from "./seating.ts";
import {
	notifyHeader,
	occupyHeader,
	registerShell,
	seated,
	seatedCapabilities,
} from "./shell.ts";
import {
	type CodeGraphAdapters,
	createCodeGraphTool,
	syncCodeGraphTool,
} from "./codegraph-tool.ts";
import { type ChildAudit, createChildAudit } from "./child-audit.ts";
import { createChildLauncher } from "./child-launcher.ts";
import { registerAgentLanguage } from "./agent-language.ts";
import {
	hasActiveMemoryReadTools,
	registerParentMemory,
} from "./parent-memory.ts";
import { registerDelegationMode } from "./delegation-mode.ts";
import { registerChildResultCards } from "./child-result-card.ts";
import type { ChildSessionFactory } from "./child-handle.ts";
import {
	type ResidentChildren,
	createChildQueryTools,
	createChildSessions,
	createContinueChildTool,
	createSpawnChildTool,
	isWorking,
} from "./child-sessions.ts";
import { type Schedule, scheduleTimer } from "./clock.ts";
import { registerChildrenBox } from "./children-box.ts";
import { childrenEvent, createChildrenSignal } from "./children-event.ts";
import { registerHerdrAgent } from "./herdr-agent.ts";
import { insideChildTree } from "./process-tree.ts";
import { registerUserBashTurn } from "./user-bash-turn.ts";
import { createRpcChildSession, pruneChildSessions } from "./rpc-child.ts";
import { createFooterHints, registerChrome } from "./chrome.ts";
import { createChildrenViews } from "./children-view.ts";
import { createModelProfiles, report } from "./model-profiles.ts";
import { createAdvisor } from "./advisor.ts";
import { registerSessionTodo } from "./todo-extension.ts";
import type { TaskExecutor } from "./todo-header.ts";
import { registerCompactTools, syncCompactTools } from "./compact-tools.ts";
import { shellOptions } from "./shell-settings.ts";
import { inspectClaudeBridgeCompanion } from "./web-access.ts";
import { createDelegationMode } from "./workflow-settings.ts";
import {
	advisorTurnsAgo,
	type BackstopDetails,
	backstopNotice,
	CONTEXT_BACKSTOP_TYPE,
	createContextBackstop,
} from "./context-backstop.ts";
import { registerContextBackstopCard } from "./context-backstop-card.ts";
import {
	createExplorationBudget,
	explorationNotice,
} from "./exploration-budget.ts";
import {
	EXPLORATION_BUDGET_TYPE,
	registerExplorationBudgetCard,
} from "./exploration-budget-card.ts";

import {
	type ActionAuthorization,
	installActionAuthorization,
	sessionActionAuthorization,
} from "./action-authorization.ts";
import { type CommonToolSources, commonToolFactories } from "./tool-sources.ts";
import { isHarnessMessage } from "./harness-message.ts";

// /reload replaces this module but not the Pi process, so the children of the old runtime wait here for the new one.
const RESIDENT = Symbol.for("pi-workflow:child-sessions:resident");
const slots = globalThis as Record<
	symbol,
	| {
			children: ResidentChildren;
			audit: Awaited<ReturnType<ChildAudit["detach"]>>;
	  }
	| undefined
>;
// /reload re-imports every extension within seconds; a runtime that has not adopted by then failed to load, and its children must not run unsupervised.
export const adoptionDeadline = 30_000;

const usage =
	"Usage: /workflow:status | /workflow:doctor | /workflow:config | /workflow:models | /workflow:subagents | /workflow:advisor";

function createWorkflow(
	pi: ExtensionAPI,
	getContext: () => ExtensionCommandContext | ExtensionContext | undefined,
	options: CompanionWorkflowOptions,
) {
	return createCompanionWorkflow({
		catalog: options.catalog,
		interaction: {
			exec: (command, args) => pi.exec(command, args ?? []),
			...options.interaction,
			notify: (message, level) => getContext()?.ui.notify(message, level),
		},
		mcp: options.mcp,
		settings: options.settings,
		agentDirectory: options.agentDirectory,
		expectedPackages: options.expectedPackages,
	});
}

export function contextualWorkflowSources(
	options: Parameters<typeof piWorkflowExtension>[1] & {
		authorization: ActionAuthorization;
		sources: CommonToolSources;
	},
) {
	const local = sessionActionAuthorization(options.authorization);
	return {
		bindSession: local.bindSession,
		noExtensions: true,
		additionalExtensionPaths: [...(options.sources.paths ?? [])],
		extensionFactories: [
			...commonToolFactories(options.sources),
			createMcpExtension(),
			((pi) =>
				piWorkflowExtension(pi, {
					...options,
					authorization: local.authorization,
				})) satisfies ExtensionFactory,
		],
	};
}

export default function piWorkflowExtension(
	pi: ExtensionAPI,
	options: Omit<CompanionWorkflowOptions, "agentDirectory"> & {
		agentDirectory?: string;
		authorization?: ActionAuthorization;
		sources?: CommonToolSources;
		codegraph?: CodeGraphAdapters;
		childSessions?: {
			create?: ChildSessionFactory;
			schedule?: Schedule;
			refresh?: Schedule;
		};
	} = {},
) {
	const agentDirectory = options.agentDirectory ?? getAgentDir();
	const messages = new Map<string, unknown>();
	if (options.authorization)
		installActionAuthorization(pi, options.authorization, { messages });
	let currentCtx: ExtensionContext | ExtensionCommandContext | undefined;
	const context = () => currentCtx;
	const catalog = {
		...options.catalog,
		resolveInstalledVersionAsync:
			options.catalog?.resolveInstalledVersionAsync ??
			(options.catalog?.resolveInstalledVersion
				? undefined
				: async (packageName: string) => {
						if (packageName !== "pi-claude-bridge") return undefined;
						const project = currentCtx;
						if (
							!project ||
							typeof project.cwd !== "string" ||
							typeof project.isProjectTrusted !== "function"
						) {
							return { error: "The parent project context is unavailable." };
						}
						return inspectClaudeBridgeCompanion(agentDirectory, {
							cwd: project.cwd,
							trusted: project.isProjectTrusted(),
						});
					}),
	};
	const workflow = createWorkflow(pi, context, {
		...options,
		catalog,
		agentDirectory,
		expectedPackages: expectedPackageNames,
	});
	registerCompactTools(pi);
	registerChildResultCards(pi);
	const modelProfiles = createModelProfiles(agentDirectory);
	const delegationMode = createDelegationMode(agentDirectory);
	const advisor = createAdvisor(agentDirectory);
	const { requestAboveInputRender } = registerShell(pi);
	const todo = registerSessionTodo(
		pi,
		requestAboveInputRender,
		() => {
			const executors = new Map<number, TaskExecutor>();
			for (const child of childSessions.list()) {
				if (
					child.todo !== undefined &&
					isWorking(child.state) &&
					childSessions.latestLinked(child.todo) === child.id
				) {
					executors.set(child.todo, { role: child.role, id: child.id });
				}
			}
			return executors;
		},
		{ unsettledLink: (task) => childSessions.unsettledLink(task) },
	);
	const audit = createChildAudit({
		root: join(agentDirectory, "pi-workflow-audit"),
		parent: () => {
			const session = currentCtx?.sessionManager;
			return session?.getSessionFile() ? session.getSessionId() : undefined;
		},
	});
	const childSessions = createChildSessions({
		authorization: options.authorization,
		sources: options.authorization ? (options.sources ?? {}) : undefined,
		create:
			options.childSessions?.create ??
			createRpcChildSession({
				agentDirectory,
				schedule: options.childSessions?.schedule,
			}),
		schedule: options.childSessions?.schedule,
		send: (message) =>
			pi.sendMessage(message, { deliverAs: "steer", triggerTurn: true }),
		idle: () => currentCtx?.isIdle() ?? false,
		memoryReadToolsActive: () => hasActiveMemoryReadTools(pi.getActiveTools()),
		trace: (entry) => pi.appendEntry("pi-workflow-child-trace", entry),
		report: (message) => {
			if (currentCtx) report(currentCtx, message, "error");
		},
		todo,
		audit,
		usage: (record) => pi.appendUsage(record),
	});
	const childrenSignal = insideChildTree()
		? undefined
		: createChildrenSignal(childSessions.working, (event) =>
				pi.events?.emit(childrenEvent, event),
			);
	if (childrenSignal) childSessions.subscribe(childrenSignal.changed);
	registerHerdrAgent(pi, { agentDirectory });
	registerUserBashTurn(pi);
	pi.on("turn_end", () => childSessions.atBoundary());
	pi.on("agent_settled", () => childSessions.atBoundary());
	const childrenViews = createChildrenViews(childSessions, audit, todo);
	registerChildrenBox(
		pi,
		childSessions,
		requestAboveInputRender,
		options.childSessions?.refresh,
	);
	const footerHints = createFooterHints();
	const askChoice = createAskUserChoiceTool(footerHints);
	const askQuestion = createAskUserQuestionTool(footerHints);
	occupyHeader("child-session", childSessions.working);
	childSessions.subscribe(notifyHeader);
	registerChrome(pi, footerHints);
	pi.registerShortcut("alt+a", {
		description: "Open the subagents view",
		handler: async (ctx) => {
			if (ctx.mode === "tui") await childrenViews.open(ctx);
		},
	});
	const launcher = createChildLauncher({
		contextual: options.authorization !== undefined,
		modelProfiles,
	});

	function companionPackages() {
		return loadCompanionsFromPath(
			options.catalog?.metadataPath ?? companionMetadataPath,
		);
	}

	function expectedPackageNames(): readonly string[] {
		const read = seating.read();
		if (read.status !== "ready") return [];
		return Object.entries(read.selection.expectations)
			.filter(([, on]) => on)
			.map(([name]) => name);
	}

	const childQueries = createChildQueryTools(childSessions);
	for (const tool of [...childQueries, askChoice, askQuestion, advisor.tool]) {
		if (isHarnessMessage(tool)) messages.set(tool.name, tool.parameters);
	}
	const childTools = launcher.childToolsOffer(
		pi,
		[
			createSpawnChildTool(
				launcher,
				childSessions,
				todo,
				() => shellOptions(pi),
				options.authorization !== undefined,
			),
			createContinueChildTool(childSessions, () => shellOptions(pi)),
			...childQueries,
		],
		childSessions,
		workflow.checkSpawnTools,
	);

	const seating = createSeating({
		agentDirectory,
		packages: () => {
			const loaded = companionPackages();
			return {
				packages: loaded.companions.map((companion) => companion.package),
				error: loaded.error,
			};
		},
		offers: [
			() => syncAskUserTools(pi, askChoice, askQuestion),
			todo.offer,
			() => syncCodeGraphTool(pi, options.codegraph),
			() => syncCompactTools(pi, currentCtx),
			childTools.offer,
			() => advisor.offer(pi),
		],
	});
	childSessions.subscribe(childTools.refresh);
	registerDelegationMode(
		pi,
		delegationMode,
		childTools.offered,
		advisor.offered,
		options.authorization !== undefined,
	);
	// The capture must see the Delegation mode section, so it registers after it.
	advisor.capture(pi);
	registerAgentLanguage(pi);
	registerParentMemory(pi);
	const explorationBudget = createExplorationBudget();
	const contextBackstop = createContextBackstop();
	registerExplorationBudgetCard(pi);
	registerContextBackstopCard(pi);
	pi.on("before_agent_start", (event) => {
		if (event.messageType === "user") explorationBudget.start();
	});
	pi.on("tool_result", (event, ctx) => {
		if (!childTools.offered()) return;
		const aborted = ctx.signal?.aborted === true;
		const facts = explorationBudget.result(event, aborted);
		const usage =
			!aborted && delegationMode.current() === "opportunistic"
				? ctx.getContextUsage()
				: undefined;
		const backstopFacts = usage && contextBackstop.reading(usage);
		if (backstopFacts) {
			const details: BackstopDetails = {
				...backstopFacts,
				contextWindow: usage?.contextWindow,
				...(advisor.offered()
					? {
							advisor: {
								turnsAgo: advisorTurnsAgo(ctx.sessionManager.getBranch()),
							},
						}
					: {}),
			};
			pi.sendMessage(
				{
					customType: CONTEXT_BACKSTOP_TYPE,
					content: backstopNotice(details),
					display: true,
					details,
				},
				{ deliverAs: "steer", triggerTurn: true },
			);
		} else if (facts)
			pi.sendMessage(
				{
					customType: EXPLORATION_BUDGET_TYPE,
					content: explorationNotice(facts, delegationMode.current()),
					display: true,
					details: facts,
				},
				{ deliverAs: "steer", triggerTurn: true },
			);
	});

	pi.on("session_start", async (_event, ctx) => {
		currentCtx = ctx;
		await pruneChildSessions(agentDirectory);
		const resident = slots[RESIDENT];
		slots[RESIDENT] = undefined;
		if (resident) {
			audit.adopt(resident.audit);
			childSessions.adopt(resident.children);
		}
		childrenSignal?.start();
		const read = seating.read();
		if (read.status === "refused") report(ctx, read.reason, "error");
		await seating.seat(read.status === "ready" ? read.selection : undefined);
	});
	pi.on("tool_execution_start", async (event, ctx) => {
		currentCtx = ctx;
		explorationBudget.call(event);
	});
	pi.on("session_shutdown", async (event) => {
		currentCtx = undefined;
		childrenSignal?.end();
		childrenViews.close();
		if (event.reason === "reload") {
			const children = await childSessions.detach();
			const resident = { children, audit: await audit.detach() };
			slots[RESIDENT] = resident;
			(options.childSessions?.schedule ?? scheduleTimer)(async () => {
				if (slots[RESIDENT] !== resident) return;
				slots[RESIDENT] = undefined;
				audit.adopt(resident.audit);
				await childSessions.abandon(resident.children);
				await audit.close();
			}, adoptionDeadline);
			return;
		}
		await childSessions.disposeAll();
		await audit.close();
	});

	async function runCatalogCommand(
		mode: "inspect" | "diagnose",
		args: string,
		ctx: ExtensionCommandContext,
	) {
		if (args.trim()) {
			report(ctx, usage, "warning");
			return;
		}
		currentCtx = ctx;
		await workflow[mode]();
	}

	pi.registerTool(createCodeGraphTool(options.codegraph));
	pi.registerTool(askChoice);
	pi.registerTool(askQuestion);

	pi.registerCommand("workflow:status", {
		description: "Summarize companion, MCP, and default settings readiness",
		handler: (args, ctx) => runCatalogCommand("inspect", args, ctx),
	});
	pi.registerCommand("workflow:doctor", {
		description: "Show companion diagnostic detail",
		handler: (args, ctx) => runCatalogCommand("diagnose", args, ctx),
	});
	pi.registerCommand("workflow:config", {
		description:
			"Configure companions, harness capabilities, and Delegation mode",
		handler: async (args, ctx) => {
			if (args.trim()) {
				report(ctx, usage, "warning");
				return;
			}
			currentCtx = ctx;
			if (!ctx.hasUI || ctx.mode !== "tui") {
				report(ctx, "Configure needs the TUI.", "warning");
				return;
			}
			const read = seating.read();
			if (read.status === "refused") {
				report(ctx, read.reason, "error");
				return;
			}
			const loaded = companionPackages();
			const states = await resolveCompanionStates(
				loaded.companions,
				agentDirectory,
				catalog,
			);
			const mode = delegationMode.current();
			const guided = await guideSelection(
				ctx,
				read.selection,
				loaded.companions,
				states,
				mode,
				seatedCapabilities(),
			);
			if (!guided) return;
			const { selection: chosen, delegationMode: chosenMode } = guided;
			seating.save(chosen);
			if (chosenMode !== mode) delegationMode.set(chosenMode);
			await seating.seat(chosen);
			const expected = Object.entries(chosen.expectations)
				.filter(([, on]) => on)
				.map(([name]) => name);
			await workflow.setup(expected);
		},
	});
	pi.registerCommand("workflow:subagents", {
		description: "Open the subagents view of this session",
		handler: async (args, ctx) => {
			if (args.trim()) {
				report(ctx, usage, "warning");
				return;
			}
			if (!seated("child-session", "overlay")) {
				report(
					ctx,
					"Child session is disabled. Enable it in /workflow:config.",
					"warning",
				);
				return;
			}
			if (ctx.mode !== "tui") {
				report(ctx, "The children view needs the TUI.", "warning");
				return;
			}
			await childrenViews.open(ctx);
		},
	});
	pi.registerCommand("workflow:models", {
		description: "Edit the global model profiles in the TUI",
		handler: async (args, ctx) => {
			if (args.trim()) {
				report(ctx, usage, "warning");
				return;
			}
			await modelProfiles.edit(ctx);
		},
	});
	pi.registerCommand("workflow:advisor", {
		description: "Choose the advisor model and thinking level in the TUI",
		handler: async (args, ctx) => {
			if (args.trim()) {
				report(ctx, usage, "warning");
				return;
			}
			if (await advisor.choose(ctx)) advisor.offer(pi);
		},
	});
}
