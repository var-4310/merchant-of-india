import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifySessionTokenEdge } from "@/lib/auth/edge-session";

/**
 * Next.js Middleware enforcing role-based access control (RBAC) across protected paths:
 * - /buyer/*   -> requires authenticated session (BUYER, SELLER, ADMIN, STAFF)
 * - /seller/*  -> requires authenticated session; (/seller/onboarding is accessible to authenticate)
 * - /admin/*   -> requires ADMIN or STAFF role strictly
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Admin route protection
  if (pathname.startsWith("/admin") && !pathname.startsWith("/api/")) {
    const sessionCookie = request.cookies.get("mo_session")?.value;
    const session = sessionCookie ? verifySessionTokenEdge(sessionCookie) : null;

    if (!session) {
      const loginUrl = new URL("/auth/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (session.role !== "ADMIN" && session.role !== "STAFF") {
      // Forbidden for non-admin roles
      return new NextResponse(
        `<!DOCTYPE html><html><head><title>403 Forbidden</title></head><body style="font-family:sans-serif;display:grid;place-items:center;height:100vh;background:#0f172a;color:#fff;text-align:center;"><div><h1 style="font-size:48px;color:#ff9933;">403</h1><h2>Access Denied</h2><p style="color:#94a3b8;">Administrator privileges are required to view this console.</p><a href="/" style="color:#ff9933;text-decoration:none;font-weight:bold;">Return Home &rarr;</a></div></body></html>`,
        { status: 403, headers: { "Content-Type": "text/html" } }
      );
    }
  }

  // 2. Buyer workspace route protection
  if (pathname.startsWith("/buyer") && !pathname.startsWith("/api/")) {
    const sessionCookie = request.cookies.get("mo_session")?.value;
    const session = sessionCookie ? verifySessionTokenEdge(sessionCookie) : null;

    if (!session) {
      const loginUrl = new URL("/auth/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // 3. Seller dashboard protection (except onboarding which has its own wizard flow)
  if (pathname === "/seller" || pathname.startsWith("/seller/dashboard")) {
    const sessionCookie = request.cookies.get("mo_session")?.value;
    const session = sessionCookie ? verifySessionTokenEdge(sessionCookie) : null;

    if (!session) {
      const loginUrl = new URL("/auth/login", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/buyer/:path*",
    "/seller",
    "/seller/dashboard/:path*",
  ],
};
