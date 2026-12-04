#!/usr/bin/env node
// Checks a deployed copy of site/ and the Worker in front of it (worker/index.mjs).
// Usage: node scripts/smoke.mjs <origin> [--noindex] [--wait <seconds>]
// Bodies are compared byte for byte, so this fails if an older version is still being served or if
// the host rewrites pages.

import { readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const SITE = fileURLToPath(new URL("../site", import.meta.url));

export function headerRules(text) {
  const rules = new Map();
  let headers = null;
  for (const line of text.split("\n")) {
    if (/^\S/.test(line)) rules.set(line.trim(), (headers = rules.get(line.trim()) ?? []));
    else if (headers && line.includes(":"))
      headers.push([line.slice(0, line.indexOf(":")).trim(), line.slice(line.indexOf(":") + 1).trim()]);
  }
  return rules;
}

export const expectedHeaders = (text) => headerRules(text).get("/*") ?? [];

const urlPath = (file) => `/${file.replace(/(^|\/)index\.html$/, "$1")}`;

const TYPES = [
  [/\.html$/, "text/html"],
  [/\.css$/, "text/css"],
  [/\.md$/, "text/markdown"],
  [/\.json$/, "application/json"],
  [/^\.well-known\/api-catalog$/, "application/linkset+json"],
];
const HOME_LINKS = ['rel="api-catalog"', 'rel="service-doc"', 'rel="alternate"; type="text/markdown"'];

export async function smoke(origin, { noindex = false, site = SITE } = {}) {
  const problems = [];
  const rules = headerRules(readFileSync(join(site, "_headers"), "utf8"));
  const files = readdirSync(site, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && ![".DS_Store", "_headers"].includes(e.name))
    .map((e) => relative(site, join(e.parentPath, e.name)).split(sep).join("/"));

  const get = (path, init = {}) =>
    fetch(new URL(path, origin), {
      redirect: "manual",
      ...init,
      headers: { "cache-control": "no-cache", ...init.headers },
      signal: AbortSignal.timeout(10_000),
    });

  async function check(path, status, body, type, { init, prefixed = false, rule = path } = {}) {
    const label = init?.headers?.accept ? `${path} (Accept: ${init.headers.accept})` : path;
    const report = (message) => problems.push(`${label}: ${message}`);
    let response, actual;
    try {
      response = await get(path, init);
      actual = Buffer.from(await response.arrayBuffer());
    } catch (error) {
      report(error.cause?.code ?? error.message);
      return null;
    }
    if (response.status !== status) {
      report(`expected ${status}, got ${response.status}`);
      return null;
    }
    const matches = prefixed ? actual.subarray(actual.length - body?.length).equals(body) : actual.equals(body);
    if (body && !matches) report("body differs from the repository");
    if (type && !response.headers.get("content-type")?.startsWith(type)) report(`content type is not ${type}`);
    for (const [name, value] of [...(rules.get("/*") ?? []), ...(rules.get(rule) ?? [])]) {
      const actualValue = response.headers.get(name);
      // Link values from several rules and the Worker are joined, so each one only has to be among them.
      const ok = name.toLowerCase() === "link" ? actualValue?.split(/,\s*(?=<)/).includes(value) : actualValue === value;
      if (!ok) report(`${name} is ${actualValue ?? "missing"}`);
    }
    const robots = response.headers.get("x-robots-tag") ?? "";
    if (noindex && !/\bnoindex\b/.test(robots)) report("X-Robots-Tag noindex is missing");
    if (!noindex && /\bnoindex\b/.test(robots)) report("unexpected X-Robots-Tag noindex");
    return response;
  }

  for (const file of files) {
    if (file === "404.html") continue;
    const type = TYPES.find(([pattern]) => pattern.test(file))?.[1] ?? null;
    // Cloudflare's managed robots.txt prepends its content-signals notice to ours.
    const response = await check(urlPath(file), 200, readFileSync(join(site, file)), type, { prefixed: file === "robots.txt" });
    if (file.endsWith("index.html") && response?.status === 200) {
      if (!/\baccept\b/i.test(response.headers.get("vary") ?? "")) problems.push(`${urlPath(file)}: Vary does not include Accept`);
      const markdown = readFileSync(join(site, file.replace(/\.html$/, ".md")));
      const negotiated = await check(urlPath(file), 200, markdown, "text/markdown", {
        init: { headers: { accept: "text/markdown" } },
        rule: urlPath(file.replace(/\.html$/, ".md")),
      });
      if (negotiated?.status === 200 && !/^\d+$/.test(negotiated.headers.get("x-markdown-tokens") ?? ""))
        problems.push(`${urlPath(file)}: x-markdown-tokens is missing`);
    }
    if (file === "index.html" && response) {
      const link = response.headers.get("link") ?? "";
      for (const rel of HOME_LINKS) if (!link.includes(rel)) problems.push(`/: Link header lacks ${rel}`);
    }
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
  problems.push(...(await checkMcp(get, site, noindex)));
  return problems;
}

async function checkMcp(get, site, noindex) {
  const problems = [];
  const card = JSON.parse(readFileSync(join(site, ".well-known/mcp/server-card.json"), "utf8"));
  const endpoint = card.transport.endpoint;
  const rpc = async (id, method, params) => {
    const response = await get(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
    });
    const robots = response.headers.get("x-robots-tag") ?? "";
    if (noindex !== /\bnoindex\b/.test(robots)) problems.push(`${endpoint} ${method}: X-Robots-Tag is ${robots || "missing"}`);
    if (!response.headers.get("content-type")?.startsWith("application/json"))
      throw new Error(`${response.status}, content type ${response.headers.get("content-type")}`);
    const body = await response.json();
    if (body.error) throw new Error(`error ${body.error.code} ${body.error.message}`);
    return body.result;
  };
  try {
    const init = await rpc(1, "initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "smoke", version: "1" },
    });
    if (init.serverInfo?.name !== card.serverInfo.name) problems.push(`${endpoint}: serverInfo does not match the server card`);
    const { tools } = await rpc(2, "tools/list");
    if (!tools.every((t) => t.annotations?.readOnlyHint === true)) problems.push(`${endpoint}: a tool is not read-only`);
    if (!tools.some((t) => t.name === "get_page")) problems.push(`${endpoint}: get_page is missing`);
    const called = await rpc(3, "tools/call", { name: "get_page", arguments: { page: "home" } });
    if (called.content?.[0]?.text !== readFileSync(join(site, "index.md"), "utf8"))
      problems.push(`${endpoint}: get_page differs from index.md`);
  } catch (error) {
    problems.push(`${endpoint}: ${error.cause?.code ?? error.message}`);
  }
  try {
    const response = await get(endpoint);
    if (response.status !== 405) problems.push(`${endpoint}: GET expected 405, got ${response.status}`);
  } catch (error) {
    problems.push(`${endpoint}: ${error.cause?.code ?? error.message}`);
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
