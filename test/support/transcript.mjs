import {
	getMarkdownTheme,
	InteractiveMode,
} from "@earendil-works/pi-coding-agent";
import { at1155, chat, result, said, thought } from "./chrome-groups.mjs";

export const answer = [
	"Here is the **plan** for `parser.ts`:",
	"",
	"1. Read the tokenizer and keep its `peek()` contract.",
	"2. Split `parseExpression` so precedence climbing is explicit.",
	"",
	"```ts",
	"const value = parseExpression(tokens, 0);",
	"```",
].join("\n");

export function transcript(t, turns = 2) {
	const session = chat(t);
	session.mode.getMarkdownThemeWithSettings = () => getMarkdownTheme();
	const add = (message) =>
		InteractiveMode.prototype.addMessageToChat.call(session.mode, {
			timestamp: at1155,
			...message,
		});
	const tools = [];
	let last;
	for (let turn = 0; turn < turns; turn++) {
		add({
			role: "user",
			content: `Turn ${turn}: review the parser in src/parser.ts and every caller\nand keep the tests green.`,
		});
		session.say([thought(`Thinking about turn ${turn}`), said(answer)]);
		tools.push(
			session.tool("read", { path: `src/file-${turn}.ts` }, { text: "x\n" }),
			session.tool("bash", { command: `npm test -- ${turn}` }, { text: "ok" }),
		);
		last = session.say([said(`${answer}\n\nTurn ${turn} done.`)], "stop");
	}
	session.card("pi-workflow-child-result", result("1111"));
	session.tool("advisor", {}, { text: "Keep the parser." });
	add({ role: "user", content: "A prompt long enough that its stamp floats." });
	return { ...session, container: session.mode.chatContainer, tools, last };
}
