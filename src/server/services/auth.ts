import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { sendEmail, siteUrl } from "@/lib/email";
import { Token, User } from "@/models";
import { badRequest, conflict } from "./errors";

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128)
  .refine((p) => /[A-Za-z]/.test(p) && /[0-9]/.test(p), "Use at least one letter and one number");

export const signUpSchema = z.object({
  username: z.string().trim().min(2, "Name is too short").max(32).regex(/^[\p{L}\p{N} ._'-]+$/u, "Use letters, numbers and simple punctuation"),
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(254),
  password: passwordSchema,
});

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128),
});

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

function isAdminEmail(email: string) {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(email.toLowerCase());
}

async function issueToken(userId: string, type: "verify" | "reset", ttlMs: number) {
  const raw = randomBytes(32).toString("base64url");
  await Token.deleteMany({ userId, type });
  await Token.create({ userId, type, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + ttlMs) });
  return raw;
}

export async function registerUser(raw: unknown) {
  await connectDB();
  const input = signUpSchema.parse(raw);
  if (await User.exists({ email: input.email })) throw conflict("An account with this email already exists — try signing in");
  const user = await User.create({
    username: input.username,
    email: input.email,
    passwordHash: await bcrypt.hash(input.password, 12),
    provider: "credentials",
    role: isAdminEmail(input.email) ? "admin" : "user",
  });
  await sendVerificationEmail(String(user._id), user.email, user.username);
  return { id: String(user._id), email: user.email };
}

export async function sendVerificationEmail(userId: string, email: string, name: string) {
  const token = await issueToken(userId, "verify", 48 * 3600_000);
  await sendEmail(email, "Verify your Twogether email", `Welcome, ${name}!`, "Confirm your email address to keep your account secure.", {
    label: "Verify my email",
    url: `${siteUrl()}/verify-email?token=${token}`,
  });
}

export async function verifyEmail(rawToken: string) {
  await connectDB();
  const t = await Token.findOneAndDelete({ tokenHash: hashToken(String(rawToken)), type: "verify", expiresAt: { $gt: new Date() } });
  if (!t) throw badRequest("This verification link is invalid or has expired");
  await User.updateOne({ _id: t.userId }, { $set: { emailVerified: new Date() } });
}

/** Always resolves the same way whether or not the email exists (no account enumeration). */
export async function requestPasswordReset(rawEmail: string) {
  await connectDB();
  const email = z.string().trim().toLowerCase().email().parse(rawEmail);
  const user = await User.findOne({ email }).select("+passwordHash username email disabled").lean();
  if (!user || user.disabled) return;
  const token = await issueToken(String(user._id), "reset", 3600_000);
  await sendEmail(email, "Reset your Twogether password", "Reset your password", "Someone (hopefully you) asked to reset your password. This link expires in 1 hour.", {
    label: "Choose a new password",
    url: `${siteUrl()}/reset-password?token=${token}`,
  });
}

export async function resetPassword(rawToken: string, password: string) {
  await connectDB();
  const pw = passwordSchema.parse(password);
  const t = await Token.findOneAndDelete({ tokenHash: hashToken(String(rawToken)), type: "reset", expiresAt: { $gt: new Date() } });
  if (!t) throw badRequest("This reset link is invalid or has expired");
  // resetting via email also proves ownership of the address
  await User.updateOne({ _id: t.userId }, { $set: { passwordHash: await bcrypt.hash(pw, 12), emailVerified: new Date(), provider: "credentials" } });
}

export async function verifyCredentials(raw: unknown) {
  const parsed = signInSchema.safeParse(raw);
  if (!parsed.success) return null;
  await connectDB();
  const user = await User.findOne({ email: parsed.data.email }).select("+passwordHash").lean();
  // constant-ish time: always run bcrypt
  const hash = user?.passwordHash ?? "$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva";
  const ok = await bcrypt.compare(parsed.data.password, hash);
  if (!user || !ok || user.disabled) return null;
  if (process.env.REQUIRE_EMAIL_VERIFICATION === "true" && !user.emailVerified) return null;
  await User.updateOne({ _id: user._id }, { $set: { lastLogin: new Date() } });
  return { id: String(user._id), name: user.username, email: user.email, image: user.avatar ?? null };
}

/** Finds or creates the platform user for a Google / Apple sign-in (linked by verified email). */
export async function upsertOAuthUser(p: { email: string; name?: string | null; image?: string | null; provider: "google" | "apple" }) {
  await connectDB();
  const email = p.email.toLowerCase();
  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.disabled) return null;
    existing.lastLogin = new Date();
    if (!existing.emailVerified) existing.emailVerified = new Date();
    if (!existing.avatar && p.image) existing.avatar = p.image;
    if (isAdminEmail(email) && existing.role !== "admin") existing.role = "admin";
    await existing.save();
    return existing;
  }
  const base = (p.name || email.split("@")[0]).replace(/[^\p{L}\p{N} ._'-]/gu, "").slice(0, 32) || "Lover";
  return User.create({
    username: base.length >= 2 ? base : `${base}💞`,
    email,
    avatar: p.image ?? null,
    provider: p.provider,
    emailVerified: new Date(),
    lastLogin: new Date(),
    role: isAdminEmail(email) ? "admin" : "user",
  });
}

export async function changePassword(userId: string, current: string, next: string) {
  await connectDB();
  const user = await User.findById(userId).select("+passwordHash");
  if (!user) throw badRequest("User not found");
  if (user.passwordHash && !(await bcrypt.compare(String(current), user.passwordHash))) throw badRequest("Your current password is incorrect");
  user.passwordHash = await bcrypt.hash(passwordSchema.parse(next), 12);
  await user.save();
}
