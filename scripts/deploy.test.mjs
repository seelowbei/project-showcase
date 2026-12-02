import { createServer } from "node:http";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { addNoindex, buildStaging } from "./build-staging.mjs";
import { expectedHeaders, smoke } from "./smoke.mjs";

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

async function withServer(override, fn) {
  const headers = Object.fromEntries(expectedHeaders(HEADERS));
  const server = createServer((request, response) => {
    const path = new URL(request.url, "http://x").pathname;
    let result;
    const file = join(SITE, path.endsWith("/") ? `${path}index.html` : path);
    const type = (f) => (f.endsWith(".css") ? "text/css" : f.endsWith(".svg") ? "image/svg+xml" : "text/html; charset=utf-8");
    if (path === "/expenses") result = { status: 307, headers: { location: "/expenses/" }, body: "" };
    else if (path !== "/_headers" && existsSync(file))
      result = { status: 200, headers: { ...headers, "content-type": type(file) }, body: readFileSync(file) };
    else result = { status: 404, headers: { ...headers, "content-type": "text/html" }, body: readFileSync(join(SITE, "404.html")) };
    result.headers["x-robots-tag"] = "noindex, nofollow";
    override(path, result);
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
    withServer(override, async (origin) => (await smoke(origin, options)).join("\n"));

  it("passes a correct deployment", async () => assert.equal(await run(() => {}), ""));

  it("passes a robots.txt with Cloudflare's managed prefix", async () =>
    assert.equal(await run((p, r) => p === "/robots.txt" && (r.body = Buffer.concat([Buffer.from("# notice\n\n"), r.body]))), ""));

  it("passes production without noindex", async () =>
    assert.equal(await run((_, r) => delete r.headers["x-robots-tag"], {}), ""));

  const failures = [
    ["an old page", (p, r) => p === "/expenses/" && (r.body = "old"), /\/expenses\/: body differs/],
    ["an old robots.txt", (p, r) => p === "/robots.txt" && (r.body = "# notice\n\nUser-agent: *\nDisallow: /\n"), /robots\.txt: body differs/],
    ["a server error", (p, r) => p === "/" && (r.status = 522), /\/: expected 200, got 522/],
    ["a missing CSP", (_, r) => delete r.headers["Content-Security-Policy"], /Content-Security-Policy is missing/],
    ["a changed header", (_, r) => (r.headers["X-Frame-Options"] = "SAMEORIGIN"), /X-Frame-Options is SAMEORIGIN/],
    ["headers missing on the 404", (_, r) => r.status === 404 && delete r.headers["Referrer-Policy"], /missing-page: Referrer-Policy/],
    ["a soft 404", (_, r) => r.status === 404 && (r.status = 200), /expected 404, got 200/],
    ["a default 404 page", (_, r) => r.status === 404 && (r.body = "Not found"), /missing-page: body differs/],
    ["a served _headers file", (p, r) => p === "/_headers" && (r.status = 200), /_headers: expected 404/],
    ["a missing redirect", (p, r) => p === "/expenses" && (r.status = 200), /expected a redirect/],
    ["a redirect elsewhere", (p, r) => p === "/expenses" && (r.headers.location = "https://example.com/expenses/"), /expected a redirect/],
    ["a wrong content type", (p, r) => p === "/assets/styles.css" && (r.headers["content-type"] = "text/plain"), /not text\/css/],
    ["indexable staging", (_, r) => delete r.headers["x-robots-tag"], /noindex is missing/],
  ];
  for (const [name, override, expected] of failures)
    it(`fails on ${name}`, async () => assert.match(await run(override), expected));

  it("fails on noindex in production", async () => assert.match(await run(() => {}, {}), /unexpected X-Robots-Tag/));

  it("reports a host that can't be reached", async () =>
    assert.match((await smoke("http://127.0.0.1:1", {})).join("\n"), /\/expenses: /));
});
