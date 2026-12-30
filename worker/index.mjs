// Runs before the static assets on the paths listed in run_worker_first (deploy/wrangler.*.jsonc):
// a read-only MCP server at /mcp, Markdown copies of the pages for Accept: text/markdown, and the
// api-catalog content type. Everything else is the static asset, unchanged.

import card from "../site/.well-known/mcp/server-card.json" with { type: "json" };

export const PAGES = {
  home: "/",
  expenses: "/expenses/",
  privacy: "/expenses/privacy/",
  terms: "/expenses/terms/",
  support: "/expenses/support/",
  url_shortener: "/url-shortener/",
  url_shortener_privacy: "/url-shortener/privacy/",
  url_shortener_terms: "/url-shortener/terms/",
  url_shortener_support: "/url-shortener/support/",
  simple_pos: "/pos/",
  simple_pos_privacy: "/pos/privacy/",
  simple_pos_terms: "/pos/terms/",
  simple_pos_support: "/pos/support/",
};
const PAGE_PATHS = new Set(Object.values(PAGES));

export const LINKS = {
  app: "https://expenses.cellow.space/",
  overview: "https://cellow.space/expenses/",
  privacy: "https://cellow.space/expenses/privacy/",
  terms: "https://cellow.space/expenses/terms/",
  support: "https://cellow.space/expenses/support/",
  source: "https://github.com/seelowbei/expenses-tracker",
  issues: "https://github.com/seelowbei/expenses-tracker/issues",
};

export const URL_SHORTENER_LINKS = {
  app: "https://console.cellow.space/",
  overview: "https://cellow.space/url-shortener/",
  privacy: "https://cellow.space/url-shortener/privacy/",
  terms: "https://cellow.space/url-shortener/terms/",
  support: "https://cellow.space/url-shortener/support/",
  source: "https://github.com/seelowbei/url-shortener",
  issues: "https://github.com/seelowbei/url-shortener/issues",
};

export const SIMPLE_POS_LINKS = {
  app: "https://pos.cellow.space/",
  overview: "https://cellow.space/pos/",
  privacy: "https://cellow.space/pos/privacy/",
  terms: "https://cellow.space/pos/terms/",
  support: "https://cellow.space/pos/support/",
  source: "https://github.com/seelowbei/simple-pos",
  issues: "https://github.com/seelowbei/simple-pos/issues",
};

export const HOME_LINKS = [
  '</.well-known/api-catalog>; rel="api-catalog"',
  '</.well-known/agent-skills/cellow-space-guide/SKILL.md>; rel="service-doc"; type="text/markdown"',
  '</index.md>; rel="alternate"; type="text/markdown"',
];

const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const MAX_BODY = 16 * 1024;

const TOOLS = [
  {
    name: "list_pages",
    title: "List pages",
    description: "List the pages of cellow.space with their titles, descriptions and URLs.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_page",
    title: "Get page",
    description:
      "Get the full text of one cellow.space page as Markdown: the homepage, or the overview, privacy policy, terms of use or support page of Expenses Tracker, URL Shortener or Simple POS.",
    inputSchema: {
      type: "object",
      properties: { page: { type: "string", enum: Object.keys(PAGES), description: "Which page to return" } },
      required: ["page"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_expenses_tracker_links",
    title: "Get Expenses Tracker links",
    description:
      "Get the links for Expenses Tracker, as published on cellow.space: the app, its overview, privacy policy, terms of use, support page, source code and issue tracker.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_url_shortener_links",
    title: "Get URL Shortener links",
    description:
      "Get the links for URL Shortener, as published on cellow.space: the app, its overview, privacy policy, terms of use, support page, source code and issue tracker.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_simple_pos_links",
    title: "Get Simple POS links",
    description:
      "Get the links for Simple POS, as published on cellow.space: the app, its overview, privacy policy, terms of use, support page, source code and issue tracker.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  },
];

function workerHeaders(env, type) {
  const headers = new Headers({
    "content-type": type,
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
    "strict-transport-security": "max-age=31536000",
    "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
  });
  if (env.NOINDEX === "true") headers.set("x-robots-tag", "noindex, nofollow");
  return headers;
}

export function prefersMarkdown(accept) {
  let markdown = 0;
  let html = 0;
  for (const part of (accept ?? "").split(",")) {
    const [type, ...params] = part.split(";").map((s) => s.trim().toLowerCase());
    const qParam = params.find((p) => p.startsWith("q="));
    const q = qParam ? Number(qParam.slice(2)) : 1;
    if (!Number.isFinite(q)) continue;
    if (type === "text/markdown") markdown = Math.max(markdown, q);
    else if (type === "text/html") html = Math.max(html, q);
  }
  return markdown > 0 && markdown >= html;
}

const tokens = (text) => Math.ceil(text.length / 4);

async function asset(env, origin, path) {
  const response = await env.ASSETS.fetch(new Request(new URL(path, origin)));
  return response.ok ? response.text() : null;
}

function frontMatter(markdown) {
  const block = /^---\n([\s\S]*?)\n---\n/.exec(markdown)?.[1] ?? "";
  return Object.fromEntries(
    block.split("\n").map((line) => [line.slice(0, line.indexOf(":")), JSON.parse(line.slice(line.indexOf(":") + 1))]),
  );
}

async function markdownResponse(request, env, url) {
  const source = await env.ASSETS.fetch(new Request(new URL(`${url.pathname}index.md`, url)));
  if (!source.ok) return null;
  const text = await source.text();
  const headers = new Headers(source.headers);
  headers.set("content-type", "text/markdown; charset=utf-8");
  headers.set("x-markdown-tokens", String(tokens(text)));
  headers.set("vary", "Accept");
  headers.delete("content-length");
  if (url.pathname === "/") for (const link of HOME_LINKS) headers.append("link", link);
  return new Response(request.method === "HEAD" ? null : text, { status: 200, headers });
}

async function callTool(name, args, env, origin) {
  const text = (value) => ({ content: [{ type: "text", text: value }] });
  if (name === "list_pages") {
    const pages = [];
    for (const [page, path] of Object.entries(PAGES)) {
      const markdown = await asset(env, origin, `${path}index.md`);
      if (markdown === null) throw new Error(`page ${page} is unavailable`);
      const { title, description, url } = frontMatter(markdown);
      pages.push({ page, title, description, url });
    }
    return { ...text(JSON.stringify(pages, null, 2)), structuredContent: { pages } };
  }
  if (name === "get_page") {
    const path = Object.hasOwn(PAGES, args?.page) ? PAGES[args.page] : null;
    if (!path) return { ...text(`Unknown page. Use one of: ${Object.keys(PAGES).join(", ")}.`), isError: true };
    const markdown = await asset(env, origin, `${path}index.md`);
    if (markdown === null) throw new Error(`page ${args.page} is unavailable`);
    return text(markdown);
  }
  if (name === "get_expenses_tracker_links") return { ...text(JSON.stringify(LINKS, null, 2)), structuredContent: LINKS };
  if (name === "get_url_shortener_links")
    return { ...text(JSON.stringify(URL_SHORTENER_LINKS, null, 2)), structuredContent: URL_SHORTENER_LINKS };
  if (name === "get_simple_pos_links")
    return { ...text(JSON.stringify(SIMPLE_POS_LINKS, null, 2)), structuredContent: SIMPLE_POS_LINKS };
  return null;
}

async function readBody(request) {
  if (Number(request.headers.get("content-length")) > MAX_BODY) return null;
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

async function mcp(request, env, url) {
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: workerHeaders(env, "application/json") });
  const failure = (status, id, code, message) => json({ jsonrpc: "2.0", id, error: { code, message } }, status);

  if (request.method !== "POST") {
    const headers = workerHeaders(env, "application/json");
    headers.set("allow", "POST");
    return new Response(JSON.stringify({ error: "Use POST for MCP requests." }), { status: 405, headers });
  }
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) return failure(403, null, -32600, "Origin not allowed");
  if (!/^application\/json\b/i.test(request.headers.get("content-type") ?? ""))
    return failure(415, null, -32600, "Content-Type must be application/json");

  const body = await readBody(request);
  if (body === null) return failure(413, null, -32600, "Request body is too large");
  let message;
  try {
    message = JSON.parse(body);
  } catch {
    return failure(400, null, -32700, "Parse error");
  }
  if (Array.isArray(message)) return failure(400, null, -32600, "Batch requests are not supported");
  if (!message || typeof message !== "object" || message.jsonrpc !== "2.0" || typeof message.method !== "string")
    return failure(400, message?.id ?? null, -32600, "Invalid request");

  const { id, method, params } = message;
  if (id === undefined) return new Response(null, { status: 202, headers: workerHeaders(env, "application/json") });
  const result = (value) => json({ jsonrpc: "2.0", id, result: value });

  switch (method) {
    case "initialize": {
      const requested = params?.protocolVersion;
      return result({
        protocolVersion: PROTOCOL_VERSIONS.includes(requested) ? requested : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: card.serverInfo,
        instructions: card.description,
      });
    }
    case "ping":
      return result({});
    case "tools/list":
      return result({ tools: TOOLS });
    case "tools/call": {
      let called;
      try {
        called = await callTool(params?.name, params?.arguments, env, url.origin);
      } catch (error) {
        return failure(500, id, -32603, error.message);
      }
      return called ? result(called) : failure(200, id, -32602, `Unknown tool: ${params?.name}`);
    }
    default:
      return failure(200, id, -32601, `Method not found: ${method}`);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/mcp") return mcp(request, env, url);

    const page = PAGE_PATHS.has(url.pathname) && ["GET", "HEAD"].includes(request.method);
    if (page && prefersMarkdown(request.headers.get("accept"))) {
      const markdown = await markdownResponse(request, env, url);
      if (markdown) return markdown;
    }

    const response = await env.ASSETS.fetch(request);
    if (url.pathname === "/.well-known/api-catalog" && response.ok) {
      const catalog = new Response(response.body, response);
      catalog.headers.set("content-type", "application/linkset+json");
      return catalog;
    }
    if (!page) return response;
    const negotiated = new Response(response.body, response);
    negotiated.headers.append("vary", "Accept");
    if (url.pathname === "/") for (const link of HOME_LINKS) negotiated.headers.append("link", link);
    return negotiated;
  },
};
