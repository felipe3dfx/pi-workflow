import assert from "node:assert/strict";
import { join } from "node:path";
import { Type } from "typebox";
import {
	fauxAssistantMessage,
	fauxProvider,
	fauxText,
	fauxToolCall,
} from "@earendil-works/pi-ai";
import {
	createAgentSession,
	DefaultResourceLoader,
	ModelRuntime,
	SessionManager,
	SettingsManager,
} from "@earendil-works/pi-coding-agent";
import piWorkflowExtension, {
	contextualWorkflowSources,
} from "../../extensions/pi-workflow.ts";
import { withAgentDirectory } from "./agent-directory.mjs";
import { runtimeChild } from "./runtime-child.mjs";

export async function parent(
	t,
	authorization,
	tool = {
		name: "unused",
		label: "unused",
		description: "fixture",
		parameters: Type.Object({}),
		async execute() {
			return { content: [], details: {} };
		},
	},
	sources,
	afterWorkflow = [],
	bind = true,
) {
	const agentDir = withAgentDirectory(t);
	const priorAgent = process.env.PI_CODING_AGENT_DIR;
	process.env.PI_CODING_AGENT_DIR = agentDir;
	t.after(() => {
		if (priorAgent === undefined) delete process.env.PI_CODING_AGENT_DIR;
		else process.env.PI_CODING_AGENT_DIR = priorAgent;
	});
	const runtime = await ModelRuntime.create({
		authPath: join(agentDir, "auth.json"),
		modelsPath: null,
		refreshOnCreate: false,
	});
	const provider = fauxProvider({
		provider: "faux",
		models: [{ id: "authorization" }, { id: "model-after-switch" }],
	});
	runtime.registerNativeProvider(provider.provider);
	await runtime.setRuntimeApiKey("faux", "fixture");
	const settings = SettingsManager.inMemory({}, { projectTrusted: false });
	const recipe = authorization
		? contextualWorkflowSources({
				agentDirectory: agentDir,
				authorization,
				sources: sources ?? {},
				childSessions: { create: runtimeChild(runtime) },
			})
		: undefined;
	const loader = new DefaultResourceLoader({
		...(recipe ?? {}),
		cwd: agentDir,
		agentDir,
		settingsManager: settings,
		noExtensions: true,
		noSkills: true,
		noThemes: true,
		noPromptTemplates: true,
		extensionFactories: [
			...(recipe?.extensionFactories ?? [
				(pi) =>
					piWorkflowExtension(pi, {
						agentDirectory: agentDir,
						authorization,
						childSessions: { create: runtimeChild(runtime) },
					}),
			]),
			(pi) => pi.registerTool(tool),
			...afterWorkflow,
		],
	});
	await loader.reload();
	assert.deepEqual(loader.getExtensions().errors, []);
	const { session } = await createAgentSession({
		cwd: agentDir,
		agentDir,
		modelRuntime: runtime,
		model: provider.getModel(),
		thinkingLevel: "off",
		resourceLoader: loader,
		settingsManager: settings,
		sessionManager: SessionManager.inMemory(agentDir),
	});
	t.after(async () => {
		await session.extensionRunner.emit({
			type: "session_shutdown",
			reason: "quit",
		});
		session.dispose();
	});
	if (bind) recipe?.bindSession(session);
	await session.bindExtensions({});
	return {
		session,
		provider,
		runtime,
		agentDir,
		recipe,
		async call(args = {}, name = tool.name) {
			provider.setResponses([
				fauxAssistantMessage(fauxToolCall(name, args), {
					stopReason: "toolUse",
				}),
				fauxAssistantMessage(fauxText("finished")),
			]);
			await session.prompt("Correct the assigned file only.");
			return session.messages.filter((m) => m.role === "toolResult").at(-1);
		},
	};
}
