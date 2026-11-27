# Avalon Online (self-hosted, with room codes)

Hidden-role game for 5-10 players: round table, character portraits, secret votes, optional
Mordred / Oberon / Lady of the Lake, bots to fill empty seats, voice and video chat.
Many groups can play at once, each in its own room. No dependencies: Node.js 18+ (or Docker).

## How rooms work
1. Open the site. Press **Create a room**. You get a 4-letter room code (for example `KTRM`) and
   you become that room's **host**.
2. Friends open the same site and type the code under "enter a room code" (or use the invite link).
3. Everybody enters a name and presses Join. The host chooses options and presses Start.
4. The bar at the bottom of the screen shows the room code, **Copy invite link**, **Copy host link**
   (host only) and **Leave room**. Reopening the site offers "Rejoin" for your last room.
- Every room is separate: its own players, game, bots and chat.
- Host powers belong to the browser that created the room. To host from another device, press
  **Copy host link** and open that link there (keep it private; it contains the host key).
- Rooms are deleted after 24 hours with no activity.

## 1. Put it on a server (HTTPS required for secret roles and voice/video)
**Render (free, easiest)**: put this folder in a GitHub repo, then Render -> New -> Blueprint -> pick the repo.
`render.yaml` does the rest. Share the `https://YOUR-APP.onrender.com` address.
(Free plans sleep when idle and may lose saved rooms on redeploy; fine for game nights.)

**Railway / Fly.io / any Docker host**: deploy the folder (a `Dockerfile` is included), expose port 3000.
Optional env vars: `PUBLIC_URL=https://your-domain` (startup log shows the right link),
`DATA_DIR=/data` (keep saves on a mounted volume), `PORT`.

**Your own VPS**
```
PORT=3000 node server.js
```
Put Caddy in front for automatic HTTPS (Caddyfile):
```
yourdomain.com {
  reverse_proxy localhost:3000
}
```
Keep it running with pm2 (`npm i -g pm2 && pm2 start server.js`) or a systemd service.

## 2. Run on your own computer
`node server.js` (or start.bat / start.sh), then open http://localhost:3000. Create a room and
add bots to try it alone. Friends on other devices need HTTPS: use a tunnel
(`cloudflared tunnel --url http://localhost:3000` or `ngrok http 3000`) or a self-signed cert:
`openssl req -x509 -newkey rsa:2048 -nodes -keyout key.pem -out cert.pem -days 365 -subj "/CN=avalon"`
(the server uses key.pem and cert.pem automatically).

## Voice and video troubleshooting
Press **Join with video** or **Join voice only** in the "Table talk" panel. If nobody hears anybody:
1. **Use HTTPS.** Browsers block the microphone on plain http (except localhost). The panel tells
   you if that is the problem. Deploy on an https host or use a tunnel (see above).
2. **Allow the microphone** when the browser asks. If you clicked Block, reset it in the address bar's site settings.
3. **Tap anywhere on the page** once if you see tiles but hear nothing (some phones wait for a tap before playing sound).
4. **Different networks need a relay.** Players on different Wi-Fi or mobile networks often cannot
   connect directly. Each tile shows its status ("connecting", "failed"). If they stay on "connecting" or
   show "failed", add a TURN relay server. Several providers offer free tiers (search "free TURN server"),
   or run your own with coturn. Then set these environment variables on the server and restart:
   ```
   TURN_URL=turn:your-relay-host:3478,turns:your-relay-host:443
   TURN_USER=username
   TURN_PASS=password
   ```
   (or one `ICE_SERVERS` JSON array for full control). Players get them automatically.
5. Calls connect every player to every other player, so 8-10 people on video is heavy. Use voice only.

## Good to know
- Keep the host's tab open during a game: it deals roles and counts votes. Reloading it is fine.
- Each browser is one player. A different browser or device is a different player and cannot read
  another's role.
- Anyone with a room code can join that room, so share codes only with people you trust.
  Codes are 4 letters; the server holds at most 300 rooms.
- The host's browser can technically see everyone's roles. For a fair game, host without playing, or
  have someone everyone trusts host.
- During a game the host has "New game" at the bottom to return to the lobby.
- Voice/video are peer-to-peer (public STUN server by default; add a TURN relay for hard networks, see above).
- Saves live in data.json; delete it (server stopped) for a clean slate.
- Character art is original SVG drawn for this project, not official board game artwork.
