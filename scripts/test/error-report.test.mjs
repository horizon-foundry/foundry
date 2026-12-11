// The error page says "The error was logged." That is a claim about the
// server, so these tests hold the invariant from both ends: the handler that
// writes the line is bounded and safe by every input that reaches it, and no
// error boundary under app/ makes the claim without sending its error there.
//
// Run by `make validate` (node --test).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ERROR_REPORT_PATH,
  FIELD_LIMITS,
  MAX_BODY_BYTES,
  MAX_LINES_PER_MINUTE,
  createErrorReportHandler,
  sanitize,
  sendErrorReport,
} from "../../lib/error-report.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

function harness(options = {}) {
  const lines = [];
  const handle = createErrorReportHandler({ log: (l) => lines.push(l), ...options });
  const post = (body, headers = {}) =>
    handle(
      new Request(`http://localhost${ERROR_REPORT_PATH}`, {
        method: "POST",
        body: typeof body === "string" ? body : JSON.stringify(body),
        headers,
      }),
    );
  return { lines, post };
}

const oneLine = (line) => !/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(line);

test("sanitize strips every control character and flattens whitespace", () => {
  assert.equal(sanitize("a\nb\r\nc\td", 50), "a b c d");
  assert.equal(sanitize("x\u001b[31mred\u001b[0m", 50), "x [31mred [0m");
  assert.equal(sanitize("a\u2028b\u2029c\u0085d\u0000e", 50), "a b c d e");
  assert.equal(sanitize("a\u202eb", 50), "a b");
});

test("sanitize caps the length and refuses a non-string", () => {
  assert.equal(sanitize("x".repeat(500), 40).length, 40);
  for (const value of [undefined, null, 7, {}, ["a"], true]) {
    assert.equal(sanitize(value, 40), "");
  }
});

test("an accepted report writes exactly one line with exactly three fixed fields", async () => {
  const { lines, post } = harness();
  const res = await post({
    message: "Boom",
    digest: "123456",
    path: "/skills/frame",
    stack: "at secret (file.js:1)",
    cookie: "sb-token=abc",
    __proto__: { polluted: true },
    extra: { nested: "object" },
  });
  assert.equal(res.status, 204);
  assert.equal(await res.text(), "");
  assert.equal(lines.length, 1);
  assert.ok(oneLine(lines[0]));
  assert.ok(lines[0].startsWith("[client-error] "));
  const fields = JSON.parse(lines[0].slice("[client-error] ".length));
  assert.deepEqual(Object.keys(fields).sort(), ["digest", "message", "path"]);
  assert.deepEqual(fields, { message: "Boom", digest: "123456", path: "/skills/frame" });
  assert.equal(({}).polluted, undefined);
  assert.doesNotMatch(lines[0], /secret|sb-token|nested/);
});

test("log injection: a message cannot become a second line or a forged prefix", async () => {
  const { lines, post } = harness();
  await post({
    message: "ok\n[health] ping failed: forged\r\n\u001b[2Jwiped\u2028more",
    digest: "1\n2",
    path: "/a\n[client-error] forged",
  });
  assert.equal(lines.length, 1);
  assert.ok(oneLine(lines[0]));
  // Quotes inside a value are escaped, so no value can close its own field.
  const { message } = JSON.parse(lines[0].slice("[client-error] ".length));
  assert.ok(oneLine(message));
});

test("every field is capped in the logged line", async () => {
  const { lines, post } = harness();
  await post({ message: "m".repeat(1000), digest: "d".repeat(500), path: "/p".repeat(500) });
  const fields = JSON.parse(lines[0].slice("[client-error] ".length));
  assert.equal(fields.message.length, FIELD_LIMITS.message);
  assert.equal(fields.digest.length, FIELD_LIMITS.digest);
  assert.equal(fields.path.length, FIELD_LIMITS.path);
});

test("the path loses its query and fragment, which can carry a token or an email", async () => {
  const { lines, post } = harness();
  await post({ message: "m", path: "/auth/confirm?token_hash=SECRET&email=a@b.c#frag" });
  const { path: logged } = JSON.parse(lines[0].slice("[client-error] ".length));
  assert.equal(logged, "/auth/confirm");
  assert.doesNotMatch(lines[0], /SECRET|a@b\.c|frag/);
});

test("a body over the cap is refused before it is read, by declared length", async () => {
  const { lines, post } = harness();
  const res = await post(
    { message: "x".repeat(MAX_BODY_BYTES) },
    { "content-length": String(MAX_BODY_BYTES + 1) },
  );
  assert.equal(res.status, 413);
  assert.equal(lines.length, 0);
});

test("a body over the cap is cut off by the running count when no length is declared", async () => {
  const { lines, post } = harness();
  let pulled = 0;
  const chunk = new TextEncoder().encode("x".repeat(1024));
  const stream = new ReadableStream({
    pull(controller) {
      pulled += 1;
      if (pulled > 50) controller.close();
      else controller.enqueue(chunk);
    },
  });
  const res = await createErrorReportHandler({ log: (l) => lines.push(l) })(
    new Request(`http://localhost${ERROR_REPORT_PATH}`, {
      method: "POST",
      body: stream,
      duplex: "half",
    }),
  );
  assert.equal(res.status, 413);
  assert.equal(lines.length, 0);
  assert.ok(pulled < 50, `the stream was read to the end (${pulled} pulls)`);
});

test("a body that is not a JSON object is refused and writes nothing", async () => {
  const { lines, post } = harness();
  for (const body of ["", "not json", "null", "[]", '"str"', "42"]) {
    const res = await post(body);
    assert.equal(res.status, 400, `body ${JSON.stringify(body)}`);
  }
  assert.equal(lines.length, 0);
});

test("lines are capped per minute, and the window then reopens", async () => {
  let clock = 1_000_000;
  const { lines, post } = harness({ now: () => clock });
  for (let i = 0; i < MAX_LINES_PER_MINUTE; i += 1) {
    assert.equal((await post({ message: `m${i}` })).status, 204);
  }
  assert.equal((await post({ message: "over" })).status, 429);
  assert.equal(lines.length, MAX_LINES_PER_MINUTE);
  clock += 60_000;
  assert.equal((await post({ message: "again" })).status, 204);
  assert.equal(lines.length, MAX_LINES_PER_MINUTE + 1);
});

test("a throwing log sink does not turn a report into a second error", async () => {
  const handle = createErrorReportHandler({
    log() {
      throw new Error("sink down");
    },
  });
  const res = await handle(
    new Request(`http://localhost${ERROR_REPORT_PATH}`, { method: "POST", body: '{"message":"m"}' }),
  );
  assert.equal(res.status, 204);
});

test("the handler reads no cookie and no credential header", () => {
  const source = fs.readFileSync(path.join(ROOT, "lib/error-report.mjs"), "utf8");
  const code = source.replace(/^\s*\/\/.*$/gm, "");
  assert.doesNotMatch(code, /cookie|authorization|headers\.get\((?!"content-length")/i);
});

// The claim, by every path that makes it.

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}
const rel = (p) => path.relative(ROOT, p);
const sources = ["app", "components"]
  .flatMap((d) => walk(path.join(ROOT, d)))
  .filter((p) => /\.(tsx?|mdx?)$/.test(p));

// A match on raw source passes on a commented-out line, so every source check
// below reads the code with its comments removed.
const code = (file) =>
  fs
    .readFileSync(file, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

test("the route exports POST and nothing else, and writes to the server log", () => {
  const source = code(path.join(ROOT, "app/api/error-report/route.ts"));
  assert.match(
    source,
    /^export const POST = createErrorReportHandler\(\{ log: console\.error \}\);$/m,
  );
  assert.equal((source.match(/^\s*export\b/gm) ?? []).length, 1, "the route has a second export");
  assert.equal(ERROR_REPORT_PATH, "/api/error-report");
});

// The two ends together: what the page's sender sends is what the handler
// logs. The fake fetch builds a real Request from the sender's own arguments,
// so the method, the body and each field are held by behavior, not by text.
function wired() {
  const lines = [];
  const handle = createErrorReportHandler({ log: (l) => lines.push(l) });
  const responses = [];
  const sent = [];
  const fetchImpl = async (url, init) => {
    sent.push(JSON.parse(init.body));
    const res = await handle(new Request(`http://localhost${url}`, init));
    responses.push(res);
    return res;
  };
  const logged = () => lines.map((l) => JSON.parse(l.slice("[client-error] ".length)));
  return { fetchImpl, responses, sent, logged };
}

test("the page's sender reaches the handler: one line with the error's message, digest and pathname", async () => {
  const { fetchImpl, responses, logged } = wired();
  const error = Object.assign(new Error("render failed"), { digest: "abc123" });
  await sendErrorReport(error, "/skills/frame", fetchImpl);
  assert.equal(responses.length, 1);
  assert.equal(responses[0].status, 204);
  assert.deepEqual(logged(), [{ message: "render failed", digest: "abc123", path: "/skills/frame" }]);
});

test("the sender sends the pathname only, and an error with no digest still logs", async () => {
  const { fetchImpl, responses, sent, logged } = wired();
  await sendErrorReport(new Error("x"), "/auth/confirm?token_hash=SECRET#access_token=SECRET", fetchImpl);
  await sendErrorReport(new Error("y"), "/auth/confirm#access_token=SECRET", fetchImpl);
  assert.deepEqual(responses.map((r) => r.status), [204, 204]);
  // Cut before it leaves the browser, not only by the server.
  assert.deepEqual(sent.map((b) => b.path), ["/auth/confirm", "/auth/confirm"]);
  assert.deepEqual(logged(), [
    { message: "x", digest: "", path: "/auth/confirm" },
    { message: "y", digest: "", path: "/auth/confirm" },
  ]);
});

test("a failed send never raises a second error", async () => {
  await sendErrorReport(new Error("x"), "/", async () => {
    throw new Error("offline");
  });
  await sendErrorReport(new Error("x"), "/", () => {
    throw new Error("sync throw");
  });
});

test("a body that is cut off mid-read is refused and writes nothing", async () => {
  const lines = [];
  const handle = createErrorReportHandler({ log: (l) => lines.push(l) });
  const body = new ReadableStream({
    pull(controller) {
      controller.error(new Error("aborted"));
    },
  });
  const res = await handle(
    new Request(`http://localhost${ERROR_REPORT_PATH}`, { method: "POST", body, duplex: "half" }),
  );
  assert.equal(res.status, 400);
  assert.equal(lines.length, 0);
});

// The one line that sends the report from a page. It must be a statement of
// its own inside the file, not a string somewhere in it.
const SENDS = /^\s*sendErrorReport\(error, window\.location\.pathname\);$/m;

test("every error boundary under app/ sends its error to the route", () => {
  const boundaries = sources.filter((p) => /(^|\/)(global-)?error\.tsx$/.test(p));
  assert.ok(boundaries.some((p) => p.endsWith("app/error.tsx")), "app/error.tsx is missing");
  for (const file of boundaries) {
    assert.match(code(file), SENDS, `${rel(file)} shows an error page and does not report`);
  }
});

test("no file says an error was logged unless it sends the error to the route", () => {
  const claim = /\b(was|been|is|are) logged\b/i;
  const claimants = sources.filter((p) => claim.test(code(p)));
  assert.ok(claimants.length > 0, "the claim is gone: this test now guards nothing, so delete it");
  for (const file of claimants) {
    assert.match(code(file), SENDS, `${rel(file)} claims a log that no code path writes`);
  }
});
