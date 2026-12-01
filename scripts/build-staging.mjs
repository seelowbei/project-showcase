#!/usr/bin/env node
// Copies site/ to dist/staging and adds X-Robots-Tag: noindex to every response.

import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export function addNoindex(headers) {
  const lines = headers.split("\n");
  if (lines.filter((l) => l.trim() === "/*").length !== 1) throw new Error("_headers must have exactly one /* rule");
  if (/x-robots-tag/i.test(headers)) throw new Error("_headers already sets X-Robots-Tag");
  return lines.flatMap((l) => (l.trim() === "/*" ? [l, "  X-Robots-Tag: noindex, nofollow"] : [l])).join("\n");
}

export function buildStaging(source, target) {
  rmSync(target, { recursive: true, force: true });
  cpSync(source, target, { recursive: true, filter: (path) => !path.endsWith(".DS_Store") });
  const file = join(target, "_headers");
  writeFileSync(file, addNoindex(readFileSync(file, "utf8")));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = fileURLToPath(new URL("..", import.meta.url));
  buildStaging(join(root, "site"), join(root, "dist", "staging"));
  console.log("built dist/staging");
}
