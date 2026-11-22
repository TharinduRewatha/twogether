import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic auth check only (no DB access here): if there's no session cookie,
 * send visitors of private pages to /login. Real authorization happens in
 * pages, route handlers and the socket server.
 */
const PRIVATE_PREFIXES = ["/dashboard", "/play", "/couple", "/achievements", "/leaderboard", "/memories", "/challenges", "/notifications", "/settings", "/admin"];

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (!PRIVATE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return NextResponse.next();
  const hasSession = req.cookies.has("authjs.session-token") || req.cookies.has("__Secure-authjs.session-token");
  if (hasSession) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|games/|puzzles/|illustrations/|robots.txt|sitemap.xml).*)"],
};
