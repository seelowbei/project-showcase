#!/usr/bin/env node
// Checks the published site against the rules in AGENTS.md. Usage: node scripts/check-site.mjs [dir]
// Tag-level checks only, not a full HTML validator.

import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join, posix, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { markdownFile, pageUrl, toMarkdown } from "./build-markdown.mjs";
import { headerRules } from "./smoke.mjs";

const VOID = new Set("area base br col embed hr img input link meta source track wbr".split(" "));
const NOINDEX = ["404.html"];
const PRODUCTS = ["expenses/", "url-shortener/", "pos/"];
const POLICIES = PRODUCTS.flatMap((dir) => ["privacy", "terms", "support"].map((page) => `${dir}${page}/index.html`));
const DISCOVERY = [".well-known/api-catalog", ".well-known/mcp/server-card.json", ".well-known/ai-catalog.json", ".well-known/agent-skills/index.json"];
const WEBMCP = "assets/webmcp.js";
const WEBMCP_TAG = `<script type="module" src="/${WEBMCP}"></script>`;
const REQUIRED = ["index.html", ...PRODUCTS.map((dir) => `${dir}index.html`), "_headers", WEBMCP, ...NOINDEX, ...POLICIES, ...DISCOVERY];
const REQUIRED_CSP = ["default-src 'self'", "style-src 'self'", "img-src 'self'", "script-src 'self'", "object-src 'none'"];
const EXTENSIONS = /\.(?:html|css|svg|png|jpg|jpeg|webp|avif|ico|txt|xml|woff2|md|json)$/;
const WELL_KNOWN = ".well-known/";
const EXTENSIONLESS = new Set(["_headers", ".well-known/api-catalog"]);
const SKILLS = ".well-known/agent-skills/index.json";
const FORBIDDEN_TAGS = new Set(["style", "base", "iframe", "object", "embed", "form"]);
const EXTERNAL = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i;

function decode(text) {
  const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", colon: ":", Tab: "\t", NewLine: "\n" };
  return text.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));?/gi, (all, hex, dec, name) => {
    if (name) return named[name] ?? all;
    const code = parseInt(hex ?? dec, hex ? 16 : 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
}

export function parseTags(source) {
  const tags = [];
  for (const [, close, name, body, selfClose] of source.matchAll(
    /<(\/?)([a-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^"'>/]|\/(?!>))*)(\/?)>/gi,
  )) {
    const attrs = {};
    for (const [, key, dq, sq, bare] of body.matchAll(/([^\s"'=/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?/g)) {
      attrs[key.toLowerCase()] ??= decode(dq ?? sq ?? bare ?? "");
    }
    tags.push({ name: name.toLowerCase(), close: close === "/", selfClose: selfClose === "/", attrs });
  }
  return tags;
}

// Browsers end these at places a simple parser can't match (`<!-->`), so they could hide a tag from parseTags.
const hasHiddenMarkup = (source, prolog) => /<[!?]/.test(source.replace(prolog, ""));

function listFiles(root) {
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((e) => !e.isDirectory())
    .map((e) => ({ path: relative(root, join(e.parentPath, e.name)).split(sep).join("/"), regular: e.isFile() }))
    .filter(({ path }) => posix.basename(path) !== ".DS_Store");
}

function balance(tags) {
  const stack = [];
  for (const { name, close, selfClose } of tags) {
    if (VOID.has(name) || (selfClose && !close)) continue;
    if (!close) stack.push(name);
    else if (stack.at(-1) === name) stack.pop();
    else return `unexpected </${name}>${stack.length ? ` (open: <${stack.at(-1)}>)` : ""}`;
  }
  return stack.length ? `unclosed <${stack.at(-1)}>` : null;
}

export function checkSite(root) {
  const problems = [];
  const entries = listFiles(root);
  const files = new Set(entries.map((e) => e.path));
  const read = (file) => readFileSync(join(root, file), "utf8");
  const report = (file, message) => problems.push(`${file}: ${message}`);

  for (const { path, regular } of entries) {
    if (!regular) report(path, "not a regular file");
    else if (
      !EXTENSIONLESS.has(path) &&
      path !== WEBMCP &&
      (path.replace(/^\.well-known\//, "").split("/").some((p) => p.startsWith(".")) || !EXTENSIONS.test(path))
    )
      report(path, "file type is not allowed in the published site");
  }
  for (const file of REQUIRED) if (!files.has(file)) report(file, "missing");

  const regular = entries.filter((e) => e.regular).map((e) => e.path);
  const pages = new Map(regular.filter((f) => f.endsWith(".html")).map((f) => [f, parseTags(read(f))]));
  const ids = new Map([...pages].map(([f, tags]) => [f, tags.filter((t) => !t.close && t.attrs.id).map((t) => t.attrs.id)]));

  function checkUrl(file, raw, isLink) {
    const url = raw.replace(/[\t\n\r]/g, "").trim();
    if (EXTERNAL.test(url)) {
      if (!isLink) report(file, `external asset ${url}`);
      else if (!/^(?:https:\/\/|mailto:)/i.test(url)) report(file, `disallowed link ${url}`);
      return;
    }
    const [, path, hash] = /^([^?#]*)(?:\?[^#]*)?(?:#(.*))?$/.exec(url);
    if (path && !path.startsWith("/")) return report(file, `not root-relative: ${url}`);
    if (!path && hash === undefined) return report(file, "empty URL");
    let target, fragment;
    try {
      target = path ? decodeURIComponent(path).slice(1) : file;
      fragment = decodeURIComponent(hash ?? "");
    } catch {
      return report(file, `malformed URL ${url}`);
    }
    if (path.endsWith("/")) target += "index.html";
    if (!files.has(target)) return report(file, `broken link ${url}`);
    if (fragment && target.endsWith(".html") && !ids.get(target)?.includes(fragment))
      report(file, `missing anchor ${url}`);
  }

  const shared = new Map();
  for (const [file, tags] of pages) {
    const source = read(file);
    const open = tags.filter((t) => !t.close);
    if (!/^\s*<!doctype html>/i.test(source)) report(file, "missing doctype");
    if (hasHiddenMarkup(source, /^\s*<!doctype html>/i)) report(file, "comments and other <! or <? markup are not allowed");
    const unbalanced = balance(tags);
    if (unbalanced) report(file, unbalanced);
    for (const name of ["html", "head", "body", "h1", "main"]) {
      const count = open.filter((t) => t.name === name).length;
      if (count !== 1) report(file, `expected one <${name}>, found ${count}`);
    }
    if (!open.some((t) => t.name === "title")) report(file, "missing <title>");
    if (!open.find((t) => t.name === "html")?.attrs.lang) report(file, "missing lang");
    const pageIds = ids.get(file);
    for (const id of new Set(pageIds.filter((id, i) => pageIds.indexOf(id) !== i))) report(file, `duplicate id ${id}`);

    const scripts = open.filter((t) => t.name === "script").length;
    const webmcpTags = source.split(WEBMCP_TAG).length - 1;
    const head = /<head>[\s\S]*?<\/head>/i.exec(source)?.[0] ?? "";
    if (scripts !== webmcpTags || (source.match(/<script\b/gi) ?? []).length !== webmcpTags)
      report(file, `<script> is not allowed, except ${WEBMCP_TAG} in <head>`);
    else if (webmcpTags > 1) report(file, `more than one ${WEBMCP_TAG}`);
    else if (webmcpTags && !head.includes(WEBMCP_TAG)) report(file, `${WEBMCP_TAG} must be in <head>`);
    else if (!webmcpTags && posix.basename(file) === "index.html") report(file, `missing ${WEBMCP_TAG}`);

    for (const { name, attrs } of open) {
      if (FORBIDDEN_TAGS.has(name)) report(file, `<${name}> is not allowed`);
      if (name === "img" && attrs.alt === undefined) report(file, "<img> without alt");
      if (name === "meta" && attrs["http-equiv"]) report(file, "http-equiv is not allowed");
      for (const [key, value] of Object.entries(attrs)) {
        if (key === "style") report(file, "inline style");
        else if (key.startsWith("on")) report(file, `event handler ${key}`);
        else if (key === "srcset")
          for (const part of value.split(",")) checkUrl(file, part.trim().split(/\s+/)[0], false);
        else if (["href", "xlink:href", "src", "poster"].includes(key))
          checkUrl(file, value, name === "a" || (name === "link" && attrs.rel?.toLowerCase() === "canonical"));
      }
    }

    for (const part of ["header", "footer"]) {
      const html = new RegExp(`<${part}\\b[\\s\\S]*?</${part}>`, "i").exec(source)?.[0];
      const product = PRODUCTS.find((dir) => file.startsWith(dir));
      const required = part === "header" || Boolean(product);
      const key = part === "header" ? part : `${part}:${product}`;
      if (!html) {
        if (required) report(file, `missing <${part}>`);
      } else if (!required) report(file, `<${part}> is not allowed here`);
      else if (!shared.has(key)) shared.set(key, { file, html });
      else if (shared.get(key).html !== html) report(file, `<${part}> differs from ${shared.get(key).file}`);
    }

    const canonicals = open.filter((t) => t.name === "link" && t.attrs.rel?.toLowerCase() === "canonical");
    const canonical = `<link rel="canonical" href="${pageUrl(file)}">`;
    if (NOINDEX.includes(file)) {
      if (canonicals.length) report(file, "a noindex page must not have a canonical link");
    } else if (canonicals.length !== 1 || canonicals[0].attrs.href !== pageUrl(file) || !head.includes(canonical))
      report(file, `expected one ${canonical} in <head>`);

    const noindex = open.some(
      (t) => t.name === "meta" && t.attrs.name?.toLowerCase() === "robots" && /\bnoindex\b/i.test(t.attrs.content),
    );
    if (NOINDEX.includes(file) && !noindex) report(file, "must be noindex");
    if (!NOINDEX.includes(file) && noindex) report(file, "unexpected noindex");
  }

  for (const file of regular) {
    if (file.endsWith(".svg")) {
      if (hasHiddenMarkup(read(file), /^\s*<\?xml\s[^<>]*\?>/))
        report(file, "comments and other <! or <? markup are not allowed");
      for (const { name, attrs } of parseTags(read(file)))
        if (["script", "foreignobject"].includes(name) || Object.keys(attrs).some((k) => k.startsWith("on")))
          report(file, "active content in SVG");
    }
    if (file.endsWith(".css")) {
      const css = read(file).replace(/\/\*[\s\S]*?\*\//g, "");
      if (/@import/i.test(css)) report(file, "@import is not allowed");
      for (const [, , url] of css.matchAll(/url\(\s*(["']?)([^"')]*)\1\s*\)/gi)) checkUrl(file, url, false);
    }
  }

  if (files.has("_headers")) {
    const lines = read("_headers").split("\n");
    const start = lines.findIndex((l) => l.trim() === "/*");
    const rest = lines.slice(start + 1);
    const end = rest.findIndex((l) => /^\S/.test(l));
    const block = start < 0 ? [] : end < 0 ? rest : rest.slice(0, end);
    const policy = block.find((l) => /^\s+content-security-policy:/i.test(l)) ?? "";
    const directives = policy.slice(policy.indexOf(":") + 1).split(";").map((d) => d.trim().replace(/\s+/g, " "));
    for (const directive of REQUIRED_CSP)
      if (!directives.includes(directive)) report("_headers", `CSP for /* must include "${directive}"`);
    if (lines.filter((l) => /content-security-policy/i.test(l)).length > 1) report("_headers", "more than one CSP rule");
  }
  for (const file of regular.filter((f) => f.endsWith(".json") || f === ".well-known/api-catalog")) {
    try {
      JSON.parse(read(file));
    } catch (error) {
      report(file, `invalid JSON: ${error.message}`);
    }
  }

  const rules = files.has("_headers") ? headerRules(read("_headers")) : new Map();
  const copies = new Set();
  for (const file of pages.keys()) {
    if (posix.basename(file) !== "index.html") continue;
    const copy = markdownFile(file);
    copies.add(copy);
    const link = `<${pageUrl(file)}>; rel="canonical"`;
    if (files.has("_headers") && !rules.get(`/${copy}`)?.some(([name, value]) => name.toLowerCase() === "link" && value === link))
      report("_headers", `/${copy} must send Link: ${link}`);
    if (!files.has(copy)) report(copy, "missing; run node scripts/build-markdown.mjs");
    else {
      let expected;
      try {
        expected = toMarkdown(read(file), pageUrl(file));
      } catch (error) {
        report(file, `cannot convert to Markdown: ${error.message}`);
        continue;
      }
      if (read(copy) !== expected) report(copy, `out of date with ${file}; run node scripts/build-markdown.mjs`);
    }
  }
  for (const file of regular)
    if (file.endsWith(".md") && !file.startsWith(WELL_KNOWN) && !copies.has(file))
      report(file, "Markdown outside .well-known/ must be a page copy made by build-markdown.mjs");

  if (files.has(SKILLS)) {
    let skills = [];
    try {
      skills = JSON.parse(read(SKILLS)).skills ?? [];
    } catch {}
    for (const { url, digest } of skills) {
      const target = url?.startsWith("/") ? url.slice(1) : null;
      if (!target || !files.has(target)) report(SKILLS, `skill ${url} is missing`);
      else if (digest !== `sha256:${createHash("sha256").update(readFileSync(join(root, target))).digest("hex")}`)
        report(SKILLS, `digest for ${url} does not match the file`);
    }
  }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.argv[2] ?? "site";
  const problems = checkSite(root);
  for (const problem of problems) console.error(problem);
  if (problems.length) process.exitCode = 1;
  else console.log(`${root}: all checks passed`);
}
