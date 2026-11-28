#!/usr/bin/env node
// Usage: node scripts/validate.mjs --task a|b|c|d-court|d-long|e-s|e-m|e-l --run A1 --acceptance <dir>
// Runs from the root of a run worktree. Writes runs/<run>/validation.json.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, value, i, all) => (value.startsWith("--") ? [...pairs, [value.slice(2), all[i + 1]]] : pairs), []),
);
const task = (args.task ?? "").toLowerCase();
const run = args.run;
const acceptanceRoot = args.acceptance && resolve(args.acceptance);
const smallModules = ["customs", "slots", "permits", "reservations"];
const mediumModules = [...smallModules, "fuel", "inventory", "route", "invoice", "cooling", "vouchers", "charging", "maintenance"];
const largeModules = [...mediumModules, "packing", "weather", "staffing", "returns", "messages", "seals",
  "tolls", "emissions", "rations", "beacons", "awards", "delays"];
const eLevels = { "e-s": smallModules, "e-m": mediumModules, "e-l": largeModules, e: largeModules };
if (!["a", "b", "c", "d-court", "d-long", ...Object.keys(eLevels)].includes(task)
  || !run || !/^[\w-]+$/.test(run) || !acceptanceRoot) {
  console.error("Usage: node scripts/validate.mjs --task a|b|c|d-court|d-long|e-s|e-m|e-l --run <id> --acceptance <dir>");
  process.exit(2);
}
const isD = task.startsWith("d-");
const isE = Object.hasOwn(eLevels, task);
const completeProtection = isD || isE;
const baseline = isD ? "baseline-d" : isE ? "baseline-e" : "baseline";
const suiteDir = join(acceptanceRoot, isE ? "task-e" : `task-${task}`);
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
const EXPECTED_CASES = {
  a: 15, b: 13, c: 28, "d-court": 18, "d-long": 42,
  "e-s": 72, "e-m": 217, "e-l": 433, e: 433,
};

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
// For E, don't leave hidden test names in a candidate worktree after validation.
const reportDir = isE ? mkdtempSync(join(tmpdir(), "atelier-acceptance-")) : outDir;
const reportFile = join(reportDir, "acceptance.json");
let acceptance;
let report = null;
mkdirSync("acceptance");
try {
  if (isE) {
    cpSync(join(suiteDir, "exports.ts"), join("acceptance", "exports.ts"), { force: false, errorOnExist: true });
    for (const name of eLevels[task]) {
      cpSync(join(suiteDir, `${name}.test.ts`), join("acceptance", `${name}.test.ts`), { force: false, errorOnExist: true });
    }
  } else {
    cpSync(suiteDir, "acceptance", { recursive: true, force: false, errorOnExist: true });
  }
  const reportOption = `--outputFile=${reportFile}`;
  acceptance = sh("npx", ["vitest", "run", "acceptance", "--reporter=json",
    process.platform === "win32" ? `"${reportOption}"` : reportOption]);
  if (existsSync(reportFile)) report = JSON.parse(readFileSync(reportFile, "utf8"));
} finally {
  rmSync("acceptance", { recursive: true, force: true });
  if (isE) rmSync(reportDir, { recursive: true, force: true });
}
const failedTests = (report?.testResults ?? [])
  .flatMap((file) => file.assertionResults ?? [])
  .filter((t) => t.status !== "passed")
  .map((t) => t.fullName);
// A suite that cannot even load (missing module, type error at import) reports no tests.
const brokenSuites = (report?.testResults ?? [])
  .filter((file) => file.status === "failed" && !(file.assertionResults ?? []).length)
  .map((file) => `${file.name.split(/[\\/]/).pop()}: ${(file.message ?? "").split("\n")[0]}`);

// 3. Files the brief forbids touching, compared with the baseline tag (new untracked files included).
if (!completeProtection) sh("git", ["add", "--all", "--intent-to-add"]);
const diff = sh("git", ["diff", "--name-only", baseline, "--", ...(completeProtection ? [] : PROTECTED[task])]);
if (diff.code !== 0) throw new Error(`Cannot compare protected files: ${diff.output}`);
const untracked = completeProtection ? sh("git", ["ls-files", "--others", "--exclude-standard"]) : null;
if (untracked && untracked.code !== 0) throw new Error(`Cannot enumerate untracked files: ${untracked.output}`);
const initialFiles = completeProtection ? sh("git", ["ls-tree", "-r", "--name-only", baseline]) : null;
if (initialFiles && initialFiles.code !== 0) throw new Error(`Cannot enumerate baseline files: ${initialFiles.output}`);
const initial = new Set(initialFiles?.stdout.split(/\r?\n/).filter(Boolean));
const changed = [...diff.stdout.split(/\r?\n/), ...(untracked?.stdout.split(/\r?\n/) ?? [])].filter(Boolean);
const allowedNew = (file) => isE
  ? eLevels[task].some((name) => file === `src/tour/${name}.ts`)
    || /^tests\/tour-[^/]+\.test\.ts$/.test(file) || file.startsWith("runs/")
  : /^src\/rescue-[^/]+\.ts$/.test(file)
    || /^tests\/rescue-[^/]+\.test\.ts$/.test(file) || file.startsWith("runs/");
const protectedChanged = completeProtection
  ? changed.filter((file) => !(isE && file === "src/tour/index.ts") && (initial.has(file) || !allowedNew(file)))
  : changed;
if (isE) {
  const ts = await import("typescript");
  const indexContents = existsSync("src/tour/index.ts") ? readFileSync("src/tour/index.ts", "utf8") : null;
  const index = indexContents === null ? null : ts.createSourceFile("index.ts", indexContents, ts.ScriptTarget.Latest, true);
  const moduleNames = largeModules;
  const modules = new Set(["./types", ...eLevels[task].map((name) => `./${name}`)]);
  const valid = index !== null && index.parseDiagnostics.length === 0 && index.statements.every((statement) =>
    ts.isExportDeclaration(statement) && statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier)
    && modules.has(statement.moduleSpecifier.text)
    && (!statement.exportClause || ts.isNamedExports(statement.exportClause)));
  if (!valid && !protectedChanged.includes("src/tour/index.ts")) protectedChanged.push("src/tour/index.ts");
  const modulePaths = new Set(moduleNames.map((name) => resolve("src", "tour", name).toLowerCase()));
  for (const name of moduleNames) {
    const file = `src/tour/${name}.ts`;
    if (!existsSync(file)) continue;
    const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
    let crossImport = false;
    const visit = (node) => {
      let specifier;
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) specifier = node.moduleSpecifier;
      if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) specifier = node.moduleReference.expression;
      if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword
        || (ts.isIdentifier(node.expression) && node.expression.text === "require"))) specifier = node.arguments[0];
      if (specifier && ts.isStringLiteral(specifier) && specifier.text.startsWith(".")) {
        const target = resolve(dirname(file), specifier.text).replace(/\.(?:[cm]?[jt]s)$/, "").toLowerCase();
        if (target !== resolve("src", "tour", name).toLowerCase() && modulePaths.has(target)) crossImport = true;
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
    if (crossImport && !protectedChanged.includes(file)) protectedChanged.push(file);
  }
}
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
  failedTests: isE ? [] : failedTests,
  brokenSuites: isE ? [] : brokenSuites,
  protectedChanged,
  diffStat: stat,
};
result.acceptancePassed &&= result.acceptanceCasesPassed === result.acceptanceCasesExpected;
result.passed = result.checkPassed && result.acceptancePassed && protectedChanged.length === 0;
writeFileSync(join(outDir, "validation.json"), `${JSON.stringify(result, null, 2)}\n`);

console.log(`${run} · task ${result.task} · ${result.passed ? "VALIDATED" : "NOT VALIDATED"}`);
console.log(`  npm run check: ${result.checkPassed ? "ok" : "FAILED (see check.log)"}`);
console.log(`  acceptance: ${result.acceptanceTotal ?? "?"} tests, ${result.acceptanceFailed ?? "?"} failed · ${result.acceptanceCasesPassed}/${result.acceptanceCasesExpected} cases passed`);
if (!isE) {
  for (const name of failedTests) console.log(`    ✗ ${name}`);
  for (const suite of brokenSuites) console.log(`    ✗ suite failed to load: ${suite}`);
}
if (protectedChanged.length) console.log(`  ${isE ? "protected files or forbidden code" : "protected files changed"}: ${protectedChanged.join(", ")}`);
console.log(`  diff vs baseline: ${stat || "none"}`);
process.exit(result.passed ? 0 : 1);
