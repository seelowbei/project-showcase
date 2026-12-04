import { createServer } from "node:http";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { addNoindex, buildStaging } from "./build-staging.mjs";
import { expectedHeaders, headerRules, smoke } from "./smoke.mjs";
import { fakeAssets } from "./fake-assets.mjs";
import worker from "../worker/index.mjs";

const SITE = fileURLToPath(new URL("../site", import.meta.url));
const HEADERS = readFileSync(join(SITE, "_headers"), "utf8");

describe("buildStaging", () => {
  it("changes only _headers, and clears old output", () => {
    const dir = mkdtempSync(join(tmpdir(), "staging-"));
    try {
      writeFileSync(join(dir, "old.html"), "x");
      buildStaging(SITE, dir);
      assert.ok(!existsSync(join(dir, "old.html")));
      assert.deepEqual(readFileSync(join(dir, "index.html")), readFileSync(join(SITE, "index.html")));
      const built = readFileSync(join(dir, "_headers"), "utf8");
      assert.equal(built.replace("\n  X-Robots-Tag: noindex, nofollow", ""), HEADERS);
      assert.notEqual(built, HEADERS);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("refuses headers it can't extend safely", () => {
    assert.throws(() => addNoindex("/x\n  A: b"), /exactly one/);
    assert.throws(() => addNoindex("/*\n  A: b\n/*\n  C: d"), /exactly one/);
    assert.throws(() => addNoindex("/*\n  X-Robots-Tag: all"), /already sets/);
  });
});

for (const [stack, file] of [["staging", "deploy.yml"], ["production", "release.yml"]]) {
  it(`Pulumi, Wrangler and the ${stack} workflow agree on the Worker and hostname`, () => {
    const read = (path) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");
    const config = read(`infra/Pulumi.${stack}.yaml`);
    const wrangler = read(`deploy/wrangler.${stack}.jsonc`);
    const workflow = read(`.github/workflows/${file}`);
    const hostname = /:hostname: (\S+)/.exec(config)[1];
    assert.equal(/:workerName: (\S+)/.exec(config)[1], /"name": "([^"]+)"/.exec(wrangler)[1]);
    assert.equal(/url: https:\/\/(\S+)/.exec(workflow)[1], hostname);
    assert.ok(workflow.includes(`smoke.mjs https://${hostname} `));
    assert.ok(workflow.includes(`--config wrangler.${stack}.jsonc`));
    assert.match(workflow, new RegExp(`name: ${stack}\\b`));
    assert.ok(!/"routes?"\s*:/.test(wrangler));
    assert.match(wrangler, /"workers_dev": false/);
    assert.match(wrangler, /"preview_urls": false/);
    assert.ok(!read("infra/index.ts").includes("new cloudflare.WorkersScript("));
  });
}

it("only staging is served as noindex", () => {
  const read = (path) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");
  assert.match(read("deploy/wrangler.production.jsonc"), /"directory": "\.\.\/site"/);
  assert.match(read("deploy/wrangler.staging.jsonc"), /"directory": "\.\.\/dist\/staging"/);
  assert.ok(!read(".github/workflows/release.yml").includes("--noindex"));
});

it("expectedHeaders reads only the /* block", () => {
  assert.deepEqual(expectedHeaders("/*\n  A: b: c\n\n/x\n  D: e\n"), [["A", "b: c"]]);
});

it("headerRules groups headers by path", () => {
  assert.deepEqual(
    [...headerRules("/*\n  A: b\n\n/x.md\n  Link: <https://e.com/>; rel=\"canonical\"\n")],
    [["/*", [["A", "b"]]], ["/x.md", [["Link", '<https://e.com/>; rel="canonical"']]]],
  );
});

async function withServer(override, fn, { noindex = true } = {}) {
  const env = { ASSETS: fakeAssets(SITE, { noindex }), ...(noindex ? { NOINDEX: "true" } : {}) };
  const server = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const url = new URL(request.url, "http://127.0.0.1");
    const init = { method: request.method, headers: request.headers };
    if (!["GET", "HEAD"].includes(request.method)) init.body = Buffer.concat(chunks);
    const req = new Request(url, init);
    const res = await worker.fetch(req, env);
    const result = {
      status: res.status,
      headers: Object.fromEntries(res.headers),
      body: Buffer.from(await res.arrayBuffer()),
    };
    override(url.pathname, result, req);
    response.writeHead(result.status, result.headers).end(result.body);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    return await fn(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

describe("smoke", () => {
  const run = (override, options = { noindex: true }) =>
    withServer(override, async (origin) => (await smoke(origin, options)).join("\n"), { noindex: !!options.noindex });

  it("passes a correct deployment", async () => assert.equal(await run(() => {}), ""));

  it("passes a robots.txt with Cloudflare's managed prefix", async () =>
    assert.equal(await run((p, r) => p === "/robots.txt" && (r.body = Buffer.concat([Buffer.from("# notice\n\n"), r.body]))), ""));

  it("passes production without noindex", async () => assert.equal(await run(() => {}, {}), ""));

  const failures = [
    ["an old page", (p, r) => p === "/expenses/" && (r.body = "old"), /\/expenses\/: body differs/],
    ["an old robots.txt", (p, r) => p === "/robots.txt" && (r.body = "# notice\n\nUser-agent: *\nDisallow: /\n"), /robots\.txt: body differs/],
    ["a server error", (p, r) => p === "/" && (r.status = 522), /\/: expected 200, got 522/],
    ["a missing CSP", (_, r) => delete r.headers["content-security-policy"], /Content-Security-Policy is missing/],
    ["a changed header", (_, r) => (r.headers["x-frame-options"] = "SAMEORIGIN"), /X-Frame-Options is SAMEORIGIN/],
    ["headers missing on the 404", (_, r) => r.status === 404 && delete r.headers["referrer-policy"], /missing-page: Referrer-Policy/],
    ["a soft 404", (_, r) => r.status === 404 && (r.status = 200), /expected 404, got 200/],
    ["a default 404 page", (_, r) => r.status === 404 && (r.body = "Not found"), /missing-page: body differs/],
    ["a served _headers file", (p, r) => p === "/_headers" && (r.status = 200), /_headers: expected 404/],
    ["a missing redirect", (p, r) => p === "/expenses" && (r.status = 200), /expected a redirect/],
    ["a redirect elsewhere", (p, r) => p === "/expenses" && (r.headers.location = "https://example.com/expenses/"), /expected a redirect/],
    ["a wrong content type", (p, r) => p === "/assets/styles.css" && (r.headers["content-type"] = "text/plain"), /not text\/css/],
    ["indexable staging", (_, r) => delete r.headers["x-robots-tag"], /noindex is missing/],
    ["indexable MCP responses", (p, r) => p === "/mcp" && delete r.headers["x-robots-tag"], /\/mcp initialize: X-Robots-Tag is missing/],
    ["a page without Vary", (p, r) => p === "/expenses/" && delete r.headers.vary, /\/expenses\/: Vary does not include Accept/],
    ["HTML instead of Markdown", (p, r, q) => p === "/expenses/privacy/" && q.headers.get("accept") === "text/markdown" && (r.headers["content-type"] = "text/html"), /privacy\/ \(Accept: text\/markdown\): content type is not text\/markdown/],
    ["an old Markdown copy", (p, r, q) => p === "/" && q.headers.get("accept") === "text/markdown" && (r.body = "old"), /\/ \(Accept: text\/markdown\): body differs/],
    ["no token count", (_, r) => delete r.headers["x-markdown-tokens"], /x-markdown-tokens is missing/],
    ["a missing sitemap Link on /", (p, r) => p === "/" && (r.headers.link = r.headers.link.replace('</sitemap.xml>; rel="sitemap", ', "")), /\/: Link is </],
    ["a missing Link header", (p, r) => p === "/" && delete r.headers.link, /Link header lacks rel="api-catalog"/],
    ["a Markdown copy without its canonical", (p, r) => p === "/expenses/index.md" && (r.headers.link = '</sitemap.xml>; rel="sitemap"'), /\/expenses\/index.md: Link is </],
    ["negotiated Markdown without its canonical", (p, r, q) => p === "/expenses/" && q.headers.get("accept") === "text/markdown" && (r.headers.link = '</sitemap.xml>; rel="sitemap"'), /\/expenses\/ \(Accept: text\/markdown\): Link is </],
    ["a wrong api-catalog type", (p, r) => p === "/.well-known/api-catalog" && (r.headers["content-type"] = "application/json"), /api-catalog: content type is not application\/linkset\+json/],
    ["a missing MCP server", (p, r) => p === "/mcp" && Object.assign(r, { status: 404, headers: { ...r.headers, "content-type": "text/html" } }), /\/mcp: 404, content type text\/html/],
    ["an MCP GET that is served", (p, r, q) => p === "/mcp" && q.method === "GET" && (r.status = 200), /GET expected 405/],
  ];
  for (const [name, override, expected] of failures)
    it(`fails on ${name}`, async () => assert.match(await run(override), expected));

  it("fails on noindex in production", async () =>
    assert.match(await withServer(() => {}, async (origin) => (await smoke(origin, {})).join("\n")), /unexpected X-Robots-Tag/));

  it("reports a host that can't be reached", async () =>
    assert.match((await smoke("http://127.0.0.1:1", {})).join("\n"), /\/expenses: /));
});
