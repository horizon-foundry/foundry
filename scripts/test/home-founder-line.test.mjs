// The home page names who built the suite. The name once linked to an
// address that stopped answering, so the release would have shipped a dead
// link. These tests hold what replaced it: the name is plain text, LinkedIn is
// one link of its own, and the dead address is in no file the site is built
// from. No offline test can prove that a remote address answers.
//
// Run by `make validate` (node --test).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}
const code = (file) =>
  fs
    .readFileSync(file, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

test("the dead resume address is in no file the site is built from", () => {
  const files = ["app", "components", "lib"]
    .flatMap((d) => walk(path.join(ROOT, d)))
    .filter((p) => /\.(tsx?|mjs|css|mdx?)$/.test(p));
  for (const file of files) {
    assert.doesNotMatch(
      fs.readFileSync(file, "utf8"),
      /resume-chatgpt|RESUME_URL/,
      `${path.relative(ROOT, file)} names the dead address`,
    );
  }
});

test("LinkedIn is one link of its own, to the founder's profile", () => {
  const site = code(path.join(ROOT, "lib/site.ts"));
  assert.match(site, /^export const LINKEDIN_URL = "https:\/\/www\.linkedin\.com\/in\/craigjmartin\/";$/m);
  const page = code(path.join(ROOT, "app/page.tsx"));
  assert.equal((page.match(/href=\{LINKEDIN_URL\}/g) ?? []).length, 1);
});

test("the founder's name is plain text, inside no link", () => {
  const page = code(path.join(ROOT, "app/page.tsx"));
  const at = page.indexOf("Craig Martin");
  assert.ok(at > 0, "the home page no longer names the founder");
  assert.equal(page.indexOf("Craig Martin", at + 1), -1, "the name appears twice");
  const lastOpen = page.lastIndexOf("<a", at);
  const lastClose = page.lastIndexOf("</a>", at);
  assert.ok(lastOpen === -1 || lastClose > lastOpen, "the name stands inside a link");
});
