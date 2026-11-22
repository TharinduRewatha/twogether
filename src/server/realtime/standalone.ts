/**
 * Standalone realtime server — use when the Next.js app is hosted on a
 * serverless platform (e.g. Vercel) that can't hold WebSocket connections.
 *   npm run realtime   → listens on REALTIME_PORT (default 4001)
 * Set NEXT_PUBLIC_SOCKET_URL in the web app to this server's public URL.
 */
import { createServer } from "node:http";
import { loadEnvConfig } from "@next/env";
import { attachSocketServer } from "./socket-server";

loadEnvConfig(process.cwd());

const port = Number(process.env.REALTIME_PORT || process.env.PORT || 4001);
const origins = (process.env.REALTIME_CORS_ORIGINS || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const server = createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ ok: true }));
  }
  res.writeHead(404).end();
});
attachSocketServer(server, { corsOrigins: origins });
server.listen(port, () => console.log(`> Twogether realtime server on :${port} (CORS: ${origins.join(", ")})`));
