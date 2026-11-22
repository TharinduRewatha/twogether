"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { apiFetch } from "@/lib/api-client";

export function CoupleSettings({ name, anniversary }: { name: string; anniversary: string | null }) {
  const [n, setN] = useState(name);
  const [a, setA] = useState(anniversary?.slice(0, 10) ?? "");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch("/api/couple", { method: "PATCH", body: { coupleName: n, anniversary: a || null } });
      toast.success("Saved 💞");
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={save} className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
      <div className="space-y-1">
        <Label htmlFor="cn">Couple name</Label>
        <Input id="cn" value={n} onChange={(e) => setN(e.target.value)} maxLength={60} placeholder="e.g. The Long-Distance Lovebirds" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="ann">Anniversary</Label>
        <Input id="ann" type="date" value={a} onChange={(e) => setA(e.target.value)} />
      </div>
      <Button type="submit" loading={busy}>
        Save
      </Button>
    </form>
  );
}

export function LeaveCouple({ partnerName }: { partnerName: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" className="text-danger">
          Leave couple
        </Button>
      </DialogTrigger>
      <DialogContent title={`Disconnect from ${partnerName}?`} description="Your shared chat history, custom questions and open challenges will be deleted. Your own progress and photos stay with you.">
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await apiFetch("/api/couple", { method: "DELETE" });
                toast("You've left the couple.");
                setOpen(false);
                router.refresh();
              } catch (e) {
                toast.error((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            Leave
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Auto-join when arriving via an invite link (/couple?code=XXXX). */
export function AutoJoin() {
  const params = useSearchParams();
  const router = useRouter();
  useEffect(() => {
    const code = params.get("code");
    if (!code) return;
    apiFetch("/api/couple/join", { body: { code } })
      .then(() => {
        toast.success("You're connected! 💞");
        router.replace("/dashboard");
        router.refresh();
      })
      .catch((e) => toast.error((e as Error).message));
  }, [params, router]);
  return null;
}
