import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { SignupForm } from "@/components/auth/auth-forms";
import { OAuthButtons } from "@/components/auth/oauth-buttons";
import { oauthProviders } from "@/auth";

export const metadata: Metadata = {
  title: "Create your free account",
  description: "Sign up for Twogether — free online games for couples and long-distance relationships.",
  alternates: { canonical: "/signup" },
};

export default async function SignupPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const next = sp.next?.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/couple?welcome=1";
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-plum">Start playing together</h1>
        <p className="mt-1 text-muted-foreground">Create your account, then invite your partner with a private code.</p>
      </div>
      <OAuthButtons google={oauthProviders.google} apple={oauthProviders.apple} callbackUrl={next} />
      <Suspense>
        <SignupForm />
      </Suspense>
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-primary">
          Log in
        </Link>
      </p>
    </div>
  );
}
