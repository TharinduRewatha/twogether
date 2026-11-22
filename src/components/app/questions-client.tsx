"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/misc";
import { apiFetch } from "@/lib/api-client";

interface Q {
  id: string;
  authorId: string;
  category: string;
  ask: string;
  guess: string;
  type: "choice" | "text";
  options: string[];
}

export function QuestionsClient({ me, partnerName }: { me: string; partnerName: string }) {
  const [qs, setQs] = useState<Q[]>([]);
  const [form, setForm] = useState({ ask: "", guess: "", category: "Custom", type: "text" as "text" | "choice", options: ["", ""] });
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    apiFetch<{ questions: Q[] }>("/api/questions")
      .then((d) => setQs(d.questions))
      .catch(() => {});
  }, []);
  useEffect(load, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch("/api/questions", {
        body: { ask: form.ask, guess: form.guess || form.ask.replace(/\byour\b/gi, "{name}'s").replace(/\byou\b/gi, "{name}"), category: form.category, type: form.type, options: form.type === "choice" ? form.options.filter((o) => o.trim()) : undefined },
      });
      toast.success("Question added");
      setForm({ ask: "", guess: "", category: "Custom", type: "text", options: ["", ""] });
      load();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form onSubmit={submit} className="space-y-3 rounded-3xl bg-white/85 p-5 shadow-sm">
        <h2 className="font-display text-xl font-semibold text-plum">New question</h2>
        <div className="space-y-1">
          <Label htmlFor="ask">Question for the person answering about themselves</Label>
          <Input id="ask" value={form.ask} onChange={(e) => setForm({ ...form, ask: e.target.value })} placeholder="What's your favourite memory of our first trip?" required maxLength={200} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="guess">How it&apos;s shown to the guesser (use {"{name}"})</Label>
          <Input id="guess" value={form.guess} onChange={(e) => setForm({ ...form, guess: e.target.value })} placeholder="What's {name}'s favourite memory of our first trip?" maxLength={200} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label htmlFor="type">Answer type</Label>
            <Select id="type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as "text" | "choice" })}>
              <option value="text">Free text</option>
              <option value="choice">Multiple choice</option>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="cat">Category</Label>
            <Input id="cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} maxLength={40} />
          </div>
        </div>
        {form.type === "choice" && (
          <div className="space-y-2">
            {form.options.map((o, i) => (
              <Input key={i} value={o} onChange={(e) => setForm({ ...form, options: form.options.map((x, j) => (j === i ? e.target.value : x)) })} placeholder={`Option ${i + 1}`} maxLength={80} />
            ))}
            {form.options.length < 6 && (
              <Button type="button" size="sm" variant="ghost" onClick={() => setForm({ ...form, options: [...form.options, ""] })}>
                <Plus /> Add option
              </Button>
            )}
          </div>
        )}
        <Button type="submit" loading={busy} className="w-full">
          Add question
        </Button>
      </form>
      <div>
        <h2 className="mb-3 font-display text-xl font-semibold text-plum">Your couple&apos;s questions ({qs.length})</h2>
        {qs.length === 0 ? (
          <EmptyState icon="✍️" title="No custom questions yet">
            Write at least 3, then turn on &ldquo;Use our own questions&rdquo; when starting a quiz.
          </EmptyState>
        ) : (
          <ul className="space-y-2">
            {qs.map((q) => (
              <li key={q.id} className="flex items-start gap-3 rounded-2xl bg-white/85 p-3 shadow-sm">
                <div className="flex-1">
                  <p className="text-sm font-semibold text-plum">{q.ask}</p>
                  <p className="text-xs text-muted-foreground">
                    {q.category} · {q.type === "choice" ? q.options.join(" / ") : "free text"} · by {q.authorId === me ? "you" : partnerName}
                  </p>
                </div>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Delete question"
                  onClick={() =>
                    apiFetch(`/api/questions/${q.id}`, { method: "DELETE" })
                      .then(load)
                      .catch((e) => toast.error((e as Error).message))
                  }
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
