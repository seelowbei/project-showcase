// Test helper: an ASSETS binding that serves site/ roughly as Workers Static Assets does, with the /* headers
// from _headers, the trailing-slash redirect and the custom 404 page.

import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expectedHeaders } from "./smoke.mjs";

const TYPES = [
  [/\.html$/, "text/html; charset=utf-8"],
  [/\.css$/, "text/css; charset=utf-8"],
  [/\.svg$/, "image/svg+xml"],
  [/\.md$/, "text/markdown; charset=utf-8"],
  [/\.json$/, "application/json"],
];

export function fakeAssets(site, { noindex = false } = {}) {
  const headers = Object.fromEntries(expectedHeaders(readFileSync(join(site, "_headers"), "utf8")));
  if (noindex) headers["x-robots-tag"] = "noindex, nofollow";
  const type = (file) => TYPES.find(([pattern]) => pattern.test(file))?.[1] ?? "application/octet-stream";
  return {
    async fetch(request) {
      const path = decodeURIComponent(new URL(request.url).pathname);
      const file = join(site, path.endsWith("/") ? `${path}index.html` : path);
      if (path === "/expenses") return new Response(null, { status: 307, headers: { location: "/expenses/" } });
      if (path !== "/_headers" && existsSync(file) && statSync(file).isFile())
        return new Response(readFileSync(file), { headers: { ...headers, "content-type": type(file) } });
      return new Response(readFileSync(join(site, "404.html")), {
        status: 404,
        headers: { ...headers, "content-type": "text/html; charset=utf-8" },
      });
    },
  };
}
