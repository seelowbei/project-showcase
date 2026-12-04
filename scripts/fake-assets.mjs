// Test helper: an ASSETS binding that serves site/ roughly as Workers Static Assets does, with the /* headers
// and exact-path rules from _headers, the trailing-slash redirect and the custom 404 page.

import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { headerRules } from "./smoke.mjs";

const TYPES = [
  [/\.html$/, "text/html; charset=utf-8"],
  [/\.css$/, "text/css; charset=utf-8"],
  [/\.svg$/, "image/svg+xml"],
  [/\.md$/, "text/markdown; charset=utf-8"],
  [/\.json$/, "application/json"],
];

export function fakeAssets(site, { noindex = false } = {}) {
  const rules = headerRules(readFileSync(join(site, "_headers"), "utf8"));
  const headersFor = (path) => {
    const headers = new Headers();
    for (const [name, value] of [...(rules.get("/*") ?? []), ...(rules.get(path) ?? [])]) headers.append(name, value);
    if (noindex) headers.set("x-robots-tag", "noindex, nofollow");
    return Object.fromEntries(headers);
  };
  const type = (file) => TYPES.find(([pattern]) => pattern.test(file))?.[1] ?? "application/octet-stream";
  return {
    async fetch(request) {
      const path = decodeURIComponent(new URL(request.url).pathname);
      const file = join(site, path.endsWith("/") ? `${path}index.html` : path);
      if (path === "/expenses") return new Response(null, { status: 307, headers: { location: "/expenses/" } });
      if (path !== "/_headers" && existsSync(file) && statSync(file).isFile())
        return new Response(readFileSync(file), { headers: { ...headersFor(path), "content-type": type(file) } });
      return new Response(readFileSync(join(site, "404.html")), {
        status: 404,
        headers: { ...headersFor(null), "content-type": "text/html; charset=utf-8" },
      });
    },
  };
}
