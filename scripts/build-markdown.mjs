#!/usr/bin/env node
// Writes a Markdown copy of each page beside it (index.html -> index.md) for agents that ask for text/markdown.
// The HTML is the source: rerun this after editing a page. check-site fails while a copy is stale.
// Handles only the markup the site uses; it is not a general HTML-to-Markdown converter.

import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ORIGIN = "https://cellow.space";
const BLOCKS = new Set(["h1", "h2", "h3", "h4", "p", "li", "summary", "ul", "ol", "details", "section", "article", "div", "figure", "main", "footer"]);
const SKIP = new Set(["svg", "script", "style", "head", "nav", "header"]);
const VOID = new Set(["br", "img", "meta", "link", "hr", "input"]);

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (text) =>
  text.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) =>
    name ? (NAMED[name] ?? all) : String.fromCodePoint(parseInt(hex ?? dec, hex ? 16 : 10)),
  );

function attrs(body) {
  const out = {};
  for (const [, key, dq, sq, bare] of body.matchAll(/([^\s"'=/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?/g))
    out[key.toLowerCase()] ??= decode(dq ?? sq ?? bare ?? "");
  return out;
}

export function pageUrl(file) {
  return `${ORIGIN}/${file.replace(/(^|\/)index\.html$/, "$1")}`;
}

function absolute(href, base) {
  return new URL(href, base).href;
}

const escape = (text) => text.replace(/([\\`*_[\]<>])/g, "\\$1");

export function toMarkdown(html, url) {
  const title = decode(/<title>([^<]*)<\/title>/i.exec(html)?.[1] ?? "").trim();
  const description = attrs(/<meta\s+name="description"([^>]*)>/i.exec(html)?.[1] ?? "").content ?? "";
  const start = html.search(/<main\b/i);
  const end = html.search(/<\/main>/i);
  const source = start < 0 || end < 0 ? "" : html.slice(start, end + "</main>".length);

  const blocks = [];
  let line = "";
  let prefix = "";
  const stack = [];
  const links = [];
  let skipDepth = 0;
  let listDepth = 0;
  let inCode = false;

  const flush = () => {
    const text = line.replace(/\s+/g, " ").trim();
    if (text) blocks.push(prefix + text);
    line = "";
    prefix = "";
  };

  for (const [, text, close, rawName, body] of source.matchAll(/([^<]+)|<(\/?)([a-z][\w-]*)([^>]*)>/gi)) {
    if (text !== undefined) {
      if (!skipDepth) line += inCode ? decode(text) : escape(decode(text));
      continue;
    }
    const name = rawName.toLowerCase();
    const a = close ? {} : attrs(body);
    if (!close && (VOID.has(name) || body.trimEnd().endsWith("/"))) {
      if (skipDepth) continue;
      if (name === "br") line += " ";
      if (name === "img" && a.alt) line += `![${escape(a.alt)}](${absolute(a.src, url)})`;
      continue;
    }
    if (!close) {
      const skip = skipDepth > 0 || SKIP.has(name) || a["aria-hidden"] === "true" || a.class === "skip";
      stack.push({ name, skip });
      if (skip) {
        skipDepth++;
        continue;
      }
      if (BLOCKS.has(name)) flush();
      if (/^h[1-4]$/.test(name)) prefix = `${"#".repeat(Number(name[1]))} `;
      else if (name === "summary") prefix = "### ";
      else if (name === "li") prefix = `${"  ".repeat(listDepth - 1)}- `;
      else if (name === "ul" || name === "ol") listDepth++;
      else if (name === "strong" || name === "b") line += "**";
      else if (name === "em" || name === "i") line += "_";
      else if (name === "code") {
        line += "`";
        inCode = true;
      } else if (name === "a") {
        if (/\]\([^)]*\)$/.test(line)) line += " · ";
        links.push(a.href ? absolute(a.href, url) : null);
        line += a.href ? "[" : "";
      }
      continue;
    }
    const open = stack.pop();
    if (!open || open.name !== name) throw new Error(`${url}: unexpected </${name}>`);
    if (open.skip) {
      skipDepth--;
      continue;
    }
    if (name === "strong" || name === "b") line = line.replace(/\s+$/, "") + "**";
    else if (name === "em" || name === "i") line += "_";
    else if (name === "code") {
      line += "`";
      inCode = false;
    } else if (name === "a") {
      const href = links.pop();
      if (href) line = `${line.replace(/\s+$/, "")}](${href})`;
    } else if (name === "ul" || name === "ol") listDepth--;
    if (BLOCKS.has(name)) flush();
  }
  flush();

  const front = ["---", `title: ${JSON.stringify(title)}`, `description: ${JSON.stringify(description)}`, `url: ${JSON.stringify(url)}`, "---"];
  const body = blocks.reduce((out, block, i) => {
    const tight = i > 0 && /^\s*- /.test(block) && /^\s*- /.test(blocks[i - 1]);
    return out + (i === 0 ? "" : tight ? "\n" : "\n\n") + block;
  }, "");
  return `${front.join("\n")}\n\n${body}\n`;
}

export function pages(site) {
  return readdirSync(site, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && e.name === "index.html")
    .map((e) => relative(site, join(e.parentPath, e.name)).split(sep).join("/"))
    .sort();
}

export const markdownFile = (file) => file.replace(/\.html$/, ".md");

export function buildMarkdown(site) {
  return pages(site).map((file) => {
    const markdown = toMarkdown(readFileSync(join(site, file), "utf8"), pageUrl(file));
    return { file: markdownFile(file), markdown };
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const site = process.argv[2] ?? fileURLToPath(new URL("../site", import.meta.url));
  for (const { file, markdown } of buildMarkdown(site)) {
    writeFileSync(join(site, file), markdown);
    console.log(`wrote ${file}`);
  }
}
