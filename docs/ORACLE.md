# Free portfolio hosting on Oracle Cloud (Always Free)

Use this together with `DEPLOY.md`. Oracle gives a free always-on Arm server, so the whole stack can run with no monthly bill.
Sections below replace sections 1-3 of `DEPLOY.md`. From section 4 (get the code) onward, follow `DEPLOY.md` unchanged.

> Status: the project images were tested on x86 only. On this Arm server Docker builds them natively for Arm, which should work (PyTorch, PyMuPDF and the other packages publish Arm wheels), but nobody has run it yet. If the NLP build fails, send the error text before trying anything else.

## 1. Know the limits first

- Always Free Arm allowance is **2 OCPU and 12 GB RAM in total** (reduced from 4 / 24 in June 2026). Create ONE instance using all of it.
- Never create more than the allowance. If you go over, Oracle disables all your Arm instances and deletes them after 30 days.
- Oracle can reclaim Always Free instances that stay almost idle for a week. A portfolio site is often idle. Upgrading the account to "Pay As You Go" removes this risk, and Oracle support has said PAYG accounts keep the Always Free resources at no charge. Stay inside the free limits and you pay nothing. Set a budget alert (Billing > Budgets) of 1 USD as a safety net.
- Signup needs a credit/debit card for verification. Capacity for Arm servers in your home region can run out. Retry later, or try another availability domain.

## 2. Create the account and the server

1. Sign up at oracle.com/cloud/free. Choose your home region carefully, it cannot be changed. Pick one close to your users (for India, Mumbai or Hyderabad).
2. Console > Compute > Instances > Create instance.
   - Image: **Ubuntu 24.04** (Arm / aarch64 build).
   - Shape: Ampere **VM.Standard.A1.Flex**, **2 OCPU, 12 GB**.
   - Boot volume: 100 GB is fine (free allowance is 200 GB total).
   - Networking: keep "assign a public IPv4 address".
   - SSH keys: let Oracle generate a pair and **download the private key**. Keep it safe, it is the only way in.
3. Note the public IP when the instance shows "Running".

## 3. Open ports 80 and 443 (two places)

Oracle blocks traffic twice. You must open both, or Caddy cannot get a certificate.

1. **Cloud firewall:** Networking > Virtual Cloud Networks > your VCN > Security Lists > Default > Add Ingress Rules. Add source `0.0.0.0/0`, TCP, destination port `80`, and another rule for `443`.
2. **Server firewall:** Oracle's Ubuntu image ships iptables rules that reject new ports. After connecting (step 4) run:

```bash
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo apt install -y iptables-persistent     # answer Yes to save current rules
sudo netfilter-persistent save
```

Do not enable `ufw` on this image; it clashes with those rules.

## 4. Point a domain at the server

Same as `DEPLOY.md` section 2: an A record to the public IP (a free DuckDNS sub-domain works), and wait until `nslookup` shows the IP.

## 5. Prepare the server

```bash
ssh -i path/to/private.key ubuntu@PUBLIC_IP

sudo apt update && sudo apt upgrade -y
sudo apt install -y git
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu      # then log out and back in
docker compose version              # must be v2.24 or newer
uname -m                            # prints aarch64 on this server
```

No swap file is needed with 12 GB.

## 6. Continue with DEPLOY.md section 4

Clone, create `.env.prod`, then run the compose command from `DEPLOY.md` (with the hosting overlay). The first build on 2 Arm cores is slow: expect 20-40 minutes, mostly the NLP image.

## 7. Portfolio-specific advice

- **Demo data:** `npm run seed` creates accounts with the password `Demo@12345`. On a public site, either skip it, or seed once and put the demo logins in your README on purpose, as a "try it" box. Do not reuse that password anywhere else. Reset the data now and then.
- **Admin account:** create it with `createAdmin` (DEPLOY.md) using a strong password that is not in the repo.
- **Cost of strangers uploading resumes:** the rate limits are already on (20 uploads per hour). Keep the PRIVACY note visible on the site, and tell visitors to upload only sample resumes. Do not store real people's data on a demo.
- **Backups:** the free tier has no automatic backup of your data. Run the `mongodump` command from DEPLOY.md once a week, or before anything risky.
- **Portfolio page:** link the live URL, the GitHub repo, and a 2 minute screen recording. If the server is down when someone clicks, the video still shows the project.
