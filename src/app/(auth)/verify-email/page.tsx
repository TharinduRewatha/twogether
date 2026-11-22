import Link from "next/link";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { verifyEmail } from "@/server/services/auth";

export const metadata: Metadata = { title: "Verify email", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  let ok = false;
  let message = "This verification link is missing its token.";
  if (token) {
    try {
      await verifyEmail(token);
      ok = true;
    } catch (e) {
      message = (e as Error).message;
    }
  }
  return (
    <div className="space-y-4 text-center">
      <div className="text-5xl">{ok ? "💌" : "😕"}</div>
      <h1 className="font-display text-3xl font-semibold text-plum">{ok ? "Email verified!" : "Couldn't verify"}</h1>
      <p className="text-muted-foreground">{ok ? "Thanks — your account is all set." : message}</p>
      <Button asChild>
        <Link href={ok ? "/dashboard" : "/settings"}>{ok ? "Go to my dashboard" : "Resend from settings"}</Link>
      </Button>
    </div>
  );
}
