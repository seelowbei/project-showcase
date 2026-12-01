# Infrastructure

Pulumi creates the Cloudflare Worker and attaches its custom domain. Cloudflare then creates the DNS record and certificate. CI deploys the site itself with Wrangler, so CI never holds a token that can change domains or other Workers.

Run this from your laptop only. Agents may run `pulumi preview`; the user applies.

## One-time setup (staging)

1. Create a Cloudflare API token for Pulumi, with a short expiry, scoped to the one account and to the `cellow.space` zone:
   - Account: Workers Scripts, Edit
   - Zone: Workers Routes, Edit
2. Load it into the shell, without putting it in the shell history or a file:

   ```bash
   read -rs "CLOUDFLARE_API_TOKEN?Token: " && export CLOUDFLARE_API_TOKEN
   ```

3. Create the stack and the Worker only. Cloudflare rejects a custom domain on a Worker with no deployment (error 100124), so the domain comes later. `--target` limits the apply to the Worker:

   ```bash
   cd infra
   npm ci
   pulumi stack init staging
   pulumi up --target '**cloudflare:index/worker:Worker::worker'
   ```

4. Deploy the staging build into it once, from the repo root. Later deploys come from CI. The first line stops if the token isn't loaded in this terminal: without it, Wrangler opens a browser login and saves an account-wide session. If that happens, run `npx --no-install wrangler logout` in `deploy/` afterwards.

   ```bash
   : "${CLOUDFLARE_API_TOKEN:?load the token first}" &&
   node scripts/build-staging.mjs &&
   npm ci --prefix deploy &&
   (cd deploy && CLOUDFLARE_ACCOUNT_ID=$(pulumi -C ../infra config get accountId --stack staging) npx --no-install wrangler deploy --config wrangler.staging.jsonc)
   ```

5. Attach the domain. The plan should create only a `WorkersCustomDomain`:

   ```bash
   cd infra
   pulumi up
   ```

6. Create a second token for CI, account-owned: the Editor role on the `cellow-space-staging` Worker only.
7. Store it, and the account ID from the stack config, as secrets on the GitHub `staging` environment. Each command prompts for the value:

   ```bash
   gh secret set CLOUDFLARE_API_TOKEN --env staging --repo seelowbei/project-showcase
   gh secret set CLOUDFLARE_ACCOUNT_ID --env staging --repo seelowbei/project-showcase
   ```

8. Revoke the Pulumi token when you are done, and create a new one for the next change.

Check it with `node scripts/smoke.mjs https://main-staging.cellow.space --noindex --wait 90`. The certificate can take a few minutes.

## Stacks

| Stack | Config | Worker | Hostname |
|---|---|---|---|
| `staging` | `Pulumi.staging.yaml` | `cellow-space-staging` | `main-staging.cellow.space` |
| `production` | `Pulumi.production.yaml` | `cellow-space` | `cellow.space` |

Each file holds only those settings, the account ID, the zone name and, for production, the zone ID (neither ID is a secret). The token stays in the shell, never in stack config.

## One-time setup (production)

Do this when you are ready for `cellow.space` to serve the site: step 4 makes it public.

1. In Cloudflare DNS, note the current `cellow.space` record. A custom domain is refused on a hostname that has a CNAME, so remove it first. Leave MX and TXT records alone.
2. Load a Pulumi token as in the staging setup, check out `main`, and create the Worker only:

   ```bash
   cd infra
   npm ci
   pulumi stack init production
   pulumi up --stack production --target '**cloudflare:index/worker:Worker::worker'
   ```

3. Deploy into it once, from the repo root. Nothing is public yet:

   ```bash
   : "${CLOUDFLARE_API_TOKEN:?load the token first}" &&
   npm ci --prefix deploy &&
   (cd deploy && CLOUDFLARE_ACCOUNT_ID=$(pulumi -C ../infra config get accountId --stack production) npx --no-install wrangler deploy --config wrangler.production.jsonc)
   ```

4. Attach the domain. The plan should create only a `WorkersCustomDomain`:

   ```bash
   pulumi -C infra up --stack production
   ```

5. Create a second CI token, account-owned, with the Editor role on the `cellow-space` Worker only. Store it on the `production` environment, not the repository:

   ```bash
   gh secret set CLOUDFLARE_API_TOKEN --env production --repo seelowbei/project-showcase
   pulumi -C infra config get accountId --stack production | gh secret set CLOUDFLARE_ACCOUNT_ID --env production --repo seelowbei/project-showcase
   ```

6. Revoke the Pulumi token, then publish the first release.

## Redirects

The `production` stack also owns the zone's redirect rules and the `www` record:

- `www.cellow.space` (HTTP and HTTPS) to `https://cellow.space`, keeping the path and query.
- HTTP to HTTPS for `cellow.space` and `main-staging.cellow.space` only. `expenses` shares the zone and is left alone.

They use 302 until verified, because browsers cache a 301.

Before the first apply:

1. In Cloudflare, open Rules and check that the zone has **no redirect rules**. A zone has one redirect ruleset, so existing rules must be moved into `index.ts` first. Stop if there are any.
2. Create a short-lived Pulumi token with the two permissions above, plus these on the `cellow.space` zone: **DNS, Edit** and **Single Redirect, Edit**. Newer token forms call the last one **Dynamic URL Redirects, Write**. It must be a zone permission; Bulk or Mass URL Redirects is a different, account-level one.
3. Note and delete the existing `www` record. Leave every other record alone.
4. Apply. The plan should create only a `DnsRecord` and a `Ruleset`:

   ```bash
   pulumi -C infra up --stack production
   ```

5. Check them: `node scripts/check-redirects.mjs cellow.space --www` and `node scripts/check-redirects.mjs main-staging.cellow.space`.

## Notes

- Both resources are protected, so Pulumi refuses to delete or replace them.
- The program holds no code for the Worker. Don't add a `WorkersScript`: it would overwrite the deployed site.
- Worker names must match `deploy/wrangler.<stack>.jsonc`, and hostnames must match `deploy.yml` (staging) and `release.yml` (production). A test checks both.
- Keep `routes` out of the Wrangler configs: Wrangler would replace the Worker's custom domains with that list. A test checks this too.
