#!/usr/bin/env node
// Usage: node scripts/metrics.mjs --run A1 --session <copilot-session-id> [--events <path/to/events.jsonl>]
//        [--config solo|team] [--validated-at <ISO date>]
// Reads the Copilot session trace and writes runs/<run>/metrics.json, runs/<run>/timeline.md
// and upserts one row in runs/results.csv.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, value, i, all) => (value.startsWith("--") ? [...pairs, [value.slice(2), all[i + 1]]] : pairs), []),
);
const run = args.run;
const eventsPath = args.events ?? (args.session && join(homedir(), ".copilot", "session-state", args.session, "events.jsonl"));
if (!run || !eventsPath || !existsSync(eventsPath)) {
  console.error("Usage: node scripts/metrics.mjs --run <id> --session <id> | --events <events.jsonl>");
  process.exit(2);
}

const events = readFileSync(eventsPath, "utf8")
  .split(/\r?\n/)
  .filter(Boolean)
  .map((line) => JSON.parse(line))
  .map((e) => ({ ...e, t: Date.parse(e.timestamp) }));

const outDir = join("runs", run);
mkdirSync(outDir, { recursive: true });
const validationFile = join(outDir, "validation.json");
const validation = existsSync(validationFile) ? JSON.parse(readFileSync(validationFile, "utf8")) : null;

const min = (ms) => Math.round((ms / 60000) * 10) / 10;
const ofType = (type) => events.filter((e) => e.type === type);
const isMain = (e) => !e.agentId;

// --- Wall clock -------------------------------------------------------------
const userMessages = ofType("user.message").filter((e) => isMain(e) && !e.data?.isAutopilotContinuation);
const start = userMessages[0]?.t ?? events[0].t;
const lastTurnEnd = ofType("assistant.turn_end").filter(isMain).at(-1)?.t ?? events.at(-1).t;
const validationTime = args["validated-at"] ?? (validation?.passed ? validation.validatedAt : null);
const parsedValidationTime = Date.parse(validationTime ?? "");
const validatedAt = Number.isFinite(parsedValidationTime) ? parsedValidationTime : null;

// --- Main agent active time (sum of its turns) -----------------------------
let mainActiveMs = 0;
let openTurn = null;
for (const e of events.filter(isMain)) {
  if (e.type === "assistant.turn_start") openTurn = e.t;
  if (e.type === "assistant.turn_end" && openTurn !== null) {
    mainActiveMs += e.t - openTurn;
    openTurn = null;
  }
}

// --- Tool calls -------------------------------------------------------------
const starts = ofType("tool.execution_start");
const completes = new Map(ofType("tool.execution_complete").map((e) => [e.data.toolCallId, e]));
const calls = starts.map((s) => {
  const c = completes.get(s.data.toolCallId);
  const content = c?.data?.result?.content ?? c?.data?.error?.message ?? "";
  return {
    id: s.data.toolCallId,
    name: s.data.toolName,
    agentId: s.agentId ?? null,
    model: s.data.model,
    args: s.data.arguments ?? {},
    start: s.t,
    end: c?.t ?? s.t,
    success: c?.data?.success ?? null,
    content: typeof content === "string" ? content : JSON.stringify(content),
  };
});
const CHECK = /npm (run )?(check|test)|vitest|tsc\b/i;
const FAILURE = /\b(\d+ )?failed\b|error TS\d+|\bFAIL\b|exit code [1-9]/i;
const checkRuns = calls.filter((c) => c.name === "powershell" && CHECK.test(String(c.args.command ?? "")));
const failedChecks = checkRuns.filter((c) => c.success === false || FAILURE.test(c.content));
const EDIT_TOOLS = new Set(["edit", "create", "apply_patch"]);
const COORD_TOOLS = new Set(["task", "read_agent", "write_agent", "list_agents"]);
const coordCalls = calls.filter((c) => isMain(c) && COORD_TOOLS.has(c.name));
const delegationMs = coordCalls.filter((c) => c.name === "task" || c.name === "write_agent")
  .reduce((sum, c) => sum + c.end - c.start, 0);
const waitMs = coordCalls
  .filter((c) => c.name === "read_agent" || (c.name === "task" && c.args.mode !== "background"))
  .reduce((sum, c) => sum + (c.end - c.start), 0);

// --- Sub-agents -------------------------------------------------------------
const subStarted = new Map(ofType("subagent.started").map((e) => [e.data.toolCallId, e]));
const subagents = ofType("subagent.completed").map((e) => {
  const s = subStarted.get(e.data.toolCallId);
  const startT = s?.t ?? e.t - (e.data.durationMs ?? 0);
  return {
    name: e.data.agentName,
    model: e.data.model,
    start: startT,
    end: e.t,
    durationMs: e.data.durationMs ?? e.t - startT,
    toolCalls: e.data.totalToolCalls ?? null,
    tokens: e.data.totalTokens ?? null,
    prompt: String(calls.find((c) => c.id === e.data.toolCallId)?.args.prompt ?? "").slice(0, 160),
  };
});
const openSubTurns = new Map();
const subTurns = [];
for (const e of events.filter((event) => event.agentId)) {
  if (e.type === "assistant.turn_start") openSubTurns.set(e.agentId, e.t);
  if (e.type === "assistant.turn_end" && openSubTurns.has(e.agentId)) {
    subTurns.push({ start: openSubTurns.get(e.agentId), end: e.t, agentId: e.agentId });
    openSubTurns.delete(e.agentId);
  }
}
const activeIntervals = subTurns.length ? subTurns : subagents;
const boundaries = activeIntervals.flatMap((s) => [[s.start, 1], [s.end, -1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
let running = 0;
let maxParallel = 0;
let overlapMs = 0;
let previous = null;
for (const [t, delta] of boundaries) {
  if (running >= 2 && previous !== null) overlapMs += t - previous;
  running += delta;
  maxParallel = Math.max(maxParallel, running);
  previous = t;
}
const subActiveMs = activeIntervals.reduce((sum, s) => sum + s.end - s.start, 0);

// --- Usage ------------------------------------------------------------------
const usage = ofType("session.usage_checkpoint").at(-1)?.data;
const selectedModel = ofType("session.start")[0]?.data?.selectedModel;
const models = [...new Set([selectedModel, ...calls.map((c) => c.model), ...subagents.map((s) => s.model)].filter(Boolean))];
const askUser = calls.filter((c) => c.name === "ask_user").length;
const firstDelegation = calls.find((c) => isMain(c) && c.name === "task")?.start;
const ends = [...subagents.map((s) => s.end), ...subTurns.map((s) => s.end)];
const lastSubagentEnd = ends.length ? Math.max(...ends) : null;
const subUsage = ofType("session.usage_record").filter((e) => e.agentId && e.data?.usage);
const subagentTokens = subUsage.length
  ? subUsage.reduce((sum, e) => sum + (e.data.usage.inputTokens ?? 0) + (e.data.usage.outputTokens ?? 0), 0)
  : null;

const metrics = {
  run,
  config: args.config ?? (subagents.length ? "team" : "solo"),
  task: validation?.task ?? run.replace(/\d+$/, ""),
  session: args.session ?? null,
  models,
  elapsedToDoneMin: min(lastTurnEnd - start),
  elapsedToValidatedMin: validatedAt ? min(validatedAt - start) : null,
  validated: validation?.passed ?? null,
  humanInterventions: userMessages.length - 1 + askUser,
  mainActiveMin: min(mainActiveMs),
  subagentActiveMin: min(subActiveMs),
  cumulativeActiveMin: min(mainActiveMs + subActiveMs),
  subagentsLaunched: subStarted.size,
  maxParallelSubagents: maxParallel,
  parallelOverlapMin: min(overlapMs),
  coordinationToolCalls: coordCalls.length,
  delegationDurationMin: min(delegationMs),
  coordinatorWaitMin: min(waitMs),
  preparationToFirstDelegationMin: firstDelegation != null ? min(firstDelegation - start) : null,
  afterLastSubagentToDoneMin: lastSubagentEnd != null ? min(Math.max(0, lastTurnEnd - lastSubagentEnd)) : null,
  toolCalls: calls.length,
  failedToolCalls: calls.filter((c) => c.success === false).length,
  editCalls: calls.filter((c) => EDIT_TOOLS.has(c.name)).length,
  checkRuns: checkRuns.length,
  checkRunsWithFailures: failedChecks.length,
  checkDurationMin: min(checkRuns.reduce((sum, c) => sum + c.end - c.start, 0)),
  subagentTokens,
  premiumRequests: usage?.totalPremiumRequests ?? null,
  aiu: usage?.totalNanoAiu != null ? Math.round(usage.totalNanoAiu / 1e7) / 100 : null,
};
writeFileSync(join(outDir, "metrics.json"), `${JSON.stringify({ ...metrics, subagents }, null, 2)}\n`);

// --- Timeline, to pick trace excerpts for the article ----------------------
const at = (t) => `+${min(t - start).toFixed(1)} min`;
const initialEnds = new Map(ofType("subagent.completed").filter((e) => e.agentId).map((e) => [e.agentId, e.t]));
const resumptions = ofType("user.message").filter((e) =>
  e.agentId && initialEnds.has(e.agentId) && e.t > initialEnds.get(e.agentId));
const rows = [
  ...userMessages.map((e) => [e.t, "👤 user", String(e.data.content).slice(0, 120).replace(/\s+/g, " ")]),
  ...subagents.flatMap((s) => [
    [s.start, `🧝 start ${s.name}`, s.prompt.replace(/\s+/g, " ")],
    [s.end, `🧝 initial end ${s.name}`, `${min(s.durationMs)} min, ${s.toolCalls ?? "?"} tool calls, ${s.tokens ?? "?"} tokens`],
  ]),
  ...resumptions.map((e) => [e.t, "↪️ reprise", `exécutant ${e.agentId}`]),
  ...checkRuns.map((c) => [c.start, failedChecks.includes(c) ? "❌ check" : "✅ check", `${c.agentId ? "sub-agent" : "main"}: ${String(c.args.command).slice(0, 100)}`]),
  ...coordCalls.map((c) => [c.start, `📨 ${c.name}`, `${min(c.end - c.start)} min`]),
].sort((a, b) => a[0] - b[0]);
writeFileSync(
  join(outDir, "timeline.md"),
  [`# Timeline ${run}`, "", "| t | event | detail |", "| --- | --- | --- |", ...rows.map(([t, k, d]) => `| ${at(t)} | ${k} | ${String(d).replace(/\|/g, "\\|")} |`), ""].join("\n"),
);

// --- results.csv --------------------------------------------------------------
const csvFile = join("runs", "results.csv");
const columns = Object.keys(metrics);
const escape = (v) => (v == null ? "" : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const line = columns.map((k) => escape(Array.isArray(metrics[k]) ? metrics[k].join(" ") : metrics[k])).join(",");
const existing = existsSync(csvFile) ? readFileSync(csvFile, "utf8").split(/\r?\n/).filter(Boolean).slice(1) : [];
const kept = existing.filter((row) => row.split(",")[0] !== run);
writeFileSync(csvFile, `${[columns.join(","), ...kept, line].join("\n")}\n`);

console.table(Object.fromEntries(Object.entries(metrics).filter(([, v]) => !Array.isArray(v) || v.every((x) => typeof x !== "object"))));
