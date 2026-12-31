# Kidnap 2026 — deployable web version

A React rewrite of the prototype, built to run as a normal website instead of a
Windows-only, same-Wi-Fi LAN tool.

## What changed from the original prototype

- **No more Windows dependency.** The old `Start-WiFi.cmd` + `server.mjs` HTTP-polling
  relay (same-Wi-Fi only) is replaced by a small, ordinary Node/Express/Socket.IO
  server (`server/index.js`) that works over the open internet and runs on any
  platform (Windows, Mac, Linux, or a cloud host).
- **One deployable service.** The server also serves the built React app, so the
  whole thing (participant view + operator console + relay) is a single
  deployable unit — no second machine, no shared Wi-Fi network required.
- **React instead of one giant HTML/JS file.** The app is now `client/` (Vite +
  React) with `Participant` and `Operator` pages, a `Landing` page to create or
  join a session, and the same consent flow, phone-action simulation, chat,
  safeword, and debrief as before — all preserved, nothing cut.
- **Split-screen "stream" layout kept and refined**: a ~60% "screen-stage" panel
  (the simulated phone) and the chat beneath it, Twitch/YouTube-Live style.
- **Visual style**: the real blasttheory.co.uk/kidnap/ page turned out to be a
  bare 1998 table-of-GIFs page with a 60-second meta-refresh — there's no modern
  CSS, color palette, or typography to extract from it. Rather than fake a style
  off nothing, the app leans into Blast Theory's broader visual identity for the
  piece — surveillance/CCTV framing, grain, scanlines, a single alarm-red accent
  on near-black, condensed uppercase type — layered onto the project's existing
  dark aesthetic. Swap `client/src/styles.css`'s CSS variables anytime you want
  a different palette.
- All "phone access" remains clearly simulated and disclosed as such — this is
  unchanged and must stay that way in any further edits.

## Project layout

```
server/   Express + Socket.IO relay, serves the built client in production
client/   Vite + React app (Landing, Participant, Operator)
```

## Run it locally

```bash
# Terminal 1 — relay server
cd server
npm install
npm start            # listens on :8787

# Terminal 2 — client dev server (hot reload, proxies /socket.io to :8787)
cd client
npm install
npm run dev           # open the printed localhost URL
```

Open the dev URL, click **Create session** (opens the operator console), then
open the printed session link in another tab/device to join as the participant.

## Deploy it as a real website

The simplest path is one Node service that serves everything:

```bash
cd client && npm install && npm run build   # produces client/dist
cd ../server && npm install
NODE_ENV=production PORT=8787 node index.js
```

That single `server/` process now serves the built React app **and** the
Socket.IO relay on one port — deploy it as-is to any standard Node host:

- **Render / Railway / Fly.io**: point the service at the repo root, build
  command `cd client && npm install && npm run build && cd ../server && npm install`,
  start command `node server/index.js`.
- **A plain VPS**: `pm2 start server/index.js` (or a systemd unit) behind
  Nginx/Caddy for TLS.
- **Split hosting** (frontend on Vercel/Netlify, backend on Render, say): build
  the client separately, and set `VITE_SOCKET_URL` style config in
  `client/src/socket.js` to point at the deployed server's URL instead of
  same-origin, then redeploy.

Once deployed, anyone with the link can create or join a session — it no
longer depends on being on the same Wi-Fi network or on a Windows machine
running a batch file.

**Note:** plain GitHub Pages can't run this by itself — it only serves static
files, and this app needs the Node/Socket.IO server to relay messages between
the participant and operator tabs. Push the code to GitHub, then connect the
repo to a Node host (Render, Railway, Fly.io) as below; that host builds and
runs it.

### Push to GitHub, then deploy on Render (free tier)

```bash
# from the kidnap2026-react folder
git init
git add .
git commit -m "Kidnap 2026 react app"
# create an empty repo on github.com first, then:
git remote add origin https://github.com/<your-username>/<repo-name>.git
git branch -M main
git push -u origin main
```

Then on [render.com](https://render.com):

1. Sign up / log in, click **New +** → **Web Service**.
2. Connect your GitHub account and pick this repo.
3. This repo includes a `render.yaml`, so Render should auto-detect the build
   and start commands. If it asks you to confirm them manually instead:
   - **Build command:** `cd client && npm install && npm run build && cd ../server && npm install`
   - **Start command:** `node server/index.js`
4. Pick the **Free** plan and click **Create Web Service**.
5. Wait for the build/deploy to finish — Render gives you a live URL like
   `https://kidnap2026.onrender.com`. That's the whole app: landing page,
   participant view, and operator console, all through that one link.

Free-tier note: Render's free web services spin down after ~15 minutes idle
and take 30–60s to wake up on the next visit — fine for a prototype/demo, just
don't expect it instantly live if nobody's hit it in a while.

## Safety constraints carried over (do not remove)

- Nothing here accesses a real device. Every "phone action" is a staged,
  labelled simulation the operator triggers and the participant has already
  consented to and can gate with hard/soft limits.
- The safeword always works immediately and ends the session.
- The debrief (what was "accessed", anti-scam guidance) is shown every time.
