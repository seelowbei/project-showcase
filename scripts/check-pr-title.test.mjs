import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isValidTitle } from "./check-pr-title.mjs";

const SCRIPT = fileURLToPath(new URL("./check-pr-title.mjs", import.meta.url));

describe("isValidTitle", () => {
  for (const title of ["feat: add page", "fix(expenses): correct link", "chore!: drop page", "ci: bump the actions group across 1 directory"])
    it(`accepts ${title}`, () => assert.ok(isValidTitle(title)));
  for (const title of ["", "Add page", "feat:add page", "feat: ", "feat:  add", "feat: add ", "Feat: add", "wip: add", "feat(): add", "feat: add\nmore", "xfeat: add"])
    it(`rejects ${JSON.stringify(title)}`, () => assert.ok(!isValidTitle(title)));

  it("exits 1 on a bad or missing title and 0 on a good one", () => {
    const run = (env) => spawnSync(process.execPath, [SCRIPT], { env }).status;
    assert.equal(run({ PR_TITLE: "docs: x" }), 0);
    assert.equal(run({ PR_TITLE: "x" }), 1);
    assert.equal(run({}), 1);
  });
});
