# Cloudflare Pages & Dual-Domain Deployment Guide

`loska` deploys as a pure static site to Cloudflare Pages (or Cloudflare Workers Assets via Build Output v1) and serves both custom domains:

- **Primary canonical domain**: `https://dennisloska.com`
- **Mirror custom domain**: `https://loska.dev`

## 1. Canonical Domain Strategy

- Both `dennisloska.com` and `loska.dev` serve the exact same pre-rendered static build from `dist/`.
- Every HTML page emits `<link rel="canonical" href="https://dennisloska.com/...">` and JSON-LD `sameAs` linking `https://loska.dev/`, preventing duplicate-content penalties across search engines.
- `dist/_redirects` enforces 301 redirects from `www.dennisloska.com` to `dennisloska.com` and from `www.loska.dev` to `loska.dev`.
- `dist/_headers` applies strict security headers (`CSP`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`), immutable 1-year caching for hashed `/assets/*` and `/fonts/*`, and `text/markdown; charset=utf-8` for `/llms.txt`.

## 2. Connecting `dennisloska.com` and `loska.dev`

### Option A: GitHub Actions (`pages.yml`)

1. In the Cloudflare Dashboard, open **Workers & Pages -> Create -> Pages -> Direct Upload** (project name: `loska`, production branch: `master`).
2. Create a Cloudflare API token with **Account -> Cloudflare Pages: Edit** permissions.
3. Add repository secrets in GitHub (`DennisLoska/loska -> Settings -> Secrets and variables -> Actions`):
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`
4. Push to `master` to run the Pages workflow and publish `dist/` directly to the `loska` project.

### Option B: Local Prebuilt Build Output v1 (`cf deploy --prebuilt`)

Build `dist/`, package the hardened Cloudflare Build Output v1 tree, and deploy directly:

```bash
bun run build
bun run build:cf
cf deploy --prebuilt
```

`bun run build:cf` runs `scripts/prepare-cloudflare.ts`, which:
- Verifies all required artifacts exist in `dist/` (`index.html`, `privacy.html`, `404.html`, `_headers`, `_redirects`, `robots.txt`, `sitemap.xml`, `llms.txt`, `site.webmanifest`).
- Enforces canonical path containment on `CLOUDFLARE_OUT` (refuses repo source directories, `/tmp`, or symlink escapes).
- Generates `.cloudflare/output/v1/config.json`, `.cloudflare/output/v1/workers/default/worker.config.json`, and copies `dist/` into `workers/default/assets/`.
- Sets `domains: ["dennisloska.com", "loska.dev"]` by default (`CLOUDFLARE_INCLUDE_DOMAINS=0` omits `domains` for preview/workers.dev-only deploys).

## 3. Custom Domains & DNS Records

Attach **both** domains in Cloudflare Dashboard under **Workers & Pages -> loska -> Custom domains**:

1. Add `dennisloska.com` and `www.dennisloska.com`.
2. Add `loska.dev` and `www.loska.dev`.

Cloudflare automatically provisions Universal SSL certificates and creates proxied DNS records (apex CNAME flattening when DNS is managed by Cloudflare):

| Domain | Type | Name | Target | Proxy Status |
| --- | --- | --- | --- | --- |
| `dennisloska.com` | `CNAME` | `@` | `loska.pages.dev` | Proxied |
| `dennisloska.com` | `CNAME` | `www` | `loska.pages.dev` | Proxied |
| `loska.dev` | `CNAME` | `@` | `loska.pages.dev` | Proxied |
| `loska.dev` | `CNAME` | `www` | `loska.pages.dev` | Proxied |

Verify both apex and `www` endpoints after propagation:

```bash
curl -I https://dennisloska.com/
curl -I https://loska.dev/
curl -I https://www.dennisloska.com/
curl -I https://www.loska.dev/
```

## 3.5. Zone Security, DDoS & Performance Hardening (`cf` CLI)

Cloudflare's unmetered L3/L4/L7 DDoS protection, `brotli: on`, `http3: on`, `tls_1_3: on`, `rocket_loader: off`, and `universal_ssl: enabled` are active by default on both `dennisloska.com` and `loska.dev`. Before going live, harden the weak Cloudflare default zone settings discovered during the audit:

```bash
for z in dennisloska.com loska.dev; do
  # Critical: disable Scrape Shield email obfuscation so Cloudflare does not inject
  # /cdn-cgi/scripts/.../email-decode.min.js (which conflicts with strict CSP).
  cf zones settings edit email_obfuscation -z "$z" --value off

  # Transport & TLS hardening
  cf zones settings edit always_use_https -z "$z" --value on
  cf zones settings edit ssl -z "$z" --value strict
  cf zones settings edit min_tls_version -z "$z" --value 1.2
  cf zones settings edit early_hints -z "$z" --value on
done
```

Additional one-time dashboard hardening for both zones:

1. **HSTS (`SSL/TLS -> Edge Certificates -> HTTP Strict Transport Security`):** Enable with `max_age: 31536000` (12 months), `includeSubDomains: true`, `nosniff: true` (enable `preload` after verifying HTTPS across all subdomains).
2. **DNSSEC (`DNS -> Settings -> DNSSEC`):** Enable DNSSEC on both zones.
3. **Prevent `*.pages.dev` duplicate indexing:** Add a Cloudflare Response Header Transform Rule (`http.host ends_with ".pages.dev"` -> set `X-Robots-Tag: noindex`) or gate preview deployments behind Cloudflare Access.
4. **Anti-spoofing DNS records (only if you do not send email from these domains):**
   - `@ TXT "v=spf1 -all"`
   - `_dmarc TXT "v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s;"`
5. **Bot Fight Mode:** Keep **off** for this static site. Automatic DDoS protection stays active regardless, while leaving Bot Fight Mode off avoids accidentally blocking `/llms.txt` readers, link preview unfurlers, and lightweight clients.

## 4. Registering the `flux` Self-Hosted GitHub Runner

To run CI and headless Chromium verification gates on `flux`:

```bash
~/work/flux/scripts/github-runner.sh register DennisLoska/loska --apply
```

Confirm the runner appears as **Idle / Online** under `DennisLoska/loska -> Settings -> Actions -> Runners`.

## 5. Tailscale Tailnet-Only Local Preview

Preview the exact production build locally with Brotli/Gzip compression and `_headers` parity, exposed strictly inside your tailnet (never public Tailscale Funnel):

```bash
bun run build
bun run serve:local
```

In a second shell:

```bash
tailscale serve --bg http://127.0.0.1:4173
tailscale serve status
```

To tear down the tailnet exposure when finished:

```bash
tailscale serve --https=443 off
```
