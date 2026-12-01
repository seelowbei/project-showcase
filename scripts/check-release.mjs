#!/usr/bin/env node
// Decides whether a tag may go to production, and prints its commit as `sha=<commit>`.
// Env: TAG, EVENT (release | workflow_dispatch), GITHUB_REPOSITORY, GITHUB_TOKEN, GITHUB_API_URL.
// Needs a full clone. A new release must have passed staging; a rollback only needs an existing release.

import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const TAG = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export async function checkRelease({ tag, event, git, api }) {
  if (!TAG.test(tag)) throw new Error("Not a release tag like v1.2.3");
  if (!["release", "workflow_dispatch"].includes(event)) throw new Error(`Unexpected event ${event}`);

  let sha;
  try {
    sha = git("rev-parse", "--verify", "--quiet", `refs/tags/${tag}^{commit}`);
  } catch {
    throw new Error(`Tag ${tag} does not exist`);
  }
  try {
    git("merge-base", "--is-ancestor", sha, "refs/remotes/origin/main");
  } catch {
    throw new Error(`${tag} is not on main`);
  }

  const release = await api(`releases/tags/${tag}`);
  if (!release) throw new Error(`${tag} has no published release`);
  if (release.draft || release.prerelease) throw new Error(`${tag} is a draft or prerelease`);

  if (event === "release") {
    const runs = await api(`actions/workflows/deploy.yml/runs?head_sha=${sha}&branch=main&status=success`);
    if (!runs?.workflow_runs?.some((run) => run.head_sha === sha && run.conclusion === "success"))
      throw new Error(`${tag} has no successful staging deploy. Wait for it, then re-run this job`);
  }
  return sha;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { TAG: tag = "", EVENT: event = "", GITHUB_REPOSITORY, GITHUB_TOKEN, GITHUB_API_URL } = process.env;
  const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  const api = async (path) => {
    const response = await fetch(`${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}/${path}`, {
      headers: { authorization: `Bearer ${GITHUB_TOKEN}`, accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(20_000),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`GitHub API returned ${response.status} for ${path}`);
    return response.json();
  };
  try {
    console.log(`sha=${await checkRelease({ tag, event, git, api })}`);
  } catch (error) {
    console.error(`::error::${error.message}`);
    process.exitCode = 1;
  }
}
