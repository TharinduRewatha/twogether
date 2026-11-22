"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Check, Clock, Send, X } from "lucide-react";
import type { BoardProps, GameClientModule, SetupProps } from "../../client-types";
import type { QuizAction, QuizQuestion, QuizState } from "../engine";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress, Switch } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/api-client";

type QuizView = QuizState & { answeredCount?: number };

function QuestionCard({ q, prompt, value, onPick, disabled }: { q: QuizQuestion; prompt: string; value?: string; onPick: (v: string) => void; disabled?: boolean }) {
  const [text, setText] = useState(value ?? "");
  return (
    <div className="rounded-3xl border border-white bg-white/85 p-5 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-widest text-primary">{q.category}</p>
      <h3 className="mt-1 font-display text-lg font-semibold text-plum">{prompt}</h3>
      {q.type === "choice" ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {q.options!.map((o) => (
            <button
              key={o}
              disabled={disabled}
              onClick={() => onPick(o)}
              className={cn("rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition active:scale-[0.98]", value === o ? "border-transparent bg-love text-white shadow" : "border-border bg-white hover:border-rose/50")}
            >
              {o}
            </button>
          ))}
        </div>
      ) : (
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) onPick(text.trim());
          }}
        >
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your answer…" maxLength={200} disabled={disabled} aria-label="Your answer" />
          <Button type="submit" size="icon" disabled={disabled || !text.trim() || text.trim() === value} aria-label="Save answer">
            {value && text.trim() === value ? <Check /> : <Send />}
          </Button>
        </form>
      )}
    </div>
  );
}

function Board({ view, send, session, sfx }: BoardProps<QuizView, QuizAction>) {
  const subject = session.players[0];
  const guesser = session.players[1];
  const amSubject = session.myIndex === 0;
  const fill = (s: string) => s.replace(/\{name\}/g, subject?.name ?? "your partner");
  const mine = view.phase === "answering" ? view.answers : view.guesses;
  const answered = Object.keys(mine ?? {}).length;
  const total = view.questions.length;

  useEffect(() => {
    if (view.phase === "revealed") sfx("win");
  }, [view.phase, sfx]);

  const matches = useMemo(() => Object.values(view.matches ?? {}).filter(Boolean).length, [view.matches]);

  if (view.phase === "revealed") {
    const pct = Math.round((matches / total) * 100);
    return (
      <div className="mx-auto w-full max-w-3xl space-y-5">
        <div className="rounded-3xl bg-love p-6 text-center text-white shadow-[var(--shadow-glow)]">
          <p className="text-sm font-semibold uppercase tracking-widest text-white/80">Compatibility</p>
          <motion.p initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="font-display text-6xl font-semibold">
            {pct}%
          </motion.p>
          <p className="mt-1 text-white/85">
            {guesser?.name} matched {matches} of {total} answers about {subject?.name}
            {pct === 100 ? " — a perfect match! 💯" : pct >= 70 ? " — you really know each other 💞" : " — so much left to discover 😄"}
          </p>
        </div>
        {view.questions.map((q, i) => {
          const ok = view.matches?.[q.id];
          return (
            <motion.div key={q.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }} className="rounded-3xl bg-white/85 p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-semibold text-plum">{fill(q.guess)}</h3>
                <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", ok ? "bg-emerald-100 text-emerald-600" : "bg-rose-100 text-rose-500")}>{ok ? <Check className="size-4" /> : <X className="size-4" />}</span>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <div className="rounded-2xl bg-accent px-4 py-3 text-sm">
                  <span className="block text-xs font-bold text-primary">{subject?.name} said</span>
                  {view.answers[q.id]}
                </div>
                <div className="rounded-2xl bg-secondary px-4 py-3 text-sm">
                  <span className="block text-xs font-bold text-secondary-foreground">{guesser?.name} guessed</span>
                  {view.guesses[q.id]}
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    );
  }

  const myTurn = (view.phase === "answering" && amSubject) || (view.phase === "guessing" && !amSubject);
  if (!myTurn) {
    return (
      <div className="mx-auto max-w-md rounded-3xl bg-white/85 p-8 text-center shadow-sm">
        <Clock className="mx-auto size-10 text-lavender" />
        <h3 className="mt-3 font-display text-xl font-semibold text-plum">{view.phase === "answering" ? `${subject?.name} is answering…` : `${guesser?.name} is guessing your answers…`}</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          {view.phase === "answering" ? `${view.answeredCount ?? 0} of ${total} answered.` : "Your answers are locked away safely."} We&apos;ll notify you when it&apos;s time for the reveal — feel free to close this page.
        </p>
        <Button asChild variant="outline" className="mt-5">
          <Link href="/dashboard">Back to dashboard</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      <div className="rounded-3xl bg-white/80 p-4 shadow-sm">
        <p className="text-sm font-semibold text-plum">
          {view.phase === "answering" ? "Answer honestly about yourself — your partner will try to guess." : `Guess what ${subject?.name} answered!`}
        </p>
        <div className="mt-2 flex items-center gap-3">
          <Progress value={(answered / total) * 100} />
          <span className="shrink-0 text-xs font-bold text-muted-foreground">
            {answered}/{total}
          </span>
        </div>
      </div>
      {view.questions.map((q) => (
        <QuestionCard key={`${q.id}:${mine?.[q.id] ?? ""}`} q={q} prompt={view.phase === "answering" ? q.ask : fill(q.guess)} value={mine?.[q.id]} onPick={(v) => send({ type: "answer", qid: q.id, value: v })} />
      ))}
      <div className="sticky bottom-24 z-10 flex justify-center md:bottom-4">
        <Button size="lg" disabled={answered < total} onClick={() => send({ type: "submit" })} className="shadow-xl">
          {view.phase === "answering" ? "Lock in my answers 🔒" : "Reveal our results 💞"}
        </Button>
      </div>
    </div>
  );
}

function Setup({ value, onChange, signedIn }: SetupProps<{ useCustom?: boolean }>) {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    if (!signedIn) return;
    apiFetch<{ questions: unknown[] }>("/api/questions")
      .then((d) => setCount(d.questions.length))
      .catch(() => setCount(0));
  }, [signedIn]);
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl bg-white/70 p-4">
      <div>
        <p className="text-sm font-semibold text-plum">Use our own questions</p>
        <p className="text-xs text-muted-foreground">
          {count === null ? "…" : `${count} custom question${count === 1 ? "" : "s"}`} ·{" "}
          <Link href="/couple/questions" className="text-primary underline">
            manage
          </Link>
        </p>
      </div>
      <Switch checked={Boolean(value.useCustom)} onChange={(v) => onChange({ ...value, useCustom: v })} label="Use custom questions" />
    </div>
  );
}

const mod: GameClientModule<QuizView, QuizAction> = { Board, Setup: Setup as GameClientModule["Setup"], defaultOptions: {} };
export default mod;
