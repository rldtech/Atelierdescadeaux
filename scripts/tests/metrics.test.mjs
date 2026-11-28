import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

test("reports the selected model and coordinator phase durations", () => {
  const root = mkdtempSync(join(tmpdir(), "atelier-metrics-"));
  try {
    const time = (second) => new Date(Date.UTC(2026, 0, 1, 0, 0, second)).toISOString();
    const event = (type, second, data) => ({ type, timestamp: time(second), data });
    const events = [
      event("session.start", 0, { selectedModel: "gpt-6.1-terra" }),
      event("user.message", 0, { content: "start" }),
      event("assistant.turn_start", 0, {}),
      event("user.message", 5, { content: "", source: "autopilot", isAutopilotContinuation: true }),
      event("tool.execution_start", 10, { toolCallId: "t", toolName: "task", arguments: { mode: "background" } }),
      event("subagent.started", 10, { toolCallId: "t" }),
      event("tool.execution_complete", 20, { toolCallId: "t", success: true }),
      { ...event("assistant.turn_start", 10, {}), agentId: "worker" },
      { ...event("assistant.turn_end", 40, {}), agentId: "worker" },
      { ...event("subagent.completed", 40, { toolCallId: "t", model: "gpt-6.1-terra", durationMs: 30000 }), agentId: "worker" },
      { ...event("user.message", 44, { content: "follow up" }), agentId: "worker" },
      { ...event("assistant.turn_start", 45, {}), agentId: "worker" },
      { ...event("assistant.turn_end", 50, {}), agentId: "worker" },
      { ...event("session.usage_record", 50, { usage: { inputTokens: 10, outputTokens: 3 } }), agentId: "worker" },
      event("tool.execution_start", 45, { toolCallId: "check", toolName: "powershell", arguments: { command: "npm run check" } }),
      event("tool.execution_complete", 55, { toolCallId: "check", success: true }),
      event("assistant.turn_end", 60, {}),
      event("session.usage_checkpoint", 60, { totalNanoAiu: 2000000000 }),
    ];
    const trace = join(root, "events.jsonl");
    writeFileSync(trace, events.map((e) => JSON.stringify(e)).join("\n"));
    mkdirSync(join(root, "runs", "D1"), { recursive: true });
    writeFileSync(join(root, "runs", "D1", "validation.json"), JSON.stringify({ passed: true, validatedAt: time(90) }));
    execFileSync(process.execPath, [resolve("scripts/metrics.mjs"), "--run", "D1", "--events", trace, "--config", "team"], { cwd: root });
    const metrics = JSON.parse(readFileSync(join(root, "runs", "D1", "metrics.json"), "utf8"));
    assert.deepEqual(metrics.models, ["gpt-6.1-terra"]);
    assert.equal(metrics.elapsedToValidatedMin, 1.5);
    assert.equal(metrics.humanInterventions, 0);
    assert.equal(metrics.preparationToFirstDelegationMin, 0.2);
    assert.equal(metrics.delegationDurationMin, 0.2);
    assert.equal(metrics.afterLastSubagentToDoneMin, 0.2);
    assert.equal(metrics.subagentActiveMin, 0.6);
    assert.equal(metrics.subagentTokens, 13);
    assert.match(readFileSync(join(root, "runs", "D1", "timeline.md"), "utf8"), /reprise.*worker/);
    assert.equal(metrics.checkDurationMin, 0.2);
    assert.equal(metrics.aiu, 2);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("does not report a validation time for a failed validation", () => {
  const root = mkdtempSync(join(tmpdir(), "atelier-metrics-"));
  try {
    const time = (second) => new Date(Date.UTC(2026, 0, 1, 0, 0, second)).toISOString();
    const trace = join(root, "events.jsonl");
    const events = [
      { type: "user.message", timestamp: time(0), data: { content: "start" } },
      { type: "assistant.turn_start", timestamp: time(0), data: {} },
      { type: "assistant.turn_end", timestamp: time(60), data: {} },
    ];
    writeFileSync(trace, events.map((e) => JSON.stringify(e)).join("\n"));
    mkdirSync(join(root, "runs", "E1"), { recursive: true });
    writeFileSync(join(root, "runs", "E1", "validation.json"), JSON.stringify({ passed: false, validatedAt: time(90) }));
    execFileSync(process.execPath, [resolve("scripts/metrics.mjs"), "--run", "E1", "--events", trace, "--config", "solo"], { cwd: root });
    const metrics = JSON.parse(readFileSync(join(root, "runs", "E1", "metrics.json"), "utf8"));
    assert.equal(metrics.validated, false);
    assert.equal(metrics.elapsedToValidatedMin, null);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
