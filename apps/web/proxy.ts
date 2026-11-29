import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Optimistic redirect only: `cm_has_session`/`cm_is_admin` are plain,
// non-httpOnly cookies set/cleared by client JS on login/logout, not a
// security boundary. Every protected API call is still independently
// authorized by the Auth Service's JWT validation (and, for /login,
// the require_permission("rbac:manage") gate on the RBAC endpoints) -
// this proxy only smooths out obviously-wrong navigations.
const AUTH_ROUTES = ["/register"];
const PROTECTED_ROUTES = ["/dashboard"];
// "/login" is the legacy "Create Member" tool - still real-admin-gated.
// "/admin" is gated here as well now that the AdminGuard preview bypass
// (components/auth/admin-guard.tsx) defaults to off - this and AdminGuard
// are two independent layers (edge redirect here based on the non-httpOnly
// cm_is_admin cookie, client-side check there); both need to agree, and
// both are ultimately backstopped by server-side JWT/role checks on the
// actual admin API calls.
const ADMIN_ROUTES = ["/login", "/admin"];

export function proxy(request: NextRequest) {
  const hasSession = request.cookies.get("cm_has_session")?.value === "1";
  const isAdmin = request.cookies.get("cm_is_admin")?.value === "1";
  const { pathname } = request.nextUrl;

  if (PROTECTED_ROUTES.some((route) => pathname.startsWith(route)) && !hasSession) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (AUTH_ROUTES.some((route) => pathname.startsWith(route)) && hasSession) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  if (ADMIN_ROUTES.some((route) => pathname.startsWith(route))) {
    if (!hasSession) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    if (!isAdmin) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/login", "/admin/:path*", "/register", "/dashboard/:path*"],
};
