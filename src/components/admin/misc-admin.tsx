"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge, EmptyState, Skeleton } from "@/components/ui/misc";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiFetch } from "@/lib/api-client";
import { timeAgo } from "@/lib/utils";

/* ───────── categories ───────── */
export function CategoriesAdmin() {
  const [cats, setCats] = useState<Array<{ slug: string; name: string; description: string; order: number }> | null>(null);
  const [form, setForm] = useState({ slug: "", name: "", description: "", order: 100 });
  const load = useCallback(() => {
    apiFetch<{ categories: NonNullable<typeof cats> }>("/api/admin/categories").then((d) => setCats(d.categories));
  }, []);
  useEffect(load, [load]);
  const save = async (c: typeof form) => {
    try {
      await apiFetch("/api/admin/categories", { body: c });
      toast.success("Category saved");
      load();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  return (
    <div className="space-y-4">
      <form
        className="grid gap-2 rounded-3xl bg-white/85 p-4 sm:grid-cols-[1fr_1fr_2fr_90px_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          void save(form).then(() => setForm({ slug: "", name: "", description: "", order: 100 }));
        }}
      >
        <Input placeholder="slug (e.g. trivia)" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })} required pattern="[a-z0-9-]{2,40}" />
        <Input placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <Input placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <Input type="number" value={form.order} onChange={(e) => setForm({ ...form, order: Number(e.target.value) })} aria-label="Order" />
        <Button type="submit">Add / update</Button>
      </form>
      {!cats ? (
        <Skeleton className="h-40" />
      ) : (
        <ul className="space-y-2">
          {cats.map((c) => (
            <li key={c.slug} className="flex items-center gap-3 rounded-2xl bg-white/85 p-3">
              <Badge>{c.order}</Badge>
              <span className="font-semibold text-plum">{c.name}</span>
              <span className="text-xs text-muted-foreground">/{c.slug}</span>
              <span className="flex-1 truncate text-sm text-muted-foreground">{c.description}</span>
              <Button size="sm" variant="outline" onClick={() => setForm({ slug: c.slug, name: c.name, description: c.description ?? "", order: c.order })}>
                Edit
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-danger"
                onClick={() =>
                  apiFetch("/api/admin/categories", { method: "DELETE", body: { slug: c.slug } })
                    .then(load)
                    .catch((e) => toast.error(e.message))
                }
              >
                Delete
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ───────── users ───────── */
interface U {
  id: string;
  username: string;
  email: string;
  role: string;
  disabled: boolean;
  xp: number;
  createdAt: string;
  lastLogin: string | null;
  provider: string;
}
export function UsersAdmin({ me }: { me: string }) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ users: U[]; pages: number; total: number } | null>(null);
  const load = useCallback(() => {
    apiFetch<NonNullable<typeof data>>(`/api/admin/users?q=${encodeURIComponent(q)}&page=${page}`).then(setData);
  }, [q, page]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);
  const update = async (id: string, body: object) => {
    try {
      await apiFetch(`/api/admin/users/${id}`, { method: "PATCH", body });
      load();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  return (
    <div className="space-y-4">
      <Input placeholder="Search by name or email…" value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} className="max-w-sm" />
      {!data ? (
        <Skeleton className="h-64" />
      ) : (
        <>
          <div className="overflow-x-auto rounded-3xl bg-white/85 p-2">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="p-2">User</th>
                  <th>Role</th>
                  <th>XP</th>
                  <th>Joined</th>
                  <th>Last login</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.users.map((u) => (
                  <tr key={u.id} className="border-t border-border">
                    <td className="p-2">
                      <p className="font-semibold text-plum">{u.username}</p>
                      <p className="text-xs text-muted-foreground">
                        {u.email} · {u.provider}
                      </p>
                    </td>
                    <td>
                      <Badge>{u.role}</Badge> {u.disabled && <Badge className="bg-rose-50 text-rose-600">disabled</Badge>}
                    </td>
                    <td>{u.xp}</td>
                    <td className="text-xs">{timeAgo(u.createdAt)}</td>
                    <td className="text-xs">{u.lastLogin ? timeAgo(u.lastLogin) : "—"}</td>
                    <td className="space-x-1 whitespace-nowrap text-right">
                      {u.id !== me && (
                        <>
                          <Button size="sm" variant="outline" onClick={() => update(u.id, { disabled: !u.disabled })}>
                            {u.disabled ? "Enable" : "Disable"}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => update(u.id, { role: u.role === "admin" ? "user" : "admin" })}>
                            {u.role === "admin" ? "Remove admin" : "Make admin"}
                          </Button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{data.total} users</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Previous
              </Button>
              <Button size="sm" variant="outline" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* ───────── reports ───────── */
interface R {
  id: string;
  targetType: string;
  reason: string;
  snapshot: string;
  reporter: string;
  targetUser: string | null;
  status: string;
  resolution: string;
  createdAt: string;
}
export function ReportsAdmin() {
  const [status, setStatus] = useState("open");
  const [list, setList] = useState<R[] | null>(null);
  const load = useCallback(() => {
    apiFetch<{ reports: R[] }>(`/api/admin/reports?status=${status}`).then((d) => setList(d.reports));
  }, [status]);
  useEffect(load, [load]);
  const act = async (id: string, action: string) => {
    try {
      await apiFetch(`/api/admin/reports/${id}`, { method: "PATCH", body: { action } });
      toast.success("Report handled");
      load();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  return (
    <div className="space-y-4">
      <Tabs value={status} onValueChange={setStatus}>
        <TabsList>
          <TabsTrigger value="open">Open</TabsTrigger>
          <TabsTrigger value="resolved">Resolved</TabsTrigger>
          <TabsTrigger value="dismissed">Dismissed</TabsTrigger>
        </TabsList>
      </Tabs>
      {!list ? (
        <Skeleton className="h-40" />
      ) : list.length === 0 ? (
        <EmptyState icon="🕊️" title="Nothing to review" />
      ) : (
        <ul className="space-y-3">
          {list.map((r) => (
            <li key={r.id} className="rounded-3xl bg-white/85 p-4 shadow-sm">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <Badge>{r.targetType}</Badge> reported by {r.reporter} · {timeAgo(r.createdAt)} {r.targetUser && `· author ${r.targetUser}`}
              </div>
              <p className="mt-2 text-sm font-semibold text-plum">Reason: {r.reason}</p>
              {r.snapshot && <blockquote className="mt-2 rounded-2xl bg-muted p-3 text-sm">{r.snapshot}</blockquote>}
              {r.status === "open" ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => act(r.id, "dismiss")}>
                    Dismiss
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => act(r.id, "hide-content")}>
                    Hide content
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => act(r.id, "disable-user")}>
                    Disable author
                  </Button>
                </div>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">Resolution: {r.resolution}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
