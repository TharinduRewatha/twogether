import { isValidObjectId, Types } from "mongoose";

export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const badRequest = (msg: string, code = "bad_request") => new AppError(400, code, msg);
export const unauthorized = (msg = "Please sign in") => new AppError(401, "unauthorized", msg);
export const forbidden = (msg = "You don't have access to this") => new AppError(403, "forbidden", msg);
export const notFound = (msg = "Not found") => new AppError(404, "not_found", msg);
export const conflict = (msg: string) => new AppError(409, "conflict", msg);
export const unprocessable = (msg: string) => new AppError(422, "rule_violation", msg);
export const tooMany = (msg = "Too many requests — slow down a little") => new AppError(429, "rate_limited", msg);

export function oid(id: unknown, what = "id"): Types.ObjectId {
  if (typeof id !== "string" || !isValidObjectId(id) || !/^[a-f0-9]{24}$/i.test(id)) throw badRequest(`Invalid ${what}`);
  return new Types.ObjectId(id);
}

export const sameId = (a: unknown, b: unknown) => a != null && b != null && String(a) === String(b);
