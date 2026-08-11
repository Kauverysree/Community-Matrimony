import type { NextConfig } from "next";

// Origin the frontend actually talks to for API calls (lib/api/client.ts,
// proxy.ts). Falls back to the same default used there so CSP's connect-src
// stays correct even when the env var isn't set locally.
const AUTH_API_URL = process.env.NEXT_PUBLIC_AUTH_API_URL ?? "http://localhost:8001/api/v1";
const AUTH_API_ORIGIN = new URL(AUTH_API_URL).origin;

// Report-only: reflects the sources this app actually uses today (self-hosted
// next/font fonts, Tailwind/inline `style={{}}` props which render as inline
// style attributes, the i.pravatar.cc placeholder avatars used by admin demo
// data, and the auth API origin). Deliberately NOT enforced — see the
// remediation report for why switching this to `Content-Security-Policy`
// (enforced) is out of scope for this pass.
const CSP_REPORT_ONLY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://i.pravatar.cc",
  "font-src 'self' data:",
  `connect-src 'self' ${AUTH_API_ORIGIN}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  // Next.js blocks cross-origin requests to dev-only assets by default;
  // this allows testing the dev server from other devices on the LAN.
  allowedDevOrigins: ["192.168.1.2"],

  async headers() {
    return [
      {
        // Applies to every route. These are enforced (unlike the CSP below).
        source: "/:path*",
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            // Nothing in this app uses camera/mic/geolocation today, so all
            // three are turned off entirely (empty allowlist) rather than
            // left at the permissive default.
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            // Report-only: observe violations without breaking any flow
            // that wasn't fully audited for source coverage in this pass.
            key: "Content-Security-Policy-Report-Only",
            value: CSP_REPORT_ONLY,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
