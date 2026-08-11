// Single shared flag gating every temporary/demo-only auth bypass in the
// frontend: the bootstrap-admin page + its API call (see
// app/bootstrap-admin/page.tsx, lib/api/auth.ts#registerAdminBypass), the
// hardcoded admin/bride credential shortcuts in LoginModal, and the
// AdminGuard preview bypass. Defaults to disabled (false) whenever the
// variable is unset or not exactly "true" — these code paths are inert in
// any environment (including local dev) unless explicitly opted into.
//
// This is a NEXT_PUBLIC_ variable, so its value is inlined at build time;
// set NEXT_PUBLIC_ENABLE_DEMO_LOGIN=true in a non-production .env file to
// re-enable demo/preview logins for that build.
export const DEMO_LOGIN_ENABLED = process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN === "true";
