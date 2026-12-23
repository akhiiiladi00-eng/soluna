# Soluna ☼

**A quieter place for the photographs you want to find again.** Soluna is an image-led photo gallery with username/password accounts, browser-side AES-GCM photo encryption, and encrypted photo files stored in username-named folders in this public repository.

## Live site and API

- Gallery: https://akhiiiladi00-eng.github.io/soluna/
- API: https://soluna-gallery-api.soluna-gallery-akhiiiladi00-eng.workers.dev

The Cloudflare Worker and GitHub Pages frontend are deployed. The API deployment workflow smoke-tests that the endpoint responds and denies anonymous photo access. Subsequent API changes can be deployed from **Actions → Deploy Soluna API**; frontend changes deploy from **Actions → Deploy Soluna to GitHub Pages**. Automatic push-triggered runs may require approval in repository Actions settings.

## Deployment configuration

The Worker reads these repository Actions secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CONTENTS_TOKEN`, and `SOLUNA_AUTH_PEPPER`. `CONTENTS_TOKEN` is a fine-grained GitHub token restricted to this repository with **Contents: Read and write**. The frontend API endpoint is set in `config.js`; `SOLUNA_API_URL` may optionally override it as an Actions variable.

See [`guide.txt`](guide.txt) for step-by-step credential creation and deployment instructions. Never commit or share secret values.

## Privacy and limits

The browser encrypts each photo with AES-GCM before upload. The Worker stores ciphertext in `<username>/<random-id>.<type>.soluna`. The repository is public, so usernames, file types, sizes, and commit history are visible; repository viewers only receive encrypted photo bytes. The password is sent to the Worker over HTTPS for account verification and is not persisted there. The Worker is trusted application code, not a zero-knowledge service: its operator could change the code to capture passwords. Never reuse this password. GitHub's public commit history retains old ciphertext even if a file is later removed. Photos are limited to 5 MB each, 100 per account, and 50 MB total per account because Git repositories are not general-purpose object storage.

Passwords are not recoverable. Losing a password means losing access to its encrypted photos. No email address is collected. Sign-in sessions last 12 hours and are held in memory on the device.

## Local development

Serve the repository over HTTPS, set `window.SOLUNA_API_URL` in `config.js` to the Worker URL, and use the same `APP_ORIGIN` configured in `wrangler.toml`. The Worker requires the `GITHUB_TOKEN` and `AUTH_PEPPER` runtime secrets, which the deploy workflow sets from repository Actions secrets.
