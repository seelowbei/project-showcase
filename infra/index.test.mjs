// node --test infra/index.test.mjs   (after `npm ci` in infra/)
// Runs the program against Pulumi mocks, once per stack. Nothing reaches Cloudflare or Pulumi Cloud.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import assert from "node:assert/strict";

const path = (file) => fileURLToPath(new URL(file, import.meta.url));

const stackConfig = (stack) =>
  Object.fromEntries(
    [...readFileSync(path(`Pulumi.${stack}.yaml`), "utf8").matchAll(/^ {2}(cellow-space:\w+): (\S+)$/gm)].map((m) => [m[1], m[2]]),
  );

const CHILD = `
const pulumi = require("@pulumi/pulumi");
const { stack, config } = JSON.parse(process.env.TEST_INPUT);
const resources = [];
pulumi.runtime.setMocks(
  {
    newResource: (a) => (a.type === "pulumi:pulumi:Stack" || resources.push({ type: a.type, inputs: a.inputs }), { id: a.name, state: a.inputs }),
    call: (a) => a.inputs,
  },
  "cellow-space",
  stack,
);
pulumi.runtime.setAllConfig(config);
import("./index.ts")
  .then(() => new Promise((resolve) => setTimeout(resolve, 500)))
  .then(() => console.log(JSON.stringify(resources)))
  .catch((error) => { console.error(error.message); process.exit(1); });
`;

const run = (stack, config = stackConfig(stack)) =>
  spawnSync(process.execPath, ["-e", CHILD], {
    cwd: path("."),
    encoding: "utf8",
    env: { PATH: process.env.PATH, TEST_INPUT: JSON.stringify({ stack, config }) },
  });

const ORDER = ["worker:Worker", "workersCustomDomain:WorkersCustomDomain", "dnsRecord:DnsRecord", "ruleset:Ruleset"];
const rank = ({ type }) => ORDER.indexOf(type.replace("cloudflare:index/", ""));
const resources = (out) => JSON.parse(out.stdout).sort((a, b) => rank(a) - rank(b));

const expected = {
  staging: { name: "cellow-space-staging", hostname: "main-staging.cellow.space" },
  production: { name: "cellow-space", hostname: "cellow.space" },
};

describe("infra", () => {
  for (const [stack, { name, hostname }] of Object.entries(expected)) {
    it(`${stack} creates its Worker and domain`, () => {
      const accountId = stackConfig(stack)["cellow-space:accountId"];
      const out = run(stack);
      assert.equal(out.status, 0, out.stderr);
      assert.deepEqual(resources(out).slice(0, 2), [
        {
          type: "cloudflare:index/worker:Worker",
          inputs: { accountId, name, subdomain: { enabled: false, previewsEnabled: false } },
        },
        {
          type: "cloudflare:index/workersCustomDomain:WorkersCustomDomain",
          inputs: { accountId, hostname, service: name, zoneName: "cellow.space" },
        },
      ]);
    });

    it(`${stack} config holds only the expected settings`, () => {
      const text = readFileSync(path(`Pulumi.${stack}.yaml`), "utf8");
      const keys = ["accountId", "hostname", "workerName", ...(stack === "production" ? ["zoneId"] : []), "zoneName"];
      assert.equal(text.trim().split("\n").length, keys.length + 1, text);
      assert.deepEqual(Object.keys(stackConfig(stack)).sort(), keys.map((key) => `cellow-space:${key}`));
    });
  }

  it("staging manages no zone-wide resources", () => assert.equal(resources(run("staging")).length, 2));

  it("production adds only the www and DNS-AID records and the host-scoped redirects", () => {
    const [, , ...extra] = resources(run("production"));
    assert.deepEqual(extra.map((r) => r.type), [
      "cloudflare:index/dnsRecord:DnsRecord",
      "cloudflare:index/dnsRecord:DnsRecord",
      "cloudflare:index/ruleset:Ruleset",
    ]);
    const inputs = extra.map((r) => r.inputs);
    const record = inputs.find((r) => r.name === "www.cellow.space");
    const dnsaid = inputs.find((r) => r.name === "_mcp._agents.cellow.space");
    const ruleset = inputs[2];
    assert.equal(record.proxied, true);
    assert.equal(dnsaid.type, "SVCB");
    assert.equal(dnsaid.proxied, undefined);
    assert.deepEqual(dnsaid.data, { priority: 1, target: "cellow.space.", value: 'alpn="h2" port=443 mandatory=alpn,port' });
    assert.equal(ruleset.phase, "http_request_dynamic_redirect");
    assert.deepEqual(
      ruleset.rules.map((r) => [r.expression, r.actionParameters.fromValue.targetUrl.expression]),
      [
        ['(http.host eq "www.cellow.space")', 'concat("https://cellow.space", http.request.uri.path)'],
        ['(not ssl and http.host in {"cellow.space" "main-staging.cellow.space" "pos.cellow.space" "pos-staging.cellow.space"})', 'concat("https://", http.host, http.request.uri.path)'],
      ],
    );
    for (const rule of ruleset.rules) {
      assert.equal(rule.action, "redirect");
      assert.equal(rule.actionParameters.fromValue.preserveQueryString, true);
    }
  });

  it("uses one valid account ID for both stacks", () => {
    const [staging, production] = ["staging", "production"].map((stack) => stackConfig(stack)["cellow-space:accountId"]);
    assert.match(staging, /^[0-9a-f]{32}$/);
    assert.equal(production, staging);
  });

  it("refuses a missing setting", () => assert.match(run("staging", {}).stderr, /accountId/));
});
