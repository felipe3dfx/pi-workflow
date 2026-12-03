// Usage: node interact.mjs [index.html path or URL] [debugging port]
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const input = process.argv[2] ?? new URL("../index.html", import.meta.url).href;
const url = /^[a-z]+:/.test(input) ? input : pathToFileURL(input).href;
const port = Number(process.argv[3] ?? 9337);
const profile = mkdtempSync(join(tmpdir(), "tg-check-"));
const chrome = spawn("chromium", ["--headless=new", "--no-sandbox", "--disable-gpu", `--remote-debugging-port=${port}`, "--window-size=1800,3000", `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
process.on("exit", () => { chrome.kill(); rmSync(profile, { recursive: true, force: true }); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 50 && !ws; i++) {
  await sleep(200);
  try {
    const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    const page = list.find((t) => t.type === "page");
    if (page) ws = new WebSocket(page.webSocketDebuggerUrl);
  } catch {}
}
await new Promise((r) => ws.addEventListener("open", r));
let id = 0;
const pending = new Map();
ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } });
const send = (method, params = {}) => new Promise((r) => { const n = ++id; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails)); return r.result.result.value; };
const key = async (k) => {
  const p = k === "Enter" ? { key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" } : { key: k, code: `Key${k.toUpperCase()}`, windowsVirtualKeyCode: k.toUpperCase().charCodeAt(0), text: k };
  await send("Input.dispatchKeyEvent", { type: "keyDown", ...p });
  await send("Input.dispatchKeyEvent", { type: "keyUp", ...p });
};
const ctrl = async (k) => {
  const p = { key: k, code: `Key${k.toUpperCase()}`, windowsVirtualKeyCode: k.toUpperCase().charCodeAt(0), modifiers: 2 };
  await send("Input.dispatchKeyEvent", { type: "rawKeyDown", ...p });
  await send("Input.dispatchKeyEvent", { type: "keyUp", ...p });
};
const B = `.term[data-pane="b"]`;
// The cursor swaps a head's glyph for `▸` (pointAt); read heads with the glyph restored.
const plainText = `(n) => n.dataset.glyph ? n.textContent.replace("▸", n.dataset.glyph) : n.textContent`;
const heads = () => ev(`[...document.querySelectorAll('${B} .click[data-key^="g:"]')].map(${plainText})`);
const check = (label, ok) => { log((ok ? "PASS " : "FAIL ") + label); if (!ok) process.exitCode = 1; };
const seen = () => ev(`[...document.querySelectorAll("#observed li.seen")].map(n => n.dataset.obs)`);
const log = (...a) => console.log(...a);
const lines = () => ev(`[...document.querySelectorAll('${B} .ln')].map(n => n.textContent)`);
const collapse = () => ev(`document.querySelector("#collapse").click(); document.activeElement.blur(); true`);
const clickHead = (text) => ev(`[...document.querySelectorAll('${B} .click[data-key^="g:"]')].find(n => (${plainText})(n) === ${JSON.stringify(text)}).click(); document.activeElement.blur(); true`);
await send("Page.navigate", { url });
for (let i = 0; i < 50; i++) { await sleep(100); if (await ev(`document.body?.dataset.ready === "1"`)) break; }
log("error:", await ev(`document.documentElement.dataset.error || "none"`));
log("initial seen:", (await seen()).join(" "));

const h0 = await heads();
log("initial heads:", JSON.stringify(h0));
check("every closed head starts with '+ '", h0.every((t) => t.startsWith("+ ")));
check("thought-only run reads '+ 1 thought'", h0[0] === "+ 1 thought");
check("first-appearance order kept", h0.includes("+ 3 thoughts, 10 commands") && h0.includes("+ 1 MCP call, 2 tools, 1 read, 1 script, 1 subagent, 1 thought"));
check("no duration on any closed line", h0.every((t) => !/\d+s\b/.test(t)));
check("advisor, question and notices never counted", h0.every((t) => !/advisor|question|notice|budget|context/i.test(t)));
const c7 = await ev(`(() => { const g = [...document.querySelectorAll('${B} .click[data-key^="g:"]')].find(n => n.textContent === "+ 3 thoughts, 10 commands"); return { thoughts: g.dataset.thoughts, blocks: g.dataset.blocks }; })()`);
log("C7 gate run:", JSON.stringify(c7));
check("C7 two thinking blocks in one message count as one thought (4 blocks, 3 thoughts)", c7.thoughts === "3" && c7.blocks === "4");

const l0 = await lines();
const around = (needle) => { const k = l0.findIndex((t) => t.includes(needle)); return [l0[k - 1], l0[k], l0[k + 1]]; };
check("notices split the edit run into three lines", h0.includes("+ 2 edits, 1 command") && h0.includes("+ 1 command, 1 tool") && !h0.some((t) => t.startsWith("+ 2 edits, 2 commands")));
check("Exploration budget renders as today's one-line card, unindented", l0.some((t) => t.startsWith("◆ Exploration budget · 14 lookups · 182 KB → continue discovery")));
check("Context renders as today's card", l0.some((t) => t.startsWith("◆ Context 142k / 160k") && t.includes("delegate the next bounded unit")));
check("no one-line notice form in B", !l0.some((t) => t.includes("· → explore child") || t.includes("· → delegate")));
check("child result renders as today's card, not a ↳ line", l0.includes("◆ Subagent worker a1b2 done  1m 12s") && !l0.some((t) => t.startsWith("↳ worker")));
log("around child card:", JSON.stringify(around("Subagent worker a1b2 done")));
check("child card closes the run before it", around("Subagent worker a1b2 done")[0] === "+ 1 thought");
const adv = l0.filter((t) => t.startsWith("◇ Advisor"));
log("advisor heads:", JSON.stringify(adv));
check("three advisor cards with today's head (model shown, no verdict, no bar)", adv.length === 3 && adv.every((t) => /^◇ Advisor {2}\d+s · claude-opus-5-5 \(high\)/.test(t)) && !l0.some((t) => t.startsWith("▌")));
check("multi-message run renders one line", await ev(`[...document.querySelectorAll('${B} .click[data-key^="g:"]')].some(n => n.dataset.msgs === "3" && n.textContent === "+ 3 thoughts, 10 commands")`));
check("tool-ending turn closed by next user message", await ev(`(() => { const g = [...document.querySelectorAll('${B} .click[data-key^="g:"]')].find(n => n.textContent === "+ 1 command"); let n = g.nextElementSibling; while (n && n.classList.contains("blank")) n = n.nextElementSibling; return n?.className === "user"; })()`));

log("click failed group:", await ev(`(() => { const g = [...document.querySelectorAll('${B} .click[data-key^="g:"]')].find(n => n.textContent.includes("failed")); g.click(); return g.textContent; })()`));
const openHead = await ev(`(() => { const n = document.querySelector('${B} .click[data-key^="g:"].cursor'); return { text: (${plainText})(n), open: n.dataset.open, glyph: n.dataset.glyph, shown: n.textContent }; })()`);
log("open group head now:", JSON.stringify(openHead));
check("open head starts with '− ' (U+2212)", openHead.text.startsWith("− ") && openHead.open === "1");
check("C2 cursor marks the open head: '−' replaced by '▸'", openHead.glyph === "−" && openHead.shown.startsWith("▸ "));
log("click member row:", await ev(`(() => { const r = document.querySelector('${B} .click[data-member="1"][data-key]'); const k = r.dataset.key; r.click(); return k + " detail bar=" + !!document.querySelector('${B} .bar .click[data-key="' + k + '"]'); })()`));
log("seen after mouse:", (await seen()).join(" "));

await collapse();
const metric = () => ev(`document.querySelector(".pane .metric").textContent`);
const before = await metric();
await ctrl("o");
const hO = await heads();
const lO = await lines();
log("ctrl+o heads:", hO.length, "closed:", hO.filter((t) => t.startsWith("+")).length, "pane:", before, "->", await metric());
check("native ctrl+o opens no group", hO.length > 0 && hO.every((t) => t.startsWith("+ ")));
check("native ctrl+o hides members of closed groups (no member row rendered)", (await ev(`document.querySelectorAll('${B} [data-member="1"]').length`)) === 0);
check("native ctrl+o expands today's cards: advisor, compaction, notices, child", lO.filter((t) => t.includes("(ctrl+o to collapse)")).length >= 1 && (await ev(`document.querySelector('${B}').textContent.includes("Se corrigió")`)) && (await ev(`document.querySelector('${B}').textContent.includes("Lecturas: 9")`)) && (await ev(`document.querySelector('${B}').textContent.includes("alt+a  open in subagents view")`)));
await clickHead("+ 2 edits, 1 command");
const diffShown = await ev(`document.querySelectorAll('${B} .bar .diff').length`);
log("opened group after ctrl+o, diff blocks:", diffShown);
check("a group opened after ctrl+o shows its rows in the expanded state ctrl+o left", diffShown === 2 && (await heads()).some((t) => t === "− 2 edits, 1 command"));
await ctrl("o");
check("second ctrl+o closes row details but leaves the open group open", (await ev(`document.querySelectorAll('${B} .bar .diff').length`)) === 0 && (await heads()).some((t) => t === "− 2 edits, 1 command"));
await ev(`document.querySelector("#ctrlo").click(); document.activeElement.blur(); true`);
check("ctrl+o button opens no group", (await heads()).filter((t) => t.startsWith("− ")).length === 1);
await ev(`document.querySelector("#ctrlo").click(); document.activeElement.blur(); true`);

await collapse();
await ctrl("t");
check("native ctrl+t opens no group and shows no thinking behind closed heads", (await heads()).every((t) => t.startsWith("+ ")) && (await ev(`document.querySelectorAll('${B} .body.thinking').length`)) === 0);
await clickHead("+ 3 thoughts, 10 commands");
const tOpen = await ev(`document.querySelectorAll('${B} .body.thinking').length`);
log("ctrl+t then open group, thinking bodies:", tOpen);
check("a group opened after ctrl+t shows its 3 thoughts expanded", tOpen === 3);
await ctrl("t");
check("ctrl+t again hides thinking, group stays open", (await ev(`document.querySelectorAll('${B} .body.thinking').length`)) === 0 && (await heads()).includes("− 3 thoughts, 10 commands"));

await collapse();
const hints = () => ev(`[...document.querySelectorAll('${B} .ln')].filter(n => n.textContent.includes("(ctrl+t to expand)")).map(n => n.textContent)`);
check("C22 no ctrl+t hint while every run is closed", (await hints()).length === 0);
await clickHead("+ 3 thoughts, 10 commands");
const hv = await hints();
log("visible ctrl+t hints:", JSON.stringify(hv));
check("C22 opening a non-latest run shows exactly one hint, on its last thought row", hv.length === 1 && hv[0].startsWith("  ◆ Thought"));

await collapse();
const target = await ev(`[...document.querySelectorAll('${B} .click')].findIndex(n => n.textContent.includes("1 MCP call"))`);
for (let i = 0; i < 80; i++) await key("k");
log("cursor at top after k x80:", await ev(`document.querySelector(".cursor")?.textContent`));
check("C2 cursor on a closed head shows '▸' in place of '+'", await ev(`(() => { const c = document.querySelector(".cursor"); return c.dataset.glyph === "+" && c.textContent === "▸ 1 thought"; })()`));
for (let i = 0; i < target; i++) await key("j");
log("cursor after", target, "x j:", await ev(`document.querySelector(".cursor")?.textContent`));
await key("Enter"); log("after Enter (group head):", await ev(`document.querySelector(".cursor")?.textContent`));
await key("j");
const member = await ev(`(() => { const c = document.querySelector(".cursor"); return { text: c.textContent, member: c.dataset.member, glyph: c.dataset.glyph }; })()`);
log("after j (member):", JSON.stringify(member));
check("cursor enters the open group's member rows; today's ◆ pointer kept", member.member === "1" && member.glyph === "◆" && member.text.startsWith("  ▸ "));
await key("j"); await key("j");
await key("Enter");
log("after Enter (member detail):", await ev(`(() => { const c = document.querySelector(".cursor"); return c.textContent + " inBar=" + !!c.closest(".bar"); })()`));
check("Enter on a member row opens its detail", await ev(`!!document.querySelector(".cursor")?.closest(".bar")`));
check("the previous cursor stop got its glyph back", await ev(`![...document.querySelectorAll('${B} .click:not(.cursor)')].some(n => n.textContent.includes("▸"))`));
await collapse();
const ni = await ev(`[...document.querySelectorAll('${B} .click')].findIndex(n => n.textContent.startsWith("◆ Exploration budget"))`);
for (let i = 0; i < 80; i++) await key("k");
for (let i = 0; i < ni; i++) await key("j");
await key("Enter");
check("Enter on today's notice card opens its body", await ev(`document.querySelector('${B}').textContent.includes("Lecturas: 9")`));
await collapse();
const ai = await ev(`[...document.querySelectorAll('${B} .click')].findIndex(n => n.textContent.startsWith("◇ Advisor  14s"))`);
for (let i = 0; i < 80; i++) await key("k");
for (let i = 0; i < ai; i++) await key("j");
check("C2 cursor on the advisor head keeps today's ◇ pointer", await ev(`document.querySelector(".cursor")?.dataset.glyph === "◇"`));
await key("Enter");
check("Enter on the advisor head expands today's card", (await lines()).some((t) => t.includes("Riesgo bajo") ) && (await lines()).some((t) => t.includes("(ctrl+o to collapse)")));

await collapse();
await ev(`document.querySelector('[data-narrow="1"]').click(); true`);
const hn = await heads();
log("narrow heads:", JSON.stringify(hn));
check("narrow heads fit 60 columns and keep '· 1 failed'", hn.every((t) => [...t].length <= 60) && hn.some((t) => t.endsWith("· 1 failed") && t.includes("…")));
check("C10 narrow cut uses a single '…' and never cuts the '+' glyph", hn.every((t) => t.startsWith("+ ") && t.split("…").length <= 2));
const cutFailed = hn.filter((t) => t.includes("…") && t.includes("failed"));
log("narrow cut heads with a failure:", JSON.stringify(cutFailed));
check("C10 narrow truncation keeps the whole failed suffix after the single '…'", cutFailed.length > 0 && cutFailed.every((t) => /… · \d+ failed$/.test(t)));
const tight = await ev(`(() => {
  const run = [{ type: "tool", name: "bash", args: { command: "git status" }, status: "fail" }, { type: "tool", name: "bash", args: { command: "npm run check" }, status: "running" }];
  const text = (room) => groupSegsB(run, false, room).segs.map(([t]) => t).join("");
  return { r30: text(30), r16: text(16), r8: text(8) };
})()`);
log("tight widths:", JSON.stringify(tight));
check("C10 tight width: one '…', glyph and failed suffix kept, running suffix dropped first", [...tight.r30].length === 30 && tight.r30.startsWith("+ 2 commands · 1 failed · ") && tight.r30.endsWith("…") && tight.r30.split("…").length === 2);
check("C10 cut reaches the noun list with the failed suffix intact", [...tight.r16].length === 16 && /^\+ .*… · 1 failed$/.test(tight.r16));
check("C10 when glyph and failed suffix cannot both fit with '…', only they stay", tight.r8 === "+  · 1 failed");
const shared = await ev(`(() => {
  const code = { type: "tool", name: "codemode", args: { code: "// @options: {}\\nawait run()" }, calls: [{ name: "mcp__linear__get_issue" }], status: "running" };
  const custom = { type: "thought", running: true, label: "Pondering", title: "Plan the gate", secs: 1, body: "" };
  const long = { type: "tool", name: "bash", args: { command: "npm run check -- " + "x".repeat(150) }, status: "running" };
  const suffix = (run, room) => { const t = groupSegsB(run, false, room).segs.map(([t]) => t).join(""); return { t, s: t.slice(t.indexOf(" · ", 2) + 5) }; };
  const row = (it) => renderItem(it, "b")[0].node.textContent.replace(/^◆ /, "");
  return { code: suffix([code], 200).s, codeRow: row(code), custom: suffix([custom], 200).s, customBold: renderItem(custom, "b")[0].node.querySelector(".b").textContent,
    long: suffix([long], 100).t, longRow: renderItem(long, "b")[0].node.textContent,
    advisorBreaks: breaksB({ type: "tool", name: "advisor", args: {} }), advisorKind: toolKind("advisor", {}) };
})()`);
log("shared label:", JSON.stringify(shared));
check("C16 codemode running suffix is its row's 'Run script' label (scriptDetail), not toolLabel", shared.code === "Run script Linear Get Issue · 1 tool call" && shared.code === shared.codeRow);
check("C16 running thought suffix is the header's bold label (custom hiddenThinkingLabel), without title", shared.custom === "Pondering" && shared.custom === shared.customBold);
check("C16 a pre-truncated row label yields one '…' on the run line", shared.longRow.split("…").length === 2 && shared.long.split("…").length === 2 && [...shared.long].length === 100);
check("C14 advisor breaks by tool name while toolKind('advisor') stays 'tool'", shared.advisorBreaks === true && shared.advisorKind === "tool");
await ev(`document.querySelector('[data-narrow="0"]').click(); true`);
await ev(`document.querySelector("#live").click(); true`);
// the running suffix is the active row's own compact label. Open the running
// head, read the active member row, and close it again in one synchronous evaluation.
const activeRow = () => ev(`(() => {
  const g = [...document.querySelectorAll('${B} .click[data-key^="g:"]')].find(n => n.querySelector(".spin"));
  if (!g) return null;
  const line = g.textContent;
  const spin = g.querySelector(".spin").textContent;
  const suffix = line.slice(line.indexOf(" · " + spin + " ") + 4 + spin.length);
  const closed = g.dataset.open === "0";
  g.click();
  // Running rows are not click targets, so they carry no data-member: match the indented row.
  const rows = [...document.querySelectorAll('${B} .ln')].filter(n => n.textContent.startsWith("  "));
  const row = rows.find(n => n.querySelector(":scope > .cyan") || n.textContent.includes("Thinking…"));
  const label = row ? (row.textContent.includes("Thinking…") ? row.querySelector(".b").textContent : row.textContent.trim().replace(/^[◆▸] /, "")) : null;
  const h = [...document.querySelectorAll('${B} .click[data-key^="g:"]')].find(n => n.dataset.key === g.dataset.key);
  h.click();
  document.activeElement.blur();
  return { line, suffix, label, attr: g.dataset.active, closed };
})()`);
await sleep(6000);
const cmd = await activeRow();
log("running line (command):", JSON.stringify(cmd));
check("running run stays closed", await ev(`[...document.querySelectorAll('${B} .click[data-key^="g:"]')].filter(n => n.querySelector(".spin")).every(n => n.dataset.open === "0")`) && cmd?.closed);
check("C10 running suffix equals the active row label ('Run npm run check')", cmd?.suffix === "Run npm run check" && cmd.suffix === cmd.label && cmd.attr === cmd.label);
await ev(`document.querySelector('[data-narrow="1"]').click(); true`);
const narrowRun = await ev(`[...document.querySelectorAll('${B} .click[data-key^="g:"]')].filter(n => n.querySelector(".spin")).map(n => n.textContent)[0]`);
log("narrow line:", narrowRun);
check("narrow running line fits 60 columns", [...narrowRun].length <= 60);
await ev(`document.querySelector('[data-narrow="0"]').click(); true`);
await sleep(2200);
const th = await activeRow();
log("running line (thought):", JSON.stringify(th));
check("C16 running thought suffix equals the header's bold label ('Thinking…'), without title", th?.suffix === th?.label && th.label === "Thinking…" && !th.suffix.includes("·") && th.closed);
await ev(`document.querySelector('[data-narrow="1"]').click(); true`);
await sleep(7000);
log("live done:", await ev(`!document.querySelector("#live").disabled`));
log("last group line narrow:", await ev(`[...document.querySelectorAll('${B} .click[data-key^="g:"]')].at(-1).textContent`));
await ev(`document.querySelector('[data-edits="outside"]').click(); true`);
const all = await ev(`[...document.querySelectorAll("#observed li")].map(n => n.dataset.obs + (n.classList.contains("seen") ? "=seen" : "=MISSING"))`);
log("final checklist:", all.join(" "));
const missing = all.filter((s) => s.endsWith("MISSING")).length;
check(`every checklist state observed (${all.length})`, missing === 0);
const err = await ev(`document.documentElement.dataset.error || "none"`);
check(`no page error (${err})`, err === "none");
ws.close();
chrome.kill();
process.exit(process.exitCode ?? 0);
