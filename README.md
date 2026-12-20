<p align="center">
  <img src="./public/lgweb-logo.svg" alt="LG Earth logo" width="76" height="76" />
</p>

<h1 align="center">LG Earth</h1>

<p align="center">
  <strong>Open-source, browser-native Liquid Galaxy 3D panoramic rig replacement &amp; starter template.</strong><br/>
  Zero API keys · Scalable N-screen Chrome sync (3, 5, 7, 27+) · Earth, Moon &amp; Mars · Free 360° Street View · Drop-in <code>lg-server</code> REST API
</p>

---

## What is LG Earth?

**LG Earth** replaces a physical Linux/Google Earth Liquid Galaxy hardware cluster with pure web standards (**MapLibre GL JS v5**, **deck.gl**, **WebGL**, **BroadcastChannel**, and **WebSockets**).

Instead of SSHing out to a physical rig, **LG Earth _is_ the Liquid Galaxy rig**: point any web or Flutter controller, GSoC project, AI agent, or `curl` script at `/api/lg-connection/*` and every linked browser tab or display synchronizes in real time.

---

## Running Locally

### Requirements
- **Node.js 18+** and **npm**
- *(Optional)* **[ngrok](https://ngrok.com/)** if you want a public `https://` URL for remote screens, phones, or Flutter controllers

### 1. Clone & Install
```bash
git clone https://github.com/yashrajbharti/lg-earth.git
cd lg-earth
npm install
```

### 2. Choose How You Want to Run It

#### Option A — Quick Dev Mode (Frontend + API Server on `:5173`)
Vite mounts both the 3D web frontend **and** the drop-in `/api/lg-connection/*` REST + `/lgws` WebSocket rig server automatically:
```bash
npm run dev
```
Open in Chrome:
- **Master Screen (`CENTER · 0`):** `http://127.0.0.1:5173/`
- **N-Screen Rig Simulator (3, 5, 7, 27+ screens):** `http://127.0.0.1:5173/rig.html`
- **Direct 7-Screen Curved Rig:** `http://127.0.0.1:5173/rig.html?screens=7&mode=curved`

#### Option B — Production Frontend + Standalone Rig Server on `:3000` *(Recommended for Multi-PC & ngrok)*
Builds the optimized frontend into `dist/` and serves the **frontend + REST API + WebSocket relay** together from one Node process bound to `0.0.0.0:3000`:
```bash
npm run build
npm run server
```
Open in Chrome:
- **Master Screen:** `http://localhost:3000/`
- **Rig Simulator:** `http://localhost:3000/rig.html`
- **REST API base:** `http://localhost:3000/api/lg-connection/*`
- **WebSocket relay:** `ws://localhost:3000/lgws`

*(Set `PORT=8080 npm run server` if you want a different port.)*

#### Option C — Run Server & Frontend Dev Separately (2 Terminals)
Useful if you're editing frontend code with hot reload while keeping a persistent rig server on `:3000`:
```bash
# Terminal 1 — Standalone Rig API + WebSocket server (:3000)
npm run server

# Terminal 2 — Vite frontend dev server (:5173)
npm run dev
```
Then open the frontend connected to the `:3000` server via query param (or enter `ws://127.0.0.1:3000/lgws` in the **Rig → Bridge WS** box):
```text
http://127.0.0.1:5173/?ws=ws://127.0.0.1:3000/lgws
```

---

## Sharing via HTTPS with `ngrok`

Using **ngrok** gives you an instant public **`https://`** URL that serves the frontend, the `/api/lg-connection/*` REST API, and automatic **`wss://`** WebSocket sync across remote laptops, tablets, phones, and Flutter apps.

### 1. Start LG Earth Locally
```bash
npm run build
npm run server
```
*(Or use `npm run dev` on port `5173` — ngrok hostnames are pre-allowed in `vite.config.js`.)*

### 2. Open an HTTPS Tunnel with `ngrok`
In a second terminal:
```bash
# If running `npm run server` (port 3000 — recommended):
ngrok http 3000

# Or if running `npm run dev` (port 5173):
ngrok http 5173
```
Copy the forwarding URL printed by ngrok, e.g. `https://abcd-1234.ngrok-free.app`.

### 3. Connect Screens & Controllers
- **Pair via LG Controller QR (Fastest):** Open the **Rig API** dialog in LG Earth — it automatically detects a running local `ngrok` HTTPS tunnel (`127.0.0.1:4040/api/tunnels`) and renders a compact, click-to-enlarge **LG Controller QR** (`ECC Q`) for instant pairing with phones, tablets, or companion controller apps.
- **Single screen / Controller:** `https://abcd-1234.ngrok-free.app/`
- **3-Screen Rig Simulator:** `https://abcd-1234.ngrok-free.app/rig.html?screens=3`
- **Multi-device panoramic rig** *(open one URL per device/monitor — auto-syncs over `wss://`)*:
  - Left display: `https://abcd-1234.ngrok-free.app/?screen=-1&mode=curved&channel=demo`
  - Center display: `https://abcd-1234.ngrok-free.app/?screen=0&mode=curved&channel=demo`
  - Right display: `https://abcd-1234.ngrok-free.app/?screen=+1&mode=curved&channel=demo`
- **Push API commands from `curl` or a Flutter controller:**
  ```bash
  curl -X POST https://abcd-1234.ngrok-free.app/api/lg-connection/flyto \
    -H "Content-Type: application/json" \
    -H "ngrok-skip-browser-warning: true" \
    -d '{"latitude":18.4637,"longitude":73.8683,"elevation":3500,"tilt":60,"bearing":22}'
  ```
  > **Tip for Flutter / automated HTTP clients:** Include the `ngrok-skip-browser-warning: true` header on free ngrok tunnels so API calls bypass ngrok's first-visit browser warning page.

#### Compact QR Shorthand Format (For Custom Controllers)
To keep QR codes compact and fast to scan, the **LG Controller QR** encodes HTTPS tunnel URLs using a short prefix with `|<channel>` appended so controllers always populate the active sync channel:
- `ng:<sub>` → `https://<sub>.ngrok-free.app`
- `nd:<sub>` → `https://<sub>.ngrok-free.dev`
- `na:<sub>` → `https://<sub>.ngrok.app`
- `ni:<sub>` → `https://<sub>.ngrok.io`
- `cf:<sub>` → `https://<sub>.trycloudflare.com`
- `h:<host>` → `https://<host>`

---

## Multi-PC Local Lab / LAN Setup (No Internet Needed)

To span a physical multi-monitor lab (e.g., 3, 5, or 7 PCs on the same Wi-Fi/Ethernet):
1. On the host machine, run:
   ```bash
   npm run build
   npm run server
   ```
2. Find the host's local IP (e.g. `192.168.1.50`).
3. Open Chrome in fullscreen (`F11`) on each display pointing at the host IP:
   - Left screen: `http://192.168.1.50:3000/?screen=-1&mode=curved`
   - Center screen: `http://192.168.1.50:3000/?screen=0&mode=curved`
   - Right screen: `http://192.168.1.50:3000/?screen=+1&mode=curved`
4. Every screen automatically joins `/lgws` on `192.168.1.50:3000` and syncs at 60 FPS.

---

## Key Features

### Panoramic Multi-Screen Rig (`3, 5, 7, 27+` Screens)
- **Dynamic N-Screen Scaling**: Open as many browser tabs as you want (`+ Screen` button or `?screen=-3..+3`) or launch the built-in **N-Screen Rig Simulator** (`/rig.html?screens=7`).
- **Two True Panoramic Modes**:
  - **Flat Wall**: Pixel-accurate shared-frustum virtual canvas with physical bezel-gap compensation (auto-switches to O(1)-GPU tiled projection for ultra-wide `10–27+` screen walls).
  - **Curved LG Cockpit**: Single continuous planet frustum at orbital zoom (`z < 5.5` or low tilt), seamlessly transitioning into true eye-centered cockpit yaw (`Δψ = 2·atan(tan(hFOV / 2) / sin(pitch))`) at tilted city/terrain views so adjacent screens stitch edge-to-edge cleanly.
- **60 FPS Master-Driven Lockstep**: Drag, keyboard flight, zoom, fly-to presets, KML orbits, and incoming API commands stay frame-locked across every screen via `BroadcastChannel` (same machine) or `/lgws` WebSocket relay (multi-PC / ngrok).

### Earth, Moon & Mars Celestial Explorer (Zero API Keys)
- **Earth (16 Curated Styles)** with seamless high-zoom crossfade fallbacks & safe `maxzoom` caps:
  - `Blue Marble` *(default)*, `Google Earth`, `Deep Ocean`, `Emerald Earth`, `NatGeo Physical`, `Emerald Abyss`, `Nordic Fjord`, `Pure Satellite`, `Earth at Night`, `Topo Relief`, `CAD Blueprint`, `Daylight Map`, `Obsidian OSINT`, `Cartoon World`, `Vintage Atlas`, `Neon Cybergrid`.
- **3D Moon (NASA JPL Moon Trek)** via custom `nasa-trek://` Equirectangular → Web Mercator reprojection:
  - `Lunar Surface` (LRO WAC Mosaic) & `Lunar Elevation` (LOLA Color-Shaded Relief), clickable Apollo & Chandrayaan-3 mission sites, major craters/basins, and toggleable 30° **Selenographic Grid**.
- **3D Mars (NASA JPL Mars Trek)**:
  - `Mars True Color` (Viking MDIM2.1) & `Mars Elevation` (MOLA Color-Shaded Relief), clickable rover/lander sites (Perseverance, Curiosity, InSight), volcanoes/canyons (Olympus Mons, Valles Marineris), and toggleable 30° **Areographic Grid**.
- **3D Starfield & Milky Way Skybox**: Dynamically tracks camera orientation and multi-screen yaw across all panes.

### Free, Tokenless 360° Street View (Draggable Pegman)
- Google Earth–style **Pegman button** appears automatically in the bottom-right navigation cluster when zoomed close on Earth (`z ≥ 10.5`).
- **Click** Pegman to toggle glowing blue **Panoramax** street coverage roads & photo nodes (`api.panoramax.xyz`), or **drag and drop** Pegman onto any blue road (with live emerald-green snap feedback) to enter **360° WebGL Street View** (Panoramax primary + KartaView public fallback).
- Splits 360° panoramic yaw seamlessly across multi-screen rigs, with sequence walking (`Forward` / `Back` or `↑` / `↓`), scroll zoom, clean non-draggable handling for static flat photos, and instant `Cancel` / `Esc` exit.

### Instant Offline Search, KML/KMZ 360° Orbit & Auto Rightmost Balloon
- **Zero-API Offline Gazetteer** (`src/data/gazetteer.json`): 0ms fuzzy/alias autocomplete across **264 curated Earth, Moon & Mars places** (including Liquid Galaxy LAB — VIT Pune), decimal & cardinal (`27.988N 86.925E`) coordinate jumps, loaded KML placemarks, and automatic cross-planet switching.
- **KML / KMZ / GeoJSON + 60 FPS 360° Orbit**: Drag-and-drop files anywhere on the globe, run synced **360° Orbits** around any loaded KML or individual placemark with `0.5× / 1× / 2×` speed controls, and try built-in Earth, Moon & Mars sample tours (including **LG Hubs KML** featuring Lleida HQ & **VIT Pune**).
- **Automatic Rightmost-Screen Feature Balloon**: Clicking any KML placemark, planetary landmark, or telemetry event automatically displays its Feature Card Balloon on the **rightmost connected rig screen** (`+1`, `+2`, `+3`, or `0` when solo) with `360° Orbit` and `Fly Here`.
- **Optional GPU Live Earth Feeds** *(all OFF by default for a clean launch)*:
  - CelesTrak SGP4 Satellites (including ISS Live Track), Global ADS-B Flights, Submarine Fiber Cables, USGS 24h Earthquakes, UTC Day/Night Solar Terminator, and 3D Extruded City Buildings.

### Material 3 Expressive Dark UI & Installable PWA
- Translucent `#0e1012` chrome locked consistently across all map styles, `:active`-only `corner-small` shape morphing, M3 split-gap sliders, WAI-ARIA down-arrow keyboard menus & search combobox, overflow-aware single-line status bar marquee, and responsive mobile bottom drawer with an interactive **drag handle** (Expanded / Half / Peek / Swipe-to-dismiss).
- **Installable PWA**: Ships with `manifest.webmanifest`, service worker (`sw.js`), and full icon set (including maskable & Apple touch icons).
- **LG Controller QR Pairing**: Built-in zero-dependency styled SVG QR generator (`ECC Q`) with click-to-enlarge modal and automatic `https://` `ngrok` tunnel detection.

---

## Drop-In `lg-server` Incoming Rig API

Both `npm run dev` (port `5173`) and `npm run server` (port `3000`) expose compatible `LiquidGalaxyLAB/lg-server` endpoints that immediately drive all connected screens:

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/ping` | Health check (`pong@@`) & connected screen count |
| `GET` | `/api/lg-connection/check-connection` | Connection check |
| `GET` | `/api/lgweb/status` | Rig status, connected clients, LAN IPs, active channels, detected `ngrokUrl`, and recent commands |
| `GET` | `/api/lgweb/logs` | Recent incoming rig command log |
| `POST` | `/api/lg-connection/flyto` | Synchronized 3D fly-to (`latitude`, `longitude`, `elevation`, `tilt`, `bearing`) |
| `POST` | `/api/lg-connection/planet` | Switch celestial body (`earth`, `moon`, or `mars`) across all screens *(alias: `set-planet`)* |
| `POST` | `/api/lg-connection/send-kml` | Push KML XML (JSON or `multipart/form-data`) across all screens |
| `POST` | `/api/lg-connection/show-logo` | Render ScreenOverlay logo on the leftmost screen (`-1`) |
| `POST` | `/api/lg-connection/show-balloon` | Render HTML KML balloon on the rightmost screen (`+1`) |
| `POST` | `/api/lg-connection/build-orbit` | Position camera at a target for 360° orbit |
| `POST` | `/api/lg-connection/start-orbit` | Start continuous 360° orbital spin across all screens |
| `POST` | `/api/lg-connection/stop-orbit` | Stop active rig orbit |
| `POST` | `/api/lg-connection/clean-visualization` | Clear KML overlays across all screens |
| `POST` | `/api/lg-connection/clean-logos` | Clear leftmost screen logo |
| `POST` | `/api/lg-connection/clean-balloon` | Clear rightmost screen balloon |
| `POST` | `/api/lg-connection/relaunch-lg` | Reset rig overlays and return to full-planet view |
| `POST` | `/api/lg-connection/exec` | Parse & execute legacy Liquid Galaxy shell commands (e.g. `echo "flytoview=..." > /tmp/query.txt`) |

### Example `curl` Requests

```bash
# Fly all connected panoramic screens to Tokyo Imperial Palace
curl -X POST http://localhost:3000/api/lg-connection/flyto \
  -H "Content-Type: application/json" \
  -d '{"latitude":35.6852,"longitude":139.7528,"elevation":4500,"tilt":64,"bearing":32}'

# Switch all connected screens to Mars
curl -X POST http://localhost:3000/api/lg-connection/planet \
  -H "Content-Type: application/json" \
  -d '{"planet":"mars"}'

# Display an HTML balloon on the rightmost screen (+1)
curl -X POST http://localhost:3000/api/lg-connection/show-balloon \
  -H "Content-Type: application/json" \
  -d '{"title":"Tokyo Bay","html":"<b>Mode:</b> LG Earth Rig<br/><b>Screens:</b> Synced"}'

# Execute a legacy LG SSH/shell LookAt command
curl -X POST http://localhost:3000/api/lg-connection/exec \
  -H "Content-Type: application/json" \
  -d '{"command":"echo \"flytoview=<LookAt><longitude>0.62</longitude><latitude>41.6176</latitude><range>18000</range><tilt>58</tilt><heading>15</heading></LookAt>\" > /tmp/query.txt"}'
```

---

## URL Parameters

| Parameter | Values | Purpose |
| :--- | :--- | :--- |
| `screen` | `0`, `-1`, `+1`, `-3`… | Assign this tab's screen slot (`0` = Center Master) |
| `mode` | `single` \| `wall` \| `curved` | Initial panoramic geometry mode |
| `planet` | `earth` \| `moon` \| `mars` | Initial celestial body |
| `theme` | `blue-marble`, `google-earth`, `moon-lro`, `mars-viking`, … | Initial map style ID |
| `screens` | `2`–`27` *(on `rig.html`)* | Number of simulated panes |
| `hud` | `0` \| `hidden` | Hide chrome for dedicated slave displays |
| `channel` | string | Sync room ID for grouping tabs / multi-PC rigs |
| `ws` | `ws://host:3000/lgws` \| `off` | Multi-PC WebSocket relay URL |

---

## Keyboard Controls

- **`Arrows` / `W` `A` `S` `D`** — Smooth 60 FPS bearing-aware pan (supports diagonals)
- **`Shift + ← / →`** or **`Q` / `E`** — Smooth camera heading rotation
- **`Shift + ↑ / ↓`** or **`PageUp` / `PageDown`** — Smooth 2D ↔ 3D pitch tilt (`0°–80°`)
- **`+` / `=`** and **`-`** — Smooth zoom in / out
- **`N`** — Reset compass North (`0°`) · **`T`** — Toggle `2D` ↔ `3D` tilt
- **`R`** — Reset view (`Whole Earth` / `Full Moon` / `Whole Mars`)
- **`K`** — Open Projects & KML tab · **`H`** — Hide / show HUD · **`Esc`** — Close open Feature Card / Street View
- **Inside Street View:** **`↑`/`W`** step forward · **`↓`/`S`** step back · **`←`/`→`** look around · **`Esc`** exit

---

## Project Structure

```text
├── index.html                      # Main LG Earth 3D app & M3 Expressive HUD
├── rig.html                        # Scalable N-Screen Panoramic Rig Simulator (2..27)
├── public/                         # SVG logo, PWA manifest, service worker & icon set
├── server/
│   ├── lgweb-server.mjs            # Standalone production HTTP + WS rig server (:3000)
│   ├── lgwebHandler.mjs            # Drop-in lg-server REST API, ngrok detection & WS controller
│   └── lgCommandParser.mjs         # Legacy LG shell/KML LookAt command parser
└── src/
    ├── main.js                     # MapLibre GL v5 + deck.gl + multi-screen orchestration
    ├── rig.js                      # Rig Simulator controller & N-pane lifecycle
    ├── camera/
    │   ├── PanoramicCamera.js      # Flat Wall, Tiled Wall & Curved LG cockpit math
    │   └── KeyboardNavigator.js    # Smooth 60 FPS continuous keyboard flight controller
    ├── data/
    │   ├── gazetteer.json          # Open-source CC0 Earth/Moon/Mars places (264 entries)
    │   └── searchIndex.js          # 0ms fuzzy/alias/coordinate & cross-planet search
    ├── layers/
    │   └── deckLayers.js           # deck.gl GPU overlay layer builders
    ├── map/
    │   ├── mapStyle.js             # 16 Earth + 2 Moon + 2 Mars themes & crossfade fallbacks
    │   ├── planetaryProtocol.js    # NASA JPL Trek Equirectangular -> Web Mercator reprojector
    │   ├── planetaryData.js        # Moon/Mars presets, landmarks & 30° graticule generator
    │   ├── solarTerminator.js      # Real-time UTC day/night terminator geometry
    │   └── starfieldSkybox.js      # 3D rotating celestial starfield canvas
    ├── streetview/
    │   ├── streetViewApi.js        # Tokenless Panoramax STAC + KartaView fallback client
    │   └── StreetViewViewer.js     # WebGL2/WebGL1 360° panorama renderer with N-screen yaw sync
    ├── feeds/                      # CelesTrak SGP4 satellites, ADS-B flights, cables, USGS quakes
    ├── kml/                        # KML/KMZ/GeoJSON parser & planet-specific sample tours
    ├── lg/lgReceiver.js            # Browser-side LG command executor + auto rightmost balloon & logo
    ├── sync/                       # BroadcastChannel + WebSocket SyncEngine
    ├── ui/                         # HUD, Rig API Console (`apiDialog.js`), QR generator (`qrCode.js`), Inspector & Marquee
    └── styles/                     # M3 Expressive dark CSS (`main.css`, `rig.css`)
```

---

## Open-Source Data & Attribution

- **3D Engine**: [MapLibre GL JS](https://maplibre.org/) & [deck.gl](https://deck.gl/)
- **Planetary Imagery**: [NASA JPL Moon Trek & Mars Trek](https://trek.nasa.gov/) (LRO WAC, LOLA, Viking MDIM2.1, MOLA)
- **Earth Imagery & Vectors**: Esri World Imagery / Ocean / NatGeo / Topo / Street, OpenFreeMap, NASA GIBS Black Marble
- **Street-Level Imagery**: [Panoramax](https://panoramax.fr/) (MIT / federated open street commons) & [KartaView](https://kartaview.org/)
- **Live Telemetry**: USGS Earthquakes, CelesTrak GP/TLE (SGP4 via `satellite.js`), OpenSky ADS-B, TeleGeography Submarine Cables

---

## License

Open source under the **MIT License**. Built for the Liquid Galaxy community.
