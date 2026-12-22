# AR Studio

Image-tracked web AR as a service. Upload a target image and an animated GLB model, place the model on the image in a live 3D preview, then share a link or QR code. Viewers open it in any phone browser, no app.

**Live:** https://aayushchouhan-ar-studio.vercel.app

## Features

- **Accounts and plans.** Email sign-up, JWT auth. The free plan allows 3 experiences with per-file size caps; the admin account is unlimited.
- **Editor.** Drag-and-drop target image and GLB, live 3D preview, scale/rotation/position, animation picker, publish toggle, "use demo files" button.
- **Tracking compiled in the browser.** The `.mind` feature file is built client-side, so the server never runs heavy image processing.
- **Direct uploads.** Files go from the browser straight to ImageKit with short-lived signed auth. The API only checks the file IDs (owner folder, plan size) and stores URLs. Without a public key it falls back to uploading through the API (4.4 MB per file).
- **Share page.** Viewer link, QR code (PNG download), target image download, 14-day views/scans/time-tracked chart.
- **Viewer** (`/#/x/<slug>`). Loads only that experience's precompiled `.mind`, one target to match. Pose smoothing, fade in/out with a short hold on tracking loss, models normalised to the target width, readable camera errors with retry, camera released in background tabs.
- **Scan page** (`/#/scan/<userId>`). All of a user's published experiences in one camera view, from a combined `.mind` pack the server rebuilds when publishing changes.

## Stack

React 19, Vite, Tailwind, three.js, MindAR · Express, MongoDB (Mongoose), zod · ImageKit storage · deployed as a static site plus one Vercel function.

```
client/   React app (editor, dashboard, viewer)
server/   Express API (auth, experiences, uploads, analytics)
shared/   types and plan limits used by both
scripts/  build-vercel.mjs bundles the API into a Vercel function
```

## Run locally

```bash
npm install
cp .env.example .env   # fill in MongoDB, ImageKit and admin values
npm run dev            # API on :4000, client on :5173 (proxies /api)
```

## Environment

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string (database `ar-studio`) |
| `JWT_SECRET` | Signs login tokens |
| `IMAGEKIT_PRIVATE_KEY` | Server-side ImageKit access (verify, delete, pack upload) |
| `IMAGEKIT_PUBLIC_KEY` | Optional: enables direct browser uploads |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Seeded admin account (unlimited plan) |

## Tests

```bash
npx tsx --test client/src/ar/smoothing.test.ts
cd server && npx tsx --test src/selfcheck.test.ts
```

## Deploy

```bash
npm run build:vercel
cd deploy/ar-studio && npx vercel deploy --prod
```
