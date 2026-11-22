# Deployment

Twogether needs **long-lived WebSocket connections** for real-time play. Choose one of these setups:

## Option A: one Node service (recommended, simplest)

> 👉 **Step-by-step for a free Oracle Cloud server: [DEPLOY_ORACLE.md](DEPLOY_ORACLE.md)** (Docker + Caddy auto-HTTPS, files in `deploy/oracle/`).
Run `server.ts` (Next.js + Socket.IO on one port) on any platform that runs a persistent Node process:
Railway, Render, Fly.io, DigitalOcean App Platform, a VPS, or Docker.

```bash
npm ci
npm run build
npm run seed          # first deploy only (idempotent)
npm start             # NODE_ENV=production tsx server.ts
```
- Health: `GET /` (or add your own route).
- Set `PORT` if the platform requires it.
- Leave `NEXT_PUBLIC_SOCKET_URL` empty, because sockets share the origin.

A production `Dockerfile` (multi-arch, non-root, health check) is included in the repo root:
```bash
docker build --build-arg NEXT_PUBLIC_SITE_URL=https://yourdomain.com -t twogether .
docker run -d --env-file .env.production -p 3000:3000 twogether
```

## Option B: Vercel (web) + a separate realtime service
1. Deploy the repository to **Vercel** as a normal Next.js project (it ignores `server.ts`).
2. Deploy the same repository to Railway/Render/Fly with start command `npm run realtime`.
   Set `REALTIME_PORT` and `REALTIME_CORS_ORIGINS=https://your-vercel-domain`.
3. In Vercel, set `NEXT_PUBLIC_SOCKET_URL=https://your-realtime-host`.
4. Both services need the same `MONGODB_URI` and `AUTH_SECRET`.
In this mode, notifications created by HTTP routes are picked up by polling and on the next socket event.
Game moves and chat sent over sockets remain instant.

## Environment variables
See `.env.example`. Production essentials:
| var | |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://yourdomain.com` (canonical URLs, sitemap, emails) |
| `MONGODB_URI` | Atlas SRV string including the db name |
| `AUTH_SECRET` | long random string, identical on all instances |
| `AUTH_TRUST_HOST=true` | behind proxies |
| `ADMIN_EMAILS` | comma-separated admin emails |
| `SMTP_*`, `EMAIL_FROM` | real email delivery (verification, password reset) |
| `REQUIRE_EMAIL_VERIFICATION` | `true` to block unverified email logins |

## MongoDB Atlas
1. Create a cluster and a database user (*Database Access*).
2. Under *Network Access*, allow your host's egress IPs (or `0.0.0.0/0` together with a strong password).
3. Copy the connection string into `MONGODB_URI` and append the database name (`/twogether`).
4. Run `npm run seed`. Indexes are created automatically on first connection.
5. Enable Atlas backups for production.

## Google sign-in
1. Google Cloud Console → APIs & Services → Credentials → *Create OAuth client ID* (Web).
2. Authorized redirect URI: `https://yourdomain.com/api/auth/callback/google` (and `http://localhost:3000/api/auth/callback/google` for development).
3. Set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`. The "Continue with Google" button then appears automatically.

## Sign in with Apple
Apple requires a **public HTTPS domain**. It does not work on `localhost`; use a tunnel such as `ngrok` for testing.
1. Apple Developer → Identifiers → create an **App ID** with *Sign in with Apple*, then a **Services ID** (e.g. `com.yourdomain.twogether.web`).
2. Configure the Services ID: domain `yourdomain.com`, return URL `https://yourdomain.com/api/auth/callback/apple`.
3. Create a **Key** with *Sign in with Apple* and download the `.p8` file.
4. Generate the client secret (a JWT valid for up to 6 months): `npx auth add apple` walks you through it.
5. Set `AUTH_APPLE_ID` (the Services ID) and `AUTH_APPLE_SECRET` (the generated JWT). Renew the secret before it expires.

## Cloudinary (optional media storage)
Set `MEDIA_STORAGE=cloudinary` and `CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET`. Private photos are uploaded as
`authenticated` assets and served through `/api/media/:id` (access check, then a signed 10-minute URL).
The default `mongo` storage needs no extra service and works well at small scale.

## TURN server (optional, improves calls)
Free public STUN works for most networks. For users behind strict NAT/firewalls, run **coturn** or use a
hosted TURN service, and set `NEXT_PUBLIC_TURN_URL`, `NEXT_PUBLIC_TURN_USERNAME` and `NEXT_PUBLIC_TURN_CREDENTIAL`.

## Production checklist
- [ ] HTTPS everywhere (required for calls, microphone/camera access and Apple sign-in)
- [ ] `npm test` and `npm run smoke` (with `BASE_URL`) pass
- [ ] Submit `https://yourdomain.com/sitemap.xml` in Google Search Console
- [ ] Atlas backups enabled; Atlas IP access list restricted
- [ ] Rotate any credentials that were ever shared in chat or committed by mistake
- [ ] For multiple instances: sticky sessions + Socket.IO Redis adapter + a Redis-backed rate limiter
