<div align="center">

# Noksha

**Living 3D Transport & Traffic Simulation of Bangladesh**

Interactive 60fps 3D digital twin featuring Dhaka MRT Line 6, intercity rail corridors, river launches, dynamic 24-hour rush-hour traffic physics, and 4K architectural poster export.

![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
![deck.gl](https://img.shields.io/badge/deck.gl-9-00ADEF?style=flat-square)
![MapLibre GL](https://img.shields.io/badge/MapLibre_GL-6-396CB2?style=flat-square)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
[![Live Demo](https://img.shields.io/badge/Live_Demo-GitHub_Pages-22C55E?style=flat-square&logo=githubpages&logoColor=white)](https://samonide.github.io/Noksha/)

<br />

![Noksha — Dhaka MRT Line 6 Obsidian View](docs/screenshots/hero-dhaka-obsidian.jpg)

</div>

> **Simulation Disclaimer:** **Noksha is a simulation, not a live tracking service.** Road traffic flow, vehicle positions, congestion levels, and travel ETAs are simulated using modeled 24-hour Dhaka speed curves and chokepoints—there is no real-time live traffic or GPS telemetry feed.
>
> **What is grounded in real data:**
> - **Maps & geometry:** Real-world Bangladesh geography, roads, rail paths, and 3D buildings via OpenFreeMap / OpenStreetMap (with routing and geocoding via OSRM and Nominatim).
> - **Transit schedules:** Dhaka MRT Line 6 and Bangladesh Railway intercity timetables are based on published/reference schedules and routes (shown as scheduled simulation, not live delays or real-time vehicle positions).
>
> *Note: Existing screenshots were captured prior to the rename from DeshPulse 3D to Noksha. Fresh captures reflecting the updated branding can replace these in `docs/screenshots/`.*

---

## Highlights

- **Dhaka MRT Line 6** — Animated metro trains running along the elevated Uttara North → Motijheel corridor with station popovers and real-time schedules.
- **Intercity Rail Network** — Simulated Bangladesh Railway corridors (Eastern, Western, and Southern routes) with chase-cam tracking and live telemetry cards (e.g., *Suborno Express*).
- **24-Hour Traffic Physics** — Dynamic BST time scrubber spanning night free-flow to Dhaka peak gridlock, complete with congestion bottlenecks and sparkline visualizer.
- **Trip Simulator** — Route planner powered by OSRM & Nominatim comparing road travel vs. MRT Line 6, rush hour vs. night ETAs, and active bottlenecks.
- **River Launches & Landmarks** — Nationwide Bangladesh view highlighting the Padma Bridge, Jamuna Bridge, Karnaphuli Tunnel, Cox's Bazar Station, and inland waterway routes.
- **Visual Modes & Layers** — Switch between Obsidian (dark) and Daylight map themes, toggle monsoon rain atmosphere, and control individual layers (Intercity Rail, MRT-6, Road Traffic, River Launches, 3D Buildings).
- **4K Snapshot Export** — Capture high-resolution, framed PNG posters stamped with BST timestamp, congestion status, active layers, and coordinates.

---

## Screenshots

<p align="center">
  <img src="docs/screenshots/dhaka-metro-4k-poster.jpg" alt="Dhaka Metro 4K Poster Export" width="100%" />
  <br />
  <sub><b>4K Poster Export</b> — Framed architectural snapshot stamped with BST time, congestion status, active layers, and coordinates.</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/full-bangladesh-network.jpg" alt="Full Bangladesh Transport Network" width="100%" />
      <br />
      <sub><b>Nationwide Network</b> — Intercity rail, inland waterways, Padma &amp; Jamuna bridges, Karnaphuli Tunnel, and Cox's Bazar corridor.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/trip-simulation-drawer.jpg" alt="Trip Simulation Drawer" width="100%" />
      <br />
      <sub><b>Trip Simulator</b> — Road vs. MRT-6 comparison, rush hour vs. night ETAs, and active bottleneck delays.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/daylight-chase-cam.jpg" alt="Daylight Mode with Chase-Cam and Layers" width="100%" />
      <br />
      <sub><b>Daylight Mode &amp; Layers</b> — Track intercity trains like <i>Suborno Express</i> with live speed telemetry and toggleable network layers.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/station-departures.jpg" alt="Sylhet Station BST Departures Popover" width="100%" />
      <br />
      <sub><b>Station Departures</b> — Click any station to view upcoming BST intercity departures and jump into live tracking.</sub>
    </td>
  </tr>
</table>

---

## Tech Stack

| Category | Technology |
| --- | --- |
| UI & Framework | React 19, TypeScript, Vite 8, Tailwind CSS 4 |
| 3D Mapping & Rendering | deck.gl 9 (`@deck.gl/core`, `layers`, `geo-layers`, `mapbox`), MapLibre GL 6 |
| Motion & Icons | `motion`, `lucide-react` |
| Routing & Geocoding | OSRM & Nominatim (with local caching) |
| Testing | `tsx` |

---

## Project Structure

```text
src/
├── components/
│   ├── BangladeshMap3D.tsx      # Core MapLibre + deck.gl 3D scene & layer pipeline
│   ├── MetroEraToggle.tsx       # Era / corridor view toggle
│   ├── MonsoonRainOverlay.tsx   # Atmospheric rain overlay
│   ├── RightMicroRail.tsx       # Theme, compass, weather & layer controls
│   ├── RouteSearchBar.tsx       # Quick jump & route search (Cmd/Ctrl+K)
│   ├── StationInfoPopover.tsx   # Station departure schedule popover
│   ├── TimeScrubber.tsx         # 24-hour BST timeline & congestion sparkline
│   ├── TrainTelemetryCard.tsx   # Live train chase-cam telemetry
│   └── TripTelemetryCard.tsx    # Road vs. MRT-6 trip simulation drawer
├── data/
│   ├── architecturalCallouts.ts
│   ├── bangladeshBorder.ts
│   ├── bangladeshHighways.ts
│   ├── bangladeshNetwork.ts
│   ├── bangladeshRailways.ts
│   ├── dhakaMetroNetwork.ts
│   └── dhakaTrafficSchedule.ts
├── engine/
│   ├── car3dGeometry.ts         # 3D vehicle geometry
│   ├── mrtSchedule.ts           # MRT Line 6 timetable engine
│   ├── nominatim.ts             # Geocoding client & cache
│   ├── railwaySchedule.ts       # Intercity rail timetable engine
│   ├── roadTrafficExtractor.ts  # Road traffic flow extraction
│   ├── simulation.ts            # Main simulation step engine
│   ├── simulation.test.ts       # Simulation unit tests
│   └── tripRouter.ts            # OSRM trip routing & comparison
├── types/
│   └── simulation.ts
└── utils/
    ├── snapshot4k.ts            # 4K framed PNG exporter
    └── webgl.ts                 # Hardware/software WebGL detection
```

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 20+ (or [Bun](https://bun.sh/))

### Install & Run

```bash
# Install dependencies
bun install
# or: npm install

# Start development server (http://localhost:3000)
bun run dev
# or: npm run dev
```

### Build & Typecheck

```bash
# Typecheck
bun run lint
# or: npm run lint

# Production build
bun run build
# or: npm run build

# Preview production build
bun run preview
# or: npm run preview
```

---

## Keyboard Shortcuts

- `Cmd/Ctrl + K` — Open quick jump / search
- Click any train, MRT car, or station to inspect live telemetry or lock the 3D chase camera

---

## Repository

Source code: [github.com/samonide/Noksha](https://github.com/samonide/Noksha)

---

*Built to explore Bangladesh's living transit arteries in 3D.*
