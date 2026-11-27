# Avalon Online (self-hosted)

Hidden-role game for 5-10 players: round table, character portraits, secret votes, optional
Mordred / Oberon / Lady of the Lake, bots to fill empty seats, voice and video chat.
No dependencies. Needs Node.js 18+ (or Docker).

## 1. Put it on a server (recommended: HTTPS host)
Voice/video and the secret-role encryption only work on **HTTPS** (or localhost), so deploy
somewhere that gives you an https:// address. Pick one:

**Render (free, easiest)**
1. Put this folder in a GitHub repo.
2. Render dashboard -> New -> Blueprint -> pick the repo. `render.yaml` does the rest.
3. When it is live, open Environment and copy the generated `HOST_TOKEN`.
4. Host link: `https://YOUR-APP.onrender.com/?host=THE_TOKEN`. Player link: the same without `?host=`.
(Free plans sleep when idle and may lose saved game data on redeploy. That is fine for game nights.)

**Railway / Fly.io / any Docker host**
Deploy the folder (a `Dockerfile` is included). Set env var `HOST_TOKEN` to a long random
secret and expose port 3000. Optional: `PUBLIC_URL=https://your-domain` so the startup log
prints the right links, `DATA_DIR=/data` to keep saves on a mounted volume.

**Your own VPS (Ubuntu etc.)**
```
sudo apt install -y nodejs        # Node 18+
HOST_TOKEN=pick-a-long-secret PORT=3000 node server.js
```
For HTTPS put Caddy in front (automatic certificates). Caddyfile:
```
yourdomain.com {
  reverse_proxy localhost:3000
}
```
Keep it running with pm2 (`npm i -g pm2 && pm2 start server.js`) or a systemd service.

## 2. Play
1. You (host) open `https://your-site/?host=YOUR_TOKEN` once. The browser remembers it.
2. Send everyone else `https://your-site/`.
3. Everybody types a name and presses Join. Host presses Start (5-10 players).
   Tick "Fill empty seats with bots" to start with fewer people.
4. During a game the host can use "New game" at the bottom to return to the lobby.

## Run on your own computer
`node server.js` (or start.bat / start.sh). The terminal prints the host and player links.
`http://localhost:3000` works as is for a solo test with bots. For friends on other devices you
need HTTPS: a tunnel (`cloudflared tunnel --url http://localhost:3000` or `ngrok http 3000`)
or a self-signed cert: `openssl req -x509 -newkey rsa:2048 -nodes -keyout key.pem -out cert.pem -days 365 -subj "/CN=avalon"`
(the server uses key.pem and cert.pem automatically).

## Settings (environment variables)
- `HOST_TOKEN` secret that makes a browser the host (if unset, one is generated and saved in host-token.txt)
- `PORT` (default 3000), `PUBLIC_URL`, `DATA_DIR`

## Good to know
- Keep the host's tab open during a game: it deals roles and counts votes. Reload it and the game continues.
- Each browser is one player. A different browser or device is a different player and cannot read another's role.
- Anyone with the player link can join and write to the lobby. Share the link only with people you trust.
- The host's browser can technically see everyone's roles. For a fair game, host without playing, or
  have someone everyone trusts host.
- Voice/video are peer-to-peer using a public STUN server only. Strict networks may fail to connect
  (a TURN relay would be needed). Voice only is lighter for 8-10 players.
- Game saves live in data.json; delete it (server stopped) for a clean slate.
- Character art is original SVG drawn for this project, not official board game artwork.
