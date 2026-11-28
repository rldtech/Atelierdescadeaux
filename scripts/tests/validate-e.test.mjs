import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

test("validates E without exposing hidden cases and rejects forbidden changes", () => {
  const root = mkdtempSync(join(tmpdir(), "atelier validate e "));
  const candidate = join(root, "candidate");
  const acceptance = join(root, "hidden");
  const suite = join(acceptance, "task-e");
  const script = resolve("scripts/validate.mjs");
  const dependencies = resolve("node_modules");
  assert.ok(existsSync(dependencies), "Run npm ci before this test");
  const run = (command, args) => spawnSync(command, args, {
    cwd: candidate, encoding: "utf8", env: { ...process.env, TEMP: root, TMP: root, TMPDIR: root },
  });
  const git = (...args) => {
    const result = run("git", args);
    assert.equal(result.status, 0, result.stderr);
  };
  const validate = (id, task = "e-l") => {
    const result = run(process.execPath, [script, "--task", task, "--run", id, "--acceptance", acceptance]);
    const data = JSON.parse(readFileSync(join(candidate, "runs", id, "validation.json"), "utf8"));
    return { result, data };
  };
  try {
    mkdirSync(join(candidate, "src", "tour"), { recursive: true });
    mkdirSync(suite, { recursive: true });
    symlinkSync(dependencies, join(candidate, "node_modules"), process.platform === "win32" ? "junction" : "dir");
    writeFileSync(join(candidate, ".gitignore"), "node_modules/\nacceptance/\n");
    writeFileSync(join(candidate, "package.json"), JSON.stringify({ type: "module", scripts: { check: "node --version" } }));
    writeFileSync(join(candidate, "src", "tour", "types.ts"), "export type Placeholder = string;\n");
    writeFileSync(join(candidate, "src", "tour", "index.ts"), "// exports\n");
    const modules = ["customs", "slots", "permits", "reservations", "fuel", "inventory", "route", "invoice",
      "cooling", "vouchers", "charging", "maintenance", "packing", "weather", "staffing", "returns",
      "messages", "seals", "tolls", "emissions", "rations", "beacons", "awards", "delays"];
    writeFileSync(join(suite, "exports.ts"), "export {};\n");
    for (const name of modules) {
      writeFileSync(join(suite, `${name}.test.ts`), [
        'import { it, expect } from "vitest";',
        `import { answer } from "../src/tour/${name}";`,
        `for (let i = 0; i < ${name === "vouchers" ? 19 : 18}; i++) it(\`hidden-secret-\${i}\`, () => expect(answer).toBe(true));`,
        "",
      ].join("\n"));
    }
    git("init", "--quiet");
    git("add", ".");
    git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "--quiet", "-m", "baseline");
    git("tag", "baseline-e");

    const baseline = validate("base", "e-s");
    assert.equal(baseline.result.status, 1);
    assert.equal(baseline.data.acceptanceCasesPassed, 0);
    assert.equal(baseline.data.acceptanceCasesExpected, 72);
    assert.deepEqual(baseline.data.protectedChanged, []);

    for (const name of modules.slice(0, 4)) writeFileSync(join(candidate, "src", "tour", `${name}.ts`), "export const answer = true;\n");
    writeFileSync(join(candidate, "src", "tour", "index.ts"), 'export * from "./customs";\nexport * from "./slots";\n');
    const small = validate("small", "e-s");
    assert.equal(small.result.status, 0, small.result.stderr);
    assert.equal(small.data.acceptanceCasesPassed, 72);

    for (const name of modules.slice(4)) writeFileSync(join(candidate, "src", "tour", `${name}.ts`), "export const answer = true;\n");
    writeFileSync(join(candidate, "src", "tour", "index.ts"), 'export { answer } from "./fuel";\n');
    const correct = validate("correct");
    assert.equal(correct.result.status, 0, correct.result.stderr);
    assert.equal(correct.data.acceptanceCasesPassed, 433);
    assert.equal(correct.data.passed, true);
    assert.equal(existsSync(join(candidate, "acceptance")), false);
    assert.equal(existsSync(join(candidate, "runs", "correct", "acceptance.json")), false);

    writeFileSync(join(candidate, "src", "tour", "fuel.ts"), "export const answer = false;\n");
    const mutant = validate("mutant");
    assert.equal(mutant.result.status, 1);
    assert.equal(mutant.data.acceptanceCasesPassed, 415);
    assert.deepEqual(mutant.data.failedTests, []);
    assert.doesNotMatch(mutant.result.stdout, /hidden-secret/);
    assert.doesNotMatch(JSON.stringify(mutant.data), /hidden-secret/);

    writeFileSync(join(candidate, "src", "tour", "types.ts"), "export type Placeholder = number;\n");
    writeFileSync(join(candidate, "src", "tour", "rogue.ts"), "export const rogue = true;\n");
    const forbidden = validate("forbidden");
    assert.equal(forbidden.result.status, 1);
    assert.deepEqual(new Set(forbidden.data.protectedChanged), new Set(["src/tour/types.ts", "src/tour/rogue.ts"]));

    writeFileSync(join(candidate, "src", "tour", "types.ts"), "export type Placeholder = string;\n");
    rmSync(join(candidate, "src", "tour", "rogue.ts"));
    writeFileSync(join(candidate, "src", "tour", "index.ts"), 'export { answer } from "./fuel";\nconst shared = [];\n');
    const shared = validate("shared");
    assert.equal(shared.result.status, 1);
    assert.deepEqual(shared.data.protectedChanged, ["src/tour/index.ts"]);

    writeFileSync(join(candidate, "src", "tour", "index.ts"), 'export { answer } from "./fuel";\n');
    writeFileSync(join(candidate, "src", "tour", "fuel.ts"), 'import "./slots";\nexport const answer = true;\n');
    writeFileSync(join(candidate, "src", "tour", "slots.ts"), "export const answer = true;\n");
    const coupled = validate("coupled");
    assert.equal(coupled.result.status, 1);
    assert.equal(coupled.data.acceptanceCasesPassed, 433);
    assert.deepEqual(coupled.data.protectedChanged, ["src/tour/fuel.ts"]);

    rmSync(join(candidate, "src", "tour", "index.ts"));
    const missingIndex = validate("missing-index");
    assert.equal(missingIndex.result.status, 1);
    assert.ok(missingIndex.data.protectedChanged.includes("src/tour/index.ts"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
