# Infrastructure

Pulumi creates the Cloudflare Workers, their custom domains and the redirects. CI deploys the site into the Workers with Wrangler, so CI never holds a token that can change domains, DNS or other Workers.

Run this from your laptop only. Agents may run `pulumi preview`; the user applies. Commands are for zsh and run from the repo root unless they `cd`.

## Stacks

| Stack | Creates | Worker | Hostname |
|---|---|---|---|
| `staging` | Worker, custom domain | `cellow-space-staging` | `main-staging.cellow.space` |
| `production` | Worker, custom domain, `www` record, DNS-AID record (`_mcp._agents`), redirect rules | `cellow-space` | `cellow.space` |

`Pulumi.<stack>.yaml` holds the account ID, Worker name, hostname, zone name and, for production, the zone ID. None of them is a secret. Tokens never go in stack config.

## Tokens

| Token | Permissions | Kept in |
|---|---|---|
| **Pulumi** | See below | Your shell, for one session. Short expiry, revoked after use |
| **CI, staging** | Account-owned, Editor on the `cellow-space-staging` Worker only | GitHub `staging` environment |
| **CI, production** | Account-owned, Editor on the `cellow-space` Worker only | GitHub `production` environment |

The Pulumi token is limited to the one account and the `cellow.space` zone. Cloudflare's docs use two sets of names, so the form may show either:

| Scope | Permission | Other name | Needed for |
|---|---|---|---|
| Account | Workers Scripts: Edit | Workers Scripts: Write | Workers |
| Zone | Workers Routes: Edit | Workers Routes: Write | Custom domains |
| Zone | DNS: Edit | DNS: Write | `www` and DNS-AID records (production only) |
| Zone | Single Redirect: Edit | Dynamic URL Redirects: Write | Redirects (production only) |

Don't use Bulk or Mass URL Redirects, Account Rulesets, Transform Rules or Config Rules instead of the last one.

Load the Pulumi token without putting it in the shell history or a file:

```bash
read -rs "CLOUDFLARE_API_TOKEN?Token: " && export CLOUDFLARE_API_TOKEN
```

Every command below that needs it starts with a check that it is loaded in this terminal. Without the check, Wrangler would open a browser login and save an account-wide session. If that happens, run `npx --no-install wrangler logout` in `deploy/`.

When you are done, run `unset CLOUDFLARE_API_TOKEN` and revoke the token.

## Set up staging

Cloudflare refuses a custom domain on a Worker that has never been deployed (error 100124), so the order is Worker, first deploy, domain. `--target` limits each apply.

1. Load a Pulumi token, then create the stack and the Worker. The plan should create only a `Worker` and the stack:

   ```bash
   : "${CLOUDFLARE_API_TOKEN:?load the token first}" &&
   npm ci --prefix infra &&
   pulumi -C infra stack init staging &&
   pulumi -C infra up --stack staging --target '**cloudflare:index/worker:Worker::worker'
   ```

2. Deploy once. Nothing is public yet, and later deploys come from CI:

   ```bash
   : "${CLOUDFLARE_API_TOKEN:?load the token first}" &&
   node scripts/build-staging.mjs &&
   npm ci --prefix deploy &&
   (cd deploy && CLOUDFLARE_ACCOUNT_ID=$(pulumi -C ../infra config get accountId --stack staging) npx --no-install wrangler deploy --config wrangler.staging.jsonc)
   ```

3. Attach the domain. The plan should create only a `WorkersCustomDomain`:

   ```bash
   : "${CLOUDFLARE_API_TOKEN:?load the token first}" &&
   pulumi -C infra up --stack staging --target '**cloudflare:index/workersCustomDomain:WorkersCustomDomain::domain'
   ```

4. Create the staging CI token and store it. The first command prompts for it:

   ```bash
   gh secret set CLOUDFLARE_API_TOKEN --env staging --repo seelowbei/project-showcase
   pulumi -C infra config get accountId --stack staging | gh secret set CLOUDFLARE_ACCOUNT_ID --env staging --repo seelowbei/project-showcase
   ```

5. Check it. The certificate can take a few minutes:

   ```bash
   node scripts/smoke.mjs https://main-staging.cellow.space --noindex --wait 90
   ```

## Set up production

Step 4 makes `cellow.space` public, draft policy pages included.

1. Load a Pulumi token, then create the stack and the Worker. The plan should create only a `Worker` and the stack:

   ```bash
   : "${CLOUDFLARE_API_TOKEN:?load the token first}" &&
   npm ci --prefix infra &&
   pulumi -C infra stack init production &&
   pulumi -C infra up --stack production --target '**cloudflare:index/worker:Worker::worker'
   ```

2. Deploy once. Nothing is public yet:

   ```bash
   : "${CLOUDFLARE_API_TOKEN:?load the token first}" &&
   npm ci --prefix deploy &&
   (cd deploy && CLOUDFLARE_ACCOUNT_ID=$(pulumi -C ../infra config get accountId --stack production) npx --no-install wrangler deploy --config wrangler.production.jsonc)
   ```

3. In Cloudflare DNS, note any A, AAAA or CNAME record on `cellow.space`, then delete it. Leave the MX and TXT records alone: email forwarding depends on them.

4. Attach the domain. The plan should create only a `WorkersCustomDomain`:

   ```bash
   : "${CLOUDFLARE_API_TOKEN:?load the token first}" &&
   pulumi -C infra up --stack production --target '**cloudflare:index/workersCustomDomain:WorkersCustomDomain::domain'
   ```

5. Create the production CI token and store it:

   ```bash
   gh secret set CLOUDFLARE_API_TOKEN --env production --repo seelowbei/project-showcase
   pulumi -C infra config get accountId --stack production | gh secret set CLOUDFLARE_ACCOUNT_ID --env production --repo seelowbei/project-showcase
   ```

6. Check it, then set up the redirects:

   ```bash
   node scripts/smoke.mjs https://cellow.space --wait 90
   ```

## Set up the redirects

| Request | Redirects to |
|---|---|
| `http://` or `https://www.cellow.space` | `https://cellow.space` |
| `http://cellow.space` | `https://cellow.space` |
| `http://main-staging.cellow.space` | `https://main-staging.cellow.space` |
| `http://pos.cellow.space` | `https://pos.cellow.space` |
| `http://pos-staging.cellow.space` | `https://pos-staging.cellow.space` |

Paths and query strings are kept. They use 302 by choice: browsers cache a 301, which is hard to take back. `expenses` shares the zone and is named in no rule. `go` and `console` don't pass through Cloudflare's proxy, so rules can't affect them.

1. In Cloudflare, open Rules and check that the zone has **no redirect rules**. A zone has one redirect ruleset. If there are any, stop: they must be moved into `index.ts` and the ruleset imported first.
2. Load a Pulumi token that has all four permissions.
3. In Cloudflare DNS, note the existing `www` record, then delete it. Leave every other record alone.
4. Apply. The plan should create only a `DnsRecord` and a `Ruleset`:

   ```bash
   : "${CLOUDFLARE_API_TOKEN:?load the token first}" &&
   pulumi -C infra up --stack production
   ```

5. Check them:

   ```bash
   node scripts/check-redirects.mjs cellow.space --www &&
   node scripts/check-redirects.mjs main-staging.cellow.space
   ```

## Notes

- The Workers, domains and redirect ruleset are protected, so Pulumi refuses to delete or replace them. The `www` record isn't.
- The program holds no code for the Workers. Don't add a `WorkersScript`: it would overwrite the deployed site.
- Every redirect rule must name its hosts, because the ruleset applies to the whole zone. Don't add rules in the dashboard: the next apply could remove them.
- Worker names must match `deploy/wrangler.<stack>.jsonc`, and hostnames must match `deploy.yml` (staging) and `release.yml` (production). A test checks both.
- Keep `routes` out of the Wrangler configs: Wrangler would replace the Worker's custom domains with that list. A test checks this too.
- `pulumi preview` contacts Cloudflare: the provider sends a dry run of a ruleset change.
