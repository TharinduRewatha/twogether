"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Plus, Save, Trash2, Upload, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Badge, Switch } from "@/components/ui/misc";
import { apiFetch } from "@/lib/api-client";
import { cn, MODE_LABELS } from "@/lib/utils";

interface GameData {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  thumbnail: string;
  categories: string[];
  difficulty: string;
  enabledModes: string[];
  supportedModes: string[];
  status: string;
  isActive: boolean;
  accent: string;
}
interface LevelDoc {
  _id: string;
  levelNumber: number;
  title: string;
  difficulty: string;
  configuration: unknown;
  rewards: { xp: number; perfectBonus: number };
  isPublished: boolean;
}

function LevelEditor({ slug, level, onSaved }: { slug: string; level: LevelDoc; onSaved: () => void }) {
  const [title, setTitle] = useState(level.title);
  const [difficulty, setDifficulty] = useState(level.difficulty);
  const [xp, setXp] = useState(level.rewards.xp);
  const [bonus, setBonus] = useState(level.rewards.perfectBonus);
  const [json, setJson] = useState(JSON.stringify(level.configuration, null, 2));
  const [validation, setValidation] = useState<{ ok: boolean; issues: Array<{ path: string; message: string }> } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        const configuration = JSON.parse(json);
        setValidation(await apiFetch("/api/admin/validate", { body: { slug, configuration } }));
      } catch (e) {
        setValidation({ ok: false, issues: [{ path: "json", message: (e as Error).message }] });
      }
    }, 500);
    return () => clearTimeout(t);
  }, [json, slug]);

  const save = async (extra: Record<string, unknown> = {}) => {
    setBusy(true);
    try {
      await apiFetch(`/api/admin/levels/${level._id}`, { method: "PATCH", body: { title, difficulty, rewards: { xp, perfectBonus: bonus }, configuration: JSON.parse(json), ...extra } });
      toast.success(`Level ${level.levelNumber} saved`);
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-4">
        <div className="space-y-1 sm:col-span-2">
          <Label>Title</Label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label>Difficulty</Label>
          <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
            {["easy", "medium", "hard", "expert"].map((d) => (
              <option key={d}>{d}</option>
            ))}
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label>XP</Label>
            <Input type="number" min={0} value={xp} onChange={(e) => setXp(Number(e.target.value))} />
          </div>
          <div className="space-y-1">
            <Label>Perfect +</Label>
            <Input type="number" min={0} value={bonus} onChange={(e) => setBonus(Number(e.target.value))} />
          </div>
        </div>
      </div>
      <div className="space-y-1">
        <Label>Configuration (JSON — validated against the game module&apos;s schema)</Label>
        <Textarea value={json} onChange={(e) => setJson(e.target.value)} className="min-h-72 font-mono text-xs leading-relaxed" spellCheck={false} />
      </div>
      {validation && (
        <div className={cn("rounded-2xl px-3 py-2 text-sm", validation.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700")}>
          {validation.ok ? (
            <span className="flex items-center gap-2">
              <CheckCircle2 className="size-4" /> Valid configuration — the engine can build this level.
            </span>
          ) : (
            <ul>
              {validation.issues.map((i, k) => (
                <li key={k} className="flex items-start gap-2">
                  <XCircle className="mt-0.5 size-4 shrink-0" /> <code>{i.path}</code>: {i.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => save()} loading={busy} disabled={!validation?.ok}>
          <Save /> Save
        </Button>
        <Button variant="outline" onClick={() => save({ isPublished: !level.isPublished })} disabled={busy || !validation?.ok}>
          {level.isPublished ? "Unpublish" : "Publish"}
        </Button>
        <Button
          variant="ghost"
          className="text-danger"
          onClick={async () => {
            if (!window.confirm(`Delete level ${level.levelNumber}? Unpublishing is usually safer.`)) return;
            try {
              await apiFetch(`/api/admin/levels/${level._id}`, { method: "DELETE" });
              toast.success("Level deleted");
              onSaved();
            } catch (e) {
              toast.error((e as Error).message);
            }
          }}
        >
          <Trash2 /> Delete
        </Button>
      </div>
    </div>
  );
}

export function GameEditor({ initial, categories }: { initial: GameData; categories: Array<{ slug: string; name: string }> }) {
  const [g, setG] = useState(initial);
  const [levels, setLevels] = useState<LevelDoc[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadLevels = useCallback(() => {
    apiFetch<{ levels: LevelDoc[] }>(`/api/admin/games/${g.slug}/levels`)
      .then((d) => setLevels(d.levels))
      .catch((e) => toast.error(e.message));
  }, [g.slug]);
  useEffect(loadLevels, [loadLevels]);

  const save = async () => {
    setBusy(true);
    try {
      await apiFetch(`/api/admin/games/${g.slug}`, {
        method: "PATCH",
        body: { name: g.name, tagline: g.tagline, description: g.description, thumbnail: g.thumbnail, category: g.categories, difficulty: g.difficulty, enabledModes: g.enabledModes, isActive: g.isActive, accent: g.accent },
      });
      toast.success("Game saved — live on the site within a few minutes");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const uploadThumb = async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    try {
      const d = await apiFetch<{ url: string }>("/api/admin/upload", { form });
      setG({ ...g, thumbnail: d.url });
      toast.success("Uploaded — remember to save");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const addLevel = async () => {
    try {
      const d = await apiFetch<{ level: LevelDoc }>(`/api/admin/games/${g.slug}/levels`, { body: {} });
      toast.success(`Level ${d.level.levelNumber} created as unpublished — edit and publish it`);
      loadLevels();
      setOpen(String(d.level._id));
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {g.name} <Badge>{g.status}</Badge>
          </CardTitle>
          <CardDescription>Metadata shown in the library, game page and dashboard.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1">
            <Label>Name</Label>
            <Input value={g.name} onChange={(e) => setG({ ...g, name: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Tagline</Label>
            <Input value={g.tagline} onChange={(e) => setG({ ...g, tagline: e.target.value })} />
          </div>
          <div className="space-y-1 md:col-span-2">
            <Label>Description</Label>
            <Textarea value={g.description} onChange={(e) => setG({ ...g, description: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Thumbnail URL</Label>
            <div className="flex gap-2">
              <Input value={g.thumbnail} onChange={(e) => setG({ ...g, thumbnail: e.target.value })} />
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-secondary px-4 text-sm font-semibold text-secondary-foreground">
                <Upload className="size-4" /> Upload
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && uploadThumb(e.target.files[0])} />
              </label>
            </div>
          </div>
          <div className="space-y-1">
            <Label>Difficulty</Label>
            <Select value={g.difficulty} onChange={(e) => setG({ ...g, difficulty: e.target.value })}>
              {["easy", "medium", "hard", "expert"].map((d) => (
                <option key={d}>{d}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Categories</Label>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => {
                const on = g.categories.includes(c.slug);
                return (
                  <button key={c.slug} type="button" onClick={() => setG({ ...g, categories: on ? g.categories.filter((x) => x !== c.slug) : [...g.categories, c.slug] })} className={cn("rounded-full px-3 py-1 text-sm font-semibold", on ? "bg-love text-white" : "bg-muted text-plum")}>
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Enabled modes (supported by the code module)</Label>
            <div className="flex flex-wrap gap-2">
              {g.supportedModes.map((m) => {
                const on = g.enabledModes.includes(m);
                return (
                  <button key={m} type="button" onClick={() => setG({ ...g, enabledModes: on ? g.enabledModes.filter((x) => x !== m) : [...g.enabledModes, m] })} className={cn("rounded-full px-3 py-1 text-sm font-semibold", on ? "bg-plum text-white" : "bg-muted text-plum")}>
                    {MODE_LABELS[m]?.icon} {MODE_LABELS[m]?.label}
                  </button>
                );
              })}
            </div>
          </div>
          <label className="flex items-center gap-3 text-sm font-semibold text-plum">
            <Switch checked={g.isActive} onChange={(v) => setG({ ...g, isActive: v })} label="Active" /> Active (inactive games are hidden everywhere)
          </label>
          <div className="md:col-span-2">
            <Button onClick={save} loading={busy}>
              <Save /> Save game
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Levels ({levels.length})</CardTitle>
            <CardDescription>Edit word banks, questions, grid sizes, mazes and rewards. Saved configs are validated by the game engine.</CardDescription>
          </div>
          <Button size="sm" onClick={addLevel}>
            <Plus /> Add level
          </Button>
        </CardHeader>
        <CardContent className="space-y-2">
          {levels.map((l) => (
            <div key={l._id} className="rounded-2xl bg-white p-3 shadow-sm">
              <button className="flex w-full items-center gap-3 text-left" onClick={() => setOpen(open === l._id ? null : l._id)} aria-expanded={open === l._id}>
                <span className="font-display text-xl font-semibold text-plum">{l.levelNumber}</span>
                <span className="flex-1 font-semibold text-plum">{l.title}</span>
                <Badge>{l.difficulty}</Badge>
                <Badge className={l.isPublished ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}>{l.isPublished ? "published" : "draft"}</Badge>
              </button>
              {open === l._id && (
                <div className="mt-4 border-t border-border pt-4">
                  <LevelEditor slug={g.slug} level={l} onSaved={loadLevels} />
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
