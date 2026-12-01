# cellow.space

A self-contained static website matching the approved Night Observatory direction: navy, ivory, amber, editorial serif headings, and a minimal footer. No packages, build step, JavaScript, third-party fonts, analytics, or backend are needed.

## Files and editing

Publish only the contents of `site/`. The HTML files are the editable source, not generated build output. Shared styling is in `site/assets/styles.css`; navigation and footer markup are repeated in each page, so update each copy together. The orbital illustration and favicon are SVG. The ledger illustration uses sample data and is not an actual app screenshot.

- `/`: personal homepage with both projects and About section.
- `/expenses/`: Expenses Tracker introduction, data-flow explanation, beta limits, and native accessible FAQ disclosures.
- `/expenses/privacy/`, `/expenses/terms/`, `/expenses/support/`: clearly marked pre-launch drafts.
- `404.html`: custom not-found page.
- `_headers`: Cloudflare static-asset response headers, including a no-script content security policy.

## Local preview

From this project folder run:

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory site
```

Open http://127.0.0.1:4173. Use an HTTP server rather than opening files directly, because navigation uses root-relative paths. Stop the server with Ctrl+C. Python's preview server does not apply Cloudflare `_headers` or custom 404 routing.

## Deployment

No deployment or DNS change has been performed. This website is separate from both application repositories and does not implement registration, authentication, receipt processing, or quota enforcement.

For Cloudflare Workers Static Assets:

1. Create a separate static-assets Worker for the showcase site using Cloudflare's static-site setup guide: https://developers.cloudflare.com/workers/static-assets/get-started/ . Do not reuse either app's existing Worker or deployment.
2. Use `site/` as the assets directory. No build command is needed. Keep directory-index HTML routing and use `404-page` for not-found handling, rather than a single-page-app fallback.
3. Deploy first to the Worker's preview address. Verify the homepage, nested pages, favicon, headers, mobile layout, and a genuinely missing URL. `_headers` applies when Cloudflare serves static assets: https://developers.cloudflare.com/workers/static-assets/headers/ . Other hosts may need equivalent header settings.
4. Finalise the policy/support drafts before using them for Google publication. Review the launch checklist below.
5. When ready, attach the exact custom domain `cellow.space` to this new site. Check existing apex DNS records before replacing them. Do not change `expenses`, `expenses-staging`, `go`, or `console` records, and do not introduce wildcard routing.
6. Verify HTTPS and each public URL on the real domain. Retain the previous deployment for rollback.

The site can also be uploaded to any static host: upload the CONTENTS of `site/` to the web root and configure directory index pages and the custom 404 response. No environment variables or secrets are needed.

## Before public beta / OAuth publication

The site is intentionally labelled “Preparing for public beta.” It does not claim registration is open or the application is verified by Google. There is no inert signup button: visitors can read the workflow and source now.

The following need owner input or verification against the deployed app:

- Public operator name, support email, effective policy date, jurisdiction and eligibility details.
- Confirm whether expense records are isolated per user or shared, and disclose the actual access model.
- Retention of ledger/account data, processing records, logs and backups; account-deletion process and completion time.
- Confirm provider terms for processing, retention, and model training before making statements about them.
- Review and finalise the privacy policy and terms. Remove draft notices and `noindex` only after the text is complete. Apply the same updates to related landing-page links and support content.
- Implement and verify the 50-account cap and 5 accepted uploads per user per calendar day in Asia/Singapore in the APP backend. The static site only describes these limits. Retry/deletion quota rules remain a proposed app decision, not an implemented website feature.
- Check processing capacity for up to 250 new receipts daily, including retries, and communicate queue delays honestly.
- Verify production registration and authentication. Then change the landing-page primary action to “Join the beta” linking to the verified application URL (`https://expenses.cellow.space` is the repository's intended address), and add an existing-user sign-in action.
- Use `https://cellow.space/expenses/` as the app homepage; link its privacy and terms URLs in the Google consent configuration. Keep the name exactly “Expenses Tracker.” Verify domain ownership and complete Google's applicable publication process separately.

Reference repositories: https://github.com/seelowbei/expenses-tracker and https://github.com/seelowbei/url-shortener . Technical copy is based on their README and the tracker’s Google/AI integration code inspected on 2026-11-30, not an audit of deployed behaviour.
