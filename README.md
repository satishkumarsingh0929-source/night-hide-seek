# Night Stumble — Real Online Multiplayer Setup

A mobile-first 3D Stumble Guys–style Hide & Seek game with two environments (**Night Mansion 50×50** and **Darkwood Forest 60×60**), real-optics two-zone Police flashlight, 10s/60s blackout & day/night cycles, customizable characters & item shop, and **real-time WebSocket multiplayer + live WebRTC role-isolated voice chat**.

---

## Option 1: Play Live on Wi-Fi with Friends Right Now (Phones + PCs)

1. Open a terminal in `night-hide-seek`:
   ```bash
   npm install
   npm start
   ```
2. Find your PC's local Wi-Fi IP (`ipconfig` on Windows, e.g. `192.168.1.12`).
3. On your PC and all friends' phones (connected to the same Wi-Fi), open:
   ```
   http://192.168.1.12:3000
   ```
4. The top-right badge will turn **`🟢 ONLINE`**. Tap **JOIN / PARTY → Create Room** to get a code & password, or tap **PLAY** for public matchmaking!

---

## Option 2: Deploy Full Real-Time Multiplayer Online (Free on Render / Railway)

Because Vercel only hosts static files & serverless functions (not long-lived WebSocket rooms), deploy this folder as a **Node Web Service** on **Render** (uses the included `render.yaml`) or **Railway**:

1. Push the `night-hide-seek` folder to a GitHub repo.
2. On [Render](https://render.com) → **New → Web Service** (or **Blueprint** using `render.yaml`):
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
3. Open your live `https://your-app.onrender.com` URL on any phone (iOS or Android) anywhere in the world! HTTPS is automatic, unlocking **live WebRTC Voice (`🎤` / `🔊`)**, **Fullscreen Landscape**, and **real rooms**.

---

## Option 3: Frontend on Vercel + Multiplayer Server on Render

1. Deploy the static files on **Vercel** (uses `vercel.json`).
2. Deploy `server.js` on **Render** (e.g. `https://night-stumble-server.onrender.com`).
3. Either:
   - Open Settings (`⚙️`) → **Online Multiplayer Server** → paste `wss://night-stumble-server.onrender.com` → tap **Connect**, **OR**
   - Share the Vercel URL with a query param: `https://your-site.vercel.app/?server=wss://night-stumble-server.onrender.com`
