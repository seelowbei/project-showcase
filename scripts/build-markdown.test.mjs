import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { pageUrl, toMarkdown } from "./build-markdown.mjs";

const page = (main, head = "") =>
  `<!doctype html><html><head><title>T &amp; U</title><meta name="description" content="D: &quot;x&quot;">${head}</head>` +
  `<body><a class="skip" href="#main">Skip</a><header><nav><a href="/">Home</a></nav></header><main id="main">${main}</main>` +
  `<footer><a href="/x/">Footer</a></footer></body></html>`;
const body = (markdown) => markdown.split("---\n\n")[1];

describe("toMarkdown", () => {
  it("writes front matter from the title and description", () =>
    assert.match(toMarkdown(page(""), "https://cellow.space/a/"), /^---\ntitle: "T & U"\ndescription: "D: \\"x\\""\nurl: "https:\/\/cellow.space\/a\/"\n---\n/));

  it("keeps only <main>, skipping hidden content", () =>
    assert.equal(
      body(toMarkdown(page('<h1>Hi<br>there</h1><p>A <span aria-hidden="true">↗</span>b</p><svg><circle/></svg>'), "https://cellow.space/")),
      "# Hi there\n\nA b\n",
    ));

  it("converts links, emphasis, code, lists and disclosures", () =>
    assert.equal(
      body(
        toMarkdown(
          page(
            '<h2>S</h2><p><strong>Bold:</strong> <a href="/x/#y">x</a><a href="#z">z</a> <code>a_b</code></p>' +
              "<ul><li>one</li><li>two</li></ul><details><summary>Q?</summary><p>A.</p></details>",
          ),
          "https://cellow.space/p/",
        ),
      ),
      "## S\n\n**Bold:** [x](https://cellow.space/x/#y) · [z](https://cellow.space/p/#z) `a_b`\n\n- one\n- two\n\n### Q?\n\nA.\n",
    ));

  it("escapes Markdown in text", () =>
    assert.equal(body(toMarkdown(page("<p>*a* [b] _c_</p>"), "https://cellow.space/")), "\\*a\\* \\[b\\] \\_c\\_\n"));

  it("describes images by their alt text", () =>
    assert.equal(body(toMarkdown(page('<img src="/a.svg" alt="A cat">'), "https://cellow.space/")), "![A cat](https://cellow.space/a.svg)\n"));
});

it("pageUrl maps index files to directory URLs", () => {
  assert.equal(pageUrl("index.html"), "https://cellow.space/");
  assert.equal(pageUrl("expenses/terms/index.html"), "https://cellow.space/expenses/terms/");
});
