#!/usr/bin/env node
// Checks the Cloudflare redirect rules (infra/). Usage: node scripts/check-redirects.mjs <hostname> [--www]
// The rules live outside a deploy, so the workflows report a failure without failing the run.

import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

export function cases(hostname, www) {
  const path = "/expenses/?x=1&y=a%20b";
  const to = `https://${hostname}${path}`;
  const from = [`http://${hostname}`, ...(www ? [`http://www.${hostname}`, `https://www.${hostname}`] : [])];
  return from.map((origin) => [`${origin}${path}`, to]);
}

export async function checkRedirects(hostname, { www = false, fetch = globalThis.fetch } = {}) {
  const problems = [];
  for (const [from, to] of cases(hostname, www)) {
    try {
      const response = await fetch(from, { redirect: "manual", signal: AbortSignal.timeout(10_000) });
      const location = response.headers.get("location");
      if (![301, 302, 307, 308].includes(response.status) || location !== to)
        problems.push(`${from}: expected a redirect to ${to}, got ${response.status} ${location ?? ""}`.trim());
    } catch (error) {
      problems.push(`${from}: ${error.cause?.code ?? error.message}`);
    }
  }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { www: { type: "boolean" } } });
  const problems = await checkRedirects(positionals[0], values);
  for (const problem of problems) console.error(`::warning::${problem}`);
  if (problems.length) process.exitCode = 1;
  else console.log(`${positionals[0]}: redirects work`);
}
