#!/usr/bin/env node
// Checks a deployed copy of site/. Usage: node scripts/smoke.mjs <origin> [--noindex] [--wait <seconds>]
// Bodies are compared byte for byte, so this fails if an older version is still being served or if
// the host rewrites pages.

import { readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const SITE = fileURLToPath(new URL("../site", import.meta.url));

export function expectedHeaders(text) {
  const lines = text.split("\n");
  const rest = lines.slice(lines.findIndex((l) => l.trim() === "/*") + 1);
  const end = rest.findIndex((l) => /^\S/.test(l));
  return (end < 0 ? rest : rest.slice(0, end))
    .filter((l) => l.includes(":"))
    .map((l) => [l.slice(0, l.indexOf(":")).trim(), l.slice(l.indexOf(":") + 1).trim()]);
}

const urlPath = (file) => `/${file.replace(/(^|\/)index\.html$/, "$1")}`;

export async function smoke(origin, { noindex = false, site = SITE } = {}) {
  const problems = [];
  const headers = expectedHeaders(readFileSync(join(site, "_headers"), "utf8"));
  const files = readdirSync(site, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && ![".DS_Store", "_headers"].includes(e.name))
    .map((e) => relative(site, join(e.parentPath, e.name)).split(sep).join("/"));

  const get = (path) =>
    fetch(new URL(path, origin), {
      redirect: "manual",
      headers: { "cache-control": "no-cache" },
      signal: AbortSignal.timeout(10_000),
    });

  async function check(path, status, body, type, prefixed = false) {
    const report = (message) => problems.push(`${path}: ${message}`);
    let response, actual;
    try {
      response = await get(path);
      actual = Buffer.from(await response.arrayBuffer());
    } catch (error) {
      return report(error.cause?.code ?? error.message);
    }
    if (response.status !== status) return report(`expected ${status}, got ${response.status}`);
    const matches = prefixed ? actual.subarray(actual.length - body?.length).equals(body) : actual.equals(body);
    if (body && !matches) report("body differs from the repository");
    if (type && !response.headers.get("content-type")?.startsWith(type)) report(`content type is not ${type}`);
    for (const [name, value] of headers)
      if (response.headers.get(name) !== value) report(`${name} is ${response.headers.get(name) ?? "missing"}`);
    const robots = response.headers.get("x-robots-tag") ?? "";
    if (noindex && !/\bnoindex\b/.test(robots)) report("X-Robots-Tag noindex is missing");
    if (!noindex && /\bnoindex\b/.test(robots)) report("unexpected X-Robots-Tag noindex");
  }

  for (const file of files) {
    if (file === "404.html") continue;
    const type = file.endsWith(".html") ? "text/html" : file.endsWith(".css") ? "text/css" : null;
    // Cloudflare's managed robots.txt prepends its content-signals notice to ours.
    await check(urlPath(file), 200, readFileSync(join(site, file)), type, file === "robots.txt");
  }
  const notFound = readFileSync(join(site, "404.html"));
  await check("/smoke-test-missing-page", 404, notFound, "text/html");
  await check("/expenses/smoke-test-missing-page/", 404, notFound, "text/html");
  await check("/_headers", 404, notFound, "text/html");

  try {
    const response = await get("/expenses");
    const location = response.headers.get("location");
    if (![301, 302, 307, 308].includes(response.status) || !location || new URL(location, origin).href !== new URL("/expenses/", origin).href)
      problems.push(`/expenses: expected a redirect to /expenses/, got ${response.status} ${location ?? ""}`);
  } catch (error) {
    problems.push(`/expenses: ${error.cause?.code ?? error.message}`);
  }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { noindex: { type: "boolean" }, wait: { type: "string", default: "0" } },
  });
  const deadline = Date.now() + Number(values.wait) * 1000;
  let problems = await smoke(positionals[0], values);
  while (problems.length && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    problems = await smoke(positionals[0], values);
  }
  for (const problem of problems) console.error(problem);
  if (problems.length) process.exitCode = 1;
  else console.log(`${positionals[0]}: smoke test passed`);
}
