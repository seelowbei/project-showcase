# Infrastructure

Pulumi creates the Cloudflare Worker and attaches its custom domain. Cloudflare then creates the DNS record and certificate. CI deploys the site itself with Wrangler, so CI never holds a token that can change domains or other Workers.

Run this from your laptop only. Agents may run `pulumi preview`; the user applies.

## One-time setup (staging)

1. Create a Cloudflare API token for Pulumi, with a short expiry, scoped to the one account and to the `cellow.space` zone:
   - Account: Workers Scripts, Edit
   - Zone: Workers Routes, Edit
2. Load it and the account ID into the shell, without putting them in the shell history or a file:

   ```bash
   read -rs "CLOUDFLARE_API_TOKEN?Token: " && export CLOUDFLARE_API_TOKEN
   read -r "CLOUDFLARE_ACCOUNT_ID?Account ID: " && export CLOUDFLARE_ACCOUNT_ID
   ```

3. Create the stack, check the plan, and apply it. The plan should create a `Worker` and a `WorkersCustomDomain`, and nothing else:

   ```bash
   cd infra
   npm ci
   pulumi stack init staging
   pulumi preview
   pulumi up
   ```

4. Create a second token for CI: the Editor role on the `cellow-space-staging` Worker only.
5. Store it, and the account ID, as secrets on the GitHub `staging` environment. Each command prompts for the value:

   ```bash
   gh secret set CLOUDFLARE_API_TOKEN --env staging --repo seelowbei/project-showcase
   gh secret set CLOUDFLARE_ACCOUNT_ID --env staging --repo seelowbei/project-showcase
   ```

6. Revoke the Pulumi token when you are done, and create a new one for the next change.

The domain returns an error until the first deploy from `main`.

## Stacks

| Stack | Config | Worker | Hostname |
|---|---|---|---|
| `staging` | `Pulumi.staging.yaml` | `cellow-space-staging` | `main-staging.cellow.space` |
| `production` | `Pulumi.production.yaml` | `cellow-space` | `cellow.space` |

Each file holds only those settings and the zone name. The token and account ID stay in the shell.

Production is defined but not created. Don't create or apply it until its deploy job exists and the current `cellow.space` DNS record has been dealt with: Cloudflare refuses a custom domain on a hostname that has a CNAME, and applying it takes over the apex.

## Notes

- Both resources are protected, so Pulumi refuses to delete or replace them.
- The program holds no code for the Worker. Don't add a `WorkersScript`: it would overwrite the deployed site.
- The staging Worker name must match `deploy/wrangler.staging.jsonc`, and its hostname must match `.github/workflows/deploy.yml`. A test checks both.
