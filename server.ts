/**
 * Combined server: Next.js (pages + API) and Socket.IO on ONE port.
 *   npm run dev    → development (hot reload for the web app)
 *   npm start      → production (after `npm run build`)
 */
import { createServer } from "node:http";
import { parse } from "node:url";
import { loadEnvConfig } from "@next/env";
import next from "next";

const dev = process.env.NODE_ENV !== "production";
loadEnvConfig(process.cwd(), dev);

const port = Number(process.env.PORT || 3000);
const hostname = process.env.HOSTNAME || "0.0.0.0";

async function main() {
  // imported after env is loaded
  const { attachSocketServer } = await import("./src/server/realtime/socket-server");
  const httpServer = createServer();
  const app = next({ dev, hostname, port, httpServer });
  const handle = app.getRequestHandler();
  await app.prepare();
  httpServer.on("request", (req, res) => {
    if (req.url?.startsWith("/socket.io")) return; // handled by Socket.IO
    handle(req, res, parse(req.url ?? "/", true));
  });
  attachSocketServer(httpServer);
  httpServer.listen(port, () => {
    console.log(`\n💞 Twogether ready on http://localhost:${port} (${dev ? "development" : "production"})\n`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
