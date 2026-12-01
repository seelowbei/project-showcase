#!/usr/bin/env node
// PreToolUse hook: deny agent `git push` that would update `main`, and the `gh`
// commands that merge, release, approve a deploy, run a workflow, change settings or secrets, or
// reveal the token. `gh api` writes are allowed only to issues and pulls.
// Shared by Claude Code (.claude/settings.json) and Codex (.codex/hooks.json).
//
// A push is blocked when it names main as a destination (`main`, `HEAD:main`,
// `refs/heads/main`, `+x:main`, `:main`), uses `--all` / `--mirror`, or has no
// refspec (or `HEAD`) while the current branch, or its push target, is main.
// A bare `git push` from main is the case pattern-based deny rules can't see.
// Best effort: it follows `cd <dir>` and `git -C <dir>` and skips heredoc bodies
// and `#` comments, but not every shell trick (git aliases, eval, scripts).

import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const PROTECTED = new Set(["main"]);

const commandText = (c) => (Array.isArray(c) ? c.join(" ") : typeof c === "string" ? c : "");

/**
 * Splits shell text into simple commands, each a list of unquoted words.
 * Heredoc bodies and `#` comments are data, not commands, so they are skipped:
 * a commit message or PR body that mentions pushing to main must not be blocked.
 */
export function simpleCommands(text) {
  const commands = [];
  let words = [];
  let word = "";
  let inWord = false;
  let quote = null;
  /** Heredocs opened on the current line; their bodies start after its newline. */
  let heredocs = [];
  const endWord = () => {
    if (inWord) words.push(word);
    word = "";
    inWord = false;
  };
  const endCommand = () => {
    endWord();
    if (words.length) commands.push(words);
    words = [];
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === quote) quote = null;
      else if (ch === "\\" && quote === '"' && i + 1 < text.length) word += text[++i];
      else word += ch;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      inWord = true;
    } else if (ch === "\\" && i + 1 < text.length) {
      word += text[++i];
      inWord = true;
    } else if (ch === "#" && !inWord) {
      // Comment: skip to the end of the line (the newline itself still ends the command).
      while (i + 1 < text.length && text[i + 1] !== "\n") i++;
    } else if (ch === "<" && text[i + 1] === "<" && text[i + 2] !== "<") {
      // Heredoc operator `<<DELIM`, `<<-DELIM`, `<<'DELIM'`, `<<"DELIM"`.
      endWord();
      i += 2;
      const stripTabs = text[i] === "-";
      if (stripTabs) i++;
      while (text[i] === " " || text[i] === "\t") i++;
      let delim = "";
      while (i < text.length && !/[\s;&|()<>]/.test(text[i])) {
        if (text[i] !== "'" && text[i] !== '"' && text[i] !== "\\") delim += text[i];
        i++;
      }
      i--; // the loop's i++ lands on the character after the delimiter
      if (delim) heredocs.push({ delim, stripTabs });
    } else if (ch === "\n" && heredocs.length) {
      endCommand();
      // Skip each body in order, up to and including its delimiter line.
      for (const { delim, stripTabs } of heredocs) {
        for (;;) {
          const start = i + 1;
          if (start >= text.length) break;
          const nl = text.indexOf("\n", start);
          const end = nl < 0 ? text.length : nl;
          const line = text.slice(start, end);
          i = end;
          if ((stripTabs ? line.replace(/^\t+/, "") : line) === delim) break;
        }
      }
      heredocs = [];
    } else if (ch === ";" || ch === "&" || ch === "|" || ch === "\n" || ch === "(" || ch === ")") {
      endCommand();
    } else if (/\s/.test(ch)) {
      endWord();
    } else {
      word += ch;
      inWord = true;
    }
  }
  endCommand();
  return commands;
}

const GIT_OPTS_WITH_VALUE = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace", "--exec-path"]);
const PUSH_OPTS_WITH_VALUE = new Set(["-o", "--push-option", "--repo", "--receive-pack", "--exec"]);

/** Parses `git [opts] push [opts] [remote [refspec...]]`; null when the words aren't a push. */
export function parsePush(words) {
  const gitAt = words.findIndex((w) => w === "git" || w.endsWith("/git"));
  if (gitAt < 0) return null;
  let i = gitAt + 1;
  let dir = null;
  while (i < words.length && words[i].startsWith("-")) {
    const opt = words[i];
    if (opt === "-C") dir = words[i + 1] ?? null;
    if (GIT_OPTS_WITH_VALUE.has(opt)) i += 2;
    else i += 1;
  }
  if (words[i] !== "push") return null;
  const positional = [];
  let all = false;
  for (i += 1; i < words.length; i++) {
    const w = words[i];
    if (w === "--") {
      positional.push(...words.slice(i + 1));
      break;
    }
    if (w.startsWith("-")) {
      if (w === "--all" || w === "--mirror" || w === "--branches") all = true;
      if (PUSH_OPTS_WITH_VALUE.has(w)) i += 1;
      continue;
    }
    positional.push(w);
  }
  return { dir, remote: positional[0] ?? null, refspecs: positional.slice(1), all };
}

/** Destination branch of one refspec; "HEAD" stays "HEAD" for the caller to resolve. */
export function refspecTarget(spec) {
  const s = spec.replace(/^\+/, "");
  const dst = s.includes(":") ? s.slice(s.indexOf(":") + 1) : s;
  return dst.replace(/^refs\/heads\//, "");
}

function git(dir, args) {
  try {
    return execFileSync("git", ["-C", dir, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

/** Current branch and where a bare `git push` would go (e.g. "origin/main"), from the repo at `dir`. */
export function repoState(dir) {
  return {
    branch: git(dir, ["symbolic-ref", "--short", "-q", "HEAD"]),
    pushTarget: git(dir, ["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{push}"]),
  };
}

/** Returns why a push in `commandLine` would update a protected branch, or null. */
export function blockedPush(commandLine, cwd, state = repoState) {
  let dir = cwd;
  for (const words of simpleCommands(commandLine)) {
    if (words[0] === "cd" && words[1]) {
      dir = resolve(dir, words[1]);
      continue;
    }
    const push = parsePush(words);
    if (!push) continue;
    const repoDir = push.dir ? resolve(dir, push.dir) : dir;
    if (push.all) return "pushes every branch, including main";
    const current = () => state(repoDir);
    if (push.refspecs.length === 0) {
      const { branch, pushTarget } = current();
      if (PROTECTED.has(branch)) return `the current branch is ${branch}`;
      const target = pushTarget.slice(pushTarget.indexOf("/") + 1);
      if (pushTarget && PROTECTED.has(target)) return `this branch pushes to ${target}`;
      continue;
    }
    for (const spec of push.refspecs) {
      const target = refspecTarget(spec);
      if (PROTECTED.has(target)) return `it targets ${target}`;
      if (target === "HEAD" || target === "@") {
        const { branch } = current();
        if (PROTECTED.has(branch)) return `HEAD is ${branch}`;
      }
    }
  }
  return null;
}

const GH_BLOCKED = {
  pr: ["merge"],
  release: ["create", "new", "edit", "delete", "delete-asset", "upload"],
  workflow: ["run", "enable", "disable"],
  run: ["rerun"],
  secret: ["set", "delete", "remove"],
  variable: ["set", "delete", "remove"],
  repo: ["edit", "delete", "rename", "archive", "unarchive"],
  auth: ["token", "login", "refresh", "logout", "switch"],
  alias: ["set", "import"],
  extension: ["install", "exec"],
  "ssh-key": ["add", "delete"],
  "gpg-key": ["add", "delete"],
};
const API_SHORT_WITH_VALUE = "XHfFqtp";
const API_LONG_WITH_VALUE = ["--method", "--header", "--field", "--raw-field", "--input", "--jq", "--template", "--preview", "--cache", "--hostname"];
/** The only REST writes agents need. Anything else could approve a deploy or weaken a protection. */
const API_WRITABLE = /^\/?repos\/[^/]+\/[^/]+\/(?:issues|pulls)(?:\/[\w/-]*)?$/;
const HTTP_CLIENTS = /^(?:.*\/)?(?:curl|wget|http|https|httpie|xh)$/;
const SHELLS = /^(?:.*\/)?(?:sh|bash|zsh|dash)$/;

function parseApi(args) {
  const positional = [];
  const options = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith("--")) {
      const eq = arg.indexOf("=");
      if (eq > 0) options.push([arg.slice(0, eq), arg.slice(eq + 1)]);
      else options.push([arg, API_LONG_WITH_VALUE.includes(arg) ? (args[++i] ?? "") : ""]);
    } else if (arg.startsWith("-")) {
      // Short flags combine, and the first one that takes a value ends the group: -iXPOST.
      for (let j = 1; j < arg.length; j++) {
        if (!API_SHORT_WITH_VALUE.includes(arg[j])) continue;
        options.push([`-${arg[j]}`, arg.slice(j + 1).replace(/^=/, "") || (args[++i] ?? "")]);
        break;
      }
    } else positional.push(arg);
  }
  return { path: positional[0] ?? "", options };
}

/** Returns why a `gh api` call is blocked, or null. */
function blockedApi(args) {
  const { path, options } = parseApi(args);
  const values = (...names) => options.filter(([name]) => names.includes(name)).map(([, value]) => value);
  if (/^(?:https:\/\/api\.github\.com)?\/?graphql\/?$/.test(path)) {
    const queries = values("-f", "-F", "--field", "--raw-field").filter((f) => f.startsWith("query="));
    // A query read from a file or built by the shell can't be checked here.
    const readable =
      values("--input").length === 0 &&
      queries.length === 1 &&
      /^query=\s*(?:query\b|\{)/.test(queries[0]) &&
      !/mutation|`|\$\(/.test(queries[0]);
    return readable ? null : "gh api graphql call that isn't an inline read query";
  }
  const methods = values("-X", "--method");
  const method = methods.at(-1)?.toUpperCase();
  const write = method
    ? !["GET", "HEAD"].includes(method)
    : values("-f", "-F", "--field", "--raw-field", "--input").length > 0;
  if (!write) return null;
  if (!API_WRITABLE.test(path) || /\/merge\/?$/.test(path)) return `gh api write to ${path}`;
  return null;
}

/** Returns the command in `commandLine` that would merge, release, approve or change GitHub settings, or null. */
export function blockedGh(commandLine) {
  for (const words of simpleCommands(commandLine)) {
    const shellAt = words.findIndex((w) => SHELLS.test(w));
    const flagAt = shellAt < 0 ? -1 : words.findIndex((w, i) => i > shellAt && /^-[a-z]*c$/.test(w));
    const nested = words[0] === "eval" ? words.slice(1).join(" ") : flagAt > 0 ? (words[flagAt + 1] ?? "") : "";
    const inner = nested && blockedGh(nested);
    if (inner) return inner;

    const clientAt = words.findIndex((w) => HTTP_CLIENTS.test(w));
    if (clientAt >= 0 && words.slice(clientAt).some((w) => /(?:api|uploads)\.github\.com/i.test(w)))
      return "direct GitHub API request; use gh api";

    const at = words.findIndex((w) => w === "gh" || w.endsWith("/gh"));
    if (at < 0) continue;
    const args = [];
    for (let i = at + 1; i < words.length; i++) {
      if (["-R", "--repo", "--hostname"].includes(words[i])) i += 1;
      else args.push(words[i]);
    }
    const [group, action, sub] = args.filter((w) => !w.startsWith("-"));
    if (Object.hasOwn(GH_BLOCKED, group ?? "") && GH_BLOCKED[group].includes(action)) return `gh ${group} ${action}`;
    if (group === "repo" && action === "deploy-key" && ["add", "delete"].includes(sub)) return "gh repo deploy-key";
    if (group === "auth" && args.some((w) => /^(?:--show-token(?:=.*)?|-[a-z]*t)$/.test(w))) return "gh auth --show-token";
    if (group === "api") {
      const reason = blockedApi(args.slice(args.indexOf("api") + 1));
      if (reason) return reason;
    }
  }
  return null;
}

async function main() {
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return; // not our business; let other checks decide
  }
  if (payload.tool_name !== "Bash") return;
  const command = commandText(payload.tool_input?.command);
  const gh = blockedGh(command);
  const push = blockedPush(command, payload.cwd || process.cwd());
  if (!gh && !push) return;
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: gh
          ? `Blocked: agents must not merge, release, approve deploys, run workflows or change GitHub settings (${gh}). Ask the user to do it.`
          : `Blocked: agents must not push to main (${push}). ` +
            "Push a feature branch and open a PR; if the checkout is on main, create a branch first.",
      },
    }),
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
