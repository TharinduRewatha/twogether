import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="text-6xl">💔</div>
      <h1 className="font-display text-3xl font-semibold text-plum">We couldn&apos;t find that page</h1>
      <p className="max-w-sm text-muted-foreground">It may have moved — or maybe it&apos;s just playing hard to get.</p>
      <Button asChild>
        <Link href="/">Take me home</Link>
      </Button>
    </div>
  );
}
