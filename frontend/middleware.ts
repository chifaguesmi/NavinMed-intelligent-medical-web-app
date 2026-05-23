import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Routes that require authentication
const PROTECTED_ROUTES = ["/medecin", "/assistant"];

// Routes only for non-logged-in users
const AUTH_ROUTES = ["/sign-in", "/inscription", "/mot_de_passe_oublie", "/reset-password"];

// Role-specific routes
const DOCTOR_ROUTES = ["/medecin"];
const ASSISTANT_ROUTES = ["/assistant"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Read token and role from cookies (set by auth.service.ts at login)
  const token = request.cookies.get("auth_token")?.value
    || request.headers.get("authorization")?.split(" ")[1];

  const role = request.cookies.get("user_role")?.value?.toUpperCase();

  const isProtected = PROTECTED_ROUTES.some(r => pathname.startsWith(r));
  const isAuthRoute = AUTH_ROUTES.some(r => pathname.startsWith(r));
  const isDoctorRoute = DOCTOR_ROUTES.some(r => pathname.startsWith(r));
  const isAssistantRoute = ASSISTANT_ROUTES.some(r => pathname.startsWith(r));

  // 1. Not logged in → trying to access protected page → redirect to login
  if (isProtected && !token) {
    const loginUrl = new URL("/sign-in", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // 2. Already logged in → trying to access auth pages → redirect to dashboard
  if (isAuthRoute && token) {
    const dashboard = role === "ASSISTANT"
      ? "/assistant/dashboard"
      : "/medecin/tableau-de-bord";
    return NextResponse.redirect(new URL(dashboard, request.url));
  }

  // 3. Wrong role → redirect to their correct dashboard
  if (token && role) {
    if (isDoctorRoute && role !== "DOCTEUR") {
      return NextResponse.redirect(new URL("/assistant/dashboard", request.url));
    }
    if (isAssistantRoute && role !== "ASSISTANT") {
      return NextResponse.redirect(new URL("/medecin/tableau-de-bord", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/medecin/:path*",
    "/assistant/:path*",
    "/sign-in",
    "/inscription",
    "/mot_de_passe_oublie",
    "/reset-password",
  ],
};