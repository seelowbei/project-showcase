import { execFile, execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { checkRelease } from "./check-release.mjs";

const SCRIPT = fileURLToPath(new URL("./check-release.mjs", import.meta.url));
let repo, onMain, offMain;

const git = (...args) =>
  execFileSync("git", ["-C", repo, "-c", "commit.gpgsign=false", "-c", "tag.gpgsign=false", "-c", "user.name=t", "-c", "user.email=t@example.com", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();

before(() => {
  repo = mkdtempSync(join(tmpdir(), "check-release-"));
  execFileSync("git", ["init", "-q", "--object-format=sha256", "-b", "main", repo]);
  git("commit", "-q", "--allow-empty", "-m", "one");
  onMain = git("rev-parse", "HEAD");
  git("update-ref", "refs/remotes/origin/main", onMain);
  git("tag", "v1.0.0");
  git("tag", "-a", "v1.0.1", "-m", "annotated");
  git("switch", "-q", "-c", "other");
  git("commit", "-q", "--allow-empty", "-m", "two");
  offMain = git("rev-parse", "HEAD");
  git("tag", "v2.0.0");
  git("branch", "v3.0.0");
});
after(() => rmSync(repo, { recursive: true, force: true }));

const published = { draft: false, prerelease: false };
const api = ({ release = published, runs } = {}) => async (path) =>
  path.startsWith("releases/") ? release : { workflow_runs: runs ?? [{ head_sha: onMain, conclusion: "success" }] };
const check = (options = {}) => checkRelease({ tag: "v1.0.0", event: "release", git, api: api(), ...options });

describe("checkRelease", () => {
  it("accepts a release on main that passed staging", async () => assert.equal(await check(), onMain));
  it("resolves an annotated tag to its commit", async () => assert.equal(await check({ tag: "v1.0.1" }), onMain));
  it("accepts a rollback without a recorded staging run", async () =>
    assert.equal(await check({ event: "workflow_dispatch", api: api({ runs: [] }) }), onMain));

  for (const tag of ["", "main", "1.0.0", "v1.0", "v01.0.0", "v1.0.0-rc.1", "v1.0.0\nx", "v1.0.0; ls", "--help"])
    it(`rejects the tag ${JSON.stringify(tag)}`, () => assert.rejects(check({ tag }), /Not a release tag/));

  it("rejects a missing tag", () => assert.rejects(check({ tag: "v9.9.9" }), /does not exist/));
  it("rejects a branch named like a tag", () => assert.rejects(check({ tag: "v3.0.0" }), /does not exist/));
  it("rejects a commit that isn't on main", () =>
    assert.rejects(check({ tag: "v2.0.0", api: api({ runs: [{ head_sha: offMain, conclusion: "success" }] }) }), /not on main/));
  it("rejects an unknown event", () => assert.rejects(check({ event: "push" }), /Unexpected event/));

  for (const event of ["release", "workflow_dispatch"]) {
    it(`rejects a tag with no release (${event})`, () => assert.rejects(check({ event, api: api({ release: null }) }), /no published release/));
    it(`rejects a draft (${event})`, () => assert.rejects(check({ event, api: api({ release: { draft: true } }) }), /draft or prerelease/));
    it(`rejects a prerelease (${event})`, () => assert.rejects(check({ event, api: api({ release: { prerelease: true } }) }), /draft or prerelease/));
  }

  it("rejects a release that hasn't passed staging", () => assert.rejects(check({ api: api({ runs: [] }) }), /no successful staging/));
  it("rejects a staging run of another commit", () =>
    assert.rejects(check({ api: api({ runs: [{ head_sha: offMain, conclusion: "success" }] }) }), /no successful staging/));
  it("rejects a failed staging run", () =>
    assert.rejects(check({ api: api({ runs: [{ head_sha: onMain, conclusion: "failure" }] }) }), /no successful staging/));
});

it("the script calls the API, prints the commit, and fails closed on API errors", async () => {
  let status = 200;
  const seen = [];
  const server = createServer((request, response) => {
    seen.push([request.url, request.headers.authorization]);
    response.writeHead(status).end(JSON.stringify(request.url.includes("/releases/") ? published : { workflow_runs: [{ head_sha: onMain, conclusion: "success" }] }));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const run = () =>
    new Promise((resolve) =>
      execFile(
        process.execPath,
        [SCRIPT],
        {
          cwd: repo,
          env: { PATH: process.env.PATH, TAG: "v1.0.0", EVENT: "release", GITHUB_REPOSITORY: "o/r", GITHUB_TOKEN: "t", GITHUB_API_URL: `http://127.0.0.1:${server.address().port}` },
        },
        (error, stdout, stderr) => resolve({ code: error?.code ?? 0, stdout, stderr }),
      ),
    );
  try {
    assert.deepEqual(await run(), { code: 0, stdout: `sha=${onMain}\n`, stderr: "" });
    assert.deepEqual(seen[0], ["/repos/o/r/releases/tags/v1.0.0", "Bearer t"]);
    assert.ok(seen[1][0].startsWith("/repos/o/r/actions/workflows/deploy.yml/runs?head_sha="));
    status = 500;
    const failed = await run();
    assert.equal(failed.code, 1);
    assert.equal(failed.stdout, "");
    assert.match(failed.stderr, /returned 500/);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
