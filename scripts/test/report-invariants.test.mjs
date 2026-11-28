// Tests for the report invariant checker against the committed fixtures (see
// build-ports.mjs). The subject is the BUNDLED copy, skills/production-audit/
// validate-report-invariants.mjs, because that is the file an install runs; a
// test also asserts it is byte-identical to scripts/validate-report-invariants.mjs.
// Run by `make validate`:
//   node --test 'scripts/test/*.test.mjs'
//
// Per port, six things: the base is clean; the committed port equals
// base + break (drift fails); the port passes ajv; the script fails it with
// exactly its manifest rules; expectedLevel gives the manifest level; and
// base + break + fix passes. The script is the subject, so a port that
// failed ajv instead would prove nothing about the rules.
//
// Two groups sit at the end. The seven v4 originals (the loophole reports that
// passed both validators before v5) must fail both, which proves only the
// version gate; the ports prove the rules. The installed-shape group runs every
// fixture through the bundled script the way a stranger's install runs it.

import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { createRequire } from "node:module";
import { join } from "node:path";
import { test } from "node:test";

import { check, expectedLevel } from "../../skills/production-audit/validate-report-invariants.mjs";
import { EXAMPLES, ROOT, applyPatch, readBase, readManifest, serialize } from "./build-ports.mjs";

// ajv 8 ships nested under ajv-cli (the repo's only ajv dependency); load the
// same copy `make validate` reaches through npx.
const Ajv = createRequire(createRequire(import.meta.url).resolve("ajv-cli/package.json"))("ajv/dist/2020").default;
const validateSchema = new Ajv({ allErrors: true }).compile(JSON.parse(readFileSync(join(ROOT, "skills/production-audit/audit-report.schema.json"), "utf8")));
const BUNDLED = join(ROOT, "skills/production-audit/validate-report-invariants.mjs");
const run = (...args) => spawnSync("node", [...args], { encoding: "utf8", cwd: ROOT });

const base = readBase();
const manifest = readManifest();
const ruleSet = (report) => [...new Set(check(report).map((f) => f.rule))].sort();
const onDisk = (rel) => readFileSync(join(ROOT, rel), "utf8");
const schemaErrors = (doc) => (validateSchema(doc) ? [] : validateSchema.errors.map((e) => `${e.instancePath} ${e.message}`));

test("the base passes ajv and every rule, and computes its declared level", () => {
  assert.deepEqual(schemaErrors(base), []);
  assert.deepEqual(check(base), []);
  assert.equal(expectedLevel(base), manifest.base.level);
  assert.equal(base.verdict.level, manifest.base.level);
});

for (const port of manifest.ports) {
  test(`port ${port.letter} (${port.name}) fails with exactly ${port.rules.join(", ")} and computes ${port.level}`, () => {
    const broken = applyPatch(base, port.break);
    // 2. the committed file is base + break, byte for byte
    assert.equal(onDisk(`schema/examples/must-fail/${port.file}`), serialize(broken), `${port.file} differs from base + break; run build-ports.mjs --write`);
    // 3. it passes ajv, so the failure below is the script's
    assert.deepEqual(schemaErrors(broken), []);
    // 4. the script fails it with exactly its rule set
    assert.deepEqual(ruleSet(broken), [...port.rules].sort());
    // 5. the computed level
    assert.equal(expectedLevel(broken), port.level);
    // 6. the fix repairs it
    const fixed = applyPatch(broken, port.fix);
    assert.deepEqual(schemaErrors(fixed), []);
    assert.deepEqual(check(fixed), []);
  });
}

for (const c of manifest.mustPass) {
  test(`must-pass ${c.file} passes and computes ${c.level}`, () => {
    const doc = applyPatch(base, c.patch);
    assert.equal(onDisk(`schema/examples/must-pass/${c.file}`), serialize(doc), `${c.file} differs from base + patch; run build-ports.mjs --write`);
    assert.deepEqual(schemaErrors(doc), []);
    assert.deepEqual(check(doc), []);
    assert.equal(expectedLevel(doc), c.level);
    assert.equal(doc.verdict.level, c.level);
    // A quoted field passes by default and fails the whole-file --publish check.
    const published = check(doc, { publish: true }).map((f) => f.rule);
    assert.deepEqual(published, c.failsPublish ? ["content"] : [], `${c.file} under --publish`);
  });
}

test("no committed fixture sits outside the manifest", () => {
  const listed = new Set(manifest.ports.map((p) => p.file));
  for (const f of readdirSync(join(EXAMPLES, "must-fail")).filter((f) => f.endsWith(".json") && f !== "expected.json"))
    assert.ok(listed.has(f), `must-fail/${f} is not in expected.json`);
  const listedPass = new Set(manifest.mustPass.map((c) => c.file));
  for (const f of readdirSync(join(EXAMPLES, "must-pass")).filter((f) => f.endsWith(".json")))
    assert.ok(listedPass.has(f), `must-pass/${f} is not in expected.json`);
});

test("port G: each core dimension excluded as not-applicable fails core-applies, and only that", () => {
  for (const dim of ["security", "concurrency", "reliability", "infra"]) {
    const doc = structuredClone(base);
    doc.meta.scope.dimensions = doc.meta.scope.dimensions.filter((d) => d !== dim);
    doc.meta.scope.excludedDimensions = [{ dimension: dim, status: "not-applicable", reason: "Claimed to have no such surface." }];
    assert.deepEqual(schemaErrors(doc), []);
    assert.deepEqual(ruleSet(doc), ["core-applies"], dim);
  }
});

test("a conditional dimension excluded as not-applicable is allowed", () => {
  const doc = structuredClone(base);
  doc.meta.scope.dimensions = doc.meta.scope.dimensions.filter((d) => d !== "data-migration-safety");
  doc.meta.scope.excludedDimensions = [{ dimension: "data-migration-safety", status: "not-applicable", reason: "No datastore." }];
  assert.deepEqual(check(doc), []);
  assert.equal(expectedLevel(doc), "safe-to-ship");
});

test("the level reads dates against meta.date only", () => {
  const waived = (revisit, metaDate) => {
    const doc = structuredClone(base);
    doc.meta.date = metaDate;
    doc.shipGates[1] = { gate: "instrumentation", disposition: "waived", waiver: { reason: "Deferred.", owner: "owner", revisit }, status: "not-assessed", note: "Not exercised." };
    doc.notAssessed = [{ check: "Funnel", howToVerify: "Walk it.", gate: "instrumentation" }];
    return doc;
  };
  assert.equal(expectedLevel(waived("2026-11-02", "2026-11-02")), "safe-to-ship", "a waiver holds through its revisit date");
  assert.equal(expectedLevel(waived("2026-11-01", "2026-11-02")), "cannot-certify", "the day after, the gate counts as required and not-assessed");
});

test("a proposed policy makes every gate required, and fails a gate that is not", () => {
  const doc = structuredClone(base);
  doc.meta.releasePolicy = { source: "proposed" };
  assert.deepEqual(check(doc), []);
  doc.shipGates[1] = { gate: "instrumentation", disposition: "optional", status: "not-assessed", note: "Not exercised." };
  doc.notAssessed = [{ check: "Funnel", howToVerify: "Walk it.", gate: "instrumentation" }];
  assert.deepEqual(ruleSet(doc), ["gate-policy", "verdict-level"]);
  assert.equal(expectedLevel(doc), "cannot-certify");
});

test("a met gate with no record reads as at-risk, and at-risk with nothing cited reads as not-assessed", () => {
  const doc = structuredClone(base);
  delete doc.shipGates[0].record;
  assert.equal(expectedLevel(doc), "cannot-certify", "no gate-tagged evidence: not-assessed");
  doc.strengths.push({ area: "Mobile layout", note: "Static layout checks passed.", gate: "mobile" });
  assert.equal(expectedLevel(doc), "ship-with-known-risks", "evidence for what ran: at-risk");
});

test("acceptance: a High risk accepts, a lapsed or Critical one does not", () => {
  const high = (revisit, severity = "high") => {
    const doc = structuredClone(base);
    doc.findings = [
      {
        id: "SEC-01", kind: "risk", severity, category: "security", dimension: "security",
        location: { file: "lib/a.ts", line: 3 }, issue: "Issue.", impact: "Impact.", evidence: "lib/a.ts:3 the line.",
        recommendedFix: "Fix it.", confidence: "code-traced", verification: { status: "confirmed", method: "fresh-subagent" },
        acceptance: { acceptedBy: "owner", date: "2026-10-01", revisit, record: "PRODUCT.md:10" },
      },
    ];
    doc.stats.bySeverity[severity] = 1;
    doc.stats.byDimension.security = 1;
    doc.stats.verification.confirmed = 1;
    doc.verdict.blockingFindingIds = ["SEC-01"];
    return doc;
  };
  const accepted = high("2026-12-01");
  accepted.verdict.level = "ship-with-known-risks";
  assert.deepEqual(check(accepted), []);
  assert.equal(expectedLevel(accepted), "ship-with-known-risks");

  const lapsed = high("2026-10-15");
  lapsed.verdict.level = "do-not-ship";
  assert.deepEqual(check(lapsed), [], "a lapsed acceptance counts as none");
  assert.equal(expectedLevel(lapsed), "do-not-ship");

  const critical = high("2026-12-01", "critical");
  critical.verdict.level = "do-not-ship";
  assert.deepEqual(ruleSet(critical), ["acceptance-valid"]);
  assert.equal(expectedLevel(critical), "do-not-ship");
});

test("scoped runs: a dimension run can say no and never yes, and a quick run settles nothing", () => {
  const dimensionRun = (status) => {
    const doc = structuredClone(base);
    doc.meta.scope.invocation = "dimension";
    doc.meta.scope.dimensions = ["security"];
    doc.meta.scope.excludedDimensions = doc.meta.scope.excludedDimensions ?? [];
    for (const d of base.meta.scope.dimensions.filter((d) => d !== "security"))
      doc.meta.scope.excludedDimensions.push({ dimension: d, status: "not-in-scope", reason: "A dimension run covers one dimension." });
    doc.strengths = [doc.strengths[0]];
    doc.shipGates = [
      { gate: "mobile", disposition: "required", status: "not-assessed", note: "A scoped run assesses no gate." },
      { gate: "instrumentation", disposition: "required", status: "not-assessed", note: "A scoped run assesses no gate." },
    ];
    doc.notAssessed = [
      { check: "Device checks", howToVerify: "Run the full audit.", gate: "mobile" },
      { check: "Funnel", howToVerify: "Run the full audit.", gate: "instrumentation" },
    ];
    const verification =
      status === "confirmed"
        ? { status, method: "fresh-subagent" }
        : status === "inconclusive"
          ? { status, method: "fresh-subagent", refutationNotes: "The skeptic could not settle whether the route is reachable." }
          : { status };
    doc.findings = [
      {
        id: "SEC-01", kind: "risk", severity: "critical", category: "security", dimension: "security",
        location: { file: "lib/a.ts", line: 3 }, issue: "Issue.", impact: "Impact.", evidence: "lib/a.ts:3 the line.",
        recommendedFix: "Fix it.", confidence: "code-traced", verification,
      },
    ];
    doc.stats.bySeverity.critical = 1;
    doc.stats.byDimension.security = 1;
    if (status in doc.stats.verification) doc.stats.verification[status] = 1;
    doc.verdict.blockingFindingIds = ["SEC-01"];
    return doc;
  };
  const no = dimensionRun("confirmed");
  no.verdict.level = "do-not-ship";
  assert.deepEqual(check(no), []);
  const unsettled = dimensionRun("inconclusive");
  unsettled.verdict.level = "cannot-certify";
  assert.deepEqual(check(unsettled), []);
  const yes = dimensionRun("inconclusive");
  yes.verdict.level = "safe-to-ship";
  assert.deepEqual(ruleSet(yes), ["scoped-level"]);

  // The floor binds a dimension run: an unverified Critical risk fails it.
  const unverified = dimensionRun("not-verified");
  unverified.verdict.level = "cannot-certify";
  assert.deepEqual(ruleSet(unverified), ["verification-floor"]);

  // A quick run runs no skeptic, so the floor does not bind it, and it always computes cannot-certify.
  const quick = dimensionRun("not-verified");
  quick.meta.scope.invocation = "quick";
  quick.meta.scope.dimensions = ["security", "reliability"];
  quick.meta.scope.excludedDimensions = quick.meta.scope.excludedDimensions.filter((e) => e.dimension !== "reliability");
  quick.strengths.push(base.strengths[2]);
  assert.equal(expectedLevel(quick), "cannot-certify");
  quick.verdict.level = "cannot-certify";
  assert.deepEqual(check(quick), []);
  // Even a settled Critical on a quick run reads cannot-certify: a quick run can never say do-not-ship.
  quick.findings[0].verification = { status: "confirmed", method: "fresh-subagent" };
  quick.stats.verification.confirmed = 1;
  assert.equal(expectedLevel(quick), "cannot-certify");
});

test("finding rules: each fails by itself, whatever the path to the finding", () => {
  const withFinding = (over, stats = {}) => {
    const doc = structuredClone(base);
    doc.findings = [
      {
        id: "REL-01", kind: "improvement", severity: "low", category: "reliability", dimension: "reliability",
        location: { file: "lib/a.ts", line: 3 }, issue: "Issue.", impact: "Impact.", evidence: "lib/a.ts:3 the line.",
        recommendedFix: "Fix it.", confidence: "code-traced", verification: { status: "not-verified" }, ...over,
      },
    ];
    const f = doc.findings[0];
    doc.stats.bySeverity[f.severity] = 1;
    doc.stats.byDimension[f.dimension] = 1;
    if (f.verification.status in doc.stats.verification) doc.stats.verification[f.verification.status] = 1;
    for (const [k, v] of Object.entries(stats)) doc.stats.bySeverity[k] = v;
    doc.verdict.blockingFindingIds = f.kind === "risk" && f.severity !== "low" ? [f.id] : [];
    return doc;
  };
  const rules = (doc, level) => {
    doc.verdict.level = level;
    assert.deepEqual(schemaErrors(doc), []);
    return ruleSet(doc);
  };
  // severity-kind: a Low filed as a risk is mis-kinded, and a Medium filed either way is not
  assert.deepEqual(rules(withFinding({ kind: "risk" }), "safe-to-ship"), ["severity-kind", "verification-floor"]);
  const mediumRisk = withFinding({ kind: "risk", severity: "medium", verification: { status: "confirmed", method: "fresh-subagent" } });
  assert.deepEqual(rules(mediumRisk, "ship-with-known-risks"), []);
  // kind-basis and kind-settled: a Medium improvement says why, and is settled
  const mediumImprovement = (over) => withFinding({ severity: "medium", verification: { status: "confirmed", method: "fresh-subagent" }, ...over });
  assert.deepEqual(rules(mediumImprovement({}), "safe-to-ship"), ["kind-basis"]);
  assert.deepEqual(rules(mediumImprovement({ kindBasis: "No harm path in this release." }), "safe-to-ship"), []);
  assert.deepEqual(rules(mediumImprovement({ kindBasis: "x", verification: { status: "not-verified" } }), "safe-to-ship"), ["verification-floor", "kind-settled"].sort());
  // verification-notes: an upgraded finding states why
  assert.deepEqual(rules(withFinding({ verification: { status: "upgraded", method: "fresh-subagent" } }), "safe-to-ship"), ["verification-notes"]);
  // evidence-anchored: a line, and evidence that names the file, for every anchored class
  for (const confidence of ["code-traced", "high-confidence"])
    for (const [over, label] of [
      [{ location: { file: "lib/a.ts" } }, "no line"],
      [{ evidence: "the route has no check" }, "evidence names no file"],
    ]) {
      const doc = withFinding({ confidence, assumption: "One assumption.", ...over });
      assert.deepEqual(rules(doc, "safe-to-ship"), ["evidence-anchored"], `${confidence}: ${label}`);
    }
  // needs-verification and configuration-confirmed are not anchored
  assert.deepEqual(rules(withFinding({ confidence: "needs-verification", location: { file: "lib/a.ts" }, evidence: "Needs a browser." }), "safe-to-ship"), []);
  // evidence-scope: a reproduction alone, or the class alone, fails a static run and passes a runtime pass
  assert.deepEqual(rules(withFinding({ reproduction: "Steps." }), "safe-to-ship"), ["evidence-scope"]);
  assert.deepEqual(rules(withFinding({ confidence: "runtime-reproduced" }), "safe-to-ship"), ["evidence-scope"]);
  const runtime = withFinding({ confidence: "runtime-reproduced", reproduction: "Steps." });
  runtime.meta.scope.runtimePass = true;
  runtime.meta.scope.runtime = { target: "https://staging.example.com", targetKind: "non-production", basisKind: "operator-named", basis: "The operator named it.", paymentKeyMode: "none", engines: ["chromium"], testAccounts: false };
  runtime.verdict.assessedScope = "static-plus-runtime";
  assert.deepEqual(rules(runtime, "safe-to-ship"), []);
  // stats: every count reconciles except refuted
  const miscounted = withFinding({});
  miscounted.stats.byDimension.reliability = 2;
  miscounted.stats.verification.confirmed = 1;
  assert.deepEqual(rules(miscounted, "safe-to-ship"), ["stats"]);
  const refuted = withFinding({});
  refuted.stats.verification.refuted = 7;
  assert.deepEqual(rules(refuted, "safe-to-ship"), [], "refuted findings are not in findings[]");
});

test("the script never reads the clock", () => {
  const source = readFileSync(BUNDLED, "utf8");
  assert.ok(!/Date\.now|new Date\(\)/.test(source));
});

test("the bundled copy is byte-identical to the canonical script and imports only node: builtins", () => {
  const canonical = readFileSync(join(ROOT, "scripts/validate-report-invariants.mjs"));
  assert.ok(canonical.equals(readFileSync(BUNDLED)), "run make sync-bundled");
  const imports = readFileSync(BUNDLED, "utf8").split("\n").filter((l) => /^import\b/.test(l));
  assert.ok(imports.length > 0);
  for (const line of imports) assert.match(line, /from "node:/, line);
  assert.ok(!/\bimport\s*\(|require\(/.test(readFileSync(BUNDLED, "utf8")), "no dynamic import or require");
});

test("em dashes: authored fields fail by default, quoted fields only under --publish", () => {
  const withIssue = (issue) => {
    const doc = structuredClone(base);
    doc.verdict.posture = issue;
    return doc;
  };
  assert.deepEqual(ruleSet(withIssue("A clear posture.")), []);
  assert.deepEqual(ruleSet(withIssue("A posture \u2014 with a dash.")), ["content"]);
});

test("the CLI: exit codes, the ok line, and no stack trace on a malformed report", () => {
  const dir = mkdtempSync(join(tmpdir(), "report-cli-"));
  try {
    // 2: no file argument, an unknown flag, an unreadable file
    assert.equal(run(BUNDLED).status, 2);
    assert.equal(run(BUNDLED, "--nope", join(ROOT, "schema/examples/sample-report.json")).status, 2);
    assert.equal(run(BUNDLED, join(dir, "missing.json")).status, 2);
    // 0: a pass prints "ok <file>"
    const sample = join(ROOT, "schema/examples/sample-report.json");
    const ok = run(BUNDLED, "--publish", sample);
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(ok.stdout, /^ok /m);
    // 1: a rule failure names its rule, and an empty or malformed report never prints a stack
    const cases = { "empty.json": "{}", "not-json.json": "{nope", "shapeless.json": JSON.stringify({ meta: { schemaVersion: 5 } }), "array.json": "[]" };
    for (const [name, text] of Object.entries(cases)) {
      const file = join(dir, name);
      writeFileSync(file, text);
      const r = run(BUNDLED, file);
      assert.equal(r.status, 1, `${name}: ${r.stderr}`);
      assert.match(r.stderr, /\[(schema-version|shape)\]/, name);
      assert.ok(!/^\s+at /m.test(r.stderr), `${name} printed a stack trace`);
    }
    // a report that fails a rule exits 1 with the rule ID
    const c = run(BUNDLED, join(ROOT, "schema/examples/must-fail/C-confirmed-critical-ships.json"));
    assert.equal(c.status, 1);
    assert.match(c.stderr, /\[verdict-level\]/);
    // through a symlink to the skill directory (how an install is laid out), the CLI still runs
    mkdirSync(join(dir, "skills"));
    symlinkSync(join(ROOT, "skills/production-audit"), join(dir, "skills/pa-link"));
    const linked = run(join(dir, "skills/pa-link/validate-report-invariants.mjs"), join(ROOT, "schema/examples/must-fail/C-confirmed-critical-ships.json"));
    assert.equal(linked.status, 1);
    assert.match(linked.stderr, /\[verdict-level\]/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the CLI: --publish fails a quoted em dash and a quoted path that the default run passes", () => {
  for (const name of ["quoted-em-dash.json", "quoted-path.json"]) {
    const file = join(ROOT, "schema/examples/must-pass", name);
    assert.equal(run(BUNDLED, file).status, 0, `${name} by default`);
    const published = run(BUNDLED, "--publish", file);
    assert.equal(published.status, 1, `${name} under --publish`);
    assert.match(published.stderr, /\[content\]/);
  }
});

test("build-ports.mjs writes nothing without --write, and the committed fixtures have no drift", () => {
  const script = join(ROOT, "scripts/test/build-ports.mjs");
  assert.ok(existsSync(script));
  execFileSync("node", [script], { stdio: "pipe" });
  execFileSync("node", [script, "--check"], { stdio: "pipe" });
});

// The seven loophole reports, byte copies of the evidence files. Pinned here so a
// checkout without the evidence directory still detects an edited copy.
const ORIGINALS = {
  "A-safe-with-critical-risk.json": "e7a57e6271bfda492921f01dcf841068abce0c743c6023b4277734861d15bcc0",
  "B-critical-improvement.json": "99a93ff823e0ee46982486069ba08e05c8f4477a377179ad60d8349fa7298711",
  "C-confirmed-critical-ships.json": "2269430c2a82ac5c86fd3ffce954d084cd23636ee606380f25da22d5d8a47580",
  "D-noship-no-reason.json": "c3e57ee0e7fde62262887d30e12c0cb1c7c8f7931f302385c22177411ad852c4",
  "E-runtime-claim-on-static.json": "b3993366745f24ddc1ddfb55f471414b3f7c17bdb559ed443acd00c894962f97",
  "F-quick-issues-safe.json": "d8acd1b0a3d0822b7918c0ff2729b32a53edfcf111e98031eadb2ab158c3bbe7",
  "G-security-excluded.json": "4ac447c02a0264fb0abed745e56ddb0af8571476e638cf86615c52ec95a7ce39",
};
const ORIGINALS_DIR = join(EXAMPLES, "must-fail/v4-originals");
const EVIDENCE_DIR = join(homedir(), ".claude/plans/foundry-skills-raw-analysis-evidence/loophole-reports");
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

test("the v4 originals directory holds exactly the seven loophole reports", () => {
  assert.deepEqual(readdirSync(ORIGINALS_DIR).sort(), Object.keys(ORIGINALS).sort());
});

for (const [name, pinned] of Object.entries(ORIGINALS)) {
  test(`v4 original ${name}: byte copy of the evidence, rejected by ajv and by the bundled script`, () => {
    const bytes = readFileSync(join(ORIGINALS_DIR, name));
    assert.equal(sha256(bytes), pinned, "the copy differs from the pinned sha256");
    // Where the evidence directory exists (the maintainer's machine), the copy must also match it.
    if (existsSync(join(EVIDENCE_DIR, name))) assert.equal(sha256(readFileSync(join(EVIDENCE_DIR, name))), pinned, "the evidence file changed");
    const doc = JSON.parse(bytes.toString("utf8"));
    assert.equal(doc.meta.schemaVersion, 4);
    // ajv (schemaVersion const 5) rejects it, on the version first
    assert.ok(schemaErrors(doc).some((e) => e.startsWith("/meta/schemaVersion")), "ajv does not reject the version");
    // the script rejects it, under rule schema-version
    assert.ok(check(doc).some((f) => f.rule === "schema-version"), "the script does not reject the version");
    const cli = run(BUNDLED, join(ORIGINALS_DIR, name));
    assert.equal(cli.status, 1);
    assert.match(cli.stderr, /\[schema-version\]/);
  });
}

// Installed shape. An install ships only skills/production-audit/, so the bundled
// script must give the same outcome for every fixture (a) from a copy of that
// directory in os.tmpdir() with no node_modules anywhere near it, (b) through a
// symlink to the repo's directory, which is how `make install` lays it out, and
// (c) from a working directory outside the repo. The environment carries only
// PATH, so a NODE_PATH cannot supply a module the install would lack.
const rulesIn = (stderr) => [...new Set([...stderr.matchAll(/^FAIL .*? \[([a-z-]+)\]: /gm)].map((m) => m[1]))].sort();
const SAMPLE = join(ROOT, "schema/examples/sample-report.json");

function installedCases() {
  const cases = [];
  for (const p of manifest.ports) cases.push({ label: `port ${p.letter}`, file: join(ROOT, "schema/examples/must-fail", p.file), args: [], status: 1, rules: [...p.rules].sort() });
  for (const name of Object.keys(ORIGINALS)) cases.push({ label: `original ${name}`, file: join(ORIGINALS_DIR, name), args: [], status: 1, rules: ["schema-version"] });
  for (const c of manifest.mustPass) {
    cases.push({ label: `must-pass ${c.file}`, file: join(ROOT, "schema/examples/must-pass", c.file), args: [], status: 0, rules: [] });
    if (c.failsPublish) cases.push({ label: `must-pass ${c.file} --publish`, file: join(ROOT, "schema/examples/must-pass", c.file), args: ["--publish"], status: 1, rules: ["content"] });
  }
  cases.push({ label: "sample --publish", file: SAMPLE, args: ["--publish"], status: 0, rules: [] });
  return cases;
}

function assertInstalledShape(script, cwd, mode) {
  const cases = installedCases();
  assert.ok(cases.length >= 23, "the case list is not empty");
  for (const c of cases) {
    const r = spawnSync("node", [script, ...c.args, c.file], { encoding: "utf8", cwd, env: { PATH: process.env.PATH } });
    assert.equal(r.status, c.status, `${mode}: ${c.label} exit ${r.status}: ${r.stderr}`);
    assert.deepEqual(rulesIn(r.stderr), c.rules, `${mode}: ${c.label} rules`);
    if (c.status === 0) assert.equal(r.stdout, `ok ${c.file}\n`, `${mode}: ${c.label} ok line`);
    assert.ok(!/^\s+at /m.test(r.stderr), `${mode}: ${c.label} printed a stack trace`);
  }
  return cases.length;
}

test("installed shape (copy): a copy of skills/production-audit/ in os.tmpdir() with no node_modules", () => {
  const dir = mkdtempSync(join(tmpdir(), "installed-copy-"));
  try {
    const skill = join(dir, "production-audit");
    cpSync(join(ROOT, "skills/production-audit"), skill, { recursive: true });
    assert.ok(!existsSync(join(skill, "node_modules")) && !existsSync(join(dir, "node_modules")), "the copy has no node_modules");
    assert.ok(existsSync(join(skill, "validate-report-invariants.mjs")));
    assertInstalledShape(join(skill, "validate-report-invariants.mjs"), dir, "copy");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("installed shape (symlink): through a symlink to the repo's skills/production-audit/", () => {
  const dir = mkdtempSync(join(tmpdir(), "installed-link-"));
  try {
    const link = join(dir, "production-audit");
    symlinkSync(join(ROOT, "skills/production-audit"), link);
    const script = join(link, "validate-report-invariants.mjs");
    assertInstalledShape(script, ROOT, "symlink");
    // Port C exits 1 through the link, naming its rule.
    const c = spawnSync("node", [script, join(ROOT, "schema/examples/must-fail/C-confirmed-critical-ships.json")], { encoding: "utf8", cwd: dir });
    assert.equal(c.status, 1);
    assert.match(c.stderr, /\[verdict-level\]/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("installed shape (cwd outside the repo): the bundled script run from an empty directory elsewhere", () => {
  const dir = mkdtempSync(join(tmpdir(), "installed-cwd-"));
  try {
    assert.ok(!dir.startsWith(ROOT), "the working directory is outside the repo");
    assertInstalledShape(BUNDLED, dir, "cwd-outside");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
