import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { checkSite } from "./check-site.mjs";
import { buildMarkdown } from "./build-markdown.mjs";

const SITE = fileURLToPath(new URL("../site", import.meta.url));
const SCRIPT = fileURLToPath(new URL("./check-site.mjs", import.meta.url));

function withCopy(fn) {
  const dir = mkdtempSync(join(tmpdir(), "check-site-"));
  try {
    cpSync(SITE, dir, { recursive: true });
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const edit = (file, from, to) => (dir) => {
  const path = join(dir, file);
  const before = readFileSync(path, "utf8");
  const after = before.replace(from, () => to);
  assert.notEqual(after, before, `fixture edit did not apply to ${file}`);
  writeFileSync(path, after);
};
const inMain = (html) => edit("index.html", "</main>", `${html}</main>`);
const inHead = (html) => edit("index.html", "</head>", `${html}</head>`);
const add = (file) => (dir) => writeFileSync(join(dir, file), "x");
const append = (file, text) => (dir) => writeFileSync(join(dir, file), text, { flag: "a" });
const remarkdown = (dir) => {
  for (const { file, markdown } of buildMarkdown(dir)) writeFileSync(join(dir, file), markdown);
};
const SKILL = ".well-known/agent-skills/cellow-space-guide/SKILL.md";

describe("checkSite", () => {
  it("passes the real site", () => assert.deepEqual(checkSite(SITE), []));

  const failures = [
    ["a missing page", (d) => rmSync(join(d, "expenses/terms/index.html")), /terms\/index.html: missing/],
    ["a broken link", inMain('<a href="/nope/">x</a>'), /broken link \/nope\//],
    ["wrong letter case", inMain('<a href="/Expenses/">x</a>'), /broken link/],
    ["a directory link without a slash", inMain('<a href="/expenses">x</a>'), /broken link/],
    ["a relative link", inMain('<a href="expenses/">x</a>'), /not root-relative/],
    ["a missing anchor", inMain('<a href="/expenses/#nope">x</a>'), /missing anchor/],
    ["an empty link", inMain('<a href="">x</a>'), /empty URL/],
    ["a malformed URL", inMain('<a href="/%zz">x</a>'), /malformed URL/],
    ["a javascript: link", inMain('<a href="javascript:alert(1)">x</a>'), /disallowed link/],
    ["an encoded javascript: link", inMain('<a href="java&#115;cript&colon;x">x</a>'), /disallowed link/],
    ["an http link", inMain('<a href="http://example.com/">x</a>'), /disallowed link/],
    ["an external image", inMain('<img alt="" src="https://example.com/a.png">'), /external asset/],
    ["a protocol-relative image", inMain('<img alt="" src="//example.com/a.png">'), /external asset/],
    ["an external srcset", inMain('<img alt="" srcset="https://example.com/a.png 2x">'), /external asset/],
    ["an external stylesheet", inHead('<link rel="stylesheet" href="https://example.com/a.css">'), /external asset/],
    ["an image without alt", inMain('<img src="/assets/favicon.svg">'), /without alt/],
    ["a script", inMain("<script></script>"), /<script> is not allowed/],
    ["an inline script", inHead('<script type="module">x</script>'), /<script> is not allowed/],
    ["another script file", inHead('<script type="module" src="/assets/favicon.svg"></script>'), /<script> is not allowed/],
    ["the WebMCP script twice", inHead('<script type="module" src="/assets/webmcp.js"></script>'), /more than one/],
    ["the WebMCP script outside <head>", (d) => {
      edit("index.html", '<script type="module" src="/assets/webmcp.js"></script>', "")(d);
      inMain('<script type="module" src="/assets/webmcp.js"></script>')(d);
    }, /must be in <head>/],
    ["a page without the WebMCP script", edit("expenses/terms/index.html", '<script type="module" src="/assets/webmcp.js"></script>', ""), /terms\/index.html: missing <script/],
    ["a missing WebMCP script file", (d) => rmSync(join(d, "assets/webmcp.js")), /webmcp.js: missing/],
    ["a style block", inMain("<style></style>"), /<style> is not allowed/],
    ["an inline style", inMain('<p style="color:red">x</p>'), /inline style/],
    ["an unquoted inline style", inMain("<p style=color:red>x</p>"), /inline style/],
    ["an event handler", inMain('<p onclick="x()">x</p>'), /event handler/],
    ["a slash-separated event handler", inMain("<svg/onload=x></svg>"), /event handler/],
    ["a meta refresh", inHead('<meta http-equiv="refresh" content="0">'), /http-equiv/],
    ["a second h1", inMain("<h1>x</h1>"), /one <h1>, found 2/],
    ["a duplicate id", inMain('<p id="main">x</p>'), /duplicate id main/],
    ["an unclosed tag", inMain("<div>"), /unexpected <\/main>/],
    ["a missing doctype", edit("index.html", /<!doctype html>/i, ""), /missing doctype/],
    ["a changed footer", edit("expenses/index.html", ">Support</a></footer>", ">Help</a></footer>"), /<footer> differs/],
    ["a changed header", edit("404.html", ">About<", ">Info<"), /<header> differs/],
    ["a footer on the homepage", inMain("</main><footer>x</footer><main>"), /index.html: <footer> is not allowed here/],
    ["a footer on the 404 page", edit("404.html", "</main>", "</main><footer>x</footer>"), /404.html: <footer> is not allowed here/],
    ["a URL Shortener footer that differs from its pages", edit("url-shortener/index.html", ">Support</a></footer>", ">Help</a></footer>"), /url-shortener\/\S+: <footer> differs from url-shortener\//],
    ["a missing URL Shortener footer", edit("url-shortener/terms/index.html", /<footer[\s\S]*<\/footer>/, ""), /url-shortener\/terms\/index.html: missing <footer>/],
    ["a missing URL Shortener page", (d) => rmSync(join(d, "url-shortener/privacy/index.html")), /url-shortener\/privacy\/index.html: missing/],
    ["a missing Expenses Tracker footer", edit("expenses/index.html", /<footer[\s\S]*<\/footer>/, ""), /expenses\/index.html: missing <footer>/],
    ["a missing header", edit("index.html", /<header[\s\S]*?<\/header>/, ""), /index.html: missing <header>/],
    ["a page without a canonical link", edit("expenses/terms/index.html", /<link rel="canonical"[^>]*>/, ""), /terms\/index.html: expected one <link rel="canonical"/],
    ["a canonical link to another page", edit("expenses/index.html", 'rel="canonical" href="https://cellow.space/expenses/"', 'rel="canonical" href="https://cellow.space/"'), /expenses\/index.html: expected one <link rel="canonical"/],
    ["a canonical link outside <head>", (d) => {
      edit("index.html", /<link rel="canonical"[^>]*>/, "")(d);
      inMain('<link rel="canonical" href="https://cellow.space/">')(d);
    }, /index.html: expected one <link rel="canonical" href="https:\/\/cellow.space\/"> in <head>/],
    ["a canonical link on the 404 page", edit("404.html", "</head>", '<link rel="canonical" href="https://cellow.space/"></head>'), /404.html: a noindex page must not have a canonical/],
    ["a Markdown copy without a canonical Link header", edit("_headers", /\n\/expenses\/terms\/index\.md\n.*\n/, "\n"), /_headers: \/expenses\/terms\/index.md must send Link/],
    ["a not-found page without noindex", edit("404.html", /<meta name="robots"[^>]*>/, ""), /must be noindex/],
    ["noindex on a public page", inHead('<meta name="robots" content="noindex">'), /unexpected noindex/],
    ["a weakened CSP", edit("_headers", "script-src 'self'", "script-src 'self' 'unsafe-inline'"), /script-src 'self'/],
    ["a removed CSP", edit("_headers", /.*Content-Security-Policy.*/, ""), /CSP for/],
    ["a second CSP", append("_headers", "\n/x\n  Content-Security-Policy: default-src *\n"), /more than one CSP/],
    ["an external CSS url", append("assets/styles.css", "\na{background:url(https://example.com/a.png)}"), /external asset/],
    ["a CSS import", append("assets/styles.css", '\n@import "/x.css";'), /@import/],
    ["a script in an SVG", edit("assets/favicon.svg", "</svg>", "<script/></svg>"), /active content/],
    ["a comment", inMain("<!-- x -->"), /comments and other/],
    ["a script after an empty comment", inMain("<!--><script src=x></script><p>-->"), /<script> is not allowed/],
    ["a comment closed by --!>", inMain("<!-- --!><p>x</p><!-- -->"), /comments and other/],
    ["a quote in a comment hiding a script", inMain('<!-- <a " --><script></script><p title=""></p>'), /comments and other/],
    ["a processing instruction hiding a script", inMain("<?><script></script>?>"), /<script> is not allowed/],
    ["a second doctype", inMain("<!doctype html>"), /comments and other/],
    ["a comment in an SVG", edit("assets/favicon.svg", "</svg>", "<!-- x --></svg>"), /favicon.svg: comments and other/],
    ["CDATA in an SVG", edit("assets/favicon.svg", "</svg>", "<![CDATA[x]]></svg>"), /favicon.svg: comments and other/],
    ["a JavaScript file", add("app.js"), /not allowed in the published site/],
    ["a dotfile", add(".private.txt"), /not allowed in the published site/],
    ["a symlink", (d) => symlinkSync("index.html", join(d, "copy.html")), /not a regular file/],
    ["a dotfile in .well-known", add(".well-known/.private.txt"), /not allowed in the published site/],
    ["an extensionless file", add(".well-known/other"), /not allowed in the published site/],
    ["a stale Markdown copy", edit("expenses/index.html", "Receipts in.", "Receipts in!"), /expenses\/index.md: out of date/],
    ["a missing Markdown copy", (d) => rmSync(join(d, "expenses/terms/index.md")), /terms\/index.md: missing/],
    ["a hand-written Markdown page", add("notes.md"), /notes.md: Markdown outside/],
    ["invalid JSON", append(".well-known/ai-catalog.json", ","), /ai-catalog.json: invalid JSON/],
    ["an invalid api-catalog", append(".well-known/api-catalog", "x"), /api-catalog: invalid JSON/],
    ["a missing server card", (d) => rmSync(join(d, ".well-known/mcp/server-card.json")), /server-card.json: missing/],
    ["an edited skill", append(SKILL, "\nMore."), /digest for .* does not match/],
    ["a missing skill", (d) => rmSync(join(d, SKILL)), /skill .* is missing/],
  ];
  for (const [name, change, expected] of failures) {
    it(`rejects ${name}`, () =>
      withCopy((dir) => {
        change(dir);
        assert.match(checkSite(dir).join("\n"), expected);
      }));
  }

  const allowed = [
    ["an HTTPS link", inMain('<a href="https://example.com/">x</a>')],
    ["a mailto link", inMain('<a href="mailto:a@example.com">x</a>')],
    ["a query and anchor", inMain('<a href="/expenses/?x=1#main">x</a>')],
    ["a > inside an attribute", inMain('<p title="a > b">x</p>')],
    ["an XML declaration in an SVG", edit("assets/favicon.svg", "<svg", '<?xml version="1.0"?><svg')],
  ];
  for (const [name, change] of allowed) {
    it(`allows ${name}`, () =>
      withCopy((dir) => {
        change(dir);
        remarkdown(dir);
        assert.deepEqual(checkSite(dir), []);
      }));
  }

  it("exits 1 on problems and 0 otherwise", () =>
    withCopy((dir) => {
      assert.equal(spawnSync(process.execPath, [SCRIPT, dir]).status, 0);
      rmSync(join(dir, "404.html"));
      assert.equal(spawnSync(process.execPath, [SCRIPT, dir]).status, 1);
    }));
});
