import Link from "next/link";
import type { Metadata } from "next";
import { ForgotForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };

export default function ForgotPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-plum">Forgot your password?</h1>
        <p className="mt-1 text-muted-foreground">Enter your email and we&apos;ll send you a reset link.</p>
      </div>
      <ForgotForm />
      <p className="text-center text-sm">
        <Link href="/login" className="font-semibold text-primary">
          Back to log in
        </Link>
      </p>
    </div>
  );
}
