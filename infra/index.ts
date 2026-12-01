// Creates the Worker and its custom domain. CI deploys the site into the Worker with Wrangler, so
// keep code out of this program: a `WorkersScript` here would overwrite the live site on apply.
import * as cloudflare from "@pulumi/cloudflare";
import * as pulumi from "@pulumi/pulumi";

const config = new pulumi.Config();

const accountId = process.env.CLOUDFLARE_ACCOUNT_ID ?? "";
if (!/^[0-9a-f]{32}$/.test(accountId)) throw new Error("Set CLOUDFLARE_ACCOUNT_ID to the 32-character account ID.");

const worker = new cloudflare.Worker(
  "worker",
  { accountId, name: config.require("workerName"), subdomain: { enabled: false, previewsEnabled: false } },
  { protect: true },
);

// Cloudflare creates the DNS record and certificate for the hostname.
const domain = new cloudflare.WorkersCustomDomain(
  "domain",
  { accountId, hostname: config.require("hostname"), service: worker.name, zoneName: config.require("zoneName") },
  { protect: true },
);

export const workerName = worker.name;
export const url = pulumi.interpolate`https://${domain.hostname}`;
