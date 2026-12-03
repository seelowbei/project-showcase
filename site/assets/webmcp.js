const modelContext = document.modelContext ?? navigator.modelContext;

async function fetchText(path, accept) {
  const response = await fetch(path, { headers: { accept } });
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  return response.text();
}

async function pagePaths() {
  const sitemap = await fetchText("/sitemap.xml", "application/xml");
  return [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => new URL(loc).pathname);
}

function frontMatter(markdown) {
  const block = /^---\n([\s\S]*?)\n---\n/.exec(markdown)?.[1] ?? "";
  return Object.fromEntries(
    block.split("\n").map((line) => [line.slice(0, line.indexOf(":")), JSON.parse(line.slice(line.indexOf(":") + 1))]),
  );
}

const text = (value) => ({ content: [{ type: "text", text: value }] });

const tools = [
  {
    name: "list_pages",
    title: "List pages",
    description: "List the pages of cellow.space with their paths, titles, descriptions and URLs.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
    async execute() {
      const pages = [];
      for (const path of await pagePaths()) {
        const { title, description, url } = frontMatter(await fetchText(`${path}index.md`, "text/markdown"));
        pages.push({ path, title, description, url });
      }
      return text(JSON.stringify(pages, null, 2));
    },
  },
  {
    name: "get_page",
    title: "Get page",
    description:
      "Get the full text of one cellow.space page as Markdown, by its path from list_pages, such as / or /expenses/privacy/.",
    inputSchema: {
      type: "object",
      properties: { path: { type: "string", description: "The page's path, starting and ending with /" } },
      required: ["path"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    async execute({ path } = {}) {
      const paths = await pagePaths();
      if (!paths.includes(path)) return { ...text(`Unknown page. Use one of: ${paths.join(", ")}.`), isError: true };
      return text(await fetchText(`${path}index.md`, "text/markdown"));
    },
  },
];

if (typeof modelContext?.registerTool === "function") {
  for (const tool of tools) Promise.resolve(modelContext.registerTool(tool)).catch(() => {});
}
