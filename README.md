# cellow.space

A self-contained static website matching the approved Night Observatory direction: navy, ivory, amber, editorial serif headings, and a minimal footer. The site itself has no packages, build step, JavaScript, third-party fonts, analytics, or backend. `deploy/` and `infra/` pin the tools that publish it.

## Files and editing

Publish only the contents of `site/`. The HTML files are the editable source, not generated build output. Shared styling is in `site/assets/styles.css`; navigation markup is repeated in each page, and the Expenses Tracker footer in each Expenses Tracker page, so update each copy together. The orbital illustration and favicon are SVG. The ledger illustration uses sample data and is not an actual app screenshot.

- `/`: personal homepage with both projects and About section.
- `/expenses/`: Expenses Tracker introduction, data-flow explanation, beta limits, and native accessible FAQ disclosures.
- `/expenses/privacy/`, `/expenses/terms/`, `/expenses/support/`: Singapore-law policies effective 1 December 2026, and the support page.
- `404.html`: custom not-found page.
- `_headers`: Cloudflare static-asset response headers, including a no-script content security policy.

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

Pulumi creates the Worker, domain and redirects from a laptop; see `infra/README.md`. Each deploy ends with a smoke test that compares every page byte for byte and checks the headers, 404s and trailing-slash redirect. It then checks the `www` and HTTPS redirects and only warns if they fail, because a redeploy can't fix them.

`www.cellow.space` redirects to `cellow.space`, and HTTP redirects to HTTPS.

**Release:** publish a release whose tag is `vX.Y.Z` on a commit of `main` that has passed its pre-release deploy, then approve the run. A release publishes everything in `site/`, including the policy pages. Release tags can't be moved or deleted, so fix a bad release with a new one.

**Roll back:** run the Release workflow from `main` with the tag of an earlier release, then approve it. Emergency: redeploy an older version in the Cloudflare dashboard, then roll back here too so that GitHub and Cloudflare agree.

Do not change the MX or TXT records, or any record that another project manages, and do not introduce wildcard routing.
