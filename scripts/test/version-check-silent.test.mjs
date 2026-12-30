// The version check promises "silence on any failure". curl's -S prints the
// error even with -s, so the promise breaks exactly when the host is down.
// Nothing else in this repo notices that flag: the version stamp and the URL
// are checked by `make validate`, and the flags are not.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";

const ROOT = new URL("../../", import.meta.url);
const commands = readdirSync(new URL("skills/", ROOT)).flatMap((name) => {
  const text = readFileSync(new URL(`skills/${name}/SKILL.md`, ROOT), "utf8");
  return text
    .split("\n")
    .filter((line) => line.includes("/api/version?"))
    .map((line) => ({ name, line }));
});

test("at least one skill carries the version check", () => {
  assert.ok(commands.length > 0);
});

// Run the real command against a dead address, with an empty home folder, and
// hold it to the promise: no output on either stream, and exit 0.
for (const { name, line } of commands) {
  test(`${name}: the version check says nothing when the host is unreachable`, () => {
    const dead = line.replace("https://foundry.thehorizonfoundry.com", "http://127.0.0.1:9");
    assert.notEqual(dead, line, "the command no longer calls the canonical host");
    const home = execFileSync("mktemp", ["-d"], { encoding: "utf8" }).trim();
    const out = execFileSync("sh", ["-c", `{ ${dead}\n} 2>&1`], {
      env: { PATH: process.env.PATH, HOME: home },
      encoding: "utf8",
    });
    assert.equal(out, "");
  });
}
