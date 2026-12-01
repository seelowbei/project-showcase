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

6. Create a second token for CI: the Editor role on the `cellow-space-staging` Worker only.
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

Each file holds only those settings, the account ID (not a secret) and the zone name. The token stays in the shell, never in stack config.

Production is defined but not created. Don't create or apply it until its deploy job exists and the current `cellow.space` DNS record has been dealt with: Cloudflare refuses a custom domain on a hostname that has a CNAME, and applying it takes over the apex.

## Notes

- Both resources are protected, so Pulumi refuses to delete or replace them.
- The program holds no code for the Worker. Don't add a `WorkersScript`: it would overwrite the deployed site.
- The staging Worker name must match `deploy/wrangler.staging.jsonc`, and its hostname must match `.github/workflows/deploy.yml`. A test checks both.
