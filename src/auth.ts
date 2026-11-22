/**
 * Auth.js (NextAuth v5) configuration.
 * - Email + password (Credentials, bcrypt hashes in MongoDB)
 * - Google sign-in  (enabled when AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET are set)
 * - Sign in with Apple (enabled when AUTH_APPLE_ID / AUTH_APPLE_SECRET are set)
 * Sessions are encrypted JWT cookies (httpOnly, secure in production).
 */
import NextAuth, { type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import Apple from "next-auth/providers/apple";
import { connectDB } from "@/lib/db";
import { User } from "@/models";
import { upsertOAuthUser, verifyCredentials } from "@/server/services/auth";

export const oauthProviders = {
  google: Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET),
  apple: Boolean(process.env.AUTH_APPLE_ID && process.env.AUTH_APPLE_SECRET),
};

declare module "next-auth" {
  interface Session {
    user: { id: string; role: "user" | "admin"; name: string; email: string; image?: string | null };
  }
}

const REFRESH_MS = 5 * 60_000;

const providers: NextAuthConfig["providers"] = [
  Credentials({
    name: "Email",
    credentials: { email: { label: "Email", type: "email" }, password: { label: "Password", type: "password" } },
    authorize: async (credentials) => verifyCredentials(credentials),
  }),
];
if (oauthProviders.google) providers.push(Google({ allowDangerousEmailAccountLinking: true }));
if (oauthProviders.apple) providers.push(Apple({ allowDangerousEmailAccountLinking: true }));

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  session: { strategy: "jwt", maxAge: 30 * 24 * 3600 },
  pages: { signIn: "/login", error: "/login" },
  trustHost: true,
  callbacks: {
    async signIn({ account, profile, user }) {
      if (account?.provider === "google" || account?.provider === "apple") {
        const email = (profile?.email ?? user?.email ?? "").toLowerCase();
        if (!email) return false;
        if (account.provider === "google" && profile && (profile as { email_verified?: boolean }).email_verified === false) return false;
        const dbUser = await upsertOAuthUser({ email, name: profile?.name ?? user?.name, image: user?.image ?? null, provider: account.provider });
        return Boolean(dbUser);
      }
      return true;
    },
    async jwt({ token, user, account, profile }) {
      if (account && user) {
        await connectDB();
        const email = (profile?.email ?? user.email ?? "").toLowerCase();
        const db = account.provider === "credentials" ? await User.findById(user.id).lean() : await User.findOne({ email }).lean();
        if (!db) return null;
        token.uid = String(db._id);
        token.role = db.role;
        token.name = db.username;
        token.email = db.email;
        token.picture = db.avatar ?? null;
        token.checkedAt = Date.now();
        return token;
      }
      // periodically re-validate: disabled accounts are signed out, role/name changes propagate
      if (token.uid && Date.now() - Number(token.checkedAt ?? 0) > REFRESH_MS) {
        await connectDB();
        const db = await User.findById(token.uid).select("role username avatar disabled").lean();
        if (!db || db.disabled) return null;
        token.role = db.role;
        token.name = db.username;
        token.picture = db.avatar ?? null;
        token.checkedAt = Date.now();
      }
      return token;
    },
    async session({ session, token }) {
      session.user = {
        ...session.user,
        id: String(token.uid ?? ""),
        role: (token.role as "user" | "admin") ?? "user",
        name: String(token.name ?? ""),
        email: String(token.email ?? ""),
        image: (token.picture as string | null) ?? null,
      };
      return session;
    },
  },
});
