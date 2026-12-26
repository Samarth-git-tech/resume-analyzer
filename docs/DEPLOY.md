# Hosting Resume Analyzer online (guide for Sandhya)

This guide puts the whole project on a rented Linux server with a real web address and HTTPS.
It takes about 1 to 2 hours the first time, most of it waiting for the Docker build.

> For a viva or a quick demo you do not need this. Running the stack on your own computer (see the README, "Production-style run") is enough.
> Hosting online is optional and costs money unless you have student credits.

## 0. What you will end up with

```
Internet --HTTPS--> Caddy (ports 80/443) --/api--> Express server --> MongoDB, Redis
                                         \--rest--> web client (nginx)
                                                    Express server --> Python NLP service
```

Only Caddy is open to the internet. MongoDB, Redis and the NLP service are private inside Docker.

## 1. What you need

| Item | Notes |
|---|---|
| A Linux server (VPS) | Ubuntu 24.04 LTS (22.04 also works), **4 GB RAM minimum**, 2 vCPU, 25 GB disk. 2 GB is too small for the NLP service plus MongoDB. |
| A domain name | For example `resume.yourname.me`. A free sub-domain from duckdns.org also works. |
| An e-mail provider (optional) | Needed only if contact-request e-mails must reach real inboxes (section 7). |
| Git access to the repo | `https://github.com/Samarth-git-tech/resume-analyzer` (public). |

**Where to get a server.** Any provider that sells a plain Ubuntu VPS works (DigitalOcean, Hetzner, AWS Lightsail, Azure, and others). A 4 GB plan usually costs roughly 10 to 25 USD per month. Students can often get free credit, for example through the GitHub Student Developer Pack or Azure for Students. Check the current offers, because they change. Free "app hosting" plans (the kind that run one small web app) are **not** suitable: this project needs several containers and about 2 GB of memory when running.

The images were built and tested on x86 (amd64). Pick an x86 server. ARM servers may work, but we have not tested them.

## 2. Create the server and point the domain at it

1. Create an Ubuntu 24.04 server with at least 4 GB RAM. Choose SSH key login if offered, and note the **public IP address**.
2. At your domain provider add a DNS record:
   - Type **A**, name `resume` (or whatever you want), value = the server IP.
   - For DuckDNS: create a sub-domain and set its IP to the server IP.
3. Wait a few minutes, then check from your own computer: `nslookup resume.yourname.me`. It must show the server IP. **Do not continue until it does**, because HTTPS certificates cannot be issued without it.
4. In the provider's cloud firewall (if it has one) allow inbound **22, 80 and 443**.

## 3. Prepare the server (once)

Connect: `ssh root@SERVER_IP` (or the user your provider gave you), then run:

```bash
# updates
apt update && apt upgrade -y

# 2 GB swap file: the build needs extra memory on a small server
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab

# Docker (official install script) and Git
curl -fsSL https://get.docker.com | sh
apt install -y git

# firewall: only SSH, HTTP, HTTPS
ufw allow 22/tcp && ufw allow 80/tcp && ufw allow 443/tcp && ufw --force enable

docker compose version      # must be v2.24 or newer
```

If you are not logged in as root, put `sudo` in front of the commands.

## 4. Get the code and configure it

```bash
git clone https://github.com/Samarth-git-tech/resume-analyzer.git
cd resume-analyzer
cp .env.prod.example .env.prod
nano .env.prod
```

Fill in `.env.prod` (use real values, never commit this file):

```
JWT_SECRET=<random 64-character hex>
NLP_SERVICE_KEY=<another random 64-character hex>
ADMIN_EMAIL=you@example.com
ADMIN_PASSWORD=<a strong password, at least 12 characters>
CLIENT_URL=https://resume.yourname.me
DOMAIN=resume.yourname.me
```

`CLIENT_URL` and `DOMAIN` must use **your** domain (`CLIENT_URL` has `https://`, `DOMAIN` does not). Generate each secret with:

```bash
docker run --rm node:20-alpine node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Check that the two hosting files are in the project root: `docker-compose.hosting.yml` and `Caddyfile` (they are part of the repo). Then check that the service names match:

```bash
docker compose -f docker-compose.prod.yml config --services
```

It should list `mongodb`, `redis`, `mailpit`, `nlp`, `server` and `client`. If a name differs, edit `docker-compose.hosting.yml` to match.

## 5. Start it

A shortcut so that you do not retype the long command:

```bash
echo "alias dc='docker compose -f docker-compose.prod.yml -f docker-compose.hosting.yml --env-file .env.prod'" >> ~/.bashrc
source ~/.bashrc
```

Build and start (the first build takes 15 to 30 minutes because the NLP image contains PyTorch and the embedding model):

```bash
dc up -d --build
dc ps
```

All services should be `running` or `healthy`. Then create the admin account:

```bash
dc run --rm server node dist/scripts/createAdmin.js
```

**Do not run the demo seed on a public server.** It creates accounts with a publicly known password (`Demo@12345`).

## 6. Check that it works

1. Open `https://resume.yourname.me` in a browser. You should see the landing page with a padlock (the certificate takes up to a minute to appear the first time).
2. `curl https://resume.yourname.me/api/health` should answer with `ok`.
3. Log in with `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
4. Register a test candidate in a private window, upload a resume from `samples/`, and check the report appears. This proves the server can reach the NLP service.
5. Register a test company, create a job, and test the contact-request flow end to end.

## 7. E-mail (optional but recommended)

By default e-mails go to Mailpit, a test inbox inside the server. Nobody receives them, but the app works normally.

- **Read the test inbox safely:** on your own computer run `ssh -L 8025:localhost:8025 root@SERVER_IP`, then open http://localhost:8025. (It is intentionally not public.)
- **Send real e-mails:** add these lines to `.env.prod`, then run `dc up -d`:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your.address@gmail.com
SMTP_PASS=<a Gmail "app password">
SMTP_FROM=Resume Analyzer <your.address@gmail.com>
```

For Gmail you need 2-step verification on, and an **app password** (Google Account, Security, App passwords). Do not use your normal password. Other providers with a free tier (Brevo, Resend, and others) work the same way with their own SMTP settings. Gmail has a daily sending limit, which is fine for a demo.

## 8. Everyday operations

| Task | Command (in the project folder) |
|---|---|
| See what is running | `dc ps` |
| Read logs | `dc logs -f server` (also `nlp`, `caddy`, `client`) |
| Restart everything | `dc restart` |
| Deploy new code | `git pull && dc up -d --build` |
| Stop (data is kept) | `dc down` |
| Stop and delete all data | `dc down -v` (cannot be undone) |

Containers restart by themselves after a server reboot.

**Backup the database** (copy the file off the server afterwards, for example with `scp`):

```bash
dc exec -T mongodb mongodump --archive --db resume_analyzer | gzip > backup-$(date +%F).gz
```

Uploaded resume files live in the `uploads_data` Docker volume. Back it up too if the files matter.

**Updating the server software:** run `apt update && apt upgrade -y` once a month.

## 9. Security checklist before you share the link

- [ ] `.env.prod` exists only on the server and is not in Git (`git status` must not list it).
- [ ] Strong `ADMIN_PASSWORD`; the demo seed was **not** run.
- [ ] Firewall allows only 22, 80, 443 (`ufw status`). `docker ps` shows no `0.0.0.0:8025`, `27017` or `6379`.
- [ ] SSH uses a key, not a password.
- [ ] You told your guide or users that this is an academic prototype (see "Known limitations" in the README) and not for real candidate data.
- [ ] You know who pays for the server and when you will delete it after the viva.

## 10. Troubleshooting

| Problem | What to check |
|---|---|
| Browser says the site cannot be reached | DNS record wrong or not yet spread; cloud firewall blocks 80/443; `dc ps` shows `caddy` not running. |
| Certificate error or "not secure" | `DOMAIN` in `.env.prod` is misspelled, or the DNS record does not point to this server. See `dc logs caddy`. Let's Encrypt limits repeated failures, so fix DNS first, then wait a few minutes. |
| `dc up` stops with "set DOMAIN" or "set JWT_SECRET" | A value is missing in `.env.prod`. |
| `dc up` complains about `!reset` or `!override` | Docker Compose is older than v2.24. Re-run the Docker install script in section 3. |
| Build is killed or "no space left" | Too little memory or disk. Check the swap (`free -h`) and disk (`df -h`); a 4 GB server with swap is the minimum. `docker system prune -a` frees old images. |
| Login works but you are logged out immediately | `CLIENT_URL` does not match the address in the browser (`https://` and exact domain). Fix `.env.prod` and `dc up -d`. |
| Everyone gets "too many requests" | Traffic is not coming through Caddy straight to the server. Use the supplied Caddyfile (it sends `/api` directly to the server). |
| Resume upload fails with an NLP error | `dc logs nlp`. `NLP_SERVICE_KEY` must be the same for both services (it is shared from `.env.prod`). The first request after a restart can be slow while the model loads. |
| Contact-request e-mails do not arrive | You are using Mailpit (test inbox). Set real SMTP in section 7. `dc logs server` shows e-mail errors. |

## 11. No server? A free temporary demo link instead

To show the project to someone for a few hours without renting a server, run the stack on your own computer (README, "Production-style run") and use a tunnel such as **Cloudflare Tunnel** (`cloudflared tunnel --url http://localhost:8080`). It prints a temporary `https://...trycloudflare.com` address. Put that address in `CLIENT_URL` in `.env.prod` and restart the server container. The address changes every time, and the demo works only while your computer is on. We have not tested this route.

## 12. Taking it down

After the viva: `dc down -v`, delete the server at your provider, and remove the DNS record. Check that no billing continues.
