/**
 * Route-handler wrapper used by every API route:
 *  - authentication / admin authorization
 *  - CSRF defence for mutations (same-origin check + JSON content type)
 *  - rate limiting
 *  - uniform JSON error responses (never leaks stack traces)
 */
import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { getSessionUser, type SessionUser } from "@/lib/session";
import { rateLimit } from "@/lib/rate-limit";
import { AppError, forbidden, tooMany, unauthorized } from "./services/errors";

type Ctx<P> = { req: NextRequest; user: SessionUser; params: P };
type PublicCtx<P> = { req: NextRequest; user: SessionUser | null; params: P };

interface Options {
  auth?: boolean;
  admin?: boolean;
  rate?: { key: string; limit: number; windowMs: number };
}

export function clientIp(req: NextRequest) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

function checkOrigin(req: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin) {
    try {
      if (new URL(origin).host !== host) throw forbidden("Cross-site request blocked");
    } catch (e) {
      if (e instanceof AppError) throw e;
      throw forbidden("Cross-site request blocked");
    }
  }
  const ct = req.headers.get("content-type") ?? "";
  if (!ct.startsWith("application/json") && !ct.startsWith("multipart/form-data")) {
    throw new AppError(415, "unsupported_media_type", "Send JSON");
  }
}

export function errorResponse(err: unknown) {
  if (err instanceof AppError) return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
  if (err instanceof ZodError) {
    return NextResponse.json({ error: err.issues.map((i) => i.message).join("; "), code: "validation", issues: err.issues }, { status: 400 });
  }
  console.error("[api] unexpected error", err);
  return NextResponse.json({ error: "Something went wrong on our side. Please try again.", code: "internal" }, { status: 500 });
}

export async function readJson<T = unknown>(req: NextRequest, maxBytes = 64 * 1024): Promise<T> {
  const text = await req.text();
  if (text.length > maxBytes) throw new AppError(413, "too_large", "Request is too large");
  if (!text) return {} as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new AppError(400, "bad_json", "Invalid JSON");
  }
}

export function api<P = Record<string, string>>(handler: (ctx: Ctx<P>) => Promise<unknown>, opts?: Options): (req: NextRequest, ctx: { params: Promise<P> }) => Promise<Response>;
export function api<P = Record<string, string>>(handler: (ctx: PublicCtx<P>) => Promise<unknown>, opts: Options & { auth: false }): (req: NextRequest, ctx: { params: Promise<P> }) => Promise<Response>;
export function api<P>(handler: (ctx: never) => Promise<unknown>, opts: Options = {}) {
  const requireAuth = opts.auth !== false;
  return async (req: NextRequest, ctx: { params: Promise<P> }) => {
    try {
      checkOrigin(req);
      const user = await getSessionUser();
      if (requireAuth && !user) throw unauthorized();
      if (opts.admin && user?.role !== "admin") throw forbidden("Admins only");
      if (opts.rate) {
        const who = user?.id ?? clientIp(req);
        const r = rateLimit(`${opts.rate.key}:${who}`, opts.rate.limit, opts.rate.windowMs);
        if (!r.ok) throw tooMany();
      }
      const params = (await ctx?.params) ?? ({} as P);
      const data = await (handler as (c: PublicCtx<P>) => Promise<unknown>)({ req, user, params });
      if (data instanceof Response) return data;
      return NextResponse.json(data ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
    } catch (err) {
      return errorResponse(err);
    }
  };
}
