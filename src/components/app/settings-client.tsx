"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Avatar, Switch } from "@/components/ui/misc";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { useMuted } from "@/hooks/use-muted";
import { apiFetch } from "@/lib/api-client";

interface Account {
  username: string;
  email: string;
  avatar: string | null;
  provider: string;
  emailVerified: string | null;
  preferences: { sound: boolean; reducedMotion: boolean; showOnLeaderboard: boolean; emailNotifications: boolean };
}

export function SettingsClient({ account }: { account: Account }) {
  const router = useRouter();
  const [name, setName] = useState(account.username);
  const [prefs, setPrefs] = useState(account.preferences);
  const [muted, setMuted] = useMuted();
  const [pw, setPw] = useState({ current: "", next: "" });
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const patch = async (body: unknown, msg = "Saved") => {
    try {
      await apiFetch("/api/account", { method: "PATCH", body });
      toast.success(msg);
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const uploadAvatar = async (file: File) => {
    setBusy("avatar");
    try {
      const bitmap = await createImageBitmap(file);
      const size = 320;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const s = Math.min(bitmap.width, bitmap.height);
      canvas.getContext("2d")!.drawImage(bitmap, (bitmap.width - s) / 2, (bitmap.height - s) / 2, s, s, 0, 0, size, size);
      const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), "image/jpeg", 0.85));
      const form = new FormData();
      form.append("file", blob, "avatar.jpg");
      form.append("caption", "Profile photo");
      const d = await apiFetch<{ media: { url: string } }>("/api/media", { form });
      await patch({ avatar: d.media.url }, "Profile photo updated");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <Avatar name={name} src={account.avatar} size={64} />
            <label className="cursor-pointer text-sm font-semibold text-primary">
              {busy === "avatar" ? "Uploading…" : "Change photo"}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadAvatar(e.target.files[0])} />
            </label>
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void patch({ username: name });
            }}
          >
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={32} aria-label="Display name" />
            <Button type="submit">Save</Button>
          </form>
          <p className="text-sm text-muted-foreground">
            {account.email} · {account.provider === "credentials" ? "email & password" : `${account.provider} sign-in`}
            {!account.emailVerified && (
              <>
                {" "}
                · <span className="font-semibold text-amber-600">not verified</span>{" "}
                <button className="font-semibold text-primary underline" onClick={() => apiFetch("/api/auth/resend-verification", { body: {} }).then(() => toast.success("Verification email sent"))}>
                  resend
                </button>
              </>
            )}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Preferences</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {[
            ["Sound effects on this device", !muted, (v: boolean) => setMuted(!v)],
            ["Show us on leaderboards", prefs.showOnLeaderboard, (v: boolean) => (setPrefs({ ...prefs, showOnLeaderboard: v }), patch({ preferences: { showOnLeaderboard: v } }))],
            ["Email me about important activity", prefs.emailNotifications, (v: boolean) => (setPrefs({ ...prefs, emailNotifications: v }), patch({ preferences: { emailNotifications: v } }))],
          ].map(([label, value, onChange]) => (
            <label key={label as string} className="flex items-center justify-between gap-4 text-sm font-semibold text-plum">
              {label as string}
              <Switch checked={value as boolean} onChange={onChange as (v: boolean) => void} label={label as string} />
            </label>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Password</CardTitle>
          <CardDescription>{account.provider === "credentials" ? "Change your password." : "Set a password so you can also sign in with email."}</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy("pw");
              try {
                await apiFetch("/api/account/password", { body: pw });
                toast.success("Password updated");
                setPw({ current: "", next: "" });
              } catch (err) {
                toast.error((err as Error).message);
              } finally {
                setBusy(null);
              }
            }}
          >
            <Input type="password" placeholder="Current password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" aria-label="Current password" />
            <Input type="password" placeholder="New password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" required minLength={8} aria-label="New password" />
            <Button type="submit" loading={busy === "pw"}>
              Update
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Privacy &amp; data</CardTitle>
          <CardDescription>Your photos, answers and messages are only visible to you and your partner.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            {/* file download from an API route — a plain anchor is correct here */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/api/account?export=1">Download my data</a>
          </Button>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="danger">Delete my account</Button>
            </DialogTrigger>
            <DialogContent title="Delete your account permanently?" description="This removes your profile, photos, messages, progress and game history. It can't be undone.">
              <Label htmlFor="confirm-del">Type DELETE to confirm</Label>
              <Input id="confirm-del" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="mt-2" />
              <Button
                variant="danger"
                className="mt-4 w-full"
                disabled={confirm !== "DELETE"}
                loading={busy === "del"}
                onClick={async () => {
                  setBusy("del");
                  try {
                    await apiFetch("/api/account", { method: "DELETE", body: { confirm } });
                    await signOut({ callbackUrl: "/" });
                  } catch (e) {
                    toast.error((e as Error).message);
                    setBusy(null);
                  }
                }}
              >
                Delete everything
              </Button>
            </DialogContent>
          </Dialog>
        </CardContent>
      </Card>
    </div>
  );
}
