// node --test ".claude/hooks/*.test.mjs"
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { blockedGh, blockedPush, simpleCommands } from "./protect-main.mjs";

const onBranch = (branch, pushTarget = branch ? `origin/${branch}` : "") => () => ({ branch, pushTarget });

describe("blockedPush", () => {
  const blocked = [
    ["bare push on main", "git push", onBranch("main")],
    ["push with remote only on main", "git push -u origin", onBranch("main")],
    ["HEAD on main", "git push origin HEAD", onBranch("main")],
    ["explicit main", "git push origin main", onBranch("feature")],
    ["HEAD:main", "git push origin HEAD:main", onBranch("feature")],
    // git takes the first positional as the remote even with --repo, so these push the current branch.
    ["--repo= same as positional remote", "git push --repo=origin origin", onBranch("main")],
    ["--repo= overridden by positional remote", "git push --repo=backup origin", onBranch("main")],
    ["--repo= after positional remote", "git push origin --repo=backup", onBranch("main")],
    ["--repo cancelled by --no-repo", "git push --repo=a --no-repo origin", onBranch("main")],
    ["--repo without refspec on main", "git push --repo origin", onBranch("main")],
    ["force refspec", "git push origin +feature:main", onBranch("feature")],
    ["full ref", "git push origin refs/heads/main", onBranch("feature")],
    ["delete main", "git push origin :main", onBranch("feature")],
    ["--all", "git push --all origin", onBranch("feature")],
    ["--mirror", "git push --mirror", onBranch("feature")],
    ["branch tracking main", "git push", onBranch("hotfix", "origin/main")],
    ["after &&", "pnpm test && git push", onBranch("main")],
    ["rtk prefix", "rtk git push origin main", onBranch("feature")],
    ["git -C", "git -C ../repo push origin main", onBranch("feature")],
    ["option before refspec", "git push --force-with-lease origin main", onBranch("feature")],
    ["push option value", "git push -o ci.skip origin main", onBranch("feature")],
    ["quoted refspec", `git push origin "HEAD:main"`, onBranch("feature")],
    ["a push after a heredoc ends", "cat <<'EOF' > notes.txt\ngit push is mentioned here\nEOF\ngit push origin main", onBranch("feature")],
    ["a push on the heredoc's own line", "git push origin main <<'EOF'\ntext\nEOF", onBranch("feature")],
    ["a push after two heredocs on one line", "cat <<A <<B\na\nA\nb\nB\ngit push origin main", onBranch("feature")],
    ["a here-string is not a heredoc", "cat <<< x && git push origin main", onBranch("feature")],
    ["a # inside a word is not a comment", "git push origin feat#1:main", onBranch("feature")],
    ["a subshell", "echo $(git push origin main)", onBranch("feature")],
  ];
  for (const [name, cmd, state] of blocked) {
    it(`blocks ${name}`, () => assert.ok(blockedPush(cmd, "/repo", state), cmd));
  }

  const allowed = [
    ["bare push on a feature branch", "git push", onBranch("feature")],
    ["feature branch with -u", "git push -u origin security/x", onBranch("security/x")],
    ["HEAD on a feature branch", "git push origin HEAD", onBranch("feature")],
    ["--repo without refspec on feature", "git push --repo origin", onBranch("feature")],
    ["branch named like main", "git push origin main-redesign", onBranch("main-redesign")],
    ["fetching main", "git fetch origin main && git pull --ff-only origin main", onBranch("main")],
    ["text mentioning git push", `echo "never git push to main"`, onBranch("main")],
    ["not a push", "git log origin/main", onBranch("main")],
    ["a heredoc commit message", "git commit -q -F - <<'EOF'\nNever git push to main from a hook.\nEOF", onBranch("feature")],
    ["a heredoc PR body", "gh pr create --body-file - <<'EOF'\n- run git push origin main only via CI\nEOF", onBranch("feature")],
    ["an unquoted heredoc", "cat <<EOF\ngit push origin main\nEOF", onBranch("feature")],
    ["a <<- heredoc with tab-indented delimiter", "cat <<-END\n\tgit push origin main\n\tEND", onBranch("feature")],
    ["a comment line", "# git push origin main\necho ok", onBranch("feature")],
    ["a trailing comment", "echo ok # then git push origin main", onBranch("feature")],
  ];
  for (const [name, cmd, state] of allowed) {
    it(`allows ${name}`, () => assert.equal(blockedPush(cmd, "/repo", state), null, cmd));
  }

  it("resolves cd and -C against the hook's cwd", () => {
    const dirs = [];
    const state = (dir) => (dirs.push(dir), { branch: "main", pushTarget: "origin/main" });
    blockedPush("cd sub && git push", "/repo", state);
    blockedPush("git -C other push", "/repo", state);
    assert.deepEqual(dirs, ["/repo/sub", "/repo/other"]);
  });
});

it("simpleCommands splits on shell operators and strips quotes", () => {
  assert.deepEqual(simpleCommands(`a 'b c' && d "e\\"f"; g | h`), [["a", "b c"], ["d", 'e"f'], ["g"], ["h"]]);
});

describe("blockedGh", () => {
  for (const cmd of [
    "gh pr merge 1 --squash",
    "gh pr merge --auto",
    "rtk gh pr merge 1",
    "gh -R o/r pr merge 1",
    "gh pr -R o/r merge 1",
    "npm test && gh release create v1.0.0",
    "gh release new v1.0.0",
    "gh release edit v1.0.0 --draft=false",
    "gh workflow run deploy.yml",
    "gh run rerun 123",
    "gh api -X POST repos/o/r/actions/runs/1/pending_deployments --input x.json",
    "gh api repos/o/r/actions/runs/1/deployment_protection_rule -f state=approved",
    "gh api -X PUT repos/o/r/pulls/1/merge",
    "gh api --method=POST repos/o/r/releases",
    "gh api repos/o/r/releases -f tag_name=v1.0.0",
    "gh api repos/o/r/actions/workflows/deploy.yml/dispatches -f ref=main",
    "gh api graphql -f query='mutation { mergePullRequest(input: {}) { clientMutationId } }'",
    "gh api graphql -f query='mutation { approveDeployments(input: {}) { clientMutationId } }'",
    "gh api graphql -f query='query A { viewer { login } } mutation B { x }'",
    "gh api graphql -F query=@q.graphql",
    "gh api graphql --input q.json",
    'gh api graphql -f query="$(cat q.graphql)"',
    "gh api /graphql -f query='mutation { x }'",
    "gh api https://api.github.com/graphql --input q.json",
    "gh api -X PUT repos/o/r/environments/production --input x.json",
    "gh api -iXPUT repos/o/r/environments/production",
    "gh api --method delete repos/o/r/branches/main/protection",
    "gh api -X DELETE repos/o/r/rulesets/1",
    "gh api -X PUT repos/o/r/collaborators/x -f permission=admin",
    "gh api -X PATCH repos/o/r -F allow_auto_merge=true",
    "gh api -X PUT repos/o/r/issues/../environments/production",
    "gh api -X PUT repos/o/r/issues/%2e%2e/environments/production",
    "gh api https://api.github.com/repos/o/r/rulesets -f name=x",
    "gh api -H 'Accept: x' -X DELETE repos/o/r/rulesets/1",
    "gh api -X GET -X POST repos/o/r/rulesets",
    "gh api 'repos/o/r/environments/production?x=/issues/' -X PUT",
    "gh secret set X --env production",
    "gh variable delete X",
    "gh repo edit --enable-auto-merge",
    "gh repo deploy-key add key.pub",
    "gh auth token",
    "gh auth status --show-token",
    "gh auth status -t",
    "gh alias set x 'pr merge'",
    "bash -c 'gh pr merge 1'",
    "zsh -lc 'gh auth token'",
    "eval 'gh pr merge 1'",
    "curl -H \"Authorization: Bearer $(gh auth token)\" https://api.github.com/repos/o/r",
    "curl -X POST https://api.github.com/repos/o/r/actions/runs/1/pending_deployments",
    "rtk proxy curl https://API.GitHub.com/user",
  ]) {
    it(`blocks ${cmd}`, () => assert.ok(blockedGh(cmd)));
  }
  for (const cmd of [
    "gh pr view 1",
    "gh pr create --title x --body 'then gh pr merge'",
    "gh release list",
    "gh release view v1.0.0",
    "gh run view 1",
    "gh run watch 1",
    "gh api repos/o/r/releases",
    "gh api repos/o/r/actions/runs/1/pending_deployments",
    "gh api repos/o/r/issues/1/comments -f body=hi",
    "echo 'gh release create v1.0.0'",
    "git merge feature",
    "gh api --paginate repos/o/r/rulesets",
    "gh api -X GET repos/o/r/rulesets -f per_page=1",
    "gh api repos/o/r/environments --jq '.environments[].name'",
    "gh api -X PATCH repos/o/r/pulls/1 -f title=x",
    "gh api repos/{owner}/{repo}/pulls/1/comments/2/replies -F body=@reply.md",
    "gh api graphql -f query='query($n: Int!) { viewer { login } }' -F n=1",
    "gh api graphql -f query='{ viewer { login } }'",
    "gh secret list --env production",
    "gh repo view",
    "gh auth status",
    "bash -c 'gh pr view 1'",
    "curl https://cellow.space",
  ]) {
    it(`allows ${cmd}`, () => assert.equal(blockedGh(cmd), null));
  }
});

describe("hook script", () => {
  const script = new URL("./protect-main.mjs", import.meta.url).pathname;
  const run = (command, cwd) =>
    spawnSync("node", [script], { input: JSON.stringify({ tool_name: "Bash", tool_input: { command }, cwd }), encoding: "utf8" });

  it("denies a bare push from main in a real repo and allows it from a branch", () => {
    const repo = mkdtempSync(join(tmpdir(), "protect-main-"));
    try {
      execFileSync("git", ["init", "-q", "-b", "main", repo]);
      const denied = run("git push", repo);
      assert.equal(denied.status, 0);
      assert.equal(JSON.parse(denied.stdout).hookSpecificOutput.permissionDecision, "deny");
      execFileSync("git", ["-C", repo, "switch", "-q", "-c", "feature"]);
      assert.equal(run("git push", repo).stdout, "");
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
  });

  it("denies a merge through the script", () => {
    const out = run("gh pr merge 1", tmpdir());
    assert.match(JSON.parse(out.stdout).hookSpecificOutput.permissionDecisionReason, /gh pr merge/);
  });

  it("ignores other tools and bad input", () => {
    const other = spawnSync("node", [script], { input: JSON.stringify({ tool_name: "Read", tool_input: {} }), encoding: "utf8" });
    assert.equal(other.stdout, "");
    assert.equal(spawnSync("node", [script], { input: "not json", encoding: "utf8" }).stdout, "");
  });
});
