# Solar System — Interactive Orbital Simulator

A rich, real-time solar system simulation that runs entirely in the browser —
**no build step, no dependencies, no network required**. Just open `index.html`
(or serve the folder) and explore.

![tech](https://img.shields.io/badge/tech-HTML5%20Canvas%20·%20CSS%20·%20vanilla%20JS-7ab8ff) ![deps](https://img.shields.io/badge/dependencies-none-6ee7b7)

## ✦ Features

### Deep-space visuals
- Multi-depth procedural starfield with parallax twinkle in three color temperatures
- Faint Milky Way dust band + nebula haze, rendered procedurally (seeded noise)
- Animated Sun: multi-layered corona, rotating flare streamers, convection granulation
- Procedural planets: banded gas giants, Earth continents & clouds, cratered rock worlds,
  atmospheric rim glow, and a day/night terminator that always faces away from the Sun
- Saturn's tilted concentric rings (with Cassini division) and Uranus' faint near-vertical rings
- 560-particle rotating asteroid belt between Mars and Jupiter

### Real orbital mechanics
- Positions computed from **J2000 Keplerian orbital elements** (semi-major axis,
  eccentricity, inclination, node, perihelion, mean longitude) via Newton–Raphson
  solution of Kepler's equation — so the app opens on the *real* current planetary
  configuration and stays accurate for centuries
- Live telemetry: distance (AU & million km) and orbital velocity via the vis-viva equation
- The Moon and the four Galilean moons orbit their parents in real time

### Simulation controls
| Control | Action |
| --- | --- |
| **Drag / touch** | Pan through space (grab-the-world) |
| **Right-drag** | Orbit the camera around the view center |
| **Scroll / pinch** | Smooth exponential zoom (lerped) |
| **Click a world** | Focus-lock: camera glides to and tracks the body |
| **Space** | Play / pause |
| **R** | Reset view / free camera |
| **1–8** | Jump to Mercury … Neptune |
| **0** (or S) | Jump to the Sun |
| **Esc** | Free camera, close inspector |
| **V** | Toggle Visual ⇄ True Scale |
| **G** | Toggle ecliptic grid |
| **↑ / ↓** | Speed up / down |

### Time engine
- Play/Pause, reverse time, and a logarithmic speed slider (0.1 → 10 000 sim-days/second)
- Presets: 1 day/s · 1 week/s · 1 month/s · 1 year/s
- Live simulated Earth calendar date (UTC), initialized to today
- Delta-time (dt) based `requestAnimationFrame` loop → frame-rate independent motion

### Scale modes
- **Visual View** — exaggerated planet radii and compressed orbital distances so all
  eight planets are visible and clickable at once
- **True Relative Scale** — honest proportional radii and spacing (1 unit = 1 000 km),
  with dashed locator rings so tiny distant worlds stay findable

### Educational HUD
- Glassmorphism interface (`backdrop-filter: blur(12px)`) with monospace tabular telemetry
- **Planet inspector drawer** — classification, overview, live distance/velocity,
  temperature, day & year length, known moons, and a fun-fact callout
- **Quick-jump dock** — Sun + all 8 planets in one tap
- **Display overlays** — orbit paths, planet labels, asteroid belt, ecliptic grid
- Hover reticle & target brackets around every celestial body
- Fully responsive: mouse/keyboard on desktop, pan/pinch/tap on tablets and phones

## ▶ Running

Any static file server works:

```bash
python3 -m http.server 8080
# → http://localhost:8080
```

…or simply open `index.html` directly in a modern browser.

## 🗂 Project structure

```
├── index.html    # markup & HUD skeleton
├── styles.css    # glassmorphism theme, layout, responsive rules
├── app.js        # simulation engine, renderer, interaction, UI wiring
└── tests/        # Node-based sanity & smoke tests (optional, dev only)
```

### Tests

```bash
node tests/test-math.js   # Kepler solver, orbital elements, scale mapping
node tests/test-app.js    # full app boot + render loop + input/UI smoke test
```

## 📐 How the physics works

1. Each planet's mean motion comes from Kepler's Third Law: `n = 360° / (365.256 · a^1.5 days)`
2. Mean anomaly `M = (L₀ − ϖ) + n·t` advances with the simulation clock (days since J2000)
3. Kepler's equation `M = E − e·sin E` is solved for the eccentric anomaly `E` (Newton–Raphson)
4. The position is rotated by argument of perihelion, inclination, and ascending node
   into ecliptic coordinates
5. Orbital velocity follows the vis-viva equation: `v = √(GM·(2/r − 1/a))`

## License

See [LICENSE](LICENSE).
