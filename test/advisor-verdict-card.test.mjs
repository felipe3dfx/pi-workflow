import test from "node:test";
import assert from "node:assert/strict";

import { frame } from "../extensions/child-result-card.ts";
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
} from "./support/advisor-card.mjs";
import { densityTerminal } from "./support/density-terminal.mjs";
import { seat } from "./support/workflow-parent.mjs";

test("a finished card that carries a model shows its model and thinking only when expanded, as the first body row, and a running card never expands", async (t) => {
	const card = await advisorCard(t);
	const finished = card(done("Ship it.", 9_000));
	assert.deepEqual(plain(finished), [
		"",
		hinted("   ◆ Advisor · Ship it.", "9.0s"),
	]);
	finished.setExpanded(true);
	assert.deepEqual(plain(finished), [
		"",
		right("   ◆ Advisor", "9.0s"),
		"   ▌ claude-opus-5 (high)",
		"   ▌ Ship it.",
	]);
	for (const [steps, head, body] of [
		[
			failed("provider", "401 invalid x-api-key"),
			right("   ◆ Advisor · failed", "3.0s"),
			["   ▌ 401 invalid x-api-key"],
		],
		[
			failed("aborted", "Advisor consultation stopped by the operator."),
			right("   ◆ Advisor · stopped", "3.0s"),
			["   ▌ Advisor consultation stopped by the operator."],
		],
		[
			failed("refused", "Advisor is disabled. Enable it in /workflow:config."),
			right("   ◆ Advisor · refused", "3.0s"),
			["   ▌ Advisor is disabled. Enable it in /workflow:config."],
		],
	]) {
		const shown = card(steps);
		assert.deepEqual(plain(shown), ["", head, ...body]);
		shown.setExpanded(true);
		assert.deepEqual(plain(shown), [
			"",
			head,
			"   ▌ claude-opus-5 (high)",
			...body,
		]);
	}
	const unthought = card({
		partial: { model: model.model },
		final: { text: "Ship it.", details: { model: model.model } },
	});
	unthought.setExpanded(true);
	assert.equal(plain(unthought)[2], "   ▌ claude-opus-5");

	const running = card({ partial: model });
	const consulting = ["", "   ◆ Advisor · consulting…"];
	assert.deepEqual(plain(running), consulting);
	running.setExpanded(true);
	assert.deepEqual(plain(running), consulting);

	const unset = card(
		failed("no-model", "No advisor model is set.", { failure: "no-model" }),
	);
	const noModel = [
		"",
		right("   ◆ Advisor · failed", "3.0s"),
		"   ▌ No advisor model is set.",
	];
	assert.deepEqual(plain(unset), noModel);
	unset.setExpanded(true);
	assert.deepEqual(plain(unset), noModel);

	for (const steps of [
		failed("aborted", "Advisor consultation stopped by the operator.", {
			failure: "aborted",
		}),
		failed("refused", "Advisor is disabled. Enable it in /workflow:config.", {
			failure: "refused",
		}),
	]) {
		const shown = card(steps);
		const collapsed = plain(shown);
		shown.setExpanded(true);
		assert.deepEqual(plain(shown), collapsed);
	}

	const modelless = card({
		final: { text: "- one\n- two", details: {}, durationMs: 12_000 },
	});
	assert.deepEqual(plain(modelless), [
		"",
		hinted("   ◆ Advisor · - one", "12s"),
	]);
	modelless.setExpanded(true);
	assert.deepEqual(plain(modelless), [
		"",
		right("   ◆ Advisor", "12s"),
		"   ▌ - one",
		"   ▌ - two",
	]);

	const empty = card({ final: { text: "", details: {}, durationMs: 12_000 } });
	assert.deepEqual(plain(empty), ["", right("   ◆ Advisor", "12s")]);

	densityTerminal(t, 44);
	for (const steps of [
		failed("no-model", "No advisor model is set.", { failure: "no-model" }),
		failed("aborted", "Advisor consultation stopped by the operator.", {
			failure: "aborted",
		}),
		failed("refused", "Advisor is disabled. Enable it in /workflow:config.", {
			failure: "refused",
		}),
		{ final: { text: "", details: {}, durationMs: 12_000 } },
	]) {
		assert.doesNotMatch(plain(card(steps), 43)[1], /›/);
	}
});

test("with the advisor unseated a past card keeps today's plain text, its verdict line and model included, with no verdict head", async (t) => {
	const card = await advisorCard(t);
	const verdict = card(
		done(`Verdict: conditions — Add the test first\n\n${advice}`),
	);
	const stopped = card(
		failed("aborted", "Advisor consultation stopped by the operator."),
	);
	const running = card({ partial: model });
	seat(["child-session"]);
	assert.deepEqual(plain(verdict), [
		"",
		"   Advisor  42s · claude-opus-5 (high)",
	]);
	assert.deepEqual(plain(running), [
		"",
		"   Advisor consulting…  claude-opus-5 (high)",
	]);
	assert.deepEqual(plain(stopped), [
		"",
		"   Advisor stopped  3.0s · claude-opus-5 (high)",
		"   Advisor consultation stopped by the operator.",
	]);
	verdict.setExpanded(true);
	assert.deepEqual(plain(verdict).slice(0, 4), [
		"",
		"   Advisor  42s · claude-opus-5 (high)",
		"   Verdict: conditions — Add the test first",
		"",
	]);
	densityTerminal(t, 44);
	assert.deepEqual(plain(stopped, 43).slice(1, 3), [
		"Advisor cancelled  3.0s · claude-opus-5",
		"(high)",
	]);
});

const tones = { proceed: "success", conditions: "warning", stop: "error" };
const long =
	"Hold the release until the migration keeps every archived policy row";

test("a done card whose first non-empty line is a verdict line shows its short verdict in the tone's color and drops the line from the expanded body", async (t) => {
	const card = await advisorCard(t);
	for (const [text, tone, short] of [
		["Verdict: proceed — Ship it\n\nThe tests pass.", "proceed", "Ship it"],
		["verdict: STOP - Do not merge\n\nThe tests pass.", "stop", "Do not merge"],
		[
			"Verdict: conditions – Add the test first\n\nThe tests pass.",
			"conditions",
			"Add the test first",
		],
		["**Verdict:** proceed — Ship it\n\nThe tests pass.", "proceed", "Ship it"],
		["**Verdict: proceed — Ship it**\n\nThe tests pass.", "proceed", "Ship it"],
		[
			"\n\n \nVerdict: proceed — Ship it\nThe tests pass.",
			"proceed",
			"Ship it",
		],
		[`Verdict: stop — ${long}\n\nThe tests pass.`, "stop", long],
	]) {
		const shown = card(done(text));
		const collapsed = plain(shown)[1];
		assert.ok(
			collapsed.startsWith(`   ◆ Advisor · ${short.slice(0, 30)}`),
			collapsed,
		);
		assert.ok(
			shown.render(100)[1].includes(theme().fg(tones[tone], "◆")),
			text,
		);
		shown.setExpanded(true);
		const head = shown.render(100)[1];
		assert.ok(head.includes(theme().fg(tones[tone], "◆")), text);
		assert.ok(head.includes(theme().fg(tones[tone], short)), text);
		assert.deepEqual(
			plain(shown).slice(1),
			[
				right(`   ◆ Advisor · ${short}`, "42s"),
				"   ▌ claude-opus-5 (high)",
				"   ▌ The tests pass.",
			],
			text,
		);
	}
	densityTerminal(t, 44);
	for (const [tone, color] of Object.entries(tones)) {
		const head = card(done(`Verdict: ${tone} — Read it`)).render(43)[1];
		assert.ok(head.startsWith(theme().fg(color, "◆")), head);
		assert.ok(head.includes(theme().fg(color, "Read it")), head);
	}
});

test("a done card without a valid verdict line on its first non-empty line falls back to an accent glyph, its first line as the collapsed slot, and the whole answer as its expanded body", async (t) => {
	const card = await advisorCard(t);
	for (const first of [
		"Verdict: proceed",
		"Verdict: proceed — ",
		"Verdict: maybe — x",
		"Verdict: proceeding — x",
		"Verdict: stop-gap fix — patch later",
		"Ship it.",
	]) {
		const text = `${first}\n\nVerdict: proceed — Ship it`;
		const shown = card(done(text));
		assert.deepEqual(
			plain(shown),
			["", hinted(`   ◆ Advisor · ${first.trim()}`, "42s")],
			text,
		);
		const head = shown.render(100)[1];
		assert.ok(head.includes(theme().fg("accent", "◆")), text);
		assert.ok(head.includes(theme().fg("accent", first.trim())), text);
		shown.setExpanded(true);
		assert.deepEqual(
			plain(shown).slice(1),
			[
				right("   ◆ Advisor", "42s"),
				"   ▌ claude-opus-5 (high)",
				`   ▌ ${first.trimEnd()}`,
				"   ▌",
				"   ▌ Verdict: proceed — Ship it",
			],
			text,
		);
	}
	const spaced = card(done("`\u00a0`\n\nReal advice."));
	assert.deepEqual(plain(spaced), [
		"",
		hinted("   ◆ Advisor · Real advice.", "42s"),
	]);
	const a = "A".repeat(40);
	const b = "B".repeat(22);
	const wrapped = card(done(`${a} ${b}`));
	assert.deepEqual(plain(wrapped, 70), [
		"",
		right(`   ◆ Advisor · ${a}`, "42s", 67),
		"     (ctrl+o to expand)",
	]);
	wrapped.setExpanded(true);
	assert.deepEqual(plain(wrapped, 70).slice(3), [`   ▌ ${a}`, `   ▌ ${b}`]);
	densityTerminal(t, 44);
	const pinned = card(done(`${a.slice(20)} ${b}`));
	assert.deepEqual(plain(pinned, 43), [
		"",
		`◆ Advisor · ${a.slice(20)}${" ".repeat(5)}42s ›`,
	]);
	pinned.setExpanded(true);
	assert.deepEqual(plain(pinned, 43).slice(3), [`▌ ${a.slice(20)}`, `▌ ${b}`]);
	densityTerminal(t, 100);
	const broken = card(failed("provider", "Verdict: stop — Do not merge"));
	assert.deepEqual(plain(broken), [
		"",
		right("   ◆ Advisor · failed", "3.0s"),
		"   ▌ Verdict: stop — Do not merge",
	]);
	assert.ok(broken.render(100)[1].includes(theme().fg("error", "◆")));
});

test("an answer that is only its verdict line has no body rows collapsed, expands to the model row alone, and narrow pins ›", async (t) => {
	const card = await advisorCard(t);
	const only = card(done("Verdict: proceed — Ship it", 12_000));
	const head = right("   ◆ Advisor · Ship it", "12s");
	assert.deepEqual(plain(only), ["", hinted("   ◆ Advisor · Ship it", "12s")]);
	only.setExpanded(true);
	assert.deepEqual(plain(only), ["", head, "   ▌ claude-opus-5 (high)"]);
	densityTerminal(t, 44);
	const narrow = card(done("Verdict: stop — Do not merge", 12_000));
	assert.deepEqual(plain(narrow, 43), [
		"",
		`◆ Advisor · Do not merge${" ".repeat(13)}12s ›`,
	]);
	const raw = narrow.render(43)[1];
	assert.ok(raw.startsWith(theme().fg("error", "◆")), raw);
	assert.ok(raw.includes(theme().fg("error", "Do not merge")), raw);
});

test("a head too wide for its width cuts the slot first with one …, then drops it with its ·, then cuts once on the right, keeps the wide expand hint on its own row, and never cuts the pinned ›", async (t) => {
	const card = await advisorCard(t);
	const verdict = card(done(`Verdict: stop — ${long}`));
	const running = card({ partial: model });
	assert.deepEqual(plain(verdict, 60), [
		"",
		`   ◆ Advisor · ${long.slice(0, 36)}…  42s`,
		"     (ctrl+o to expand)",
	]);
	for (let width = 30; width <= 100; width++) {
		const rows = plain(verdict, width).join("\n");
		assert.equal(rows.split("(ctrl+o to expand)").length, 2, rows);
	}
	for (const [shown, width, head] of [
		[verdict, 19, "◆ Advisor · H…  42s"],
		[verdict, 18, "◆ Advisor      42s"],
		[verdict, 14, "◆ Advisor  42s"],
		[verdict, 12, "◆ Advisor  …"],
		[running, 17, "◆ Advisor · cons…"],
		[running, 13, "◆ Advisor"],
		[running, 8, "◆ Advis…"],
	])
		assert.equal(plain(shown, width)[1], head, `${width}`);
	densityTerminal(t, 44);
	const narrow = card(done(`Verdict: stop — ${long}`));
	for (const [width, head] of [
		[43, `◆ Advisor · ${long.slice(0, 22)}…  42s ›`],
		[12, "◆ Adviso… ›"],
	])
		assert.equal(plain(narrow, width)[1], head, `${width}`);
	const sweep = [verdict, running, narrow, card(done("Ship it."))];
	for (const columns of [44, 100]) {
		densityTerminal(t, columns);
		for (const shown of sweep)
			for (let width = 4; width <= 100; width++) {
				const head = plain(shown, width)[1];
				assert.ok(head.split("…").length <= 2, `${width}: ${head}`);
			}
	}
	densityTerminal(t, 44);
	for (let width = 4; width <= 43; width++)
		assert.ok(plain(narrow, width)[1].endsWith(" ›"), `${width}`);
});

test("every expanded advisor body row, the metadata row included, starts with ▌ in the glyph's color: the tone once parsed, accent on a fallback, the state color otherwise, at both widths", async (t) => {
	const card = await advisorCard(t);
	const terminal = densityTerminal(t, 100);
	const bar = (color) => `${theme().fg(color, "▌")} `;
	for (const [steps, wide, narrow] of [
		[
			done("Verdict: proceed — Ship it\n\nThe tests pass."),
			"success",
			"success",
		],
		[
			done("Verdict: conditions — Add it\n\nThe tests pass."),
			"warning",
			"warning",
		],
		[done("Verdict: stop — Do not merge\n\nThe tests pass."), "error", "error"],
		[done("The tests pass.\n\nShip it."), "accent", "accent"],
		[failed("provider", "401 invalid x-api-key"), "error", "error"],
		[failed("aborted", "Stopped by the operator."), "dim", "muted"],
		[failed("refused", "Advisor is disabled."), "dim", "dim"],
	]) {
		const shown = card(steps);
		shown.setExpanded(true);
		for (const [columns, width, color, margin] of [
			[100, 100, wide, "   "],
			[44, 43, narrow, ""],
		]) {
			terminal.columns = columns;
			const [, head, ...rows] = shown.render(width);
			assert.ok(head.startsWith(`${margin}${theme().fg(color, "◆")}`), head);
			assert.ok(rows.length >= 2, `${columns}: ${rows}`);
			for (const row of rows)
				assert.ok(
					row.startsWith(`${margin}${bar(color)}`),
					`${columns}: ${JSON.stringify(row)}`,
				);
		}
	}
});

test("a fenced code block in the advice keeps today's rows inside the bar at both widths", async (t) => {
	const card = await advisorCard(t);
	const terminal = densityTerminal(t, 100);
	const shown = card(
		done("Verdict: proceed — Ship it\n\n```\nconst a = 1;\n```"),
	);
	shown.setExpanded(true);
	assert.deepEqual(plain(shown).slice(3), [
		"   ▌ ```",
		"   ▌   const a = 1;",
		"   ▌ ```",
	]);
	terminal.columns = 44;
	assert.deepEqual(plain(shown, 43).slice(3), [
		"▌ ```",
		"▌   const a = 1;",
		"▌ ```",
	]);
});

test("a card framed with the default body prefix keeps the family's two-space body rows byte for byte", (t) => {
	const terminal = densityTerminal(t, 100);
	const content = () => ["one", "", "two"];
	assert.deepEqual(frame(40, "head", "", content), [
		"   head",
		"     one",
		"     ",
		"     two",
	]);
	terminal.columns = 44;
	assert.deepEqual(frame(40, "head", "›", content, 0, true), [
		`head${" ".repeat(35)}›`,
		"  one",
		"  ",
		"  two",
	]);
});
