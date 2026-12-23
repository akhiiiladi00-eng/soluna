<p align="center">
  <img src="assets/readme/soluna-hero.svg" width="100%" alt="Soluna — a quiet home for the photographs you want to find again, shown as a warm editorial gallery of landscapes." />
</p>

<p align="center">
  <a href="https://akhiiiladi00-eng.github.io/soluna/"><strong>Open your gallery ↗</strong></a>
  &nbsp; · &nbsp;
  <a href="guide.txt">Deployment guide</a>
  &nbsp; · &nbsp;
  <a href="https://github.com/akhiiiladi00-eng/soluna">Source on GitHub</a>
</p>

<p align="center">
  <img alt="GitHub stars" src="https://img.shields.io/github/stars/akhiiiladi00-eng/soluna?style=flat&color=ad745d" />
  <img alt="Static site" src="https://img.shields.io/badge/site-GitHub%20Pages-292821?style=flat" />
  <img alt="Encrypted gallery" src="https://img.shields.io/badge/photos-encrypted%20before%20upload-cb8060?style=flat" />
</p>

# Your memories deserve a quieter place.

Soluna is a small, thoughtful photo gallery for the moments you want to keep close. Sign in with a username and password, add a photograph, and find it again later—from this browser or another device.

**No feed. No email address. No subscription in Soluna. Just a little room for the things that matter.**

> **[Make a little space for your memories →](https://akhiiiladi00-eng.github.io/soluna/)**

## A gallery that feels like yours

- **Your own corner.** Create an account with a username—no email required—and a strong, unique password.
- **Private-looking pictures, public repository.** Photos are encrypted in your browser with AES-GCM before upload. The public repo stores ciphertext in a folder named for your account, not viewable image files.
- **Pick up where you left off.** Sign in on another device with the same username and password to unlock your collection. On this browser, Soluna remembers your session for 30 days; sign out to remove it.
- **Made for looking back.** Browse an image-led gallery and open photographs in a full-screen viewer.
- **Free to use in this build.** Soluna has no subscription or paid tier. Its GitHub and Cloudflare hosting still depends on those providers’ current plans and usage limits.

## How your photographs travel

```text
Your photo
   ↓  encrypted in this browser (AES-GCM)
Encrypted file in the public GitHub repository
   ↓  downloaded after you sign in
Decrypted in your browser with your password-derived key
```

The gallery derives an AES-256 key from your password and a per-account salt. That key is non-extractable in the browser's Web Crypto API. To keep this device signed in, the browser stores the non-extractable key in IndexedDB and a signed session token in local storage. Sessions last 30 days; **Sign out** removes the saved session and key. On a new device, sign in with your password to derive the key again.

## Start keeping moments

1. Visit **[Soluna](https://akhiiiladi00-eng.github.io/soluna/)**.
2. Choose **Create an account** and pick a username (3–24 lowercase letters, numbers, `_` or `-`).
3. Set a strong, unique password of at least 12 characters. You’ll need it to unlock your photos on other devices; Soluna cannot reset it.
4. Add a photo. It is encrypted before it is sent to the gallery API.
5. Come back in this browser, or sign in elsewhere with the same account.

For developers or anyone deploying a fork, see [`guide.txt`](guide.txt).

## A clear note on privacy

Soluna encrypts the **photo bytes** in the browser before storage. People browsing the public repository can see usernames, filenames, MIME types, file sizes, account metadata, and commit history; the photo files themselves are ciphertext. Removing a photo later does not erase older ciphertext from Git history.

This is **not a zero-knowledge service**. The Worker receives your password over HTTPS to verify your sign-in, and the site operator controls the JavaScript served to your browser. Anyone with access to your unlocked browser profile can use its saved session, so sign out on shared devices. A malicious or compromised operator could change that code. Because the repository is public, someone can also attempt offline guesses against encrypted photos—use a long, unique password. Never use a password you rely on elsewhere, and do not store highly sensitive images here.

## The practical limits

Git is a source-control system, not an unlimited photo-storage service. Current per-account limits are **100 photos**, **5 MB per photo**, and **50 MB total**. Each upload creates a public commit containing encrypted bytes, and those bytes remain in repository history. Soluna is best for a small, meaningful collection—not a replacement for a private cloud photo backup.

## Built with

- Static HTML, CSS, and JavaScript on GitHub Pages
- Cloudflare Workers for account and gallery API requests
- GitHub Contents API for storing encrypted photo files
- Web Crypto API for PBKDF2 key derivation and AES-GCM encryption

---

<p align="center"><em>Keep the moments that keep you.</em> ☼</p>
