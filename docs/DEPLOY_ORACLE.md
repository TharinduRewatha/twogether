# Deploy Twogether on Oracle Cloud "Always Free" (step by step)

The result: Twogether running 24/7 on a free Oracle Ampere (Arm) server, with HTTPS from Let's Encrypt
(handled automatically by Caddy) and MongoDB Atlas as the database.

```
Browser ──HTTPS/WSS──► Caddy (ports 80/443, auto certificates) ──► Twogether container (Next.js + Socket.IO)
                                                                        │
                                                                        └──► MongoDB Atlas
```

**Time needed:** about 45 minutes the first time. **Cost:** free, within Oracle's Always Free limits
(currently reported as 2 Arm CPUs / 12 GB RAM in total; check Oracle's *Always Free Resources* page).

---

## Part 1: Oracle Cloud account & server (in your browser)

### 1. Create the account
1. Go to **https://www.oracle.com/cloud/free/** → *Start for free*.
2. Choose your **Home Region** carefully: it **can't be changed** later, and Always Free Arm servers can only
   be created there. Pick one near you and your partner.
3. A card is required for identity verification. Always Free resources aren't charged.

### 2. Make an SSH key on your Mac (Terminal)
```bash
ssh-keygen -t ed25519 -f ~/.ssh/oracle_twogether -C "twogether-server"
cat ~/.ssh/oracle_twogether.pub      # you'll paste this into Oracle
```

### 3. Create the server (Compute → Instances → Create instance)
- **Name:** `twogether`
- **Image:** *Canonical Ubuntu 24.04* (click *Change image*)
- **Shape:** *Ampere* → `VM.Standard.A1.Flex` → **2 OCPUs, 12 GB memory** (or 1 OCPU / 6 GB)
- **Networking:** create a new VCN with a **public subnet**, and keep *Assign a public IPv4 address* checked
- **SSH keys:** *Paste public keys* → paste the `.pub` line from step 2
- **Boot volume:** the default (~47 GB) is fine
- Click **Create**. When it's *Running*, copy the **Public IP address**.

> **"Out of capacity"?** This is common for free Arm servers. Try another *Availability domain* in the same
> form, try 1 OCPU / 6 GB, or retry later. Some people retry over a few hours.

### 4. Open web ports in Oracle's firewall
Instance page → click the **Subnet** → **Security Lists** → *Default Security List* → **Add Ingress Rules**:

| Source CIDR | Protocol | Destination port |
|---|---|---|
| `0.0.0.0/0` | TCP | `80` |
| `0.0.0.0/0` | TCP | `443` |
| `0.0.0.0/0` | UDP | `443` *(optional, HTTP/3)* |

### 5. Pick your web address (needed for HTTPS)
Choose one:
- **Instant, no sign-up:** `sslip.io`. If your IP is `129.146.12.34`, use **`129-146-12-34.sslip.io`**.
- **Nicer free name:** **https://www.duckdns.org**. Sign in, create e.g. `ourtwogether`, set its IP to your
  server's IP, then use **`ourtwogether.duckdns.org`**.
- **Your own domain:** add an **A record** pointing to the server's IP.

### 6. Allow the server in MongoDB Atlas
Atlas → **Security → Network Access → Add IP Address** → enter the server's public IP → *Confirm*.

> 🔐 This is a good moment to **change your Atlas database user's password** (Database Access → Edit), since
> the old one was shared in chat. Use the new password in step 10 and update `.env.local` on your Mac too.

---

## Part 2: Set up the server (Terminal on your Mac)

### 7. Connect
```bash
ssh -i ~/.ssh/oracle_twogether ubuntu@YOUR_SERVER_IP
```
(Type `yes` the first time.)

### 8. Give the server read-only access to your private GitHub repo
On the **server**:
```bash
ssh-keygen -t ed25519 -f ~/.ssh/github_deploy -N "" -C "twogether-oracle"
printf 'Host github.com\n  IdentityFile ~/.ssh/github_deploy\n  IdentitiesOnly yes\n' >> ~/.ssh/config
cat ~/.ssh/github_deploy.pub
```
Copy that line. Then, on **GitHub**: repo **TharinduRewatha/twogether → Settings → Deploy keys → Add deploy key**.
Paste it, name it `oracle-server`, and leave *Allow write access* **unchecked**.

Back on the **server**:
```bash
git clone git@github.com:TharinduRewatha/twogether.git
cd twogether
```

### 9. Install Docker & open the OS firewall (one time)
```bash
bash deploy/oracle/setup.sh
exit
```
Reconnect with the same `ssh` command from step 7 so Docker permissions apply, then `cd twogether`.

### 10. Add your production settings
```bash
cp deploy/oracle/.env.example deploy/oracle/.env
openssl rand -base64 32          # copy the output → AUTH_SECRET
nano deploy/oracle/.env
```
Fill in at least:
- `DOMAIN=`: your address from step 5 (no `https://`)
- `MONGODB_URI=`: your Atlas connection string **including `/twogether`** before the `?`
- `AUTH_SECRET=`: the random value you just generated (**don't reuse** your local one)
- `ADMIN_EMAILS=`: the email of the account that should be admin

Save with `Ctrl+O`, `Enter`, then exit with `Ctrl+X`. This file stays only on the server; git ignores it.

### 11. Launch 🚀
```bash
bash deploy/oracle/deploy.sh
```
The first build takes about 5–10 minutes on the free Arm CPU. When it finishes, open **https://YOUR_DOMAIN**.
Caddy gets the HTTPS certificate automatically on the first visit, which can take up to a minute.

Check it's healthy: `https://YOUR_DOMAIN/api/health` should show `{"ok":true,"db":"up",…}`.

---

## Everyday use

| Task | Command (on the server, inside `~/twogether`) |
|---|---|
| Deploy new changes (after `git push` from your Mac) | `bash deploy/oracle/deploy.sh` |
| Watch live logs | `docker compose -f deploy/oracle/docker-compose.yml logs -f app` |
| Restart | `docker compose -f deploy/oracle/docker-compose.yml restart app` |
| Stop everything | `docker compose -f deploy/oracle/docker-compose.yml down` |
| Status | `docker compose -f deploy/oracle/docker-compose.yml ps` |
| Make someone admin | `docker compose -f deploy/oracle/docker-compose.yml exec app node_modules/.bin/tsx scripts/make-admin.ts their@email.com` |

The containers restart automatically after crashes and server reboots (`restart: unless-stopped`).

## After it's live
- **Google sign-in:** add `https://YOUR_DOMAIN/api/auth/callback/google` as a redirect URI, put the keys in
  `deploy/oracle/.env`, then run `deploy.sh` again.
- **Apple sign-in:** now possible, because you have a public HTTPS domain. See [DEPLOYMENT.md](DEPLOYMENT.md#sign-in-with-apple).
- **Emails:** add SMTP settings (Brevo, Resend, Gmail app passwords, …) so verification and reset emails are sent.
- **Search engines:** add the site in Google Search Console and submit `https://YOUR_DOMAIN/sitemap.xml`.
- **Smoke test from your Mac:** `BASE_URL=https://YOUR_DOMAIN npm run smoke`. It creates and then deletes two test users.

## Troubleshooting
| Symptom | Fix |
|---|---|
| Browser can't connect at all | Check step 4 (security list) and that `setup.sh` ran (OS firewall). `curl -I http://localhost` on the server should answer. |
| Certificate / HTTPS errors | DNS must point to the server **before** the first visit. Check with `docker compose -f deploy/oracle/docker-compose.yml logs caddy`. |
| `/api/health` says `db: down` | Atlas Network Access is missing the server IP, or `MONGODB_URI` is wrong. |
| Build killed / very slow | `setup.sh` adds 2 GB swap. The 1 OCPU shape is slower but works. |
| Login redirects to localhost | `DOMAIN` is wrong in `.env`. Fix it and re-run `deploy.sh` (the URL is baked in at build time). |

## ⚠️ Know Oracle's policies
- **Idle reclamation:** Oracle's docs have stated that Always Free instances that stay *very* idle (low CPU, network
  and memory use) for 7 days may be reclaimed. A quiet side project can qualify. Upgrading the account to
  **Pay As You Go** removes this, and you are still not charged while you stay within Always Free limits. Check
  Oracle's current *Always Free Resources* documentation and set a **budget alert** (Billing → Budgets)
  if you upgrade.
- **Backups:** MongoDB Atlas holds all your data. The server itself is replaceable: if it's ever lost, create a
  new one and repeat Part 2.
