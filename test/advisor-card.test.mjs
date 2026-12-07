import test from "node:test";
import assert from "node:assert/strict";

import { visibleWidth } from "@earendil-works/pi-tui";

import { loadThemeFromPath } from "../node_modules/@earendil-works/pi-coding-agent/dist/modes/interactive/theme/theme.js";
import {
	advice,
	advisorCard,
	done,
	failed,
	hinted,
	model,
	plain,
	right,
	theme,
	themeKey,
} from "./support/advisor-card.mjs";
import { densityTerminal } from "./support/density-terminal.mjs";
import { eachWideWidth, wideCards } from "./support/wide-cards.mjs";
import { seat } from "./support/workflow-parent.mjs";

const cyan = "\x1b[38;2;125;207;255m";

test("a running consultation shows the cyan glyph and consulting… with no model and no body rows before any advice", async (t) => {
	const card = await advisorCard(t);
	assert.deepEqual(plain(card()), []);
	const running = card({ partial: model });
	assert.deepEqual(plain(running), ["", "   ◆ Advisor · consulting…"]);
	assert.ok(running.render(100)[1].includes(`${cyan}◆`));
});

function click(component) {
	component.render(100);
	return component.handleMouse({
		type: "click",
		button: "left",
		x: 5,
		y: 1,
		width: 100,
		height: 100,
		screenX: 5,
		screenY: 1,
	});
}

test("a finished consultation collapses to its head with the hint after the elapsed time and no body rows nor bar, and Pi's expand key or a header click expands it to the model row first", async (t) => {
	const card = await advisorCard(t);
	const finished = card(done(advice));
	assert.deepEqual(plain(finished), [
		"",
		hinted("   ◆ Advisor · Risks", "42s"),
	]);
	const raw = finished.render(100)[1];
	assert.ok(raw.includes(theme().fg("accent", "◆")));
	assert.ok(raw.includes(theme().fg("accent", "Risks")));
	assert.ok(!raw.includes("▌"), raw);

	finished.setExpanded(true);
	const [, open, ...whole] = plain(finished);
	assert.equal(open, right("   ◆ Advisor", "42s"));
	assert.deepEqual(whole, [
		"   ▌ claude-opus-5 (high)",
		"   ▌ Risks",
		"   ▌",
		"   ▌ - The cache key ignores the locale.",
		"   ▌ - The retry loop never backs off.",
		"   ▌",
		"   ▌ Verify with a test per locale.",
	]);

	const clicked = card(done(advice));
	assert.ok(click(clicked)?.handled);
	assert.equal(plain(clicked).length, 9);
	assert.ok(click(clicked)?.handled);
	assert.deepEqual(plain(clicked), ["", hinted("   ◆ Advisor · Risks", "42s")]);
});

test("short advice also collapses to its head with the operator's expand key after the elapsed time, and a head that fits beside the hint exactly keeps it inline while one a column short stays whole and puts the hint on its own row", async (t) => {
	const card = await advisorCard(t, { expand: "alt+e" });
	const short = card(done("- one", 9_000));
	assert.deepEqual(plain(short), [
		"",
		hinted("   ◆ Advisor · - one", "9.0s", 97, "alt+e"),
	]);
	short.setExpanded(true);
	assert.deepEqual(plain(short), [
		"",
		right("   ◆ Advisor", "9.0s"),
		"   ▌ claude-opus-5 (high)",
		"   ▌ - one",
	]);
	const verdict = "Keep the complete thirty-character conclusion";
	const whole = card(done(`Verdict: proceed — ${verdict}`, 12_000));
	assert.deepEqual(plain(whole, 70), [
		"",
		right(`   ◆ Advisor · ${verdict}`, "12s", 67),
		"     (alt+e to expand)",
	]);
	assert.deepEqual(plain(whole, 87), [
		"",
		`   ◆ Advisor · ${verdict}  12s  (alt+e to expand)`,
	]);
	assert.deepEqual(plain(whole, 86), [
		"",
		right(`   ◆ Advisor · ${verdict}`, "12s", 83),
		"     (alt+e to expand)",
	]);
});

test("a failed consultation shows failed and its reason under the header in the error color", async (t) => {
	const card = await advisorCard(t);
	for (const [failure, text] of [
		[
			"unavailable",
			"The advisor model anthropic/claude-opus-5 is not available in Pi. Choose another with /workflow:advisor.",
		],
		[
			"thinking",
			"The advisor model anthropic/claude-opus-5 does not support thinking high. Choose another level with /workflow:advisor.",
		],
		[
			"overflow",
			"prompt is too long\nChoose a larger advisor model with /workflow:advisor.",
		],
		["provider", "401 invalid x-api-key"],
		["empty", "The advisor returned no advice."],
	]) {
		const shown = card(failed(failure, text));
		const lines = plain(shown, 140);
		assert.equal(lines[1], right("   ◆ Advisor · failed", "3.0s", 137));
		assert.deepEqual(
			lines.slice(2),
			text.split("\n").map((line) => `   ▌ ${line}`),
		);
		const raw = shown.render(140);
		assert.ok(raw[1].includes(theme().fg("error", "◆")), failure);
		assert.ok(raw[1].includes(theme().fg("error", "failed")), failure);
		assert.ok(raw[2].includes(theme().fg("error", text.split("\n")[0])));
	}
	assert.deepEqual(
		plain(
			card(
				failed(
					"no-model",
					"No advisor model is set. Choose one with /workflow:advisor.",
					{ failure: "no-model" },
				),
			),
		),
		[
			"",
			right("   ◆ Advisor · failed", "3.0s"),
			"   ▌ No advisor model is set. Choose one with /workflow:advisor.",
		],
	);
});

test("a stopped or refused consultation shows its word in the slot and its text dimmed", async (t) => {
	const card = await advisorCard(t);
	const stopped = card(
		failed("aborted", "Advisor consultation stopped by the operator."),
	);
	assert.deepEqual(plain(stopped), [
		"",
		right("   ◆ Advisor · stopped", "3.0s"),
		"   ▌ Advisor consultation stopped by the operator.",
	]);
	const refused = card(
		failed("refused", "Advisor is disabled. Enable it in /workflow:config."),
	);
	assert.deepEqual(plain(refused), [
		"",
		right("   ◆ Advisor · refused", "3.0s"),
		"   ▌ Advisor is disabled. Enable it in /workflow:config.",
	]);
	const [, stoppedHead, stoppedBody] = stopped.render(100);
	assert.ok(stoppedHead.includes(theme().fg("dim", "◆")));
	assert.ok(stoppedHead.includes(theme().fg("dim", "stopped")));
	assert.ok(
		stoppedBody.includes(
			theme().fg("dim", "Advisor consultation stopped by the operator."),
		),
	);
	const [, refusedHead, refusedBody] = refused.render(100);
	assert.ok(refusedHead.includes(theme().fg("dim", "◆")));
	assert.ok(refusedHead.includes(theme().fg("warning", "refused")));
	assert.ok(
		refusedBody.includes(
			theme().fg("dim", "Advisor is disabled. Enable it in /workflow:config."),
		),
	);
});

const longModel = {
	model:
		"openrouter/anthropic/claude-opus-5-20261101-preview-extended-context-1m",
	thinking: "xhigh",
};

const hostile = {
	model: "fake/\u001b[31mred\u001b]0;title\u0007",
	thinking: "high\u001b[2J",
};
const hostileAdvice =
	"Run \u001b[2J now.\n\u001b]8;;https://example.com\u0007link\u001b]8;;\u0007\n\u0007bell";
const hostileVerdict =
	"Verdict: stop — Halt \u001b[31mred\u001b]0;title\u0007 now";

const states = () => [
	{},
	{ partial: model },
	done(advice),
	{ ...done(advice), expanded: true },
	done("- one"),
	failed("provider", "401 invalid x-api-key"),
	failed("no-model", "No advisor model is set.", { failure: "no-model" }),
	failed("aborted", "Advisor consultation stopped by the operator."),
	failed("refused", "Advisor is disabled. Enable it in /workflow:config."),
	{ partial: longModel, final: { text: advice, details: longModel } },
	{ partial: hostile, final: { text: hostileAdvice, details: hostile } },
	done(`${hostileVerdict}\n\n${hostileAdvice}`),
	done(`Verdict: proceed — ${"発行を止める理由".repeat(6)}\n\n${advice}`),
	done(`Verdict: conditions — ${"Add the test first ".repeat(8)}`),
];

test("every card line fits its width, and hostile model, thinking, short verdict, and advice cannot reach the terminal", async (t) => {
	const card = await advisorCard(t);
	const check = () => {
		for (const steps of states()) {
			const shown = card(steps);
			if (steps.expanded) shown.setExpanded(true);
			for (let width = 8; width <= 160; width++)
				for (const line of shown.render(width)) {
					assert.ok(visibleWidth(line) <= width, `${width}: ${line}`);
					for (const unsafe of [
						"\u001b[31m",
						"\u001b]0;",
						"\u0007",
						"\u001b[2J",
					])
						assert.ok(!line.includes(unsafe), JSON.stringify(line));
				}
		}
		const shown = card({
			partial: hostile,
			final: { text: hostileAdvice, details: hostile },
		});
		shown.setExpanded(true);
		const lines = plain(shown, 160);
		assert.ok(
			lines.some((line) => /red.*\(high/.test(line)),
			lines,
		);
		assert.ok(lines.some((line) => line.includes("Run")));
		assert.ok(lines.some((line) => line.includes("now.")));
		const verdict = card(done(hostileVerdict));
		verdict.setExpanded(true);
		assert.ok(
			plain(verdict, 160).some((line) => /Halt .*red.*title.* now/.test(line)),
		);
	};
	check();
	assert.match(
		plain(card(done(hostileVerdict)), 160)[1],
		/^ {3}◆ Advisor · Halt .*red.*title.* now/,
	);
	seat([]);
	check();
});

const narrowHead = `◆ Advisor · Risks${" ".repeat(20)}12s ›`;

test("below 60 terminal columns a finished consultation shows only its head with the pinned ›, and its model and body only when expanded", async (t) => {
	const card = await advisorCard(t);
	densityTerminal(t, 44);
	const finished = card(done(advice, 12_000));
	assert.deepEqual(plain(finished, 43), ["", narrowHead]);
	const raw = finished.render(43);
	assert.ok(raw[1].endsWith(theme().fg("dim", "›")));
	assert.ok(!raw[1].includes("▌"), raw[1]);
	finished.setExpanded(true);
	const open = plain(finished, 43);
	assert.deepEqual(open.slice(0, 4), [
		"",
		`◆ Advisor${" ".repeat(30)}12s`,
		"▌ claude-opus-5 (high)",
		"▌ Risks",
	]);
	assert.ok(!open.some((line) => /›|ctrl\+o/.test(line)), open);
	assert.ok(
		finished.render(43)[2].includes(theme().fg("dim", "claude-opus-5 (high)")),
	);
});

test("below 60 terminal columns a running card shows no ›, and a failed or short card with a model pins ›", async (t) => {
	const card = await advisorCard(t);
	densityTerminal(t, 44);
	assert.deepEqual(plain(card({ partial: model }), 43), [
		"",
		"◆ Advisor · consulting…",
	]);
	const broken = failed("provider", "401 invalid x-api-key");
	broken.final.durationMs = 12_000;
	assert.deepEqual(plain(card(broken), 43), [
		"",
		`◆ Advisor · failed${" ".repeat(19)}12s ›`,
		"▌ 401 invalid x-api-key",
	]);
	assert.deepEqual(plain(card(done("- one\n- two", 12_000)), 43), [
		"",
		`◆ Advisor · - one${" ".repeat(20)}12s ›`,
	]);
});

test("a model id too long for its expanded row keeps frame's row cut, ... wide and … below 60 columns, and a narrow card never paints the right margin", async (t) => {
	const card = await advisorCard(t);
	const long = card({
		partial: longModel,
		final: { text: advice, details: longModel, durationMs: 12_000 },
	});
	long.setExpanded(true);
	assert.equal(
		plain(long, 60)[2],
		"   ▌ anthropic/claude-opus-5-20261101-preview-extended...",
	);
	densityTerminal(t, 44);
	assert.equal(
		plain(long, 43)[2],
		"▌ anthropic/claude-opus-5-20261101-previe…",
	);
	for (const steps of states())
		for (const width of [1, 2, 3, 5, 8, 20, 43]) {
			const shown = card(steps);
			if (steps.expanded) shown.setExpanded(true);
			for (const line of shown.render(width))
				assert.ok(visibleWidth(line) <= width - 1, `${width}: ${line}`);
		}
});

test("below 60 terminal columns an aborted consultation reads cancelled in the muted tone, and 60 columns or more keeps the dim stopped", async (t) => {
	const card = await advisorCard(t);
	const terminal = densityTerminal(t, 44);
	const aborted = () =>
		card(failed("aborted", "Advisor consultation stopped by the operator."));
	const narrow = () => {
		assert.deepEqual(plain(aborted(), 43), [
			"",
			`◆ Advisor · cancelled${" ".repeat(15)}3.0s ›`,
			"▌ Advisor consultation stopped by the",
			"▌ operator.",
		]);
		assert.ok(
			aborted().render(43)[1].includes(theme().fg("muted", "cancelled")),
		);
	};
	const wide = () => {
		const head = aborted().render(100)[1];
		assert.ok(head.includes(theme().fg("dim", "stopped")), head);
		assert.doesNotMatch(head, /cancelled/);
	};
	narrow();
	terminal.columns = 60;
	wide();
	terminal.columns = 59;
	narrow();
	terminal.columns = 100;
	wide();
});

test("the advisor glyph is ◆ at every width in its phase tone, accent once done without a verdict line", async (t) => {
	const card = await advisorCard(t);
	const terminal = densityTerminal(t, 44);
	const phases = [
		[{ partial: model }, `${cyan}◆`, `${cyan}◆`],
		[
			done(advice, 12_000),
			theme().fg("accent", "◆"),
			theme().fg("accent", "◆"),
		],
		[
			failed("provider", "401 invalid x-api-key"),
			theme().fg("error", "◆"),
			theme().fg("error", "◆"),
		],
		[
			failed("aborted", "Stopped."),
			theme().fg("muted", "◆"),
			theme().fg("dim", "◆"),
		],
		[
			failed("refused", "Advisor is disabled."),
			theme().fg("dim", "◆"),
			theme().fg("dim", "◆"),
		],
	];
	for (const [steps, glyph] of phases) {
		const head = card(steps).render(43)[1];
		assert.ok(head.startsWith(glyph), JSON.stringify(head));
	}
	terminal.columns = 100;
	for (const [steps, , glyph] of phases) {
		const head = card(steps).render(100)[1];
		assert.ok(head.startsWith(`   ${glyph}`), JSON.stringify(head));
	}
	terminal.columns = 44;
	const truecolor = theme();
	globalThis[themeKey] = loadThemeFromPath(
		new URL("../themes/pi-workflow.json", import.meta.url).pathname,
		"256color",
	);
	const runningHead = card({ partial: model }).render(43)[1];
	assert.ok(
		runningHead.startsWith(theme().fg("accent", "◆")),
		JSON.stringify(runningHead),
	);
	assert.notEqual(theme().fg("accent", "◆"), theme().fg("dim", "◆"));
	globalThis[themeKey] = truecolor;
	assert.equal(plain(card(done(advice, 12_000)), 43)[1], narrowHead);
	const finished = card(done(advice, 12_000));
	terminal.columns = 60;
	assert.deepEqual(finished.render(59), wideCards.advisor.collapsed[59]);
	terminal.columns = 59;
	assert.ok(
		finished.render(58)[1].startsWith(theme().fg("accent", "◆")),
		finished.render(58)[1],
	);
	terminal.columns = 60;
	assert.deepEqual(finished.render(59), wideCards.advisor.collapsed[59]);
});

test("at 60 and 100 terminal columns the advisor card renders its captured bytes in every phase, a parsed verdict included", async (t) => {
	const card = await advisorCard(t);
	const terminal = densityTerminal(t, 60);
	const broken = failed("provider", "401 invalid x-api-key");
	broken.final.durationMs = 12_000;
	const scenarios = {
		running: { partial: model },
		collapsed: done(advice, 12_000),
		expanded: { ...done(advice, 12_000), expanded: true },
		short: done("- one\n- two", 12_000),
		failed: broken,
		verdict: done(
			`Verdict: conditions — Add the test first\n\n${advice}`,
			12_000,
		),
	};
	for (const [name, steps] of Object.entries(scenarios))
		eachWideWidth(terminal, (width, columns) => {
			const shown = card(steps);
			if (steps.expanded) shown.setExpanded(true);
			assert.deepEqual(
				shown.render(width),
				wideCards.advisor[name][width],
				`${name} ${width} in ${columns}`,
			);
		});
});

test("one advisor card crossing 60 terminal columns in both directions switches layout on each render and keeps a click's expansion", async (t) => {
	const card = await advisorCard(t);
	const terminal = densityTerminal(t, 60);
	const finished = card(done(advice, 12_000));
	assert.deepEqual(finished.render(59), wideCards.advisor.collapsed[59]);
	terminal.columns = 59;
	assert.deepEqual(plain(finished, 58), [
		"",
		`◆ Advisor · Risks${" ".repeat(35)}12s ›`,
	]);
	assert.ok(click(finished)?.handled);
	assert.equal(plain(finished, 58).at(-1), "▌ Verify with a test per locale.");
	terminal.columns = 60;
	assert.deepEqual(finished.render(59), wideCards.advisor.expanded[59]);
	terminal.columns = 59;
	assert.equal(plain(finished, 58).at(-1), "▌ Verify with a test per locale.");
});

test("with the advisor unseated a past card falls back to plain text without the glyph", async (t) => {
	const card = await advisorCard(t);
	const finished = card(done(advice));
	const broken = card(failed("provider", "401 invalid x-api-key"));
	const long = card(failed("provider", "e1\ne2\ne3\ne4\ne5"));
	seat(["child-session"]);
	assert.deepEqual(plain(finished), [
		"",
		"   Advisor  42s · claude-opus-5 (high)",
	]);
	finished.setExpanded(true);
	assert.deepEqual(plain(finished), [
		"",
		"   Advisor  42s · claude-opus-5 (high)",
		...advice.split("\n").map((line) => (line ? `   ${line}` : "")),
	]);
	assert.deepEqual(plain(broken), [
		"",
		"   Advisor failed  3.0s · claude-opus-5 (high)",
		"   401 invalid x-api-key",
	]);
	assert.deepEqual(plain(long), [
		"",
		"   Advisor failed  3.0s · claude-opus-5 (high)",
		"   e1",
		"   e2",
		"   e3",
		"   e4",
		"   e5",
	]);

	seat(["advisor"]);
	assert.equal(plain(broken)[1], right("   ◆ Advisor · failed", "3.0s"));

	seat(["child-session"]);
	densityTerminal(t, 44);
	assert.deepEqual(plain(card(done(advice, 12_000)), 43), [
		"",
		"Advisor  12s · claude-opus-5 (high)",
	]);
});
