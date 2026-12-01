import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { cases, checkRedirects } from "./check-redirects.mjs";

const HOST = "example.test";
const reply = (status, location) => ({ status, headers: new Headers(location ? { location } : {}) });
const run = (fetch) => checkRedirects(HOST, { www: true, fetch });
const correct = Object.fromEntries(cases(HOST, true));

describe("checkRedirects", () => {
  it("checks www only when asked", () => {
    assert.equal(cases(HOST, false).length, 1);
    assert.equal(cases(HOST, true).length, 3);
  });
  for (const status of [301, 302, 307, 308])
    it(`accepts ${status} to the same path and query`, async () => assert.deepEqual(await run(async (url) => reply(status, correct[url])), []));

  const wrong = [
    ["no redirect", () => reply(200)],
    ["a server error", () => reply(525)],
    ["a lost query", () => reply(301, `https://${HOST}/expenses/`)],
    ["a lost path", () => reply(301, `https://${HOST}/`)],
    ["a redirect to HTTP", () => reply(301, `http://${HOST}/expenses/?x=1&y=a%20b`)],
    ["another host", () => reply(301, "https://example.com/expenses/?x=1&y=a%20b")],
  ];
  for (const [name, fetch] of wrong) it(`reports ${name}`, async () => assert.equal((await run(async () => fetch())).length, 3));

  it("reports an unreachable host", async () => {
    const problems = await run(async () => { throw new Error("offline"); });
    assert.match(problems[0], /offline/);
  });
});
