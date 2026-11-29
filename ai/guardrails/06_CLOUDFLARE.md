# 06 — Cloudflare (Free plan)

Stage: Ship · Previous: [05_SECURITY.md](05_SECURITY.md) · Next: [07_ENVIRONMENTS_AND_CONFIG.md](07_ENVIRONMENTS_AND_CONFIG.md)

In production every request reaches Cloudflare first, then the origin server.
This changes a few things the code must do, so the development rules below apply
from the first module, even though Cloudflare itself is only switched on at deployment.

```
User
  ↓
Cloudflare        DNS · SSL · WAF · DDoS · bot protection · CDN cache
  ↓
Origin server     reverse proxy on port 443
  ├─ app.<domain>  → Next.js web app
  └─ api.<domain>  → the one FastAPI backend, every module by path
        ↓
PostgreSQL · Redis                 Member media: browser ⇄ private S3 directly
```

`<domain>` is a placeholder. **Decision needed:** the production domain name.

## Features in use

| Feature | What it does for this project | Status |
|---|---|---|
| DNS | Points the app and API hostnames at the origin server | Use |
| SSL, mode Full (strict) | HTTPS for login, OTP and checkout, encrypted to the origin as well | Use |
| DDoS protection | Always on, no setup | Use |
| CDN cache | Serves Next.js static files (`/_next/static`, fonts, artwork) from the edge | Use |
| WAF managed rules | Blocks common attacks before they reach the services | Use |
| WAF custom rules | Restrict the admin area, block bad traffic | Use |
| Rate limiting rule | First layer of protection on the auth endpoints | Use |
| Bot Fight Mode | Slows scrapers collecting profiles and photos | Use |
| Turnstile | CAPTCHA replacement on register, login, OTP request, forgot password | Use |
| WebSockets | Chat works through the proxy | Use |
| Zero Trust Access | Extra sign-in in front of the admin panel | Optional |
| Web Analytics | Visitor statistics | Optional |
| Email Routing | Forward `support@<domain>` to a mailbox (receive only) | Optional |
| Cloudflare Tunnel | Expose a server without opening ports; useful for demos | Not adopted |
| R2 storage | S3-compatible storage | Not adopted (media is on AWS S3) |

## Free-plan limits to design around

Verify these on Cloudflare's plans page before go-live; they change over time.

| Limit | Value | Effect on this project |
|---|---|---|
| Request body size | 100 MB | No effect while uploads go direct to S3 |
| Origin response timeout | about 100 seconds | Long work must be a background job |
| Idle connection timeout | about 100 seconds | Chat WebSocket needs a heartbeat |
| WAF custom rules | 5 | Rules are planned carefully (see below) |
| Rate limiting rules | 1 | Backend rate limiting stays mandatory |
| Proxied ports | 80, 443 and a short fixed list | The backend is reached on 443 only; every module is a path on one hostname |

## Development rules

These apply to all code, in every module.

| # | Rule | Reason |
|---|---|---|
| 1 | Get the client IP from one shared helper that reads `CF-Connecting-IP`, and trust that header only when `TRUST_CLOUDFLARE_HEADERS` is on. Never read `request.client.host` directly in new code. | Behind Cloudflare the socket IP is Cloudflare's, so IP-based rate limits and audit logs would treat all users as one. |
| 2 | No hardcoded hosts or ports. Base URLs, CORS origins, cookie domain and `PUBLIC_API_URL` come from env. | The same build must work on `localhost` and on the Cloudflare domain. |
| 3 | The browser reaches every module through `api.<domain>` on port 443, by path (`/auth`, `/chat`, ...), derived from `NEXT_PUBLIC_API_URL`. Do not add browser calls to a new host or port. | Cloudflare proxies only a short fixed list of ports. |
| 4 | Per-user and authenticated API responses send `Cache-Control: no-store`. Only hashed static assets are public and immutable. | A cached profile, search or chat response could be shown to another member. |
| 5 | Member media stays private: direct upload to S3, signed gateway URL, redirect to a presigned S3 URL. Never serve member photos from a public cached URL. | Photos must not be cached at the edge or guessable. |
| 6 | No HTTP request runs longer than about 100 seconds. Reports, exports, bulk uploads and migrations are background jobs with a status endpoint. | Cloudflare ends the request and the user sees an error. |
| 7 | Nothing over 100 MB goes through the API. Large files use the direct-to-S3 path. Do not add new base64 upload endpoints. | Request body limit. |
| 8 | Chat uses `wss://` on the proxied hostname, sends a ping well under 100 seconds, and the client reconnects automatically. | Idle connections are closed by the proxy. |
| 9 | HTTPS only: cookies are `Secure` and `SameSite`, there are no `http://` links, and no mixed content. | SSL ends at Cloudflare and again at the origin. |
| 10 | Register, login, OTP request and forgot-password are built so a Turnstile token can be added to the form and verified on the server, switched by env keys and off in local development. | Stops fake sign-ups and SMS-OTP abuse without redesigning forms later. |
| 11 | Webhooks (Razorpay and any other) live on a stable, documented path and always verify the provider signature. | The path must be excluded from bot challenges, and a challenge-free path must not be trusted blindly. |
| 12 | Rate limiting stays in the backend. | One Cloudflare rule cannot cover every sensitive endpoint. |
| 13 | When Turnstile is added, the Content-Security-Policy allows `https://challenges.cloudflare.com` for scripts and frames. | Otherwise the widget is blocked once CSP is enforced. |
| 14 | `/health`, `/healthz` and `/readyz` stay unauthenticated and fast. | Used for uptime checks through the proxy. |

## Planned rules (proposed)

**WAF custom rules (5 available)**

| # | Rule | Action |
|---|---|---|
| 1 | Admin paths (`/admin`, `/api/v1/auth/register-admin`) from outside the allowed country or IP list | Block |
| 2 | Requests to the API hostname with no user agent or a known bad bot signature | Block |
| 3 | Non-browser traffic on register, login, OTP and forgot-password | Managed challenge |
| 4 | Webhook path | Skip challenges (signature is verified by the app) |
| 5 | Reserved | – |

**Rate limiting rule (1 available)**

| Path | Limit | Action |
|---|---|---|
| `/api/v1/auth/*` | set from real traffic before go-live | Block for a short period |

**Cache rules**

| Path | Behaviour |
|---|---|
| `api.<domain>/*` | Bypass cache |
| `/_next/static/*`, fonts, images in `public/` | Cache at the edge |
| Everything else on the app hostname | Default (HTML is not cached) |

## Go-live checklist

- [ ] Domain added to Cloudflare and nameservers switched
- [ ] DNS records for the app and API hostnames set to proxied
- [ ] SSL mode Full (strict), with a valid certificate on the origin (a Cloudflare Origin Certificate is free)
- [ ] "Always Use HTTPS" on
- [ ] Origin firewall accepts ports 80/443 from Cloudflare IP ranges only
- [ ] `api.<domain>` reaches the backend for every module path, including the chat WebSocket
- [ ] `TRUST_CLOUDFLARE_HEADERS` on in the backend; client IP in logs is the real visitor IP
- [ ] `CORS_ALLOWED_ORIGINS`, `PUBLIC_API_URL` and `NEXT_PUBLIC_API_URL` point at the production hostnames
- [ ] Cache rule bypassing the API hostname in place; a signed-in API response shows `cf-cache-status: DYNAMIC` or `BYPASS`
- [ ] WAF managed rules on, custom rules and the rate limiting rule created
- [ ] Bot Fight Mode on, and the app, chat, push and payment still work with it
- [ ] Turnstile keys set; the forms verify the token server-side
- [ ] Webhook path excluded from challenges, and a test webhook is received and verified
- [ ] Rocket Loader off (it can break Next.js hydration)
- [ ] Chat tested through the proxy for more than two minutes idle
- [ ] Photo upload and HD view tested through the production domain

## Known gaps in the current code

To be confirmed by a code scan and closed in M13/M14:

- The web app calls one backend origin (`NEXT_PUBLIC_API_URL`) and every module by path, so
  production needs only that value set to `https://api.<domain>`; no path-routing proxy is needed.
- A shared client-IP helper and the `TRUST_CLOUDFLARE_HEADERS` setting do not exist yet. The auth module's
  rate limiting is per IP + identifier, so it depends on this.
- `Cache-Control: no-store` on authenticated responses is not confirmed.
- Chat heartbeat and auto-reconnect are not confirmed.
- Turnstile is not integrated.
- The Content-Security-Policy is report-only and does not list Cloudflare's challenge origin.
