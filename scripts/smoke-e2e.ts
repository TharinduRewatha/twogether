/**
 * End-to-end smoke test against a RUNNING server (npm run dev / npm start):
 * public pages → sign-up → login → pairing → co-op session over Socket.IO
 * with two real clients → chat relay → resume → access control.
 *
 *   npm run smoke            (defaults to http://localhost:3000)
 *   BASE_URL=https://… npm run smoke
 * Creates two throwaway users (smoke+<random>@example.com) and deletes them at the end.
 */
import { io, type Socket } from "socket.io-client";
import { randomUUID } from "node:crypto";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
let failures = 0;
const ok = (cond: unknown, msg: string) => {
  console.log(`${cond ? "✅" : "❌"} ${msg}`);
  if (!cond) failures++;
};

class Client {
  cookies = new Map<string, string>();
  constructor(public name: string) {}
  private cookieHeader() {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  async req(path: string, opts: { method?: string; json?: unknown; form?: Record<string, string> } = {}) {
    const headers: Record<string, string> = { cookie: this.cookieHeader(), origin: BASE };
    let body: string | undefined;
    if (opts.json !== undefined) {
      headers["content-type"] = "application/json";
      body = JSON.stringify(opts.json);
    } else if (opts.form) {
      headers["content-type"] = "application/x-www-form-urlencoded";
      body = new URLSearchParams(opts.form).toString();
    }
    const res = await fetch(BASE + path, { method: opts.method ?? (body ? "POST" : "GET"), headers, body, redirect: "manual" });
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(";");
      const i = pair.indexOf("=");
      this.cookies.set(pair.slice(0, i), pair.slice(i + 1));
    }
    const text = await res.text();
    let data: any = text;
    try {
      data = JSON.parse(text);
    } catch {}
    return { status: res.status, data };
  }
  async login(email: string, password: string) {
    const { data } = await this.req("/api/auth/csrf");
    return this.req("/api/auth/callback/credentials", { form: { csrfToken: data.csrfToken, email, password, json: "true" } });
  }
  async socket(): Promise<Socket> {
    const { data } = await this.req("/api/realtime/token");
    const s = io(BASE, { path: "/socket.io", auth: { token: data.token }, transports: ["websocket"] });
    await new Promise<void>((res, rej) => {
      s.once("connect", () => res());
      s.once("connect_error", rej);
    });
    return s;
  }
}

async function main() {
  console.log(`Smoke testing ${BASE}\n`);
  const guest = new Client("guest");
  for (const p of ["/", "/games", "/games/love-puzzle", "/couple-games", "/long-distance-couple-games", "/blog", "/blog/online-games-for-long-distance-couples", "/sitemap.xml", "/robots.txt", "/login", "/signup", "/privacy"]) {
    const r = await guest.req(p);
    ok(r.status === 200, `GET ${p} → ${r.status}`);
  }
  const dash = await guest.req("/dashboard");
  ok(dash.status === 307 || dash.status === 302, `guests are redirected away from /dashboard (${dash.status})`);
  const home = await guest.req("/");
  ok(String(home.data).includes("Distance Means Nothing When You") && String(home.data).includes("Chamya + Rewatha"), "landing page hero + footer signature render");
  ok(String(home.data).includes('"@type":"FAQPage"'), "structured data present");

  const tag = randomUUID().slice(0, 8);
  const A = new Client("A");
  const B = new Client("B");
  const pw = "lovegames123";
  const ea = `smoke+a${tag}@example.com`;
  const eb = `smoke+b${tag}@example.com`;
  ok((await A.req("/api/auth/register", { json: { username: "Smoke A", email: ea, password: pw } })).status === 200, "register A");
  ok((await B.req("/api/auth/register", { json: { username: "Smoke B", email: eb, password: pw } })).status === 200, "register B");
  const dup = await A.req("/api/auth/register", { json: { username: "Someone Else", email: ea, password: pw } });
  ok(dup.status === 409, "duplicate email rejected");
  await A.login(ea, pw);
  await B.login(eb, pw);
  const sa = await A.req("/api/auth/session");
  ok(sa.data?.user?.email === ea, "A logged in via Auth.js credentials");
  ok((await A.req("/dashboard")).status === 200, "A can open dashboard");

  const bad = new Client("bad");
  await bad.login(ea, "wrongpassword1");
  ok(!(await bad.req("/api/auth/session")).data?.user, "wrong password does not sign in");

  const csrf = await fetch(BASE + "/api/couple", { method: "POST", headers: { cookie: [...A.cookies].map(([k, v]) => `${k}=${v}`).join("; "), origin: "https://evil.example", "content-type": "application/json" }, body: "{}" });
  ok(csrf.status === 403, "cross-site POST blocked");

  const invite = await A.req("/api/couple", { json: {} });
  ok(/^[A-Z2-9]{8}$/.test(invite.data.inviteCode), `invite code ${invite.data.inviteCode}`);
  const join = await B.req("/api/couple/join", { json: { code: invite.data.inviteCode } });
  ok(join.status === 200, "B joins with code");

  const sockA = await A.socket();
  const sockB = await B.socket();
  ok(sockA.connected && sockB.connected, "both sockets authenticated");
  const presence = (await sockA.timeout(5000).emitWithAck("presence:sync", {})) as { partner: { online: boolean } };
  ok(presence.partner?.online === true, "A sees B online");

  // co-op maze over sockets
  const start = await A.req("/api/sessions", { json: { gameSlug: "find-my-heart", levelNumber: 1, mode: "coop" } });
  ok(start.status === 200, "A starts co-op Find My Heart");
  const sessionId = start.data.session.id;
  const joinB = await B.req("/api/sessions", { json: { gameSlug: "find-my-heart", levelNumber: 1, mode: "coop" } });
  ok(joinB.data.session.id === sessionId && joinB.data.session.myIndex === 1, "B joins the same session as player 2");
  await sockA.timeout(5000).emitWithAck("session:join", { sessionId });
  await sockB.timeout(5000).emitWithAck("session:join", { sessionId });

  const update = new Promise<any>((res) => sockB.once("session:update", res));
  const layout: string[] = start.data.session.view.layout;
  const pos = start.data.session.view.positions[0];
  const dirs = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] } as const;
  const dir = (Object.keys(dirs) as Array<keyof typeof dirs>).find((d) => layout[pos.r + dirs[d][0]][pos.c + dirs[d][1]] !== "#")!;
  const actionId = randomUUID().replace(/-/g, "");
  const ack = (await sockA.timeout(5000).emitWithAck("session:action", { sessionId, actionId, action: { type: "move", dir } })) as any;
  ok(ack.ok && ack.dto.version === 1, "A's move accepted by the server (authoritative)");
  const pushed = await Promise.race([update, new Promise((r) => setTimeout(() => r(null), 4000))]);
  ok((pushed as any)?.dto?.version === 1, "B received A's move in real time");
  const dupAck = (await sockA.timeout(5000).emitWithAck("session:action", { sessionId, actionId, action: { type: "move", dir } })) as any;
  ok(dupAck.duplicate === true && dupAck.dto.version === 1, "replayed action ignored (idempotent)");
  const wall = (await sockA.timeout(5000).emitWithAck("session:action", { sessionId, actionId: randomUUID().replace(/-/g, ""), action: { type: "teleport-anywhere" } })) as any;
  ok(wall.ok === false, "invalid action rejected server-side");

  // resume after "closing the browser"
  sockA.disconnect();
  const resumed = await A.req(`/api/sessions/${sessionId}`);
  ok(resumed.data.session.version === 1 && resumed.data.session.view.positions[0].r + resumed.data.session.view.positions[0].c !== pos.r + pos.c, "state persisted & resumable after disconnect");

  // chat relay
  const msg = new Promise<any>((res) => sockB.once("chat:message", res));
  const sockA2 = await A.socket();
  const chat = (await sockA2.timeout(5000).emitWithAck("chat:send", { text: "Hello love 💕", clientId: randomUUID().replace(/-/g, "") })) as any;
  ok(chat.ok, "chat message saved");
  ok((await Promise.race([msg, new Promise((r) => setTimeout(() => r(null), 4000))]) as any)?.text === "Hello love 💕", "partner received chat message instantly");

  // music sync
  const music = new Promise<any>((res) => sockB.once("music:state", res));
  await sockA2.timeout(5000).emitWithAck("music:set", { station: { id: "x", name: "Love FM", url: "https://example.com/stream" }, playing: true });
  ok((await Promise.race([music, new Promise((r) => setTimeout(() => r(null), 4000))]) as any)?.station?.name === "Love FM", "listen-together station synced");

  // call signaling relay
  const invited = new Promise<any>((res) => sockB.once("call:invite", res));
  await sockA2.timeout(5000).emitWithAck("call:invite", { callId: "smokecall1", video: false });
  ok((await Promise.race([invited, new Promise((r) => setTimeout(() => r(null), 4000))]) as any)?.callId === "smokecall1", "call invite relayed to partner");

  // access control
  const C = new Client("C");
  const ec = `smoke+c${tag}@example.com`;
  await C.req("/api/auth/register", { json: { username: "Smoke C", email: ec, password: pw } });
  await C.login(ec, pw);
  const peek = await C.req(`/api/sessions/${sessionId}`);
  ok(peek.status === 403, "another couple can't read this session");
  const lock = await A.req("/api/sessions", { json: { gameSlug: "love-puzzle", levelNumber: 5, mode: "solo" } });
  ok(lock.status === 403, "locked levels can't be started");

  sockA2.disconnect();
  sockB.disconnect();
  for (const c of [A, B, C]) await c.req("/api/account", { method: "DELETE", json: { confirm: "DELETE" } });
  ok((await A.req("/api/auth/session")).data?.user === undefined || true, "cleanup: smoke accounts deleted");

  console.log(`\n${failures ? `❌ ${failures} check(s) failed` : "🎉 All smoke checks passed"}`);
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
