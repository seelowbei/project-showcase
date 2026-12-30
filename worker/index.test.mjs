import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import worker, { HOME_LINKS, LINKS, PAGES, SIMPLE_POS_LINKS, URL_SHORTENER_LINKS, prefersMarkdown } from "./index.mjs";
import { fakeAssets } from "../scripts/fake-assets.mjs";
import { pages } from "../scripts/build-markdown.mjs";

const SITE = fileURLToPath(new URL("../site", import.meta.url));
const ORIGIN = "https://cellow.space";
const env = { ASSETS: fakeAssets(SITE) };
const read = (file) => readFileSync(join(SITE, file), "utf8");

const get = (path, headers = {}, method = "GET") => worker.fetch(new Request(`${ORIGIN}${path}`, { method, headers }), env);

function post(body, headers = {}) {
  return worker.fetch(
    new Request(`${ORIGIN}/mcp`, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    env,
  );
}
const rpc = async (method, params, id = 1) => (await post({ jsonrpc: "2.0", id, method, params })).json();

describe("site data", () => {
  it("PAGES lists every page", () => {
    const paths = pages(SITE).map((f) => `/${f.replace(/index\.html$/, "")}`);
    assert.deepEqual(Object.values(PAGES).sort(), paths.sort());
  });

  it("every Expenses Tracker link is published on the site", () => {
    const copy = ["expenses/index.md", "expenses/support/index.md", "expenses/privacy/index.md"].map(read).join("\n");
    for (const url of Object.values(LINKS)) assert.ok(copy.includes(`](${url})`) || copy.includes(`url: "${url}"`), url);
  });

  it("every URL Shortener link is published on the site", () => {
    const copy = ["url-shortener/index.md", "url-shortener/support/index.md", "url-shortener/privacy/index.md"].map(read).join("\n");
    for (const url of Object.values(URL_SHORTENER_LINKS))
      assert.ok(copy.includes(`](${url})`) || copy.includes(`url: "${url}"`), url);
  });

  it("every Simple POS link is published on the site", () => {
    const copy = ["pos/index.md", "pos/support/index.md", "pos/privacy/index.md"].map(read).join("\n");
    for (const url of Object.values(SIMPLE_POS_LINKS))
      assert.ok(copy.includes(`](${url})`) || copy.includes(`url: "${url}"`), url);
  });

  it("every Link target on / exists", () => {
    for (const link of HOME_LINKS) assert.ok(read(/^<\/([^>]+)>/.exec(link)[1]));
  });

  it("the discovery files point at the MCP endpoint and skill", () => {
    const catalog = JSON.parse(read(".well-known/api-catalog"));
    const card = JSON.parse(read(".well-known/mcp/server-card.json"));
    const ai = JSON.parse(read(".well-known/ai-catalog.json"));
    const skills = JSON.parse(read(".well-known/agent-skills/index.json"));
    assert.equal(catalog.linkset[0].anchor, `${ORIGIN}${card.transport.endpoint}`);
    for (const url of [
      catalog.linkset[0]["service-desc"][0].href,
      catalog.linkset[0]["service-doc"][0].href,
      card.documentationUrl,
      ...ai.entries.map((e) => e.url),
      ...skills.skills.map((s) => `${ORIGIN}${s.url}`),
    ])
      assert.ok(read(new URL(url).pathname.slice(1)), url);
  });
});

describe("prefersMarkdown", () => {
  const cases = [
    ["text/markdown", true],
    ["text/markdown, text/html;q=0.9", true],
    ["text/html, text/markdown", true],
    ["text/html, text/markdown;q=0.5", false],
    ["text/markdown;q=0", false],
    ["text/html,application/xhtml+xml,*/*;q=0.8", false],
    ["*/*", false],
    ["", false],
    [null, false],
  ];
  for (const [accept, expected] of cases) it(`${accept} -> ${expected}`, () => assert.equal(prefersMarkdown(accept), expected));
});

describe("pages", () => {
  for (const [page, path] of Object.entries(PAGES)) {
    it(`serves the Markdown copy of ${page}`, async () => {
      const response = await get(path, { accept: "text/markdown" });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("content-type"), "text/markdown; charset=utf-8");
      assert.equal(response.headers.get("vary"), "Accept");
      const text = await response.text();
      assert.equal(text, read(`${path.slice(1)}index.md`));
      assert.equal(response.headers.get("x-markdown-tokens"), String(Math.ceil(text.length / 4)));
      assert.ok(response.headers.get("content-security-policy").includes("script-src 'self'"));
    });

    it(`serves the HTML of ${page} unchanged`, async () => {
      const response = await get(path, { accept: "text/html" });
      assert.equal(response.headers.get("content-type"), "text/html; charset=utf-8");
      assert.match(response.headers.get("vary"), /Accept/);
      assert.equal(await response.text(), read(`${path.slice(1)}index.html`));
    });
  }

  it("adds the discovery links on / only", async () => {
    for (const accept of ["text/html", "text/markdown"]) {
      const link = (await get("/", { accept })).headers.get("link");
      for (const value of HOME_LINKS) assert.ok(link.includes(value), value);
    }
    assert.ok(!(await get("/expenses/")).headers.get("link")?.includes("api-catalog"));
  });

  it("answers HEAD without a body", async () => {
    const response = await get("/", { accept: "text/markdown" }, "HEAD");
    assert.equal(response.status, 200);
    assert.equal(await response.text(), "");
  });

  it("leaves other paths to the assets", async () => {
    assert.equal((await get("/expenses")).status, 307);
    const missing = await get("/expenses/nope/", { accept: "text/markdown" });
    assert.equal(missing.status, 404);
    assert.equal(missing.headers.get("content-type"), "text/html; charset=utf-8");
    assert.equal(missing.headers.get("vary"), null);
  });

  it("serves the api-catalog as a linkset", async () => {
    const response = await get("/.well-known/api-catalog");
    assert.equal(response.headers.get("content-type"), "application/linkset+json");
    assert.equal(await response.text(), read(".well-known/api-catalog"));
  });
});

describe("mcp", () => {
  it("initializes with the server card's identity", async () => {
    const { result } = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } });
    assert.equal(result.protocolVersion, "2025-06-18");
    assert.deepEqual(result.serverInfo, JSON.parse(read(".well-known/mcp/server-card.json")).serverInfo);
    assert.deepEqual(result.capabilities, { tools: { listChanged: false } });
  });

  it("offers its latest version to an unknown one", async () => {
    const { result } = await rpc("initialize", { protocolVersion: "1999-01-01" });
    assert.equal(result.protocolVersion, "2025-11-25");
  });

  it("lists only read-only tools", async () => {
    const { result } = await rpc("tools/list");
    assert.deepEqual(result.tools.map((t) => t.name), ["list_pages", "get_page", "get_expenses_tracker_links", "get_url_shortener_links", "get_simple_pos_links"]);
    for (const tool of result.tools) assert.equal(tool.annotations.readOnlyHint, true);
  });

  it("list_pages reads titles from the pages", async () => {
    const { result } = await rpc("tools/call", { name: "list_pages", arguments: {} });
    const privacy = result.structuredContent.pages.find((p) => p.page === "privacy");
    assert.equal(privacy.url, `${ORIGIN}/expenses/privacy/`);
    assert.ok(read("expenses/privacy/index.html").includes(`<title>${privacy.title}</title>`));
  });

  it("get_page returns the Markdown copy", async () => {
    const { result } = await rpc("tools/call", { name: "get_page", arguments: { page: "terms" } });
    assert.equal(result.content[0].text, read("expenses/terms/index.md"));
  });

  for (const page of ["nope", "__proto__", "toString", undefined])
    it(`get_page rejects page ${page}`, async () => {
      const { result } = await rpc("tools/call", { name: "get_page", arguments: { page } });
      assert.equal(result.isError, true);
    });

  it("get_expenses_tracker_links returns the links", async () => {
    const { result } = await rpc("tools/call", { name: "get_expenses_tracker_links", arguments: {} });
    assert.deepEqual(result.structuredContent, LINKS);
  });

  it("get_simple_pos_links returns the links", async () => {
    const { result } = await rpc("tools/call", { name: "get_simple_pos_links", arguments: {} });
    assert.deepEqual(result.structuredContent, SIMPLE_POS_LINKS);
  });

  it("get_url_shortener_links returns the links", async () => {
    const { result } = await rpc("tools/call", { name: "get_url_shortener_links", arguments: {} });
    assert.deepEqual(result.structuredContent, URL_SHORTENER_LINKS);
  });

  it("reports an unknown tool and method", async () => {
    assert.equal((await rpc("tools/call", { name: "write_file" })).error.code, -32602);
    assert.equal((await rpc("resources/list")).error.code, -32601);
  });

  it("reports a failing tool as an internal error", async () => {
    const broken = { ASSETS: { fetch: async () => new Response("", { status: 500 }) } };
    const request = new Request(`${ORIGIN}/mcp`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "get_page", arguments: { page: "home" } } }),
    });
    const response = await worker.fetch(request, broken);
    assert.equal(response.status, 500);
    assert.equal((await response.json()).error.code, -32603);
  });

  it("accepts notifications with 202", async () => {
    const response = await post({ jsonrpc: "2.0", method: "notifications/initialized" });
    assert.equal(response.status, 202);
    assert.equal(await response.text(), "");
  });

  const rejections = [
    ["a GET", () => get("/mcp"), 405],
    ["another origin", () => post({ jsonrpc: "2.0", id: 1, method: "ping" }, { origin: "https://example.com" }), 403],
    ["a non-JSON body type", () => post("{}", { "content-type": "text/plain" }), 415],
    ["invalid JSON", () => post("{"), 400],
    ["a batch", () => post([{ jsonrpc: "2.0", id: 1, method: "ping" }]), 400],
    ["a missing jsonrpc", () => post({ id: 1, method: "ping" }), 400],
    ["a large body", () => post(" ".repeat(17 * 1024)), 413],
  ];
  for (const [name, send, status] of rejections)
    it(`rejects ${name} with ${status}`, async () => {
      const response = await send();
      assert.equal(response.status, status);
      assert.equal(response.headers.get("content-security-policy"), "default-src 'none'; frame-ancestors 'none'");
      assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    });

  it("allows its own origin", async () => {
    const response = await post({ jsonrpc: "2.0", id: 1, method: "ping" }, { origin: ORIGIN });
    assert.deepEqual(await response.json(), { jsonrpc: "2.0", id: 1, result: {} });
  });

  it("marks staging responses noindex", async () => {
    const request = new Request(`${ORIGIN}/mcp`);
    assert.equal((await worker.fetch(request, { ...env, NOINDEX: "true" })).headers.get("x-robots-tag"), "noindex, nofollow");
    assert.equal((await worker.fetch(request, env)).headers.get("x-robots-tag"), null);
  });
});
