// Sanity test: extracts the pure math from app.js and checks it.
// Run with:  node tests/test-math.js
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

function grab(startMarker, endMarker) {
  const i = src.indexOf(startMarker);
  const j = src.indexOf(endMarker, i);
  if (i < 0 || j < 0) throw new Error('marker not found: ' + startMarker);
  return src.slice(i, j);
}

const code =
  grab('const TAU', 'const FOV') +
  'const state = { scaleMode: "visual" };\n' +
  grab('function solveKepler', '/* ============================================================\n   5.') +
  grab('function distFn', '/* ============================================================\n   6.');

const sandbox = {};
const fn = new Function(code + `
  return { solveKepler, planetPosAU, orbitalVelocity, distFn, auToWorld, moonOffsetWorld, state };
`);
const M = fn();
const state = M.state;

let fails = 0;
function check(name, cond, detail) {
  if (cond) console.log('  ok  ' + name);
  else { console.log('FAIL  ' + name + (detail ? '  → ' + detail : '')); fails++; }
}

// --- Kepler solver: E - e·sinE == M ---
let keplerOK = true;
for (const [Mm, e] of [[0, 0.3], [1.2, 0.05], [-2.5, 0.8], [3.0, 0.95], [0.01, 0.2056]]) {
  const E = M.solveKepler(Mm, e);
  if (Math.abs(E - e * Math.sin(E) - Mm) > 1e-9) keplerOK = false;
}
check('solveKepler residuals < 1e-9', keplerOK);

// --- Earth at J2000 (2000-01-01): near perihelion (Jan 3 2000), r ≈ 0.9833 AU ---
const earth = { a: 1.00000261, e: 0.01671123, i: -0.00001531, L0: 100.46457166, longPeri: 102.93768193, longNode: 0.0 };
const p0 = M.planetPosAU(earth, 0);
const r0 = Math.hypot(...p0);
check('Earth r at J2000 ≈ 0.9833 AU (near Jan-3 perihelion)', Math.abs(r0 - 0.9833) < 0.001, 'got ' + r0.toFixed(5));

// --- Exactly one orbital period later, Earth returns to the same spot ---
const period = 365.256 * Math.pow(earth.a, 1.5); // Kepler's third law, days
const p1 = M.planetPosAU(earth, period);
const drift = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
check('Earth closes its orbit after one Kepler period (Kepler III)', drift < 1e-9, 'drift=' + drift.toExponential(2));
const driftYear = Math.hypot(...(function(){const q = M.planetPosAU(earth, 365.256); return [q[0]-p0[0], q[1]-p0[1], q[2]-p0[2]];}()));
check('365.256 d lands within 0.001 AU of the start', driftYear < 1e-3, 'drift=' + driftYear.toExponential(2));

// --- Neptune stays between 29.8 and 30.4 AU for 100 sampled dates ---
let nepOK = true;
const nep = { a: 30.06992276, e: 0.00859048, i: 1.77004347, L0: -55.12002969, longPeri: 44.96476227, longNode: 131.78422574 };
for (let d = -100000; d < 100000; d += 2000) {
  const r = Math.hypot(...M.planetPosAU(nep, d));
  if (r < 29.75 || r > 30.4) nepOK = false;
}
check('Neptune r ∈ [29.75, 30.4] AU across ±100k days', nepOK);

// --- vis-viva: circular velocity at 1 AU ≈ 29.78 km/s ---
check('orbitalVelocity(1,1) ≈ 29.78 km/s', Math.abs(M.orbitalVelocity(1, 1) - 29.7847) < 0.01);

// --- radial world mapping is consistent for orbit paths & planets ---
state.scaleMode = 'visual';
const au = [1.2, -0.5, 0.1];
const w = M.auToWorld(au);
const rw = Math.hypot(...w), rAu = Math.hypot(...au);
check('visual: |auToWorld(p)| == distFn(|p|)', Math.abs(rw - M.distFn(rAu)) < 1e-9);
check('visual: distFn(1 AU) == 100 units', Math.abs(M.distFn(1) - 100) < 1e-9);
check('visual: distFn monotonic (0.4 < 30 AU)', M.distFn(0.4) < M.distFn(30));

state.scaleMode = 'true';
const w2 = M.auToWorld(au);
check('true: |auToWorld(p)| == 149597.871·|p|', Math.abs(Math.hypot(...w2) - 149597.871 * rAu) < 1e-6);

// --- Moon offset magnitude matches configured distance ---
const moon = { visDist: 13, distKm: 384400, periodDays: 27.32, incl: 5.1, node: 0.4, phase0: 2.1 };
state.scaleMode = 'visual';
const off = M.moonOffsetWorld(moon, 123.4);
check('visual: |moon offset| == visDist (13)', Math.abs(Math.hypot(...off) - 13) < 1e-9);
state.scaleMode = 'true';
const off2 = M.moonOffsetWorld(moon, 123.4);
check('true: |moon offset| == 384.4 units (384,400 km)', Math.abs(Math.hypot(...off2) - 384.4) < 1e-9);

console.log(fails === 0 ? '\nALL MATH TESTS PASSED' : '\n' + fails + ' TEST(S) FAILED');
process.exit(fails ? 1 : 0);
