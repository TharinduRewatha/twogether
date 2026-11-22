import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/auth-forms";
import { OAuthButtons } from "@/components/auth/oauth-buttons";
import { oauthProviders } from "@/auth";

export const metadata: Metadata = { title: "Log in", robots: { index: false }, alternates: { canonical: "/login" } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const next = sp.next?.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/dashboard";
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-plum">Welcome back 💞</h1>
        <p className="mt-1 text-muted-foreground">Your partner might be waiting for their turn.</p>
      </div>
      {sp.reset && <p className="rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-700">Password updated — log in with your new password.</p>}
      {sp.registered && <p className="rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-700">Account created! Check your email to verify, then log in.</p>}
      <OAuthButtons google={oauthProviders.google} apple={oauthProviders.apple} callbackUrl={next} />
      <Suspense>
        <LoginForm />
      </Suspense>
      <p className="text-center text-sm text-muted-foreground">
        New here?{" "}
        <Link href={`/signup${sp.next ? `?next=${encodeURIComponent(sp.next)}` : ""}`} className="font-semibold text-primary">
          Create an account
        </Link>
      </p>
    </div>
  );
}
