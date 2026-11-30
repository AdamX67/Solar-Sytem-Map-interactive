// Smoke test: runs the full app.js inside a stubbed DOM/canvas
// to catch runtime errors in the render loop and UI wiring.
// Run with:  node tests/test-app.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

/* ---------- canvas 2d context stub ---------- */
function makeCtx() {
  const noop = () => {};
  const grad = { addColorStop: noop };
  return new Proxy({
    createRadialGradient: () => grad,
    createLinearGradient: () => grad,
    measureText: () => ({ width: 10 }),
    canvas: null,
  }, {
    get(t, k) {
      if (k in t) return t[k];
      return noop;                       // every drawing call is a no-op
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}

/* ---------- DOM element stubs ---------- */
class El {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase();
    this.style = {};
    this.dataset = {};
    this.children = [];
    this.listeners = {};
    this.className = '';
    this._html = '';
    this.textContent = '';
    this.value = '1.483';
    this.checked = true;
    this.width = 800;
    this.height = 600;
    const self = this;
    this.classList = {
      add: () => {}, remove: () => {}, contains: () => false,
      toggle: () => {},
    };
  }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  appendChild(c) { this.children.push(c); return c; }
  set innerHTML(v) { this._html = v; }
  get innerHTML() { return this._html; }
  querySelector() { return new El(); }
  setPointerCapture() {}
  getContext() { return makeCtx(); }
  fire(type, ev = {}) {
    ev.preventDefault ||= () => {};
    ev.target ||= this;
    for (const fn of this.listeners[type] || []) fn(ev);
  }
}

const byId = {};
const chips = ['1', '7', '30.44', '365.25'].map(s => { const e = new El('button'); e.dataset.speed = s; return e; });
const segBtns = ['visual', 'true'].map(s => { const e = new El('button'); e.dataset.scale = s; return e; });

const doc = {
  getElementById: (id) => (byId[id] ||= new El('div')),
  createElement: (tag) => new El(tag),
  querySelector: () => new El('div'),
  querySelectorAll: (sel) => (sel === '.chip' ? chips : sel === '.seg-btn' ? segBtns : []),
};

/* ---------- window / RAF stubs ---------- */
const winListeners = {};
let rafCb = null;
const win = {
  innerWidth: 1280,
  innerHeight: 800,
  devicePixelRatio: 1,
  addEventListener: (t, fn) => (winListeners[t] ||= []).push(fn),
};

let simTime = 0;
const sandbox = {
  document: doc,
  window: win,
  performance: { now: () => simTime },
  requestAnimationFrame: (fn) => { rafCb = fn; },
  setTimeout: () => 0,
  console,
  Math, Date, Object, Array, JSON, Number, String, Boolean, Proxy, Map, Set,
  parseFloat, parseInt, isNaN,
};
sandbox.globalThis = sandbox;

vm.createContext(sandbox);

let fails = 0;
function check(name, fn) {
  try { fn(); console.log('  ok  ' + name); }
  catch (e) { console.log('FAIL  ' + name + '  → ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); fails++; }
}

check('app.js loads & bootstraps without throwing', () => {
  vm.runInContext(src, sandbox, { filename: 'app.js' });
  if (!rafCb) throw new Error('RAF callback was never scheduled');
});

check('render loop runs 30 frames in visual mode', () => {
  for (let i = 0; i < 30; i++) { simTime += 16.7; rafCb(simTime); }
});

check('keyboard: 1–8 select planets, 0 selects Sun', () => {
  for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '0']) {
    (winListeners.keydown || []).forEach(fn => fn({ key: k, target: { tagName: 'BODY' }, preventDefault() {} }));
    simTime += 16.7; rafCb(simTime);
  }
});

check('keyboard: Space pauses, ArrowUp/Down shift speed', () => {
  for (const k of [' ', 'ArrowUp', 'ArrowUp', 'ArrowDown']) {
    (winListeners.keydown || []).forEach(fn => fn({ key: k, target: { tagName: 'BODY' }, preventDefault() {} }));
    simTime += 16.7; rafCb(simTime);
  }
});

check('scale toggle to TRUE, render 20 frames, toggle back', () => {
  (winListeners.keydown || []).forEach(fn => fn({ key: 'v', target: { tagName: 'BODY' }, preventDefault() {} }));
  for (let i = 0; i < 20; i++) { simTime += 16.7; rafCb(simTime); }
  (winListeners.keydown || []).forEach(fn => fn({ key: 'v', target: { tagName: 'BODY' }, preventDefault() {} }));
  for (let i = 0; i < 5; i++) { simTime += 16.7; rafCb(simTime); }
});

check('R resets, Esc frees camera + closes drawer', () => {
  for (const k of ['r', 'Escape']) {
    (winListeners.keydown || []).forEach(fn => fn({ key: k, target: { tagName: 'BODY' }, preventDefault() {} }));
    simTime += 16.7; rafCb(simTime);
  }
});

check('pointer pan + click + wheel zoom on canvas', () => {
  const cv = byId['scene'];
  cv.fire('pointerdown', { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 640, clientY: 400 });
  for (let i = 0; i < 10; i++) {
    cv.fire('pointermove', { pointerId: 1, pointerType: 'mouse', clientX: 640 + i * 12, clientY: 400 + i * 6 });
    simTime += 16.7; rafCb(simTime);
  }
  cv.fire('pointerup', { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 750, clientY: 460 });
  cv.fire('pointermove', { pointerId: 2, pointerType: 'mouse', clientX: 600, clientY: 380 });
  cv.fire('wheel', { deltaY: -240 });
  cv.fire('wheel', { deltaY: 480 });
  simTime += 16.7; rafCb(simTime);
});

check('right-drag orbits the camera', () => {
  const cv = byId['scene'];
  cv.fire('pointerdown', { pointerId: 3, pointerType: 'mouse', button: 2, clientX: 500, clientY: 300 });
  for (let i = 0; i < 6; i++) {
    cv.fire('pointermove', { pointerId: 3, pointerType: 'mouse', clientX: 500 + i * 10, clientY: 300 - i * 8 });
    simTime += 16.7; rafCb(simTime);
  }
  (winListeners.pointerup || []).forEach(fn => fn({ button: 2 }));
});

check('two-finger pinch zoom', () => {
  const cv = byId['scene'];
  cv.fire('pointerdown', { pointerId: 10, pointerType: 'touch', button: 0, clientX: 300, clientY: 400 });
  cv.fire('pointerdown', { pointerId: 11, pointerType: 'touch', button: 0, clientX: 700, clientY: 400 });
  for (let i = 0; i < 5; i++) {
    cv.fire('pointermove', { pointerId: 10, pointerType: 'touch', clientX: 300 - i * 20, clientY: 400 });
    cv.fire('pointermove', { pointerId: 11, pointerType: 'touch', clientX: 700 + i * 20, clientY: 400 });
    simTime += 16.7; rafCb(simTime);
  }
  cv.fire('pointerup', { pointerId: 11, pointerType: 'touch', clientX: 800, clientY: 400 });
  cv.fire('pointerup', { pointerId: 10, pointerType: 'touch', clientX: 200, clientY: 400 });
});

check('dock buttons + inspector close + speed chips fire', () => {
  const dock = byId['dock'];
  for (const btn of dock.children) btn.fire('click');
  byId['inspClose'].fire('click');
  for (const chip of chips) chip.fire('click');
  for (const btn of segBtns) btn.fire('click');
  byId['btnPlay'].fire('click');
  byId['btnRev'].fire('click');
  byId['btnReset'].fire('click');
  simTime += 16.7; rafCb(simTime);
});

check('overlay toggles change state mid-flight', () => {
  for (const id of ['tgOrbits', 'tgLabels', 'tgBelt', 'tgGrid']) {
    const el = byId[id];
    el.checked = false; el.fire('change', { target: el });
    el.checked = true; el.fire('change', { target: el });
    simTime += 16.7; rafCb(simTime);
  }
});

check('time runs: 60 frames at 1 yr/s moves the date', () => {
  chips[3].fire('click');                       // 1 yr/s (also clears reverse)
  const before = byId['dateDisplay'].textContent;
  for (let i = 0; i < 60; i++) { simTime += 16.7; rafCb(simTime); }
  const after = byId['dateDisplay'].textContent;
  if (before === after) throw new Error(`date did not advance (${before})`);
  console.log('       date advanced: ' + before + ' → ' + after);
});

console.log(fails === 0 ? '\nALL SMOKE TESTS PASSED' : '\n' + fails + ' TEST(S) FAILED');
process.exit(fails ? 1 : 0);
