import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { HeroIllustration } from "@/components/marketing/hero-illustration";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Logo />
        <main className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-md">{children}</div>
        </main>
        <p className="text-center text-xs text-muted-foreground">
          By continuing you agree to our <Link href="/terms" className="underline">Terms</Link> and <Link href="/privacy" className="underline">Privacy policy</Link>.
        </p>
      </div>
      <div className="relative hidden items-center justify-center overflow-hidden bg-gradient-to-br from-[#fbd9e7] via-[#ece2ff] to-[#ffe6d6] p-12 lg:flex">
        <div className="max-w-lg">
          <HeroIllustration />
          <p className="mt-6 text-center font-display text-2xl font-semibold text-plum">Distance means nothing when you play together.</p>
        </div>
      </div>
    </div>
  );
}
