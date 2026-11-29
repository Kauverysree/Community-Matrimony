import type { NextConfig } from "next";

// The one backend origin every module is served from (lib/api/endpoints.ts),
// plus its ws/wss twin for the chat socket. CSP connect-src and img-src allow both.
const API_ORIGIN = new URL(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").origin;
const API_WS_ORIGIN = API_ORIGIN.replace(/^http/, "ws");
// Private S3 media bucket: photos are loaded via auth-service's gateway,
// which 302-redirects to a presigned S3 URL (img-src), and the browser
// POSTs uploads straight to S3 with a presigned form (connect-src). Set
// NEXT_PUBLIC_MEDIA_BUCKET_ORIGIN to your exact bucket origin (e.g.
// https://cm-media-prod.s3.ap-south-1.amazonaws.com) to tighten this.
const MEDIA_BUCKET_ORIGINS = process.env.NEXT_PUBLIC_MEDIA_BUCKET_ORIGIN ?? "https://*.amazonaws.com";

// Report-only: reflects the sources this app actually uses today (self-hosted
// next/font fonts, Tailwind/inline `style={{}}` props which render as inline
// style attributes, the i.pravatar.cc placeholder avatars used by admin demo
// data, the auth/revenue API origins, and Razorpay's hosted Checkout - see
// lib/payments/razorpay.ts, which loads checkout.razorpay.com directly since
// Razorpay requires the script be served from their own CDN, and Checkout
// itself opens an iframe back to Razorpay's domains during payment).
// Deliberately NOT enforced - see the remediation report for why switching
// this to `Content-Security-Policy` (enforced) is out of scope for this pass.
const CSP_REPORT_ONLY = [
  "default-src 'self'",
  "script-src 'self' https://checkout.razorpay.com",
  "style-src 'self' 'unsafe-inline'",
  // Profile photos/selfies: <img> points at auth-service's media gateway
  // (API_ORIGIN), which redirects to a presigned URL on the private S3
  // bucket (MEDIA_BUCKET_ORIGINS) - both must be allowed. Legacy pre-S3
  // files are still served from API_ORIGIN/auth/uploads.
  `img-src 'self' data: blob: https://i.pravatar.cc ${API_ORIGIN} ${MEDIA_BUCKET_ORIGINS}`,
  "font-src 'self' data:",
  // Push (lib/notifications/registerPush.ts) is raw Web Push/VAPID against
  // notifications-service directly - no separate Google/Firebase origin to
  // allow, the browser's own push service delivery is out-of-band from
  // this page's own fetches and isn't something CSP governs here.
  `connect-src 'self' ${API_ORIGIN} ${API_WS_ORIGIN} ${MEDIA_BUCKET_ORIGINS} https://api.razorpay.com https://lumberjack.razorpay.com`,
  "frame-src https://api.razorpay.com https://checkout.razorpay.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  // Next.js blocks cross-origin requests to dev-only assets by default;
  // this allows testing the dev server from other devices on the LAN.
  allowedDevOrigins: ["192.168.1.2"],

  // Next 16 only serves qualities listed here (default [75]); the login
  // modal's full-screen background art uses 90 so its baked-in headline stays crisp.
  images: { qualities: [75, 90] },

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
            // SelfieCapture.tsx uses the camera (getUserMedia) for selfie
            // verification, so it's allowed for this origin only. Mic and
            // geolocation are still unused, so they stay fully blocked.
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=()",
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
