<p align="center">
  <img src="./public/lgweb-logo.svg" alt="LG Web logo" width="76" height="76" />
</p>

<h1 align="center">LG Web</h1>

<p align="center">
  <strong>Open-source, browser-native Liquid Galaxy 3D panoramic rig replacement &amp; starter template.</strong><br/>
  Zero API keys · Scalable N-screen Chrome sync (3, 5, 7, 27+) · Earth, Moon &amp; Mars · Free 360° Street View · Drop-in <code>lg-server</code> REST API
</p>

---

## What is LG Web?

**LG Web** replaces a physical Linux/Google Earth Liquid Galaxy hardware cluster with pure web standards (**MapLibre GL JS v5**, **deck.gl**, **WebGL**, **BroadcastChannel**, and **WebSockets**).

Instead of SSHing out to a physical rig, **LG Web _is_ the Liquid Galaxy rig**: point any existing Flutter controller, GSoC project, AI agent, or `curl` script at `/api/lg-connection/*` and every linked browser tab or display synchronizes in real time.

## Key Features

### Panoramic Multi-Screen Rig (`3, 5, 7, 27+` Screens)
- **Dynamic N-Screen Scaling**: Open as many browser tabs as you want (`+ Screen` button or `?screen=-3..+3`) or launch the built-in **N-Screen Rig Simulator** (`/rig.html?screens=7`).
- **Two True Panoramic Modes**:
  - **Flat Wall**: Pixel-accurate shared-frustum virtual canvas with physical bezel-gap compensation (auto-switches to O(1)-GPU tiled projection for ultra-wide `10–27+` screen walls).
  - **Curved LG Cockpit**: Single continuous planet frustum at orbital zoom (`z < 5.5` or low tilt), seamlessly transitioning into true eye-centered cockpit yaw (`Δψ = 2·atan(tan(hFOV / 2) / sin(pitch))`) at tilted city/terrain views so adjacent screens stitch edge-to-edge with zero overlap and zero gaps.
- **60 FPS Master-Driven Lockstep**: Drag, zoom, fly-to presets, KML bounds, and incoming API commands stay frame-locked across every screen via `BroadcastChannel` (same machine) or `/lgws` WebSocket relay (multi-PC LAN).

### Earth, Moon & Mars Celestial Explorer (Zero API Keys)
- **Earth (16 Curated Styles)** with seamless high-zoom crossfade fallbacks & safe `maxzoom` caps:
  - `Blue Marble` *(default)*, `Google Earth`, `Deep Ocean`, `Emerald Earth`, `NatGeo Physical`, `Emerald Abyss`, `Nordic Fjord`, `Pure Satellite`, `Earth at Night`, `Topo Relief`, `CAD Blueprint`, `Daylight Map`, `Obsidian OSINT`, `Cartoon World`, `Vintage Atlas`, `Neon Cybergrid`.
- **3D Moon (NASA JPL Moon Trek)** via custom `nasa-trek://` Equirectangular→Web Mercator reprojection:
  - `Lunar Surface` (LRO WAC Mosaic) & `Lunar Elevation` (LOLA Color-Shaded Relief), clickable Apollo & Chandrayaan-3 mission sites, major craters/basins, and toggleable 30° **Selenographic Grid**.
- **3D Mars (NASA JPL Mars Trek)**:
  - `Mars True Color` (Viking MDIM2.1) & `Mars Elevation` (MOLA Color-Shaded Relief), clickable rover/lander sites (Perseverance, Curiosity, InSight), volcanoes/canyons (Olympus Mons, Valles Marineris), and toggleable 30° **Areographic Grid**.
- **3D Starfield & Milky Way Skybox**: Dynamically tracks camera orientation and multi-screen yaw across all panes.

### Free, Tokenless 360° Street View (Draggable Pegman)
- Google Earth–style **Pegman button** appears automatically in the bottom-right navigation cluster when zoomed close on Earth (`z ≥ 10.5`).
- **Click** Pegman to toggle glowing blue **Panoramax** street coverage roads & photo nodes (`api.panoramax.xyz`), or **drag and drop** Pegman onto any blue road (with live emerald-green road snap feedback) to enter **360° WebGL Street View** (Panoramax primary + KartaView public fallback).
- Supports **360° look-around synced across all connected screens**, sequence walking (`Forward` / `Back` or `↑` / `↓`), scroll zoom, and `Esc` to exit.

### Instant Offline Search, KML/KMZ & Live Earth Telemetry
- **Zero-API Offline Gazetteer** (`src/data/gazetteer.json`): 0ms fuzzy/alias autocomplete across **263 curated Earth, Moon & Mars places**, decimal & cardinal (`27.988N 86.925E`) coordinate jumps, loaded KML placemarks, and automatic cross-planet switching.
- **KML / KMZ / GeoJSON Support**: Drag-and-drop files anywhere on the globe, toggle visibility, export KML, click placemarks to inspect or pin HTML balloons to the rightmost screen (`+1`), plus planet-specific sample tours.
- **Optional GPU Live Earth Feeds** *(all OFF by default for a clean launch)*:
  - CelesTrak SGP4 Satellites (including ISS Live Track)
  - Global ADS-B Flights
  - Submarine Fiber Cables
  - USGS 24h Earthquakes
  - Real-time UTC Day / Night Solar Terminator
  - 3D Extruded City Buildings

### Material 3 Expressive Dark UI
- Translucent `#0e1012` chrome locked consistently across all map styles, `:active`-only `corner-small` shape morphing, M3 split-gap sliders, WAI-ARIA down-arrow keyboard menus & search combobox, overflow-aware single-line status bar marquee, and full tablet/phone responsiveness.

---

## Quick Start

### Requirements
- **Node.js 18+** and **npm**

### 1. Install & Run Development Server
```bash
npm install
npm run dev
```
Open:
- **Full LG Web UI (Master Screen 0):** `http://127.0.0.1:5173/`
- **N-Screen Rig Simulator (3, 5, 7, 27+ screens):** `http://127.0.0.1:5173/rig.html`
- **Direct 7-Screen Curved Rig:** `http://127.0.0.1:5173/rig.html?screens=7&mode=curved`

### 2. Production Build & Standalone Rig Server
```bash
npm run build
npm run server
```
Serves the built frontend, WebSocket relay (`ws://localhost:3000/lgws`), and drop-in REST API (`http://localhost:3000/api/lg-connection/*`) from one Node process.

---

## Drop-In `lg-server` Incoming Rig API

Both `npm run dev` (port `5173`) and `npm run server` (port `3000`) expose compatible `LiquidGalaxyLAB/lg-server` endpoints that immediately drive all connected screens:

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/ping` | Health check (`pong@@`) & connected screen count |
| `GET` | `/api/lg-connection/check-connection` | Connection check |
| `POST` | `/api/lg-connection/flyto` | Synchronized 3D fly-to (`latitude`, `longitude`, `elevation`, `tilt`, `bearing`) |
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
curl -X POST http://127.0.0.1:5173/api/lg-connection/flyto \
  -H "Content-Type: application/json" \
  -d '{"latitude":35.6852,"longitude":139.7528,"elevation":4500,"tilt":64,"bearing":32}'

# Display an HTML balloon on the rightmost screen (+1)
curl -X POST http://127.0.0.1:5173/api/lg-connection/show-balloon \
  -H "Content-Type: application/json" \
  -d '{"title":"Tokyo Bay","html":"<b>Mode:</b> LG Web Rig<br/><b>Screens:</b> Synced"}'

# Execute a legacy LG SSH/shell LookAt command
curl -X POST http://127.0.0.1:5173/api/lg-connection/exec \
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

## Keyboard Shortcuts

- **`R`** — Reset view (`Whole Earth` / `Full Moon` / `Whole Mars`)
- **`K`** — Open Projects & KML tab
- **`H`** — Hide / show HUD chrome
- **`↑` / `↓` / `Enter` / `Esc`** — Full keyboard navigation across Top Menu Bar & Offline Search Bar
- **Inside Street View:** **`↑`/`W`** step forward · **`↓`/`S`** step back · **`←`/`→`** look around · **`Esc`** exit

---

## Project Structure

```text
├── index.html                    # Main LG Web 3D app & M3 Expressive HUD
├── rig.html                      # Scalable N-Screen Panoramic Rig Simulator (2..27)
├── public/                       # SVG logo & full favicon set
├── server/
│   ├── lgweb-server.mjs          # Standalone production HTTP + WS rig server (:3000)
│   ├── lgwebHandler.mjs          # Drop-in lg-server REST API & WS room controller
│   └── lgCommandParser.mjs       # Legacy LG shell/KML LookAt command parser
└── src/
    ├── main.js                   # MapLibre GL v5 + deck.gl + multi-screen orchestration
    ├── rig.js                    # Rig Simulator controller & N-pane lifecycle
    ├── camera/PanoramicCamera.js # Flat Wall, Tiled Wall & Curved LG cockpit math
    ├── data/
    │   ├── gazetteer.json        # Open-source CC0 Earth/Moon/Mars places (263 entries)
    │   └── searchIndex.js        # 0ms fuzzy/alias/coordinate & cross-planet search
    ├── map/
    │   ├── mapStyle.js           # 16 Earth + 2 Moon + 2 Mars themes & crossfade fallbacks
    │   ├── planetaryProtocol.js  # NASA JPL Trek Equirectangular -> Web Mercator reprojector
    │   ├── planetaryData.js      # Moon/Mars presets, landmarks & 30° graticule generator
    │   ├── solarTerminator.js    # Real-time UTC day/night terminator geometry
    │   └── starfieldSkybox.js    # 3D rotating celestial starfield canvas
    ├── streetview/
    │   ├── streetViewApi.js      # Tokenless Panoramax STAC + KartaView fallback client
    │   └── StreetViewViewer.js   # WebGL2/WebGL1 360° panorama renderer with N-screen yaw sync
    ├── feeds/                    # CelesTrak SGP4 satellites, ADS-B flights, cables, USGS quakes
    ├── kml/                      # KML/KMZ/GeoJSON parser & planet-specific sample tours
    ├── lg/lgReceiver.js          # Browser-side LG command executor + slave logo/balloon overlays
    ├── sync/                     # BroadcastChannel + WebSocket SyncEngine
    ├── ui/                       # HUD, Knowledge Inspector, Rig API Console, Auto-Marquee
    └── styles/                   # M3 Expressive dark CSS (`main.css`, `rig.css`)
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
