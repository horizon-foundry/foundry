#!/usr/bin/env node
// Writes the cell mark's committed SVG files from lib/cell-mark.mjs, the one
// drawing. Run it after a change to that module; scripts/test/cell-mark.test.mjs
// fails when a committed file differs from this output. The files are for the
// README and the share card, so they carry the mark only: the word is set in
// the real face by whatever shows them.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CELL_MARK_FILES, cellMarkSvg } from "../lib/cell-mark.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

for (const { path, body } of CELL_MARK_FILES) {
  writeFileSync(join(root, path), cellMarkSvg({ body }));
  console.log(`wrote ${path}`);
}
