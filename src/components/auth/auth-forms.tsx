"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { apiFetch } from "@/lib/api-client";

export function safeNext(next: string | null, fallback = "/dashboard") {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}

function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={show ? "text" : "password"} className="pr-11" />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-label={show ? "Hide password" : "Show password"}>
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

const ERRORS: Record<string, string> = {
  CredentialsSignin: "That email and password don't match. Forgot your password?",
  OAuthAccountNotLinked: "This email is already registered with a different sign-in method.",
  AccessDenied: "Sign-in was cancelled or your account is disabled.",
  Configuration: "Sign-in is temporarily unavailable. Please try again.",
};

export function LoginForm() {
  const params = useSearchParams();
  const router = useRouter();
  const next = safeNext(params.get("next"));
  const [error, setError] = useState<string | null>(params.get("error") ? (ERRORS[params.get("error")!] ?? "Couldn't sign you in.") : null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    const res = await signIn("credentials", { email: fd.get("email"), password: fd.get("password"), redirect: false });
    if (!res || res.error) {
      setError(ERRORS[res?.error === "CredentialsSignin" || res?.code === "credentials" ? "CredentialsSignin" : res?.error ?? ""] ?? ERRORS.CredentialsSignin);
      setBusy(false);
      return;
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">Password</Label>
          <Link href="/forgot-password" className="text-xs font-semibold text-primary hover:underline">
            Forgot password?
          </Link>
        </div>
        <PasswordInput id="password" name="password" autoComplete="current-password" required />
      </div>
      {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-600" role="alert">{error}</p>}
      <Button type="submit" size="lg" className="w-full" loading={busy}>
        Log in
      </Button>
    </form>
  );
}

export function SignupForm() {
  const params = useSearchParams();
  const router = useRouter();
  const next = safeNext(params.get("next"), "/couple?welcome=1");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body = { username: String(fd.get("username")), email: String(fd.get("email")), password: String(fd.get("password")) };
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/api/auth/register", { body });
      const res = await signIn("credentials", { email: body.email, password: body.password, redirect: false });
      if (res?.error) {
        router.replace("/login?registered=1");
        return;
      }
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="username">Your name</Label>
        <Input id="username" name="username" autoComplete="nickname" required minLength={2} maxLength={32} placeholder="What should your partner call you?" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password">Password</Label>
        <PasswordInput id="password" name="password" autoComplete="new-password" required minLength={8} />
        <p className="text-xs text-muted-foreground">At least 8 characters, with a letter and a number.</p>
      </div>
      {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-600" role="alert">{error}</p>}
      <Button type="submit" size="lg" className="w-full" loading={busy}>
        Create my account
      </Button>
    </form>
  );
}

export function ForgotForm() {
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const d = await apiFetch<{ message: string }>("/api/auth/forgot-password", { body: { email: new FormData(e.currentTarget).get("email") } });
      setSent(d.message);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (sent) return <p className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-700">📬 {sent}</p>;
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" required autoComplete="email" />
      </div>
      {error && <p className="text-sm text-rose-600">{error}</p>}
      <Button type="submit" size="lg" className="w-full" loading={busy}>
        Send reset link
      </Button>
    </form>
  );
}

export function ResetForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") ?? "";
  const [error, setError] = useState<string | null>(token ? null : "This link is missing its token.");
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (fd.get("password") !== fd.get("confirm")) return setError("Passwords don't match");
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/api/auth/reset-password", { body: { token, password: fd.get("password") } });
      router.replace("/login?reset=1");
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="password">New password</Label>
        <PasswordInput id="password" name="password" required minLength={8} autoComplete="new-password" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="confirm">Confirm password</Label>
        <PasswordInput id="confirm" name="confirm" required minLength={8} autoComplete="new-password" />
      </div>
      {error && <p className="text-sm text-rose-600">{error}</p>}
      <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!token}>
        Save new password
      </Button>
    </form>
  );
}
