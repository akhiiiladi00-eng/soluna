# Soluna ☼

**A quieter place for the photographs you want to find again.** Soluna is an image-led, responsive photo-gallery concept with a sign-in/sign-up entry screen, keepsakes, a photo viewer, and local image previews.

## Live site

https://akhiiiladi00-eng.github.io/soluna/

## Demo safety

This is a **visual demo only**. The sign-in and sign-up forms do not authenticate accounts. Username and password values are used only to move through the local demo; the password is immediately cleared and neither value is sent to or saved in GitHub. Uploaded photos are previewed in browser memory only and are not uploaded or persisted. Do not enter a real password or private photo.

The repository is public. Do not add credentials, private images, or secrets to it. A production private gallery needs a separate authenticated backend and private storage; GitHub Pages is static hosting and this repository must not be used as a public photo database.

## Features

- Editorial, photo-first gallery layout with responsive navigation.
- Demo sign-in/sign-up transitions and session-only gallery greeting.
- Keepsake filters, photo lightbox with keyboard navigation, and local-only image previews.
- Reduced-motion support and lightweight transform/opacity transitions.
- No frontend framework or build step.

## Run locally

Open `index.html` in a browser or serve this directory with any static file server.

## Deploy

Every push to `main` deploys the static site to GitHub Pages through `.github/workflows/pages.yml`.
