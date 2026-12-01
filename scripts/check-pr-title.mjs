#!/usr/bin/env node
// Squash merges use the PR title as the commit message, so it must be a Conventional Commit.
// Reads PR_TITLE from the environment: a title is untrusted, so never put it in a shell command.

import { pathToFileURL } from "node:url";

const TYPES = ["feat", "fix", "perf", "refactor", "docs", "test", "ci", "chore"];
const TITLE = new RegExp(String.raw`^(?:${TYPES.join("|")})(?:\([a-z0-9][a-z0-9._/-]*\))?!?: \S(?:.*\S)?$`);

export const isValidTitle = (title) => TITLE.test(title);

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!isValidTitle(process.env.PR_TITLE ?? "")) {
    console.error(`PR title must look like "type(optional-scope): summary", where type is one of: ${TYPES.join(", ")}`);
    process.exitCode = 1;
  }
}
