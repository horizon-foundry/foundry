#!/usr/bin/env node
// Builds the committed fixture reports from one base and a manifest of patches.
//
//   schema/examples/port-base.json            a clean v5 report (safe-to-ship)
//   schema/examples/must-fail/expected.json   per port: a break patch, a fix
//                                             patch, the exact rule set and the
//                                             computed level; plus the must-pass
//                                             patches
//   schema/examples/must-fail/<letter>-<name>.json, schema/examples/must-pass/*.json
//                                             base + patch, committed so a
//                                             reader can open each one
//
// Because the schema is complete, the base is written once. A later schema
// change edits the base and reruns this with --write; the test fails on any
// committed file that differs from base + patch.
//
// Usage: node scripts/test/build-ports.mjs --write   rewrite the committed files
//        node scripts/test/build-ports.mjs --check   list files that differ
// With no flag it does nothing, so a test runner that executes every file in
// this directory cannot rewrite the fixtures and hide drift.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const EXAMPLES = join(ROOT, "schema/examples");
export const BASE_PATH = join(EXAMPLES, "port-base.json");
export const MANIFEST_PATH = join(EXAMPLES, "must-fail/expected.json");

// One serializer for writing and for the byte comparison, so they cannot disagree.
// An em dash is written as the JSON escape \u2014, so a fixture that must carry
// one (a quoted source comment) never puts the character in a committed file.
export const serialize = (doc) => JSON.stringify(doc, null, 2).replaceAll("\u2014", "\\u2014") + "\n";

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
export const readBase = () => readJson(BASE_PATH);
export const readManifest = () => readJson(MANIFEST_PATH);

const decode = (token) => token.replaceAll("~1", "/").replaceAll("~0", "~");

// Applies a list of { path, value } sets and { path, delete: true } removals
// to a copy of doc. The parent of every path must already exist.
export function applyPatch(doc, ops) {
  const out = structuredClone(doc);
  for (const op of ops) {
    const tokens = op.path.split("/").slice(1).map(decode);
    if (tokens.length === 0 || op.path[0] !== "/") throw new Error(`bad patch path "${op.path}"`);
    let parent = out;
    for (const t of tokens.slice(0, -1)) {
      if (parent === null || typeof parent !== "object" || !(t in parent)) throw new Error(`patch path "${op.path}": "${t}" does not exist`);
      parent = parent[t];
    }
    const last = tokens.at(-1);
    if (parent === null || typeof parent !== "object") throw new Error(`patch path "${op.path}": parent is not a container`);
    if (op.delete) {
      if (Array.isArray(parent)) throw new Error(`patch path "${op.path}": replace the whole array instead of deleting an element`);
      if (!(last in parent)) throw new Error(`patch path "${op.path}": nothing to delete`);
      delete parent[last];
    } else {
      if (Array.isArray(parent) && !(Number(last) in parent)) throw new Error(`patch path "${op.path}": no such array element`);
      parent[last] = structuredClone(op.value);
    }
  }
  return out;
}

// Every committed fixture as { relative path from the repo root: file content }.
export function builtFiles() {
  const base = readBase();
  const manifest = readManifest();
  const files = new Map();
  for (const port of manifest.ports)
    files.set(`schema/examples/must-fail/${port.file}`, serialize(applyPatch(base, port.break)));
  for (const c of manifest.mustPass)
    files.set(`schema/examples/must-pass/${c.file}`, serialize(applyPatch(base, c.patch)));
  return files;
}

function main(argv) {
  const files = builtFiles();
  if (argv.includes("--write")) {
    for (const [rel, content] of files) {
      mkdirSync(dirname(join(ROOT, rel)), { recursive: true });
      writeFileSync(join(ROOT, rel), content);
      console.log(`wrote ${rel}`);
    }
  } else if (argv.includes("--check")) {
    let drift = 0;
    for (const [rel, content] of files)
      if (!existsSync(join(ROOT, rel)) || readFileSync(join(ROOT, rel), "utf8") !== content) {
        console.error(`differs ${rel}`);
        drift++;
      }
    process.exit(drift ? 1 : 0);
  } else {
    console.log("build-ports: pass --write to rewrite the committed fixtures or --check to list drift.");
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
