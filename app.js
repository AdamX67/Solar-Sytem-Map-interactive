/* ============================================================
   SOLAR SYSTEM — Interactive Orbital Simulator
   ------------------------------------------------------------
   Pure HTML5 Canvas + Keplerian orbital mechanics. No external
   dependencies.

   Sections
     1.  Utilities & constants
     2.  Celestial body data
     3.  Simulation state
     4.  Orbital mechanics (Kepler)
     5.  World mapping & scale modes
     6.  Camera & projection
     7.  Procedural starfield & Milky Way
     8.  Rendering — sun, planets, rings, orbits, grid, belt
     9.  Interaction — mouse / touch / keyboard
     10. UI — dock, inspector, time bar, toggles
     11. Main loop & bootstrap
   ============================================================ */
'use strict';

/* ============================================================
   1. UTILITIES & CONSTANTS
   ============================================================ */

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const hypot3 = (v) => Math.hypot(v[0], v[1], v[2]);
const fmt = (n, d = 2) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

/** J2000 epoch (2000-01-01 12:00 UTC) in ms, and our simulation clock in
 *  days since J2000. Positions are computed from this clock so the app
 *  opens on the real, current planetary configuration. */
const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);

/** Astronomical unit in million km (for telemetry). */
const AU_MKM = 149.597871;

const FOV = 55 * DEG;
const NEAR_MIN = 0.02;

/* ============================================================
   2. CELESTIAL BODY DATA
   Orbital elements are approximate J2000 ecliptic elements
   (a [AU], e, i, L0, longitude of perihelion, longitude of node).
   ============================================================ */

const SUN = {
  id: 'sun', name: 'Sun', glyph: '☉', classification: 'Star',
  radiusKm: 696340, visRadius: 27,
  colors: { lit: '#fffdf2', mid: '#ffd27a', dark: '#ff8c1f', glow: 'rgba(255,158,52,0.5)' },
  tex: 'sun',
  temp: '5,500 °C (photosphere)', day: '25 Earth days (equator)', year: '—', moons: '8 planets',
  overview: 'The Sun is the heart of our solar system — a 4.6-billion-year-old G-type star holding 99.86% of all its mass. Its gravity steers every planet, moon and asteroid on an endless journey.',
  fact: 'About 1.3 million Earths could fit inside the Sun, and its core fuses roughly 600 million tonnes of hydrogen every second.',
  isStar: true,
};

const PLANETS = [
  {
    id: 'mercury', name: 'Mercury', glyph: '☿', classification: 'Terrestrial',
    radiusKm: 2439.7, visRadius: 2.6,
    elements: { a: 0.38709927, e: 0.20563593, i: 7.00497902, L0: 252.25032350, longPeri: 77.45779628, longNode: 48.33076593 },
    colors: { lit: '#c8c0b2', mid: '#948c80', dark: '#4c463e', glow: 'rgba(190,182,168,0.30)' },
    tex: 'rocky', tilt: -0.12, seed: 11,
    temp: '−180 °C to 430 °C', day: '58.6 Earth days', year: '88 Earth days', moons: 0,
    overview: 'The smallest planet and the speedster of the solar system, Mercury races around the Sun every 88 days. With almost no atmosphere to hold heat, it swings between scorching days and frozen nights.',
    fact: 'One day on Mercury — sunrise to sunrise — lasts 176 Earth days: two whole Mercury years!',
  },
  {
    id: 'venus', name: 'Venus', glyph: '♀', classification: 'Terrestrial',
    radiusKm: 6051.8, visRadius: 4.2,
    elements: { a: 0.72333566, e: 0.00677672, i: 3.39467605, L0: 181.97909950, longPeri: 131.60246718, longNode: 76.67984255 },
    colors: { lit: '#f6dfa8', mid: '#d9b26a', dark: '#8a6531', glow: 'rgba(255,217,138,0.42)' },
    tex: 'venus', tilt: 0.08, seed: 23,
    temp: '465 °C (mean)', day: '243 Earth days (retrograde)', year: '224.7 Earth days', moons: 0,
    overview: "Venus is Earth's near-twin in size but a runaway greenhouse world: a thick carbon-dioxide atmosphere traps heat hotter than a pizza oven and crushes the surface with 90× Earth's pressure.",
    fact: 'Venus spins backwards and so slowly that the Sun rises in the west — and one Venusian day is longer than its year.',
  },
  {
    id: 'earth', name: 'Earth', glyph: '♁', classification: 'Terrestrial',
    radiusKm: 6371, visRadius: 4.5,
    elements: { a: 1.00000261, e: 0.01671123, i: -0.00001531, L0: 100.46457166, longPeri: 102.93768193, longNode: 0.0 },
    colors: { lit: '#7ab3e8', mid: '#2e6fc7', dark: '#122c62', glow: 'rgba(111,179,255,0.5)' },
    tex: 'earth', tilt: -0.10, seed: 37,
    temp: '15 °C (mean)', day: '23 h 56 min', year: '365.25 days', moons: 1,
    overview: 'Our home is the only world known to nurture life, with liquid-water oceans covering 71% of its surface and a magnetic field shielding it from the solar wind.',
    fact: "Earth's rotation is gradually slowing: days grow roughly 2 milliseconds longer per century as the Moon's gravity gently pulls it away.",
  },
  {
    id: 'mars', name: 'Mars', glyph: '♂', classification: 'Terrestrial',
    radiusKm: 3389.5, visRadius: 3.1,
    elements: { a: 1.52371034, e: 0.09339410, i: 1.84969142, L0: -4.55343205, longPeri: -23.94362959, longNode: 49.55953891 },
    colors: { lit: '#e8825a', mid: '#c1572f', dark: '#6e2b13', glow: 'rgba(255,138,90,0.36)' },
    tex: 'rocky', tilt: -0.16, seed: 53,
    temp: '−63 °C (mean)', day: '24 h 37 min', year: '687 Earth days', moons: 2,
    overview: 'The Red Planet gets its rusty colour from iron-oxide dust. It hosts Olympus Mons, the tallest volcano in the solar system, and a canyon system that would stretch across the United States.',
    fact: 'Mars has seasons and polar ice caps much like Earth — though its year is nearly two Earth years long.',
  },
  {
    id: 'jupiter', name: 'Jupiter', glyph: '♃', classification: 'Gas Giant',
    radiusKm: 69911, visRadius: 11.5,
    elements: { a: 5.20288700, e: 0.04838624, i: 1.30439695, L0: 34.39644051, longPeri: 14.72847983, longNode: 100.47390909 },
    colors: { lit: '#f0d5ae', mid: '#c99b6d', dark: '#6e4426', glow: 'rgba(255,214,160,0.34)' },
    tex: 'bands', tilt: -0.06, seed: 71, bandColors: ['#e8cba2', '#b0764c', '#e7d7bd', '#9c623c', '#dfc49a', '#8a5232'],
    temp: '−145 °C (cloud tops)', day: '9 h 56 min', year: '11.86 Earth years', moons: 95,
    overview: 'The giant of the family, Jupiter outweighs every other planet combined and herds asteroids with its immense gravity. Its swirling cloud bands race faster than any storm on Earth.',
    fact: "Jupiter's Great Red Spot is a storm larger than Earth that has raged for at least 350 years.",
  },
  {
    id: 'saturn', name: 'Saturn', glyph: '♄', classification: 'Gas Giant',
    radiusKm: 58232, visRadius: 9.8,
    elements: { a: 9.53667594, e: 0.05386179, i: 2.48599187, L0: 49.95424423, longPeri: 92.59887831, longNode: 113.66242448 },
    colors: { lit: '#f2e2b4', mid: '#d3b982', dark: '#7a6236', glow: 'rgba(255,229,170,0.30)' },
    tex: 'bands', tilt: 0.10, seed: 89, bandColors: ['#ecdcb0', '#c9ac74', '#e4d2a2', '#b8995f'],
    rings: { tilt: 26.73, yaw: 0.65, style: 'saturn' },
    temp: '−178 °C (cloud tops)', day: '10 h 42 min', year: '29.4 Earth years', moons: 274,
    overview: 'Saturn is the jewel of the solar system — a lightweight gas giant encircled by billions of icy ring fragments, some as small as dust and some as large as houses.',
    fact: "Saturn's average density is lower than water's — given a big enough ocean, Saturn would float.",
  },
  {
    id: 'uranus', name: 'Uranus', glyph: '♅', classification: 'Ice Giant',
    radiusKm: 25362, visRadius: 7.0,
    elements: { a: 19.18916464, e: 0.04725744, i: 0.77263783, L0: 313.23810451, longPeri: 170.95427630, longNode: 74.01692503 },
    colors: { lit: '#b8e8ea', mid: '#7cc2c9', dark: '#2d6a76', glow: 'rgba(168,240,242,0.38)' },
    tex: 'bands', tilt: 0.12, seed: 101, bandColors: ['#bfe9ec', '#8fcdd3', '#a8dde1'],
    rings: { tilt: 97.77, yaw: 1.45, style: 'uranus' },
    temp: '−224 °C (cloud tops)', day: '17 h 14 min (retrograde)', year: '84 Earth years', moons: 28,
    overview: 'Uranus rolls around the Sun on its side, likely knocked over by a colossal ancient impact. Its pale cyan colour comes from methane high in its frigid atmosphere.',
    fact: 'Each pole of Uranus gets 42 years of continuous sunlight, then 42 years of darkness.',
  },
  {
    id: 'neptune', name: 'Neptune', glyph: '♆', classification: 'Ice Giant',
    radiusKm: 24622, visRadius: 6.8,
    elements: { a: 30.06992276, e: 0.00859048, i: 1.77004347, L0: -55.12002969, longPeri: 44.96476227, longNode: 131.78422574 },
    colors: { lit: '#7d9df0', mid: '#3f66d7', dark: '#1a2f7a', glow: 'rgba(122,160,255,0.42)' },
    tex: 'bands', tilt: -0.14, seed: 127, bandColors: ['#7d9df0', '#4a72dd', '#6a8ce8'],
    temp: '−214 °C (cloud tops)', day: '16 h 6 min', year: '164.8 Earth years', moons: 16,
    overview: 'The most distant planet, Neptune is a deep-blue ice giant whipped by the fastest winds in the solar system — supersonic gusts above 2,000 km/h.',
    fact: 'Neptune was found with mathematics before any telescope saw it: predicted by Le Verrier, then spotted in 1846.',
  },
];

const MOONS = [
  {
    id: 'moon', name: 'Moon', glyph: '☾', parent: 'earth', classification: 'Natural Satellite',
    radiusKm: 1737.4, visRadius: 1.5, distKm: 384400, visDist: 13, periodDays: 27.32, incl: 5.1, node: 0.4, phase0: 2.1,
    colors: { lit: '#d8d2c6', mid: '#9c948a', dark: '#4e4a44', glow: 'rgba(216,210,198,0.22)' },
    tex: 'rocky', tilt: -0.08, seed: 151,
    temp: '−173 °C to 127 °C', day: '27.3 Earth days', year: '27.3 days (around Earth)', moons: '—',
    overview: "Earth's constant companion stabilises our planet's axial tilt and drives the ocean tides. Its surface preserves a 4.5-billion-year record of cosmic impacts.",
    fact: 'The Moon drifts away from Earth about 3.8 centimetres per year — roughly the speed your fingernails grow.',
  },
  {
    id: 'io', name: 'Io', glyph: '●', parent: 'jupiter', classification: 'Galilean Moon',
    radiusKm: 1821.6, visRadius: 1.35, distKm: 421700, visDist: 16.5, periodDays: 1.769, incl: 0.05, node: 1.2, phase0: 0.4,
    colors: { lit: '#f2e08c', mid: '#cfae4e', dark: '#7c6220', glow: 'rgba(242,224,140,0.25)' },
    tex: 'rocky', tilt: 0.05, seed: 163,
    temp: '−130 °C to 1,600 °C', day: '1.77 Earth days', year: '1.77 days (around Jupiter)', moons: '—',
    overview: 'The most volcanically active world known, Io is kneaded by Jupiter\'s gravity like dough, erupting sulphurous plumes hundreds of kilometres high.',
    fact: "Io's volcanoes repaint the surface so fast that impact craters don't survive long enough to be seen.",
  },
  {
    id: 'europa', name: 'Europa', glyph: '●', parent: 'jupiter', classification: 'Galilean Moon',
    radiusKm: 1560.8, visRadius: 1.25, distKm: 671100, visDist: 21, periodDays: 3.551, incl: 0.47, node: 2.0, phase0: 3.6,
    colors: { lit: '#efe4cd', mid: '#c9b894', dark: '#6d5f42', glow: 'rgba(239,228,205,0.25)' },
    tex: 'rocky', tilt: -0.04, seed: 181,
    temp: '−160 °C (surface)', day: '3.55 Earth days', year: '3.55 days (around Jupiter)', moons: '—',
    overview: 'Beneath Europa\'s cracked ice shell lies a global salt-water ocean holding twice the water of all Earth\'s oceans — a prime candidate in the search for life.',
    fact: 'Europa is one of the smoothest worlds in the solar system: its ice shell floats on a hidden ocean, resurfacing every crater.',
  },
  {
    id: 'ganymede', name: 'Ganymede', glyph: '●', parent: 'jupiter', classification: 'Galilean Moon',
    radiusKm: 2634.1, visRadius: 1.7, distKm: 1070400, visDist: 27, periodDays: 7.155, incl: 0.2, node: 0.7, phase0: 5.2,
    colors: { lit: '#cfc2ad', mid: '#9b8d78', dark: '#524939', glow: 'rgba(207,194,173,0.22)' },
    tex: 'rocky', tilt: 0.06, seed: 199,
    temp: '−163 °C (surface)', day: '7.16 Earth days', year: '7.16 days (around Jupiter)', moons: '—',
    overview: 'The largest moon in the solar system — bigger than Mercury — Ganymede is the only moon with its own magnetic field and likely its own buried ocean.',
    fact: 'Ganymede is so large that it orbits Jupiter as a true companion world; the pair would look like a double planet through a small telescope.',
  },
  {
    id: 'callisto', name: 'Callisto', glyph: '●', parent: 'jupiter', classification: 'Galilean Moon',
    radiusKm: 2410.3, visRadius: 1.6, distKm: 1882700, visDist: 36, periodDays: 16.689, incl: 0.19, node: 1.9, phase0: 1.1,
    colors: { lit: '#a99d8c', mid: '#776d5e', dark: '#3c362d', glow: 'rgba(169,157,140,0.2)' },
    tex: 'rocky', tilt: -0.05, seed: 211,
    temp: '−139 °C (surface)', day: '16.7 Earth days', year: '16.7 days (around Jupiter)', moons: '—',
    overview: 'Callisto is the most heavily cratered object known — an ancient, geologically quiet ice-rock world far from Jupiter\'s punishing radiation belts.',
    fact: 'Callisto\'s battered surface is nearly 4 billion years old, a frozen record of the solar system\'s violent youth.',
  },
];

const ALL_BODIES = [SUN, ...PLANETS, ...MOONS];
const BODY_BY_ID = Object.fromEntries(ALL_BODIES.map(b => [b.id, b]));

/* ============================================================
   3. SIMULATION STATE
   ============================================================ */

const state = {
  simDays: (Date.now() - J2000_MS) / 86400000, // start on today's real date
  speed: 30.44,          // simulated days per real second (magnitude)
  reversed: false,       // time runs backwards
  paused: false,         // clock runs from launch
  scaleMode: 'visual',   // 'visual' | 'true'
  overlays: { orbits: true, labels: true, belt: true, grid: false },
  selection: null,       // body being inspected
  following: null,       // body the camera tracks
  hover: null,           // body under the pointer
};

const cam = {
  target: [0, 0, 0],
  desiredTarget: [0, 0, 0],
  dist: 1080,
  desiredDist: 1080,
  yaw: -1.15,
  pitch: 0.92,
};

const MODE = {
  visual: { minZoom: 4, maxZoom: 7000, defaultDist: 1080 },
  true: { minZoom: 12, maxZoom: 8e7, defaultDist: 1.1e7 },
};

/* ============================================================
   4. ORBITAL MECHANICS (KEPLER)
   ============================================================ */

/** Solve Kepler's equation M = E − e·sin E for E (Newton–Raphson). */
function solveKepler(M, e) {
  let E = M + e * Math.sin(M);
  for (let k = 0; k < 6; k++) {
    E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  }
  return E;
}

/** Heliocentric ecliptic position [AU] from J2000 elements at simDays. */
function planetPosAU(el, days) {
  const n = 360 / (365.256 * Math.pow(el.a, 1.5)); // mean motion, deg/day
  const M = (el.L0 - el.longPeri) * DEG + n * DEG * days;
  const E = solveKepler(M, el.e);
  const xv = el.a * (Math.cos(E) - el.e);
  const yv = el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(E);
  const nu = Math.atan2(yv, xv);
  const r = Math.hypot(xv, yv);

  const w = (el.longPeri - el.longNode) * DEG; // argument of perihelion
  const om = el.longNode * DEG;
  const inc = el.i * DEG;
  const cO = Math.cos(om), sO = Math.sin(om);
  const ci = Math.cos(inc), si = Math.sin(inc);
  const u = nu + w; // argument of latitude
  return [
    r * (cO * Math.cos(u) - sO * Math.sin(u) * ci),
    r * (sO * Math.cos(u) + cO * Math.sin(u) * ci),
    r * (Math.sin(u) * si),
  ];
}

/** Circularised orbital velocity in km/s via vis-viva (r, a in AU). */
function orbitalVelocity(rAU, aAU) {
  if (!aAU || rAU <= 0) return null;
  return 29.7847 * Math.sqrt(Math.max(0, 2 / rAU - 1 / aAU));
}

/* ============================================================
   5. WORLD MAPPING & SCALE MODES
   World units: 'visual' → compressed art scale;
                'true'    → 1 unit = 1,000 km (AU ≈ 149,598 units).
   ============================================================ */

function distFn(au) {
  return state.scaleMode === 'visual'
    ? 100 * Math.pow(au, 0.442)     // compressed so all 8 planets fit on screen
    : 149597.871 * au;              // true proportional spacing
}

/** Map a heliocentric AU vector into world units (radial compression). */
function auToWorld(au) {
  const r = hypot3(au) || 1e-9;
  const k = distFn(r) / r;
  return [au[0] * k, au[1] * k, au[2] * k];
}

function bodyRadiusWorld(body) {
  return state.scaleMode === 'visual' ? body.visRadius : body.radiusKm / 1000;
}

/** Moon offset from its parent, in world units (ecliptic-aligned basis). */
function moonOffsetWorld(moon, days) {
  const a = state.scaleMode === 'visual' ? moon.visDist : moon.distKm / 1000;
  const th = moon.phase0 + TAU * days / moon.periodDays;
  const inc = moon.incl * DEG, node = moon.node * DEG;
  const x0 = a * Math.cos(th), y0 = a * Math.sin(th);
  const y1 = y0 * Math.cos(inc), z1 = y0 * Math.sin(inc);
  return [x0 * Math.cos(node) - y1 * Math.sin(node), x0 * Math.sin(node) + y1 * Math.cos(node), z1];
}

/* ============================================================
   6. CAMERA & PROJECTION
   ============================================================ */

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
let viewW = 1, viewH = 1, dpr = 1, focal = 1;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  canvas.style.width = viewW + 'px';
  canvas.style.height = viewH + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  focal = (viewH / 2) / Math.tan(FOV / 2);
}
window.addEventListener('resize', resize);
resize();

let camBasis = null;
function updateCameraBasis() {
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
  const dir = [cp * cy, cp * sy, sp]; // target → eye
  const eye = [
    cam.target[0] + cam.dist * dir[0],
    cam.target[1] + cam.dist * dir[1],
    cam.target[2] + cam.dist * dir[2],
  ];
  const fwd = [-dir[0], -dir[1], -dir[2]];
  // right = fwd × worldUp(0,0,1)
  let right = [fwd[1], -fwd[0], 0];
  let rl = Math.hypot(right[0], right[1], right[2]);
  if (rl < 1e-6) right = [1, 0, 0]; else right = [right[0] / rl, right[1] / rl, 0];
  const up = [
    right[1] * fwd[2] - right[2] * fwd[1],
    right[2] * fwd[0] - right[0] * fwd[2],
    right[0] * fwd[1] - right[1] * fwd[0],
  ];
  camBasis = { eye, fwd, right, up };
}

/** Project a world point → {x, y, z, s} screen coords (s = px per world unit). */
function project(p) {
  const { eye, fwd, right, up } = camBasis;
  const dx = p[0] - eye[0], dy = p[1] - eye[1], dz = p[2] - eye[2];
  const vz = dx * fwd[0] + dy * fwd[1] + dz * fwd[2];
  const near = Math.max(NEAR_MIN, cam.dist * 0.002);
  if (vz < near) return null;
  const vx = dx * right[0] + dy * right[1] + dz * right[2];
  const vy = dx * up[0] + dy * up[1] + dz * up[2];
  return {
    x: viewW / 2 + focal * vx / vz,
    y: viewH / 2 - focal * vy / vz,
    z: vz,
    s: focal / vz,
  };
}

function smoothCamera(dt) {
  // Smoothly glide target & zoom (frame-rate independent lerp).
  const kt = 1 - Math.exp(-dt * (state.following ? 7.5 : 6));
  const kd = 1 - Math.exp(-dt * 7);
  cam.target[0] = lerp(cam.target[0], cam.desiredTarget[0], kt);
  cam.target[1] = lerp(cam.target[1], cam.desiredTarget[1], kt);
  cam.target[2] = lerp(cam.target[2], cam.desiredTarget[2], kt);
  cam.dist = lerp(cam.dist, cam.desiredDist, kd);
}

/* ============================================================
   7. PROCEDURAL STARFIELD & MILKY WAY
   ============================================================ */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STAR_LAYERS = [
  { count: 420, par: 0.00, size: [0.6, 1.4], alpha: [0.25, 0.75] },
  { count: 300, par: 0.055, size: [0.8, 1.9], alpha: [0.35, 0.9] },
  { count: 190, par: 0.115, size: [1.0, 2.6], alpha: [0.5, 1.0] },
];

const stars = [];
const dust = [];
let nebulaCanvas = null;

function makeStarSprite(r, g, b) {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g2 = c.getContext('2d');
  const grad = g2.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
  grad.addColorStop(0.28, `rgba(${r},${g},${b},0.55)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  g2.fillStyle = grad;
  g2.fillRect(0, 0, 32, 32);
  return c;
}

const starSprites = [
  makeStarSprite(170, 195, 255), // blue-white
  makeStarSprite(235, 240, 255), // white
  makeStarSprite(255, 232, 190), // yellow
  makeStarSprite(255, 196, 150), // orange
];

function initStarfield() {
  const rnd = mulberry32(20261130);
  STAR_LAYERS.forEach((layer, li) => {
    for (let i = 0; i < layer.count; i++) {
      // uniform direction on the sphere
      const z = rnd() * 2 - 1;
      const t = rnd() * TAU;
      const r = Math.sqrt(1 - z * z);
      stars.push({
        d: [r * Math.cos(t), r * Math.sin(t), z],
        size: lerp(layer.size[0], layer.size[1], rnd()),
        alpha: lerp(layer.alpha[0], layer.alpha[1], rnd()),
        tw: rnd() * TAU, twSpeed: 0.4 + rnd() * 1.6,
        sprite: Math.floor(rnd() * starSprites.length),
        par: layer.par,
      });
    }
  });

  // Milky Way band: dust concentrated near a tilted galactic plane
  const gn = [0.32, 0.19, 0.93]; // band normal
  const gl = Math.hypot(gn[0], gn[1], gn[2]);
  gn[0] /= gl; gn[1] /= gl; gn[2] /= gl;
  for (let i = 0; i < 1500; i++) {
    const z = rnd() * 2 - 1;
    const t = rnd() * TAU;
    const r = Math.sqrt(1 - z * z);
    const d = [r * Math.cos(t), r * Math.sin(t), z];
    const off = d[0] * gn[0] + d[1] * gn[1] + d[2] * gn[2];
    if (Math.abs(off) > 0.30) continue;
    const near = 1 - Math.abs(off) / 0.30; // 0..1 density toward the band core
    if (rnd() > 0.22 + near * 0.78) continue;
    const warm = rnd();
    dust.push({
      d,
      size: 6 + rnd() * 22 * (0.5 + near),
      alpha: 0.018 + rnd() * 0.05 * (0.4 + near),
      color: warm < 0.35 ? '150,170,235' : warm < 0.75 ? '205,190,235' : '235,195,175',
    });
  }

  // Faint nebula glow texture (one-time)
  nebulaCanvas = document.createElement('canvas');
  nebulaCanvas.width = nebulaCanvas.height = 512;
  const ng = nebulaCanvas.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const x = rnd() * 512, y = 256 + (rnd() - 0.5) * 190;
    const rad = 60 + rnd() * 150;
    const grad = ng.createRadialGradient(x, y, 0, x, y, rad);
    const hue = rnd();
    const col = hue < 0.4 ? '120,140,225' : hue < 0.75 ? '170,140,220' : '225,150,170';
    grad.addColorStop(0, `rgba(${col},${0.05 + rnd() * 0.06})`);
    grad.addColorStop(1, `rgba(${col},0)`);
    ng.fillStyle = grad;
    ng.fillRect(0, 0, 512, 512);
  }
}
initStarfield();

function drawStarfield(time) {
  // Deep space base + nebula haze, gently parallaxing with the camera.
  ctx.fillStyle = '#03050a';
  ctx.fillRect(0, 0, viewW, viewH);

  if (nebulaCanvas) {
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.translate(viewW / 2, viewH / 2);
    ctx.rotate(cam.yaw * 0.12);
    const sc = Math.max(viewW, viewH) / 380;
    ctx.scale(sc, sc * 0.62);
    ctx.drawImage(nebulaCanvas, -256, -256 - cam.pitch * 90);
    ctx.restore();
  }

  // Dust band (same view transform as the stars, with its own parallax drift)
  const { fwd, right, up } = camBasis;

  for (const p of dust) {
    const rot = cam.yaw * 0.06;
    const cr = Math.cos(rot), sr = Math.sin(rot);
    const d = [p.d[0] * cr - p.d[1] * sr, p.d[0] * sr + p.d[1] * cr, p.d[2]];
    const vz = d[0] * fwd[0] + d[1] * fwd[1] + d[2] * fwd[2];
    if (vz < 0.12) continue;
    const sx = viewW / 2 + focal * (d[0] * right[0] + d[1] * right[1] + d[2] * right[2]) / vz;
    const sy = viewH / 2 - focal * (d[0] * up[0] + d[1] * up[1] + d[2] * up[2]) / vz;
    if (sx < -40 || sx > viewW + 40 || sy < -40 || sy > viewH + 40) continue;
    const sz = p.size / vz * 0.9;
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = `rgb(${p.color})`;
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(sz, 1.2), 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Stars (3 parallax layers)
  for (const st of stars) {
    const rot = st.par * cam.yaw * 2.2;
    const cr = Math.cos(rot), sr = Math.sin(rot);
    const d = [st.d[0] * cr - st.d[1] * sr, st.d[0] * sr + st.d[1] * cr, st.d[2]];
    const vz = d[0] * fwd[0] + d[1] * fwd[1] + d[2] * fwd[2];
    if (vz < 0.16) continue;
    const sx = viewW / 2 + focal * (d[0] * right[0] + d[1] * right[1] + d[2] * right[2]) / vz;
    const sy = viewH / 2 - focal * (d[0] * up[0] + d[1] * up[1] + d[2] * up[2]) / vz;
    if (sx < -20 || sx > viewW + 20 || sy < -20 || sy > viewH + 20) continue;
    const twinkle = 0.72 + 0.28 * Math.sin(time * st.twSpeed + st.tw);
    const a = st.alpha * twinkle;
    const sz = st.size * 3.4;
    ctx.globalAlpha = a;
    ctx.drawImage(starSprites[st.sprite], sx - sz / 2, sy - sz / 2, sz, sz);
  }
  ctx.globalAlpha = 1;
}

/* ============================================================
   8. RENDERING — SUN, PLANETS, RINGS, ORBITS, GRID, BELT
   ============================================================ */

/* ---------- 8a. Sun ---------- */

const SUN_BLOBS = (() => {
  const rnd = mulberry32(777);
  return Array.from({ length: 14 }, () => ({
    ang: rnd() * TAU, rad: 0.15 + rnd() * 0.72,
    size: 0.18 + rnd() * 0.3, speed: 0.06 + rnd() * 0.22,
    warm: rnd() < 0.5,
  }));
})();

function drawSun(p, R, time) {
  const { x: sx, y: sy } = p;

  // Multi-layered corona
  const pulse = 1 + 0.05 * Math.sin(time * 0.7);
  for (let i = 3; i >= 1; i--) {
    const rOut = R * (1.45 + i * 0.85) * pulse * (1 + i * 0.07 * Math.sin(time * 0.5 + i));
    const g = ctx.createRadialGradient(sx, sy, R * 0.82, sx, sy, rOut);
    const a = 0.16 / i;
    g.addColorStop(0, `rgba(255,170,60,${a})`);
    g.addColorStop(0.45, `rgba(255,130,35,${a * 0.5})`);
    g.addColorStop(1, 'rgba(255,110,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - rOut, sy - rOut, rOut * 2, rOut * 2);
  }

  // Rotating flare streamers
  ctx.save();
  ctx.translate(sx, sy);
  for (let i = 0; i < 5; i++) {
    const ang = time * 0.07 + i * (TAU / 5);
    ctx.save();
    ctx.rotate(ang);
    const lg = ctx.createLinearGradient(R * 0.9, 0, R * 3.4, 0);
    lg.addColorStop(0, 'rgba(255,190,90,0.16)');
    lg.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(R * 2.0, 0, R * 1.5, R * (0.22 + 0.1 * Math.sin(time + i)), 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Photosphere
  const core = ctx.createRadialGradient(sx + R * 0.12, sy - R * 0.1, R * 0.05, sx, sy, R * 1.06);
  core.addColorStop(0, '#fffef8');
  core.addColorStop(0.32, '#ffe9a8');
  core.addColorStop(0.62, '#ffcf6e');
  core.addColorStop(0.88, '#ffa63c');
  core.addColorStop(1, '#f27b18');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(sx, sy, R, 0, TAU);
  ctx.fill();

  // Granulation: rotating convection cells clipped to the disc
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, R * 0.995, 0, TAU);
  ctx.clip();
  for (const b of SUN_BLOBS) {
    const ang = b.ang + time * b.speed;
    const bx = sx + Math.cos(ang) * R * b.rad;
    const by = sy + Math.sin(ang) * R * b.rad * 0.9;
    const br = R * b.size * (1 + 0.15 * Math.sin(time * 0.9 + b.ang * 3));
    const g = ctx.createRadialGradient(bx, by, 0, bx, by, br);
    if (b.warm) {
      g.addColorStop(0, 'rgba(255,246,200,0.28)');
      g.addColorStop(1, 'rgba(255,220,140,0)');
    } else {
      g.addColorStop(0, 'rgba(190,105,20,0.20)');
      g.addColorStop(1, 'rgba(190,105,20,0)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(bx - br, by - br, br * 2, br * 2);
  }
  ctx.restore();
}

/* ---------- 8b. Planet surfaces ---------- */

function rand(seed) { const f = mulberry32(seed); f(); f(); return f; }

const TEX_CACHE = {};
function surfaceDots(body) {
  if (!TEX_CACHE[body.id]) {
    const rnd = rand(body.seed || 1);
    TEX_CACHE[body.id] = Array.from({ length: 16 }, () => ({
      x: rnd() * 2 - 1, y: rnd() * 2 - 1,
      r: 0.08 + rnd() * 0.3, a: 0.05 + rnd() * 0.12, dark: rnd() < 0.6,
    }));
  }
  return TEX_CACHE[body.id];
}

function drawSurfaceTexture(body, sx, sy, R, spinPhase) {
  const tex = body.tex;
  if (tex === 'sun') return;

  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, R * 0.995, 0, TAU);
  ctx.clip();

  if (tex === 'bands') {
    ctx.translate(sx, sy);
    ctx.rotate(body.tilt || 0);
    const cols = body.bandColors || ['#ccc', '#999'];
    const n = cols.length;
    for (let i = 0; i < n; i++) {
      const y = (i / n) * 2 * R - R;
      const h = (2 * R / n) * 1.12;
      ctx.fillStyle = cols[i];
      ctx.globalAlpha = 0.5;
      ctx.fillRect(-R, y, R * 2, h);
    }
    // soft horizontal seams
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#000';
    for (let i = 1; i < n; i++) {
      const y = (i / n) * 2 * R - R;
      ctx.fillRect(-R, y - R * 0.02, R * 2, R * 0.045);
    }
    // Great Red Spot on Jupiter
    if (body.id === 'jupiter') {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#c96b45';
      ctx.beginPath();
      ctx.ellipse(R * 0.32, R * 0.34, R * 0.3, R * 0.16, -0.12, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = '#e89a72';
      ctx.beginPath();
      ctx.ellipse(R * 0.32, R * 0.34, R * 0.2, R * 0.1, -0.12, 0, TAU);
      ctx.fill();
    }
  } else if (tex === 'earth') {
    ctx.translate(sx, sy);
    ctx.rotate(body.tilt || 0);
    const wob = Math.sin(spinPhase) * R * 0.16;
    // continents
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#3f8f5c';
    const blobs = [
      [-0.45 + wob * 0.2, -0.28, 0.5, 0.34], [-0.16 + wob * 0.15, 0.22, 0.34, 0.5],
      [0.38 + wob * 0.25, -0.34, 0.42, 0.3], [0.52 + wob * 0.18, 0.18, 0.32, 0.38],
    ];
    for (const [bx, by, rx, ry] of blobs) {
      ctx.beginPath();
      ctx.ellipse(bx * R, by * R, rx * R, ry * R, 0.4, 0, TAU);
      ctx.fill();
    }
    // polar ice caps
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = '#eaf4ff';
    ctx.beginPath();
    ctx.ellipse(0, -R * 0.92, R * 0.85, R * 0.3, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, R * 0.94, R * 0.8, R * 0.26, 0, 0, TAU);
    ctx.fill();
    // clouds
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#ffffff';
    for (const [bx, by, rx, ry] of blobs) {
      ctx.beginPath();
      ctx.ellipse((bx + 0.12) * R, (by - 0.1) * R, rx * R * 1.15, ry * R * 0.55, -0.5, 0, TAU);
      ctx.fill();
    }
  } else if (tex === 'venus') {
    ctx.translate(sx, sy);
    ctx.rotate(body.tilt || 0);
    ctx.globalAlpha = 0.3;
    for (let i = 0; i < 5; i++) {
      const y = -R + (i + 0.5) * (2 * R / 5);
      ctx.fillStyle = i % 2 ? '#f7e6b8' : '#e7c583';
      ctx.beginPath();
      ctx.ellipse(R * 0.12 * Math.sin(spinPhase + i), y, R * 1.1, R * 0.16, 0.22, 0, TAU);
      ctx.fill();
    }
  } else { // rocky: craters & mottling
    for (const d of surfaceDots(body)) {
      const dx = d.x * R * 0.85 + Math.sin(spinPhase) * R * 0.05;
      const dy = d.y * R * 0.85;
      const g = ctx.createRadialGradient(sx + dx, sy + dy, 0, sx + dx, sy + dy, d.r * R);
      if (d.dark) {
        g.addColorStop(0, `rgba(20,16,12,${d.a})`);
        g.addColorStop(1, 'rgba(20,16,12,0)');
      } else {
        g.addColorStop(0, `rgba(255,248,235,${d.a * 0.8})`);
        g.addColorStop(1, 'rgba(255,248,235,0)');
      }
      ctx.fillStyle = g;
      ctx.fillRect(sx + dx - d.r * R, sy + dy - d.r * R, d.r * R * 2, d.r * R * 2);
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawPlanet(body, p, R, sunDir, spinPhase) {
  const { x: sx, y: sy } = p;

  // Atmospheric rim glow
  const glowR = R * 1.55;
  const gl = ctx.createRadialGradient(sx, sy, R * 0.82, sx, sy, glowR);
  const glowCol = body.colors.glow || 'rgba(150,180,255,0.25)';
  gl.addColorStop(0, glowCol);
  gl.addColorStop(1, glowCol.replace(/[\d.]+\)$/, '0)'));
  ctx.fillStyle = gl;
  ctx.fillRect(sx - glowR, sy - glowR, glowR * 2, glowR * 2);

  // Sphere base — lit point offset toward the Sun
  const lx = sx + sunDir[0] * R * 0.55;
  const ly = sy + sunDir[1] * R * 0.55;
  const base = ctx.createRadialGradient(lx, ly, R * 0.1, sx, sy, R * 1.14);
  base.addColorStop(0, body.colors.lit);
  base.addColorStop(0.52, body.colors.mid);
  base.addColorStop(1, body.colors.dark);
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.arc(sx, sy, R, 0, TAU);
  ctx.fill();

  drawSurfaceTexture(body, sx, sy, R, spinPhase);

  // Day/night terminator (shadow away from the Sun)
  const term = ctx.createLinearGradient(
    sx + sunDir[0] * R * 1.02, sy + sunDir[1] * R * 1.02,
    sx - sunDir[0] * R * 1.12, sy - sunDir[1] * R * 1.12
  );
  term.addColorStop(0, 'rgba(2,4,10,0)');
  term.addColorStop(0.42, 'rgba(2,4,10,0.12)');
  term.addColorStop(0.72, 'rgba(1,2,8,0.55)');
  term.addColorStop(1, 'rgba(0,1,5,0.9)');
  ctx.fillStyle = term;
  ctx.beginPath();
  ctx.arc(sx, sy, R, 0, TAU);
  ctx.fill();

  // Sun-facing atmospheric limb (bright rim)
  const rim = ctx.createRadialGradient(sx, sy, R * 0.88, sx, sy, R * 1.02);
  rim.addColorStop(0, 'rgba(255,255,255,0)');
  rim.addColorStop(0.82, hexToRgba(body.colors.lit, 0));
  rim.addColorStop(0.94, hexToRgba(body.colors.lit, 0.42));
  rim.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(sx, sy, R, 0, TAU);
  ctx.fill();
}

function hexToRgba(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/* ---------- 8c. Rings ---------- */

function ringGeometry(body) {
  const cfg = body.rings;
  const t = cfg.tilt * DEG, yw = cfg.yaw;
  // spin axis: ẑ tilted by t then yawed
  const axis = [Math.sin(yw) * Math.sin(t), -Math.cos(yw) * Math.sin(t), Math.cos(t)];
  // basis perpendicular to axis
  let u = [axis[1], -axis[0], 0];
  const ul = Math.hypot(u[0], u[1], u[2]) || 1;
  u = [u[0] / ul, u[1] / ul, 0];
  const v = [
    axis[1] * u[2] - axis[2] * u[1],
    axis[2] * u[0] - axis[0] * u[2],
    axis[0] * u[1] - axis[1] * u[0],
  ];
  return { axis, u, v };
}

function ringProfile(style, t) {
  if (style === 'uranus') {
    // thin discrete rings
    const bands = [0.18, 0.38, 0.55, 0.72, 0.9];
    for (const b of bands) if (Math.abs(t - b) < 0.045) return 0.42;
    return 0;
  }
  // Saturn: C ring faint, B ring bright, Cassini gap, A ring
  if (t < 0.16) return 0.16;
  if (t < 0.52) return 0.42 + 0.2 * Math.sin(t * 26);
  if (t < 0.62) return 0.55;
  if (t < 0.68) return 0.06;          // Cassini division
  if (t < 0.94) return 0.36 + 0.12 * Math.sin(t * 30);
  return 0.10;                         // outer edge fade
}

function drawRingSegs(body, center, inner, outer, segs, front, camEye) {
  const { u, v } = ringGeometry(body);
  const N = 72;
  const items = [];
  for (let k = 0; k < N; k++) {
    const a0 = (k / N) * TAU, a1 = ((k + 1) / N) * TAU;
    const am = (a0 + a1) / 2;
    const mid = [
      center[0] + Math.cos(am) * ((inner + outer) / 2) * u[0] + Math.sin(am) * ((inner + outer) / 2) * v[0],
      center[1] + Math.cos(am) * ((inner + outer) / 2) * u[1] + Math.sin(am) * ((inner + outer) / 2) * v[1],
      center[2] + Math.cos(am) * ((inner + outer) / 2) * u[2] + Math.sin(am) * ((inner + outer) / 2) * v[2],
    ];
    const { fwd } = camBasis;
    const depth = (mid[0] - camEye[0]) * fwd[0] + (mid[1] - camEye[1]) * fwd[1] + (mid[2] - camEye[2]) * fwd[2];
    items.push({ a0, a1, depth });
  }
  const { fwd } = camBasis;
  const cDepth = (center[0] - camEye[0]) * fwd[0] + (center[1] - camEye[1]) * fwd[1] + (center[2] - camEye[2]) * fwd[2];
  items.sort((a, b) => (front ? a.depth - b.depth : b.depth - a.depth));

  const baseCol = body.id === 'saturn' ? [222, 200, 156] : [158, 214, 226];
  for (const it of items) {
    const isFront = it.depth < cDepth;
    if (front !== isFront) continue;
    // quad from inner→outer at a0..a1
    for (let sub = 0; sub < 3; sub++) {
      const rr0 = inner + (outer - inner) * (sub / 3);
      const rr1 = inner + (outer - inner) * ((sub + 1) / 3);
      const tt = (sub + 0.5) / 3;
      const alpha = ringProfile(body.rings.style, tt) * (front ? 1 : 0.8);
      if (alpha <= 0.01) continue;
      const pts = [];
      for (const [ang, rr] of [[it.a0, rr0], [it.a1, rr0], [it.a1, rr1], [it.a0, rr1]]) {
        const wp = [
          center[0] + Math.cos(ang) * rr * u[0] + Math.sin(ang) * rr * v[0],
          center[1] + Math.cos(ang) * rr * u[1] + Math.sin(ang) * rr * v[1],
          center[2] + Math.cos(ang) * rr * u[2] + Math.sin(ang) * rr * v[2],
        ];
        pts.push(project(wp));
      }
      if (pts.some(q => !q)) continue;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let q = 1; q < 4; q++) ctx.lineTo(pts[q].x, pts[q].y);
      ctx.closePath();
      ctx.fillStyle = `rgba(${baseCol[0]},${baseCol[1]},${baseCol[2]},${alpha * 0.75})`;
      ctx.fill();
    }
  }
}

/* ---------- 8d. Orbits, grid, asteroid belt ---------- */

function drawOrbitPath(el) {
  const N = 150;
  ctx.beginPath();
  let started = false;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (let k = 0; k <= N; k++) {
    const E = (k / N) * TAU;
    const xv = el.a * (Math.cos(E) - el.e);
    const yv = el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(E);
    const nu = Math.atan2(yv, xv);
    const r = Math.hypot(xv, yv);
    const w = (el.longPeri - el.longNode) * DEG;
    const om = el.longNode * DEG;
    const inc = el.i * DEG;
    const u = nu + w;
    const au = [
      r * (Math.cos(om) * Math.cos(u) - Math.sin(om) * Math.sin(u) * Math.cos(inc)),
      r * (Math.sin(om) * Math.cos(u) + Math.cos(om) * Math.sin(u) * Math.cos(inc)),
      r * (Math.sin(u) * Math.sin(inc)),
    ];
    const q = project(auToWorld(au));
    if (!q) { started = false; continue; }
    minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x);
    minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y);
    if (!started) { ctx.moveTo(q.x, q.y); started = true; }
    else ctx.lineTo(q.x, q.y);
  }
  // cull orbits far outside the viewport
  if (maxX < -300 || minX > viewW + 300 || maxY < -300 || minY > viewH + 300) return;
  ctx.stroke();
}

function drawMoonOrbit(body, parentPos) {
  const N = 64;
  ctx.beginPath();
  let started = false;
  for (let k = 0; k <= N; k++) {
    const th = (k / N) * TAU;
    const a = state.scaleMode === 'visual' ? body.visDist : body.distKm / 1000;
    const inc = body.incl * DEG, node = body.node * DEG;
    const x0 = a * Math.cos(th), y0 = a * Math.sin(th);
    const y1 = y0 * Math.cos(inc), z1 = y0 * Math.sin(inc);
    const off = [x0 * Math.cos(node) - y1 * Math.sin(node), x0 * Math.sin(node) + y1 * Math.cos(node), z1];
    const q = project([parentPos[0] + off[0], parentPos[1] + off[1], parentPos[2] + off[2]]);
    if (!q) { started = false; continue; }
    if (!started) { ctx.moveTo(q.x, q.y); started = true; } else ctx.lineTo(q.x, q.y);
  }
  ctx.stroke();
}

function drawEclipticGrid() {
  const rings = state.scaleMode === 'visual'
    ? [0.5, 1, 2, 3, 5, 10, 20, 30]
    : [1, 5, 10, 15, 20, 25, 30];
  ctx.lineWidth = 1;

  for (const auR of rings) {
    const R = distFn(auR);
    ctx.beginPath();
    let started = false;
    for (let k = 0; k <= 96; k++) {
      const a = (k / 96) * TAU;
      const q = project([R * Math.cos(a), R * Math.sin(a), 0]);
      if (!q) { started = false; continue; }
      if (!started) { ctx.moveTo(q.x, q.y); started = true; } else ctx.lineTo(q.x, q.y);
    }
    const isMajor = Number.isInteger(auR) && auR <= 10;
    ctx.strokeStyle = isMajor ? 'rgba(110,150,220,0.10)' : 'rgba(110,150,220,0.06)';
    ctx.stroke();
    // distance label at the ring
    const q = project([R * Math.cos(cam.yaw + Math.PI), R * Math.sin(cam.yaw + Math.PI), 0]);
    if (q && q.x > 0 && q.x < viewW && q.y > 0 && q.y < viewH) {
      ctx.fillStyle = 'rgba(130,170,235,0.35)';
      ctx.font = '9px "SF Mono", Consolas, monospace';
      ctx.fillText(`${auR} AU`, q.x + 4, q.y - 4);
    }
  }

  // radial spokes every 30°
  const Rmax = distFn(30);
  for (let deg = 0; deg < 360; deg += 30) {
    const a = deg * DEG;
    ctx.beginPath();
    const q0 = project([0, 0, 0]);
    const q1 = project([Rmax * Math.cos(a), Rmax * Math.sin(a), 0]);
    if (q0 && q1) {
      ctx.moveTo(q0.x, q0.y);
      ctx.lineTo(q1.x, q1.y);
      ctx.strokeStyle = 'rgba(110,150,220,0.05)';
      ctx.stroke();
    }
  }
}

const ASTEROIDS = (() => {
  const rnd = mulberry32(9042026);
  return Array.from({ length: 560 }, () => {
    const a = 2.06 + rnd() * 1.22;                 // semi-major axis, AU
    return {
      a,
      phase: rnd() * TAU,
      node: rnd() * TAU,
      incl: (rnd() - 0.5) * 8 * DEG,
      size: 0.7 + rnd() * 1.5,
      alpha: 0.16 + rnd() * 0.4,
      warm: rnd() < 0.35,
    };
  });
})();

function drawAsteroidBelt() {
  for (const roid of ASTEROIDS) {
    const n = 360 / (365.256 * Math.pow(roid.a, 1.5)); // deg/day
    const th = roid.phase + n * DEG * state.simDays;
    const x0 = roid.a * Math.cos(th), y0 = roid.a * Math.sin(th);
    const y1 = y0 * Math.cos(roid.incl), z1 = y0 * Math.sin(roid.incl);
    const au = [x0 * Math.cos(roid.node) - y1 * Math.sin(roid.node), x0 * Math.sin(roid.node) + y1 * Math.cos(roid.node), z1];
    const q = project(auToWorld(au));
    if (!q) continue;
    if (q.x < -5 || q.x > viewW + 5 || q.y < -5 || q.y > viewH + 5) continue;
    ctx.globalAlpha = roid.alpha;
    ctx.fillStyle = roid.warm ? '#b5a28c' : '#8c8478';
    const s = Math.max(roid.size * Math.min(q.s * 12, 1.4), 0.55);
    ctx.fillRect(q.x - s / 2, q.y - s / 2, s, s);
  }
  ctx.globalAlpha = 1;
}

/* ---------- 8e. Labels, reticle, screen bodies ---------- */

let screenBodies = []; // rebuilt every frame: {body, x, y, R, z, p}

function drawLabels() {
  ctx.font = '600 10.5px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const sb of screenBodies) {
    const { body, x, y, R } = sb;
    const ly = y + Math.max(R, 6) + 15;
    if (ly > viewH + 20 || ly < -20) continue;
    // label plate
    const label = body.name.toUpperCase();
    const w = ctx.measureText(label).width + 12;
    ctx.fillStyle = 'rgba(8,12,22,0.55)';
    roundRect(x - w / 2, ly - 10, w, 16, 6);
    ctx.fill();
    ctx.fillStyle = sb.body === state.hover ? '#ffffff' : 'rgba(228,236,250,0.82)';
    ctx.fillText(label, x, ly + 1.5);
  }
  ctx.textAlign = 'start';
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawReticle(sb, time) {
  const { x, y, R } = sb;
  const rad = Math.max(R * 1.45, 16);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.35);
  ctx.strokeStyle = 'rgba(140,190,255,0.75)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 7]);
  ctx.beginPath();
  ctx.arc(0, 0, rad, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // corner brackets
  const b = rad * 1.28;
  const len = rad * 0.42;
  ctx.strokeStyle = 'rgba(140,190,255,0.9)';
  ctx.lineWidth = 1.4;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.beginPath();
    ctx.moveTo(x + sx * (b - len), y + sy * b);
    ctx.lineTo(x + sx * b, y + sy * b);
    ctx.lineTo(x + sx * b, y + sy * (b - len));
    ctx.stroke();
  }
  // center cross
  ctx.beginPath();
  ctx.moveTo(x - 4, y); ctx.lineTo(x + 4, y);
  ctx.moveTo(x, y - 4); ctx.lineTo(x, y + 4);
  ctx.strokeStyle = 'rgba(140,190,255,0.65)';
  ctx.stroke();
}

function drawLocateRing(sb) {
  const { x, y, R } = sb;
  const rad = Math.max(R * 2.2, 11);
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = hexToRgba(sb.body.colors.lit, 0.55);
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, rad, 0, TAU);
  ctx.stroke();
  ctx.restore();
  // centre pip
  ctx.fillStyle = hexToRgba(sb.body.colors.lit, 0.85);
  ctx.beginPath();
  ctx.arc(x, y, 1.4, 0, TAU);
  ctx.fill();
}

/* ---------- 8f. Master render ---------- */

function render(time, dt) {
  updateCameraBasis();
  drawStarfield(time);

  // compute world positions for all primary bodies
  for (const b of PLANETS) {
    b._au = planetPosAU(b.elements, state.simDays);
    b._pos = auToWorld(b._au);
    b._rAU = hypot3(b._au);
  }
  SUN._pos = [0, 0, 0];
  SUN._au = [0, 0, 0];
  SUN._rAU = 0;
  for (const m of MOONS) {
    const parent = BODY_BY_ID[m.parent];
    const off = moonOffsetWorld(m, state.simDays);
    m._pos = [parent._pos[0] + off[0], parent._pos[1] + off[1], parent._pos[2] + off[2]];
    m._rAU = parent._rAU;
    m._au = parent._au;
    m._parent = parent;
  }

  // overlay: ecliptic grid
  if (state.overlays.grid) {
    ctx.save();
    drawEclipticGrid();
    ctx.restore();
  }

  // overlay: orbit paths
  if (state.overlays.orbits) {
    ctx.save();
    for (const b of PLANETS) {
      const sel = state.selection === b || state.following === b;
      ctx.strokeStyle = sel ? hexToRgba(b.colors.lit, 0.55) : 'rgba(126,156,214,0.22)';
      ctx.lineWidth = sel ? 1.5 : 1;
      drawOrbitPath(b.elements);
    }
    if (state.scaleMode === 'visual') {
      ctx.strokeStyle = 'rgba(126,156,214,0.13)';
      ctx.lineWidth = 1;
      for (const m of MOONS) drawMoonOrbit(m, m._parent._pos);
    }
    ctx.restore();
  }

  // overlay: asteroid belt
  if (state.overlays.belt) {
    ctx.save();
    drawAsteroidBelt();
    ctx.restore();
  }

  // ---- depth-sorted bodies ----
  const drawList = [SUN, ...PLANETS, ...MOONS];
  for (const b of drawList) {
    const q = project(b._pos);
    b._p = q;
    b._depth = q ? q.z : -1;
    b._R = q ? Math.max(q.s * bodyRadiusWorld(b), 0.01) : 0;
  }
  drawList.sort((a, b) => b._depth - a._depth);

  screenBodies = [];
  const { eye, fwd } = camBasis;

  // unit vector from each planet toward the Sun in screen space
  const sunP = project([0, 0, 0]);

  for (const b of drawList) {
    const p = b._p;
    if (!p) continue;
    const R = b._R;
    if (p.x < -R - 300 || p.x > viewW + R + 300 || p.y < -R - 300 || p.y > viewH + R + 300) continue;

    // screen direction to the Sun
    let sunDir = [-1, -0.25];
    if (sunP) {
      const dx = sunP.x - p.x, dy = sunP.y - p.y;
      const l = Math.hypot(dx, dy);
      if (l > 0.001) sunDir = [dx / l, dy / l];
    } else {
      // Sun behind the camera — fall back to a soft top-left key light
      sunDir = [-0.6, -0.35];
    }

    // rings: far half before the sphere, near half after
    if (b.rings) {
      const rad = bodyRadiusWorld(b);
      const inner = rad * (b.rings.style === 'saturn' ? 1.26 : 1.58);
      const outer = rad * (b.rings.style === 'saturn' ? 2.29 : 2.02);
      drawRingSegs(b, b._pos, inner, outer, 72, false, eye);
    }

    if (b.isStar) {
      drawSun(p, R, time);
    } else {
      const spin = state.simDays * TAU / (parseFloat(b.day) || 20) * 0.02 + time * 0.03;
      drawPlanet(b, p, R, sunDir, spin);
    }

    if (b.rings) {
      const rad = bodyRadiusWorld(b);
      const inner = rad * (b.rings.style === 'saturn' ? 1.26 : 1.58);
      const outer = rad * (b.rings.style === 'saturn' ? 2.29 : 2.02);
      drawRingSegs(b, b._pos, inner, outer, 72, true, eye);
    }

    screenBodies.push({ body: b, x: p.x, y: p.y, R, z: p.z });
  }

  // labels
  if (state.overlays.labels) drawLabels();

  // tiny-body locator rings (true scale / zoomed out)
  for (const sb of screenBodies) {
    if (sb.R < 3.5 && sb.body !== state.selection && sb.body !== state.hover) {
      drawLocateRing(sb);
    }
  }

  // hover reticle
  if (state.hover) {
    const sb = screenBodies.find(s => s.body === state.hover);
    if (sb) drawReticle(sb, time);
  }
}

/* ============================================================
   9. INTERACTION — MOUSE / TOUCH / KEYBOARD
   ============================================================ */

const pointers = new Map();
let dragging = false, dragMoved = 0, pinchStart = null;
let lastPointer = { x: 0, y: 0 };

function screenToWorldScale() {
  return (2 * Math.tan(FOV / 2) * cam.dist) / viewH;
}

function panBy(dxPx, dyPx) {
  const wpp = screenToWorldScale();
  const { right, up } = camBasis;
  cam.desiredTarget[0] += -right[0] * dxPx * wpp + up[0] * dyPx * wpp;
  cam.desiredTarget[1] += -right[1] * dxPx * wpp + up[1] * dyPx * wpp;
  cam.desiredTarget[2] += -right[2] * dxPx * wpp + up[2] * dyPx * wpp;
  // panning releases the camera from its subject (free camera)
  if (state.following) {
    state.following = null;
    cam.target = [...cam.desiredTarget];
    updateDock();
  }
}

function hitTest(x, y) {
  let best = null, bestD = Infinity;
  for (const sb of screenBodies) {
    const d = Math.hypot(sb.x - x, sb.y - y);
    const reach = Math.max(sb.R * 1.35, 16);
    if (d < reach && d < bestD) { best = sb.body; bestD = d; }
  }
  return best;
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return; // right/middle handled elsewhere
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  dragMoved = 0;
  if (pointers.size === 1) {
    dragging = true;
    canvas.classList.add('dragging');
    lastPointer = { x: e.clientX, y: e.clientY };
  } else if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinchStart = {
      dist: Math.hypot(a.x - b.x, a.y - b.y),
      zoom: cam.desiredDist,
    };
    dragging = false;
    canvas.classList.remove('dragging');
  }
});

canvas.addEventListener('pointermove', (e) => {
  const prev = pointers.get(e.pointerId);
  if (prev) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (pointers.size === 2 && pinchStart) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinchStart.dist > 8) {
      const m = MODE[state.scaleMode];
      cam.desiredDist = clamp(pinchStart.zoom * (pinchStart.dist / d), m.minZoom, m.maxZoom);
    }
    return;
  }

  if (dragging && prev) {
    const dx = e.clientX - lastPointer.x;
    const dy = e.clientY - lastPointer.y;
    dragMoved += Math.abs(dx) + Math.abs(dy);
    lastPointer = { x: e.clientX, y: e.clientY };
    if (dragMoved > 2) panBy(dx, dy);     // grab-the-world: content follows the cursor
  } else {
    state.hover = hitTest(e.clientX, e.clientY);
    canvas.classList.toggle('hovering', !!state.hover);
  }
});

function endPointer(e) {
  const wasDragging = dragging;
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinchStart = null;
  // one finger left after a pinch → resume dragging from where it is
  if (pointers.size === 1 && e.pointerType !== 'mouse') {
    const [rest] = [...pointers.entries()];
    dragging = true;
    lastPointer = { x: rest[1].x, y: rest[1].y };
    return;
  }
  if (pointers.size === 0) {
    dragging = false;
    canvas.classList.remove('dragging');
    // a tap/click without drag selects the body under the pointer
    if (wasDragging && dragMoved < 6) {
      const hit = hitTest(e.clientX, e.clientY);
      if (hit) selectBody(hit);
    }
    state.hover = hitTest(e.clientX, e.clientY);
    canvas.classList.toggle('hovering', !!state.hover);
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const m = MODE[state.scaleMode];
  cam.desiredDist = clamp(cam.desiredDist * Math.exp(e.deltaY * 0.0011), m.minZoom, m.maxZoom);
}, { passive: false });

// right-drag orbits the camera around its target
let orbitDrag = null;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  if (e.button === 2) {
    canvas.setPointerCapture(e.pointerId);
    orbitDrag = { x: e.clientX, y: e.clientY };
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (!orbitDrag) return;
  const dx = e.clientX - orbitDrag.x, dy = e.clientY - orbitDrag.y;
  orbitDrag = { x: e.clientX, y: e.clientY };
  cam.yaw += dx * 0.0052;
  cam.pitch = clamp(cam.pitch - dy * 0.0052, -1.45, 1.5);
});
window.addEventListener('pointerup', (e) => {
  if (e.button === 2) orbitDrag = null;
});

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') return;
  const k = e.key;
  if (k === ' ') {
    e.preventDefault();
    togglePlay();
  } else if (k === 'r' || k === 'R') {
    resetView();
  } else if (k === 'Escape') {
    freeCamera();
    closeInspector();
  } else if (k >= '1' && k <= '8') {
    selectBody(PLANETS[+k - 1]);
  } else if (k === '0' || k === '9' || k === 's' || k === 'S') {
    selectBody(SUN);
  } else if (k === 'v' || k === 'V') {
    setScaleMode(state.scaleMode === 'visual' ? 'true' : 'visual');
  } else if (k === 'g' || k === 'G') {
    toggleOverlay('grid');
  } else if (k === 'ArrowUp') {
    shiftSpeed(1);
  } else if (k === 'ArrowDown') {
    shiftSpeed(-1);
  }
});

/* ============================================================
   10. UI — DOCK, INSPECTOR, TIME BAR, TOGGLES
   ============================================================ */

const $ = (id) => document.getElementById(id);

/* ---- Quick-jump dock ---- */

const dock = $('dock');
const DOCK_BODIES = [SUN, ...PLANETS];
for (const b of DOCK_BODIES) {
  const btn = document.createElement('button');
  btn.className = 'dock-btn';
  btn.dataset.body = b.id;
  btn.innerHTML = `<span class="glyph">${b.glyph}</span><span>${b.name}</span>`;
  btn.addEventListener('click', () => selectBody(b));
  dock.appendChild(btn);
}

function updateDock() {
  for (const btn of dock.children) {
    const b = BODY_BY_ID[btn.dataset.body];
    btn.classList.toggle('active', state.following === b || (state.selection === b && !state.following));
  }
}

/* ---- Focus / selection ---- */

function selectBody(body) {
  state.selection = body;
  state.following = body;

  const m = MODE[state.scaleMode];
  const r = bodyRadiusWorld(body);
  const zoom = body.isStar ? r * 9 : r * 14;
  cam.desiredDist = clamp(Math.max(zoom, m.minZoom * 1.5), m.minZoom, m.maxZoom);

  openInspector(body);
  updateDock();
}

function freeCamera() {
  state.following = null;
  cam.desiredTarget = [...cam.target]; // stay where we are, stop tracking
  updateDock();
}

function resetView() {
  state.following = null;
  state.selection = null;
  cam.desiredTarget = [0, 0, 0];
  cam.desiredDist = MODE[state.scaleMode].defaultDist;
  cam.yaw = -1.15;
  cam.pitch = 0.92;
  closeInspector();
  updateDock();
}

/* ---- Inspector drawer ---- */

const inspector = $('inspector');

function openInspector(body) {
  $('inspGlyph').textContent = body.glyph;
  $('inspName').textContent = body.name;
  $('inspClass').textContent = body.classification;
  $('inspOverview').textContent = body.overview;
  $('inspFact').textContent = body.fact;
  $('tTemp').textContent = body.temp;
  $('tDay').textContent = body.day;
  $('tYear').textContent = body.year;
  $('tMoons').textContent = String(body.moons);
  inspector.dataset.open = 'true';
  updateTelemetry();
}

function closeInspector() {
  inspector.dataset.open = 'false';
  state.selection = null;
  updateDock();
}

$('inspClose').addEventListener('click', closeInspector);

function updateTelemetry() {
  const b = state.selection;
  if (!b || inspector.dataset.open !== 'true') return;

  const parentName = b.parent ? BODY_BY_ID[b.parent].name : null;
  document.querySelector('.telemetry .row dt').textContent = parentName
    ? `Distance from ${parentName}`
    : 'Distance from Sun';

  if (b.isStar) {
    $('tDist').textContent = '—';
    $('tDistKm').textContent = '—';
    $('tVel').textContent = '—';
    return;
  }

  if (b.parent) {
    // moon: distance from its parent world
    const km = b.distKm;
    $('tDist').textContent = Math.round(km).toLocaleString('en-US') + ' km';
    $('tDistKm').textContent = fmt(km / 1e6, 3);
    const v = TAU * km / (b.periodDays * 86400); // circular approx
    $('tVel').textContent = fmt(v, 2) + ' km/s';
    return;
  }

  const rAU = b._rAU;
  $('tDist').textContent = fmt(rAU, 4) + ' AU';
  $('tDistKm').textContent = fmt(rAU * AU_MKM, 1);
  const v = orbitalVelocity(rAU, b.elements.a);
  $('tVel').textContent = v ? fmt(v, 2) + ' km/s' : '—';
}

/* ---- Time bar ---- */

const btnPlay = $('btnPlay');
const btnRev = $('btnRev');
const speedSlider = $('speedSlider');

function togglePlay() {
  state.paused = !state.paused;
  $('iconPlay').style.display = state.paused ? 'block' : 'none';
  $('iconPause').style.display = state.paused ? 'none' : 'block';
}
btnPlay.addEventListener('click', togglePlay);

btnRev.addEventListener('click', () => {
  state.reversed = !state.reversed;
  btnRev.classList.toggle('reversed', state.reversed);
  updateSpeedReadout();
});

function sliderToSpeed(v) { return Math.pow(10, v); }
function speedToSlider(s) { return Math.log10(Math.max(s, 0.1)); }

speedSlider.addEventListener('input', () => {
  state.speed = sliderToSpeed(parseFloat(speedSlider.value));
  syncChips();
  updateSpeedReadout();
});

function formatSpeed(spd) {
  const dir = state.reversed ? 'reversed · ' : '';
  const s = Math.abs(spd);
  if (s >= 365.25) return dir + fmt(s / 365.25, 2) + ' yr/s';
  if (s >= 30.44) return dir + fmt(s / 30.44, 2) + ' mo/s';
  if (s >= 7) return dir + fmt(s / 7, 2) + ' wk/s';
  return dir + fmt(s, s < 1 ? 2 : 1) + ' d/s';
}

function updateSpeedReadout() {
  $('speedReadout').textContent = formatSpeed(state.speed);
}

function syncChips() {
  for (const chip of document.querySelectorAll('.chip')) {
    const v = parseFloat(chip.dataset.speed);
    chip.classList.toggle('active', Math.abs(speedToSlider(v) - parseFloat(speedSlider.value)) < 0.01 && !state.reversed);
  }
}

for (const chip of document.querySelectorAll('.chip')) {
  chip.addEventListener('click', () => {
    const v = parseFloat(chip.dataset.speed);
    state.speed = v;
    state.reversed = false;
    btnRev.classList.remove('reversed');
    speedSlider.value = String(speedToSlider(v));
    syncChips();
    updateSpeedReadout();
  });
}

function shiftSpeed(dir) {
  const v = clamp(parseFloat(speedSlider.value) + dir * 0.15, -1, 4);
  speedSlider.value = String(v);
  state.speed = sliderToSpeed(v);
  syncChips();
  updateSpeedReadout();
}

function updateClock() {
  const ms = J2000_MS + state.simDays * 86400000;
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const mo = String(d.getUTCMonth() + 1).padStart(2, '0');
  const da = String(d.getUTCDate()).padStart(2, '0');
  $('dateDisplay').textContent = `${y}-${mo}-${da}`;
}

/* ---- Overlay toggles ---- */

function toggleOverlay(key) {
  state.overlays[key] = !state.overlays[key];
  const map = { orbits: 'tgOrbits', labels: 'tgLabels', belt: 'tgBelt', grid: 'tgGrid' };
  $(map[key]).checked = state.overlays[key];
}
for (const [key, id] of Object.entries({ orbits: 'tgOrbits', labels: 'tgLabels', belt: 'tgBelt', grid: 'tgGrid' })) {
  $(id).addEventListener('change', (e) => { state.overlays[key] = e.target.checked; });
}

/* ---- Scale toggle ---- */

function setScaleMode(mode) {
  if (mode === state.scaleMode) return;
  state.scaleMode = mode;
  for (const btn of document.querySelectorAll('.seg-btn')) {
    btn.classList.toggle('active', btn.dataset.scale === mode);
  }
  const m = MODE[mode];
  if (state.following) {
    const r = bodyRadiusWorld(state.following);
    cam.desiredDist = clamp(Math.max(state.following.isStar ? r * 9 : r * 14, m.minZoom * 1.5), m.minZoom, m.maxZoom);
  } else {
    cam.desiredDist = m.defaultDist;
    cam.desiredTarget = [0, 0, 0];
    cam.target = [0, 0, 0];
    cam.dist = m.defaultDist;
  }
}
for (const btn of document.querySelectorAll('.seg-btn')) {
  btn.addEventListener('click', () => setScaleMode(btn.dataset.scale));
}

/* ---- Reset button ---- */

$('btnReset').addEventListener('click', resetView);

/* ---- Hint auto-hide ---- */

setTimeout(() => $('hint').classList.add('hidden'), 9000);

/* ============================================================
   11. MAIN LOOP & BOOTSTRAP
   ============================================================ */

let lastT = performance.now();

function frame(now) {
  const dt = clamp((now - lastT) / 1000, 0, 0.1);
  lastT = now;

  // advance the simulation clock
  if (!state.paused) {
    const signed = state.reversed ? -state.speed : state.speed;
    state.simDays += dt * signed;
  }

  // camera tracks its subject
  if (state.following && state.following._pos) {
    cam.desiredTarget = [...state.following._pos];
  }

  smoothCamera(dt);
  render(now / 1000, dt);
  updateClock();
  updateTelemetry();

  requestAnimationFrame(frame);
}

// running at 1 month/s from today's real date — Space or Play/Pause controls the clock
$('iconPlay').style.display = 'none';
$('iconPause').style.display = 'block';
updateSpeedReadout();
updateClock();
updateDock();
requestAnimationFrame(frame);
