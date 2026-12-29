// Creates the Worker and its custom domain and, in production, the redirects. CI deploys the site into the Worker with Wrangler, so
// keep code out of this program: a `WorkersScript` here would overwrite the live site on apply.
import * as cloudflare from "@pulumi/cloudflare";
import * as pulumi from "@pulumi/pulumi";

const config = new pulumi.Config();
const accountId = config.require("accountId");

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

// A zone has one ruleset for redirects, shared by every host in it, so only production manages it.
// Every rule must name its hosts: `expenses` is in the same zone.
const zoneId = config.get("zoneId");
if (zoneId) {
  const apex = config.require("hostname");
  const www = `www.${apex}`;
  const redirect = (ref: string, description: string, expression: string, target: string) => ({
    ref,
    description,
    expression,
    action: "redirect",
    actionParameters: {
      // 302 by choice: browsers cache a 301, which is hard to take back.
      fromValue: { statusCode: 302, preserveQueryString: true, targetUrl: { expression: target } },
    },
  });

  // Never contacted: the redirect answers first. 100:: is the discard prefix.
  const record = new cloudflare.DnsRecord("www", {
    zoneId,
    name: www,
    type: "AAAA",
    content: "100::",
    proxied: true,
    ttl: 1,
    comment: "Redirects to the apex. Managed by Pulumi (cellow-space/production)",
  });

  // DNS-AID entry for the Worker's /mcp. Agents trust it only while the zone stays DNSSEC-signed.
  new cloudflare.DnsRecord("dnsaid-mcp", {
    zoneId,
    name: `_mcp._agents.${apex}`,
    type: "SVCB",
    data: { priority: 1, target: `${apex}.`, value: 'alpn="h2" port=443 mandatory=alpn,port' },
    ttl: 3600,
    comment: "DNS-AID entry for the MCP server. Managed by Pulumi (cellow-space/production)",
  });

  new cloudflare.Ruleset(
    "redirects",
    {
      zoneId,
      name: "cellow-space redirects",
      kind: "zone",
      phase: "http_request_dynamic_redirect",
      rules: [
        redirect("www_to_apex", "www to the apex", `(http.host eq "${www}")`, `concat("https://${apex}", http.request.uri.path)`),
        redirect(
          "http_to_https",
          "HTTP to HTTPS",
          `(not ssl and http.host in {"${apex}" "main-staging.${apex}" "pos.${apex}" "pos-staging.${apex}"})`,
          `concat("https://", http.host, http.request.uri.path)`,
        ),
      ],
    },
    { protect: true, dependsOn: [record] },
  );
}

export const workerName = worker.name;
export const url = pulumi.interpolate`https://${domain.hostname}`;
