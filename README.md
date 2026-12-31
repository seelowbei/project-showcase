# cellow.space

A self-contained static website matching the approved Night Observatory direction: navy, ivory, amber, editorial serif headings, and a minimal footer. The pages have no packages, build step, third-party fonts or analytics, and their only JavaScript is `assets/webmcp.js`, which offers agents in the browser read-only WebMCP tools. A small read-only Worker serves agents on a few paths (see below). `deploy/` and `infra/` pin the tools that publish it.

## Files and editing

Publish only the contents of `site/`. The HTML files are the editable source, not generated build output. Shared styling is in `site/assets/styles.css`; navigation markup is repeated in each page, and each product's footer in each of that product's pages, so update each copy together. The orbital illustration and favicon are SVG. The ledger, URL Shortener and Simple POS illustrations use sample data and are not actual app screenshots.

- `/`: personal homepage with all three projects and About section.
- `/expenses/`: Expenses Tracker introduction, data-flow explanation, beta limits, and native accessible FAQ disclosures.
- `/expenses/privacy/`, `/expenses/terms/`, `/expenses/support/`: Singapore-law privacy policy effective 30 December 2026, terms effective 2 December 2026, and the support page.
- `/url-shortener/`: URL Shortener introduction, data explanation, limits and FAQ.
- `/url-shortener/privacy/`, `/url-shortener/terms/`, `/url-shortener/support/`: Singapore-law policies effective 7 December 2026, and the support page, including how to report a harmful link. The app links its sign-up notice and footer to `/url-shortener/terms` and `/url-shortener/privacy` (its `NEXT_PUBLIC_LEGAL_BASE_URL`), so keep those paths.
- `/pos/`: Simple POS introduction, which payments are real, data explanation, limits and FAQ.
- `/pos/privacy/`, `/pos/terms/`, `/pos/support/`: Singapore-law policies effective 31 December 2026, and the support page. The app's login page links to `/pos/terms` and `/pos/privacy`, on `main-staging.cellow.space` from its staging site, so keep those paths.
- `404.html`: custom not-found page.
- `_headers`: Cloudflare static-asset response headers, including a content security policy that allows only same-origin scripts (the WebMCP script) and no inline ones.
- `**/index.md`: Markdown copies of the pages. Run `node scripts/build-markdown.mjs` after editing a page; `check-site` fails while a copy is stale. Each page declares its absolute `https://cellow.space/` URL with `<link rel="canonical">`, and `_headers` gives each copy a `Link: <…>; rel="canonical"` back to its page; `check-site` enforces both, so add them with any new page.
- `.well-known/`: agent discovery files (`api-catalog`, `mcp/server-card.json`, `ai-catalog.json`, `agent-skills/`). After editing a `SKILL.md`, update its `sha256` digest in `agent-skills/index.json`; `check-site` checks it.

## Worker for agents

`worker/index.mjs` runs before the static assets on `/`, `/expenses/*`, `/url-shortener/*`, `/pos/*`, `/mcp` and `/.well-known/api-catalog` only (`run_worker_first` in `deploy/wrangler.*.jsonc`). Every other request is served straight from the assets.

- `POST /mcp`: a stateless, read-only MCP server (streamable HTTP, JSON responses) with the tools `list_pages`, `get_page`, `get_expenses_tracker_links`, `get_url_shortener_links` and `get_simple_pos_links`. Its answers are the Markdown copies.
- Pages requested with `Accept: text/markdown` get their Markdown copy, with `x-markdown-tokens` and `Vary: Accept`. Other requests get the HTML unchanged.
- `/` carries `Link` headers to the api-catalog, the agent skill and the Markdown copy; the api-catalog is served as `application/linkset+json`.

Requests on those paths count as Worker requests, which static asset requests do not. On the Workers Free plan, once the daily request limit is reached those paths return 429 until it resets, instead of falling back to the static files.

## Local preview

From this project folder run:

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory site
```

Open http://127.0.0.1:4173. Use an HTTP server rather than opening files directly, because navigation uses root-relative paths. Stop the server with Ctrl+C. Python's preview server does not apply Cloudflare `_headers`, the custom 404 page or the trailing-slash redirect. To see the site as production serves it, run this instead and open http://localhost:8787:

```sh
npm run --prefix deploy dev
```

It reinstalls the pinned Wrangler each time. If port 8787 is taken, add `-- --port 8790`.

## Deployment

The site runs on Cloudflare Workers Static Assets, separate from both application repositories. It does not implement registration, authentication, receipt processing, or quota enforcement.

The live site is https://cellow.space. Publishing a GitHub release `vX.Y.Z` deploys it (`release.yml`), after approval.

Pulumi creates the Worker, domain and redirects from a laptop; see `infra/README.md`. Each deploy ends with a smoke test that compares every page and its Markdown copy byte for byte, checks the headers, 404s and trailing-slash redirect, and calls `/mcp`. It then checks the `www` and HTTPS redirects and only warns if they fail, because a redeploy can't fix them.

`www.cellow.space` redirects to `cellow.space`, and HTTP redirects to HTTPS.

**Release:** publish a release whose tag is `vX.Y.Z` on a commit of `main` that has passed its pre-release deploy, then approve the run. A release publishes everything in `site/`, including the policy pages. Release tags can't be moved or deleted, so fix a bad release with a new one.

**Roll back:** run the Release workflow from `main` with the tag of an earlier release, then approve it. Emergency: redeploy an older version in the Cloudflare dashboard, then roll back here too so that GitHub and Cloudflare agree.

Do not change the MX or TXT records, or any record that another project manages, and do not introduce wildcard routing.
