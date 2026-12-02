# AGENTS.md

Instructions for coding agents (Codex, Claude Code, others). This file is the source of truth; `CLAUDE.md` imports it.

## Project

The static website for `cellow.space`: a personal homepage plus the Expenses Tracker landing, privacy, terms and support pages. Hand-written HTML and CSS, intended for Cloudflare Workers Static Assets. The site has no packages, JavaScript or backend; `deploy/` pins Wrangler for CI and `infra/` is the Pulumi program. The apps it describes live in the separate `expenses-tracker` and `url-shortener` repositories.

`README.md` covers editing and deployment. Read the relevant section before changing copy or headers.

## Layout

```text
site/                  everything that is published; the HTML is the source
site/assets/           shared styles.css and favicon.svg
site/expenses/         Expenses Tracker pages (index, privacy, terms, support)
site/_headers          Cloudflare response headers, including the CSP
site/404.html          custom not-found page
scripts/               check-site, check-pr-title, check-release, check-redirects, build-staging and smoke (.mjs) and their tests
deploy/                pinned Wrangler and the staging and production configs; nothing here is published
infra/                 Pulumi: Workers, custom domains and redirects (setup steps in infra/README.md)
dist/                  staging build output (gitignored)
.github/workflows/     ci.yml (`check`) and pr-title.yml (`pr-title`), both required on main; deploy.yml; release.yml
.claude/hooks/         agent safety hooks, shared by Claude Code and Codex
```

## Commands

```bash
python3 -m http.server 4173 --bind 127.0.0.1 --directory site   # preview on http://127.0.0.1:4173
node scripts/check-site.mjs                                     # site checks
node --test "scripts/*.test.mjs" ".claude/hooks/*.test.mjs"     # site check and hook tests (from the repo root)
node --test infra/index.test.mjs                                # Pulumi program against mocks (needs npm ci in infra/)

npm run --prefix deploy dev                                     # site/ as production serves it, on http://localhost:8787

node scripts/build-staging.mjs                                  # site/ plus noindex, into dist/staging
cd deploy && npm ci                                             # install the pinned Wrangler
npx --no-install wrangler dev --config wrangler.staging.jsonc   # serve dist/staging locally, with _headers and the 404 page
node scripts/smoke.mjs http://localhost:8787 --noindex          # smoke test it (from the repo root)
```

The Python preview server does not apply `_headers`, the custom 404 page or the trailing-slash redirect. `npm run --prefix deploy dev` does. If port 8787 is taken, add `-- --port <port>`.

Before calling a site change done, run the site checks, load every affected page over HTTP, and check there is no horizontal overflow at 320, 768, 1024 and 1440 px. Run the tests after changing `scripts/`, `infra/`, `deploy/`, `.github/workflows/`, `.claude/hooks/`, `.claude/settings.json` or `.codex/hooks.json`.

## Hard constraints

- **Static only.** No JavaScript, packages or build step for anything in `site/`, and no third-party fonts, analytics or external runtime requests.
- **Keep the CSP intact.** It blocks scripts, inline styles and external assets. Styling goes in `site/assets/styles.css`, with no `style` attributes or `<style>` blocks.
- **Navigation is repeated in each page, and the Expenses Tracker footer in each Expenses Tracker page.** The homepage and 404 page have no footer. Update every copy together.
- **Use root-relative URLs** for internal links and assets.
- **Don't overstate the product.** Make no claim about registration, Google verification, data handling or limits that hasn't been verified against the deployed app.
- **Policies are final.** Privacy and terms took effect on 1 December 2026. Change their meaning only when the user asks, and confirm the new effective date. Don't invent operator, contact, date or retention details.
- **Keep the name exactly "Expenses Tracker".**

## Delivery

- **PRs:** `ci.yml` runs the checks, tests and Wrangler dry runs, without secrets.
- **Staging:** every merge to `main` runs `deploy.yml`: CI, deploy to the `cellow-space-staging` Worker, then a smoke test of `main-staging.cellow.space`. Pulumi (`infra/`) creates the Workers, domains and redirects, from the user's laptop; keep `routes` out of the Wrangler config and code out of the Pulumi program.
- **Stacks:** settings live in `infra/Pulumi.<stack>.yaml`.
- **Production:** publishing a GitHub release (`vX.Y.Z`, on a commit of `main` that passed staging) runs `release.yml`: release checks, CI, approval, deploy to the `cellow-space` Worker, then a smoke test of `cellow.space`. A manual run with an existing tag rolls back. Releases, approvals and rollbacks are the user's.
- **Redirects:** the `production` stack owns the zone's one redirect ruleset and the `www` record. Every rule must name its hosts, because `expenses` shares the zone. Deploys check the redirects but only warn.
- **HSTS:** set in `site/_headers` for this site's own hosts. Don't add `includeSubDomains` or `preload` unless asked: they would bind every `cellow.space` subdomain, including the sibling apps.
- **Redirects stay 302** by the user's choice. Don't switch them to 301 unless asked.
- Commit hashes here are SHA-256 (64 characters). Don't assume 40.

## Conventions

- **Branches and PRs:** branch off `main`, open a PR, squash-merge. The PR title becomes the commit message, so it must be a Conventional Commit.
- **Actions:** only GitHub-owned actions, pinned to a full commit SHA. The repository settings reject anything else.
- **Atomic commits:** one logical change each, with a Conventional Commits message (`feat:`, `fix:`, `docs:`, `chore:`). Stage by file or hunk, never `git add -A` across unrelated changes.
- **Accessibility:** one `h1` per page, no duplicate IDs, native elements such as `<details>` for interaction.
- **Comments:** none by default. Keep one only when removing it would lead a reader to break something.

## Do not

- **Push to `main` or merge into it.** `.claude/hooks/protect-main.mjs` blocks the push. Push a feature branch and open a PR. Check `git status -sb` before committing, since the user may have switched branches between turns.
- **Merge PRs, publish or edit releases, approve deployments, run workflows, or change GitHub settings or secrets.** Merges and releases deploy, and your `gh` login counts as the user's. `protect-main.mjs` blocks these for both agents. It allows `gh api` writes only to issues and pulls, GraphQL only as inline read queries, and no direct GitHub API requests. It is best effort, so don't look for ways around it; ask the user.
- **Commit or push unless asked.**
- **Deploy or change DNS:** no `wrangler` or `cf` deploy, rollback, delete or secret commands, and no changes to any `cellow.space` DNS record (`url-shortener` and `expenses-tracker` manage their own records with Pulumi; this repo's Pulumi manages the apex, `www` and `main-staging`). Ask the user to run them.
- **Change infrastructure:** no `pulumi up`, `destroy`, `refresh`, `import`, `cancel`, `state`, `stack init/rm` or `config set/rm`. `pulumi preview` is fine. Ask the user to apply.
- **Touch secrets:** never read, print or commit `.env` or `.dev.vars` files, or API tokens. `.claude/hooks/protect-secrets.mjs` blocks file access for both agents.
- **Edit the sibling app repositories** as part of a task here.
