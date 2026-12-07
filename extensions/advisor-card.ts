import { stripVTControlCharacters } from "node:util";

import type {
	Theme,
	ThemeColor,
	ToolDefinition,
} from "@earendil-works/pi-coding-agent";
import {
	type Component,
	type Markdown,
	sliceByColumn,
	truncateToWidth,
	visibleWidth,
	wrapTextWithAnsi,
} from "@earendil-works/pi-tui";

import type { Details } from "./advisor.ts";
import { childElapsed, childModelLine } from "./child-projection.ts";
import {
	bodyLines,
	clean,
	expandHint,
	Fallback,
	frame,
	markdownBody,
	paintCard,
} from "./child-result-card.ts";
import { hidden } from "./compact-tools.ts";
import { terminalSafeLine } from "./terminal-safe-text.ts";
import {
	affordance,
	narrowScreen,
	runStateMark,
	themeVar,
} from "./visual-language.ts";

type RenderContext = Parameters<NonNullable<ToolDefinition["renderResult"]>>[3];
type Result = {
	content: { type: string; text?: string }[];
	details?: unknown;
};
type Phase = "running" | "done" | "failed" | "stopped" | "refused";
type Tone = "proceed" | "conditions" | "stop";
type Painter = (text: string) => string;

const running = themeVar("cyan", "dim");
const toneColors: Record<Tone, ThemeColor> = {
	proceed: "success",
	conditions: "warning",
	stop: "error",
};
const verdictLine =
	/^[*_\s]*verdict:[*_\s]*(proceed|conditions|stop)(?:[*_\s]*[—–]|[*_\s]+-)(.*)$/i;

function cut(text: string, room: number) {
	if (visibleWidth(text) <= room) return text;
	const kept = sliceByColumn(text, 0, room - 1, true);
	return kept && `${kept}…`;
}

function parseVerdict(text: string) {
	const lines = text.split("\n");
	const at = lines.findIndex((line) => line.trim());
	const match = verdictLine.exec(lines[at] ?? "");
	const short = match?.[2].replace(/^[\s*_]+|[\s*_]+$/g, "");
	if (!match || !short) return undefined;
	return {
		tone: match[1].toLowerCase() as Tone,
		short,
		body: lines
			.slice(at + 1)
			.join("\n")
			.trim(),
	};
}

function phaseOf(failure: Details["failure"], context: RenderContext): Phase {
	if (context.isPartial) return "running";
	if (failure === "aborted") return "stopped";
	if (failure === "refused") return "refused";
	return context.isError ? "failed" : "done";
}

class AdvisorCard implements Component {
	readonly phase: Phase;
	readonly model: string | undefined;
	readonly thinking: string | undefined;
	readonly text: string;
	readonly verdict: ReturnType<typeof parseVerdict>;
	readonly body: Markdown;
	readonly expanded: boolean;
	readonly durationMs: number | undefined;
	readonly theme: Theme;
	readonly fallback = new Fallback();

	constructor(result: Result, context: RenderContext, theme: Theme) {
		const details = (result.details ?? {}) as Details;
		const kept = context.state as Details;
		if (details.model) {
			kept.model = details.model;
			kept.thinking = details.thinking;
		}
		this.model = kept.model && terminalSafeLine(kept.model);
		this.thinking = kept.thinking && terminalSafeLine(kept.thinking);
		this.phase = phaseOf(details.failure, context);
		this.text = clean(
			result.content
				.filter((part) => part.type === "text")
				.map((part) => part.text ?? "")
				.join("\n"),
		);
		this.verdict = this.phase === "done" ? parseVerdict(this.text) : undefined;
		this.body = markdownBody(this.verdict ? this.verdict.body : this.text);
		this.expanded = context.expanded;
		this.durationMs = context.durationMs;
		this.theme = theme;
	}

	paint(text: string) {
		const tones: Record<Exclude<Phase, "running" | "done">, ThemeColor> = {
			failed: "error",
			stopped: "dim",
			refused: "dim",
		};
		if (this.phase === "running")
			return narrowScreen()
				? runStateMark("running").paint(this.theme, text)
				: running(text, this.theme);
		if (this.phase === "stopped" && narrowScreen())
			return runStateMark("cancelled").paint(this.theme, text);
		if (this.phase === "done")
			return this.theme.fg(
				this.verdict ? toneColors[this.verdict.tone] : "accent",
				text,
			);
		return this.theme.fg(tones[this.phase], text);
	}

	word(): [string, Painter] | undefined {
		const t = this.theme;
		switch (this.phase) {
			case "running":
				return ["consulting…", (text) => running(text, t)];
			case "failed":
				return ["failed", (text) => t.fg("error", text)];
			case "stopped":
				// Narrow, the Advisor says cancelled like a child stopped the same way (D-open-2).
				return narrowScreen()
					? ["cancelled", (text) => runStateMark("cancelled").paint(t, text)]
					: ["stopped", (text) => t.fg("dim", text)];
			case "refused":
				return ["refused", (text) => t.fg("warning", text)];
			default:
				return undefined;
		}
	}

	elapsed() {
		return this.phase === "running" || this.durationMs === undefined
			? undefined
			: childElapsed({ createdAt: 0, endedAt: this.durationMs }, 0);
	}

	lead(width: number) {
		return bodyLines(this.body, Math.max(1, width))
			.map((line) => stripVTControlCharacters(line).trim())
			.find(Boolean);
	}

	slot(width: number): [string, Painter] | undefined {
		const paint: Painter = (text) => this.paint(text);
		if (this.verdict) return [this.verdict.short, paint];
		const lead =
			this.phase === "done" && !this.expanded ? this.lead(width) : undefined;
		return lead ? [lead, paint] : this.word();
	}

	span(width: number) {
		const slot = this.slot(width)?.[0];
		const elapsed = this.elapsed();
		return (
			visibleWidth("◆ Advisor") +
			(slot ? visibleWidth(slot) + 3 : 0) +
			(elapsed ? visibleWidth(elapsed) + 2 : 0)
		);
	}

	head(width: number) {
		const t = this.theme;
		const slot = this.slot(width);
		const label = `${this.paint("◆")} ${t.bold(t.fg("muted", "Advisor"))}`;
		const elapsed = this.elapsed();
		const room =
			width -
			visibleWidth(label) -
			3 -
			(elapsed ? visibleWidth(elapsed) + 2 : 0);
		const text = slot && cut(slot[0], room);
		const left = text ? `${label}${t.fg("dim", " · ")}${slot[1](text)}` : label;
		const gap = elapsed
			? " ".repeat(
					Math.max(2, width - visibleWidth(left) - visibleWidth(elapsed)),
				)
			: "";
		return truncateToWidth(
			`${left}${gap}${elapsed ? t.fg("dim", elapsed) : ""}`,
			width,
			"…",
		);
	}

	expandable(inner: number) {
		if (this.phase === "running") return false;
		return (
			this.model !== undefined ||
			(this.phase === "done" && bodyLines(this.body, inner).length > 0)
		);
	}

	isCollapsedDone() {
		return this.phase === "done" && !this.expanded;
	}

	hint(inner: number, pinned: boolean) {
		if (pinned) return this.expandable(inner) ? affordance(this.theme) : "";
		return this.isCollapsedDone() && this.expandable(inner)
			? expandHint(this.theme, false)
			: "";
	}

	content(inner: number, unplacedHint: string) {
		const t = this.theme;
		if (this.phase === "running") return [];
		const meta =
			this.expanded && this.model
				? [
						t.fg(
							"dim",
							childModelLine({ model: this.model, thinking: this.thinking }),
						),
					]
				: [];
		if (this.phase !== "done") {
			const tone = this.phase === "failed" ? "error" : "dim";
			return [
				...meta,
				...wrapTextWithAnsi(this.text, inner).map((line) => t.fg(tone, line)),
			];
		}
		if (!this.expanded) return unplacedHint ? [unplacedHint] : [];
		return [...meta, ...bodyLines(this.body, inner)];
	}

	render(outer: number) {
		const pinned = narrowScreen() && !this.expanded;
		return paintCard(
			"advisor",
			outer,
			this.fallback,
			(width) => {
				let tail = "";
				return frame(
					width,
					(room) => {
						tail = this.hint(Math.max(1, room - 2), pinned);
						// A pinned › takes the row's last cell and the space before it.
						if (pinned && tail) return this.head(room - visibleWidth(tail) - 1);
						const inline =
							tail && this.span(room) + visibleWidth(tail) + 2 <= room;
						return this.head(inline ? room - visibleWidth(tail) - 2 : room);
					},
					// frame reads the head before the hint, so the tail is set by then.
					() => tail,
					(inner, unplacedHint) => this.content(inner, unplacedHint),
					// chrome-messages already insets every tool row by the assistant margin.
					0,
					pinned,
					this.isCollapsedDone() ? "  " : `${this.paint("▌")} `,
				);
			},
			() => this.plain(),
		);
	}

	plain() {
		const word = this.word()?.[0];
		const meta = [
			this.elapsed(),
			this.model &&
				childModelLine({ model: this.model, thinking: this.thinking }),
		]
			.filter(Boolean)
			.join(" · ");
		const head = `Advisor${word ? ` ${word}` : ""}${meta ? `  ${meta}` : ""}`;
		if (this.phase === "running" || !this.text) return head;
		return this.isCollapsedDone() ? head : `${head}\n${this.text}`;
	}

	invalidate() {
		this.body.invalidate();
	}
}

export const advisorRenderers = {
	renderShell: "self" as const,
	renderCall: () => hidden,
	renderResult: (
		result: Result,
		_options: unknown,
		theme: Theme,
		context: RenderContext,
	): Component => new AdvisorCard(result, context, theme),
};
