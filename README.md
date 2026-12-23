# Soluna ☼

**A quieter place for the photographs you want to find again.** Soluna is an image-led photo gallery with username/password accounts, browser-side AES-GCM photo encryption, and encrypted photo files stored in username-named folders in this public repository.

## Live site

https://akhiiiladi00-eng.github.io/soluna/

## Production setup required

GitHub Pages is static hosting; the API runs as a Cloudflare Worker. Before accounts can work, configure these repository settings under **Settings → Secrets and variables → Actions**:

**Secrets**

- `CLOUDFLARE_API_TOKEN` — Cloudflare API token with permission to deploy Workers.
- `CLOUDFLARE_ACCOUNT_ID` — Cloudflare account ID.
- `GITHUB_CONTENTS_TOKEN` — fine-grained GitHub token restricted to `akhiiiladi00-eng/soluna`, with **Contents: Read and write**.
- `SOLUNA_AUTH_PEPPER` — a private random secret of at least 32 bytes. Generate it with `openssl rand -base64 48`; never commit it or share it.

**Actions variable**

- `SOLUNA_API_URL` — the deployed Worker URL, typically `https://soluna-gallery-api.<your-cloudflare-subdomain>.workers.dev`.

After adding the Cloudflare secrets, run **Actions → Deploy Soluna API → Run workflow**. Copy the `workers.dev` URL from that successful deployment into `SOLUNA_API_URL`, then run **Deploy Soluna to GitHub Pages**. Subsequent pushes deploy the API and frontend automatically.

## Privacy and limits

The browser encrypts each photo with AES-GCM before upload. The Worker stores ciphertext in `<username>/<random-id>.<type>.soluna`. The repository is public, so usernames, file types, sizes, and commit history are visible; repository viewers only receive encrypted photo bytes. The password is sent to the Worker over HTTPS for account verification and is not persisted there. The Worker is trusted application code, not a zero-knowledge service: its operator could change the code to capture passwords. Never reuse this password. GitHub's public commit history retains encrypted uploads even if a file is later removed. Photos are limited to 5 MB each, 100 per account, and 50 MB total per account because Git repositories are not general-purpose object storage.

Passwords are not recoverable. Losing a password means losing access to its encrypted photos. No email address is collected. Sign-in sessions last 12 hours and are held in memory on the device.

## Local development

Serve the repository over HTTPS, set `window.SOLUNA_API_URL` in `config.js` to the deployed Worker URL, and use the same `APP_ORIGIN` configured in `wrangler.toml`. The Worker requires the `GITHUB_TOKEN` and `AUTH_PEPPER` secrets.
