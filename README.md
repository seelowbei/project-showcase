# cellow.space

A self-contained static website matching the approved Night Observatory direction: navy, ivory, amber, editorial serif headings, and a minimal footer. The site itself has no packages, build step, JavaScript, third-party fonts, analytics, or backend. `deploy/` and `infra/` pin the tools that publish it.

## Files and editing

Publish only the contents of `site/`. The HTML files are the editable source, not generated build output. Shared styling is in `site/assets/styles.css`; navigation and footer markup are repeated in each page, so update each copy together. The orbital illustration and favicon are SVG. The ledger illustration uses sample data and is not an actual app screenshot.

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

Open http://127.0.0.1:4173. Use an HTTP server rather than opening files directly, because navigation uses root-relative paths. Stop the server with Ctrl+C. Python's preview server does not apply Cloudflare `_headers` or custom 404 routing.

## Deployment

The site runs on Cloudflare Workers Static Assets, separate from both application repositories. It does not implement registration, authentication, receipt processing, or quota enforcement.

| Environment | URL | Worker | Deployed by |
|---|---|---|---|
| Staging | https://main-staging.cellow.space | `cellow-space-staging` | Every merge to `main` (`deploy.yml`), served as `noindex` |
| Production | https://cellow.space | `cellow-space` | Publishing a GitHub release `vX.Y.Z` (`release.yml`), after approval |

Pulumi creates the Workers, domains and redirects from a laptop; see `infra/README.md`. Each deploy ends with a smoke test that compares every page byte for byte and checks the headers, 404s and trailing-slash redirect. It then checks the `www` and HTTPS redirects and only warns if they fail, because a redeploy can't fix them.

`www.cellow.space` redirects to `cellow.space`, and HTTP redirects to HTTPS on both environments.

**Release:** publish a release whose tag is `vX.Y.Z` on a commit of `main` that has deployed to staging, then approve the run. A release publishes everything in `site/`, including the policy pages. Release tags can't be moved or deleted, so fix a bad release with a new one.

**Roll back:** run the Release workflow from `main` with the tag of an earlier release, then approve it. Emergency: redeploy an older version in the Cloudflare dashboard, then roll back here too so that GitHub and Cloudflare agree.

Do not change the MX or TXT records, or the `expenses`, `expenses-staging`, `go`, `console`, or `console-staging` records, and do not introduce wildcard routing.

## Before public beta / OAuth publication

The site is intentionally labelled “Preparing for public beta.” It does not claim registration is open or the application is verified by Google. There is no inert signup button: visitors can read the workflow and source now.

The following need owner input or verification against the deployed app:

- The private and PDPA data protection contact is `cellowspaceadmin@gmail.com`. The policies use Singapore law, name `@seelowbei` as operator, and limit the beta to people aged 18 or over living in Singapore.
- Make the app's own `/privacy` and `/terms` match these pages, or link to these instead, so that users see one set of terms.
- Add an unticked acceptance step at sign-in in the app, covering the terms, age and residence, and the privacy policy including overseas transfers. Record the version accepted.
- Confirm the Cloudflare and Google terms that cover overseas transfers under the PDPA, and provider statements on processing, retention and model training.
- Implement and verify the account cap (not stated on the site) and 5 accepted uploads per user per calendar day in Asia/Singapore in the APP backend. The static site only describes these limits. Retry/deletion quota rules remain a proposed app decision, not an implemented website feature.
- Check processing capacity for the account cap at 5 receipts per user daily, including retries, and communicate queue delays honestly.
- Verify production registration and authentication. Then change the landing-page primary action to “Join the beta” linking to the verified application URL (`https://expenses.cellow.space` is the repository's intended address), and add an existing-user sign-in action.
- Use `https://cellow.space/expenses/` as the app homepage; link its privacy and terms URLs in the Google consent configuration. Keep the name exactly “Expenses Tracker.” Verify domain ownership and complete Google's applicable publication process separately.

Reference repositories: https://github.com/seelowbei/expenses-tracker and https://github.com/seelowbei/url-shortener . Technical copy is based on their README and the tracker’s Google/AI integration code inspected on 2026-11-30, not an audit of deployed behaviour.
