"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Heart, Link2, RefreshCw, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api-client";

export function InviteCard({ inviteCode: initialCode, compact }: { inviteCode: string | null; compact?: boolean }) {
  const [code, setCode] = useState(initialCode);
  const [join, setJoin] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const router = useRouter();
  const link = code && typeof window !== "undefined" ? `${window.location.origin}/couple?code=${code}` : "";

  const create = async () => {
    setBusy("create");
    try {
      const d = await apiFetch<{ inviteCode: string }>("/api/couple", { body: {} });
      setCode(d.inviteCode);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const regenerate = async () => {
    setBusy("regen");
    try {
      const d = await apiFetch<{ inviteCode: string }>("/api/couple/regenerate", { body: {} });
      setCode(d.inviteCode);
      toast.success("New code created — the old one no longer works");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const submitJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("join");
    try {
      await apiFetch("/api/couple/join", { body: { code: join } });
      toast.success("You're connected! 💞");
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const share = async () => {
    const text = `Play with me on Twogether 💞 Use my couple code ${code} or open ${link}`;
    if (navigator.share) await navigator.share({ title: "Twogether", text, url: link }).catch(() => {});
    else {
      await navigator.clipboard.writeText(text);
      toast.success("Invite copied — paste it to your partner");
    }
  };

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="rounded-3xl bg-gradient-to-br from-[#fde1ec] to-[#ece3ff] p-5">
        <p className="flex items-center gap-2 font-semibold text-plum">
          <Heart className="size-4 text-primary" /> Invite your partner
        </p>
        {code ? (
          <>
            <p className="mt-3 select-all text-center font-mono text-3xl font-bold tracking-[0.3em] text-plum">{code}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button size="sm" onClick={share}>
                <Share2 /> Share invite
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  navigator.clipboard.writeText(code).then(() => toast.success("Code copied"))
                }
              >
                <Copy /> Copy code
              </Button>
              <Button size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(link).then(() => toast.success("Link copied"))}>
                <Link2 /> Copy link
              </Button>
              {!compact && (
                <Button size="sm" variant="ghost" onClick={regenerate} loading={busy === "regen"}>
                  <RefreshCw /> New code
                </Button>
              )}
            </div>
          </>
        ) : (
          <div className="mt-3">
            <p className="text-sm text-muted-foreground">Create a private code and send it to your partner.</p>
            <Button className="mt-3" onClick={create} loading={busy === "create"}>
              Create my invite code
            </Button>
          </div>
        )}
      </div>
      <form onSubmit={submitJoin} className="rounded-3xl bg-white/80 p-5">
        <p className="font-semibold text-plum">Got a code from your partner?</p>
        <p className="mt-1 text-sm text-muted-foreground">Enter it to connect your accounts.</p>
        <div className="mt-3 flex gap-2">
          <Input value={join} onChange={(e) => setJoin(e.target.value.toUpperCase())} placeholder="e.g. 7KQ2M9XP" maxLength={12} className="font-mono uppercase tracking-widest" aria-label="Partner's invite code" />
          <Button type="submit" disabled={join.trim().length < 6} loading={busy === "join"}>
            Join
          </Button>
        </div>
      </form>
    </div>
  );
}
