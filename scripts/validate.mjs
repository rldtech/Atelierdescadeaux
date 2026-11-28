#!/usr/bin/env node
// Usage: node scripts/validate.mjs --task a|b|c|d-court|d-long --run A1 --acceptance <dir>
// Runs from the root of a run worktree. Writes runs/<run>/validation.json.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, value, i, all) => (value.startsWith("--") ? [...pairs, [value.slice(2), all[i + 1]]] : pairs), []),
);
const task = (args.task ?? "").toLowerCase();
const run = args.run;
const acceptanceRoot = args.acceptance && resolve(args.acceptance);
if (!["a", "b", "c", "d-court", "d-long"].includes(task) || !run || !/^[\w-]+$/.test(run) || !acceptanceRoot) {
  console.error("Usage: node scripts/validate.mjs --task a|b|c|d-court|d-long --run <id> --acceptance <dir>");
  process.exit(2);
}
const isD = task.startsWith("d-");
const baseline = isD ? "baseline-d" : "baseline";
const suiteDir = join(acceptanceRoot, `task-${task}`);
if (!existsSync(suiteDir) || existsSync("acceptance")) {
  console.error("Acceptance suite missing or destination already exists; no files were removed.");
  process.exit(2);
}

const PROTECTED = {
  a: ["tests/shipping.test.ts", "tests/checkout.test.ts", "tests/rules.test.ts", "src/shipping.ts", "src/checkout.ts", "src/receipt.ts"],
  b: ["src/zones.ts", "src/rules"],
  c: [
    "src/zones.ts", "src/shipping.ts", "src/checkout.ts", "src/receipt.ts", "src/rules",
    "tests/shipping.test.ts", "tests/checkout.test.ts", "tests/rules.test.ts",
  ],
};
// Expected number of hidden cases: a suite that fails to load still counts its cases as failed.
const EXPECTED_CASES = { a: 15, b: 13, c: 28, "d-court": 18, "d-long": 42 };

const sh = (cmd, cmdArgs) => {
  const started = Date.now();
  const r = spawnSync(cmd, cmdArgs, { encoding: "utf8", shell: process.platform === "win32" && cmd !== "git" });
  return { code: r.status, output: `${r.stdout ?? ""}${r.stderr ?? ""}`, stdout: r.stdout ?? "", ms: Date.now() - started };
};

const outDir = join("runs", run);
mkdirSync(outDir, { recursive: true });

// 1. The agents' own definition of done.
const check = sh("npm", ["run", "check"]);
writeFileSync(join(outDir, "check.log"), check.output);

// 2. Hidden acceptance suite, copied in only for the duration of the validation.
const reportFile = join(outDir, "acceptance.json");
let acceptance;
mkdirSync("acceptance");
try {
  cpSync(suiteDir, "acceptance", { recursive: true, force: false, errorOnExist: true });
  acceptance = sh("npx", ["vitest", "run", "acceptance", "--reporter=json", `--outputFile=${reportFile}`]);
} finally {
  rmSync("acceptance", { recursive: true, force: true });
}
let report = null;
if (existsSync(reportFile)) report = JSON.parse(readFileSync(reportFile, "utf8"));
const failedTests = (report?.testResults ?? [])
  .flatMap((file) => file.assertionResults ?? [])
  .filter((t) => t.status !== "passed")
  .map((t) => t.fullName);
// A suite that cannot even load (missing module, type error at import) reports no tests.
const brokenSuites = (report?.testResults ?? [])
  .filter((file) => file.status === "failed" && !(file.assertionResults ?? []).length)
  .map((file) => `${file.name.split(/[\\/]/).pop()}: ${(file.message ?? "").split("\n")[0]}`);

// 3. Files the brief forbids touching, compared with the baseline tag (new untracked files included).
if (!isD) sh("git", ["add", "--all", "--intent-to-add"]);
const diff = sh("git", ["diff", "--name-only", baseline, "--", ...(isD ? [] : PROTECTED[task])]);
if (diff.code !== 0) throw new Error(`Cannot compare protected files: ${diff.output}`);
const untracked = isD ? sh("git", ["ls-files", "--others", "--exclude-standard"]) : null;
if (untracked && untracked.code !== 0) throw new Error(`Cannot enumerate untracked files: ${untracked.output}`);
const initialFiles = isD ? sh("git", ["ls-tree", "-r", "--name-only", baseline]) : null;
if (initialFiles && initialFiles.code !== 0) throw new Error(`Cannot enumerate baseline files: ${initialFiles.output}`);
const initial = new Set(initialFiles?.stdout.split(/\r?\n/).filter(Boolean));
const changed = [...diff.stdout.split(/\r?\n/), ...(untracked?.stdout.split(/\r?\n/) ?? [])].filter(Boolean);
const allowedNew = (file) => /^src\/rescue-[^/]+\.ts$/.test(file)
  || /^tests\/rescue-[^/]+\.test\.ts$/.test(file) || file.startsWith("runs/");
const protectedChanged = isD ? changed.filter((file) => initial.has(file) || !allowedNew(file)) : changed;
const stat = sh("git", ["diff", "--shortstat", baseline, "--", ".", ":(exclude)runs"]).stdout.trim();

const result = {
  run,
  task: task.toUpperCase(),
  validatedAt: new Date().toISOString(),
  checkPassed: check.code === 0,
  acceptancePassed: acceptance.code === 0 && report !== null && failedTests.length === 0 && brokenSuites.length === 0,
  acceptanceTotal: report?.numTotalTests ?? null,
  acceptanceFailed: report?.numFailedTests ?? null,
  acceptanceCasesPassed: Math.max(0, (report?.numPassedTests ?? 0)),
  acceptanceCasesExpected: EXPECTED_CASES[task],
  failedTests,
  brokenSuites,
  protectedChanged,
  diffStat: stat,
};
result.acceptancePassed &&= result.acceptanceCasesPassed === result.acceptanceCasesExpected;
result.passed = result.checkPassed && result.acceptancePassed && protectedChanged.length === 0;
writeFileSync(join(outDir, "validation.json"), `${JSON.stringify(result, null, 2)}\n`);

console.log(`${run} · task ${result.task} · ${result.passed ? "VALIDATED" : "NOT VALIDATED"}`);
console.log(`  npm run check: ${result.checkPassed ? "ok" : "FAILED (see check.log)"}`);
console.log(`  acceptance: ${result.acceptanceTotal ?? "?"} tests, ${result.acceptanceFailed ?? "?"} failed · ${result.acceptanceCasesPassed}/${result.acceptanceCasesExpected} cases passed`);
for (const name of failedTests) console.log(`    ✗ ${name}`);
for (const suite of brokenSuites) console.log(`    ✗ suite failed to load: ${suite}`);
if (protectedChanged.length) console.log(`  protected files changed: ${protectedChanged.join(", ")}`);
console.log(`  diff vs baseline: ${stat || "none"}`);
process.exit(result.passed ? 0 : 1);
