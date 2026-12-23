'use strict';
/* Pasar Malam GP — track geometry.
   The circuit is a closed Catmull-Rom spline through hand-placed control
   points: a night-market loop with a ferris-wheel hairpin, a stall-lined
   back straight and a lantern S-bend. Everything (road ribbon, kerbs,
   start grid, item boxes, coins, minimap, AI racing line, lap progress)
   derives from the same sampled centreline, so the picture and the rules
   can never disagree. */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TRACK = (() => {
  // Control points, world units. Start/finish sits on the southern straight.
  const ctrl = [
    [0, 620], [520, 640], [980, 560], [1240, 300], [1180, -40],
    [860, -190], [880, -560], [560, -820], [120, -760], [-60, -420],
    [-420, -300], [-820, -430], [-1120, -180], [-1080, 240],
    [-760, 470], [-380, 560],
  ];
  const SAMPLES_PER_SEG = 42;
  const pts = [];
  const n = ctrl.length;
  for (let i = 0; i < n; i++) {
    const p0 = ctrl[(i - 1 + n) % n], p1 = ctrl[i];
    const p2 = ctrl[(i + 1) % n], p3 = ctrl[(i + 2) % n];
    for (let j = 0; j < SAMPLES_PER_SEG; j++) {
      const t = j / SAMPLES_PER_SEG, t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
        (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
        (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
        (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
        (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      pts.push({ x, y });
    }
  }
  const N = pts.length;
  // Tangents, normals, cumulative length.
  let length = 0;
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[(i + 1) % N], c = pts[(i - 1 + N) % N];
    let tx = b.x - c.x, ty = b.y - c.y;
    const m = Math.hypot(tx, ty) || 1; tx /= m; ty /= m;
    a.tx = tx; a.ty = ty; a.nx = -ty; a.ny = tx;
    a.s = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  const HALF = 96; // road half-width

  function at(indexFloat) {
    const i = ((Math.floor(indexFloat) % N) + N) % N;
    const f = indexFloat - Math.floor(indexFloat);
    const a = pts[i], b = pts[(i + 1) % N];
    return {
      x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f,
      tx: a.tx, ty: a.ty, nx: a.nx, ny: a.ny, i,
    };
  }
  // Nearest centreline sample near a hint index (karts move continuously,
  // so a local window search is exact enough and fast).
  function nearest(x, y, hint) {
    let best = hint, bd = Infinity;
    for (let k = -26; k <= 26; k++) {
      const i = (((hint + k) % N) + N) % N;
      const dx = pts[i].x - x, dy = pts[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    const p = pts[best];
    const lateral = (x - p.x) * p.nx + (y - p.y) * p.ny;
    return { index: best, dist: Math.sqrt(bd), lateral };
  }
  function nearestGlobal(x, y) {
    let best = 0, bd = Infinity;
    for (let i = 0; i < N; i += 4) {
      const dx = pts[i].x - x, dy = pts[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    return nearest(x, y, best);
  }

  // Deterministic decoration placement, kept off the road.
  const rng = mulberry32(20261222);
  const stalls = [], palms = [], lanterns = [], crowd = [], crates = [];
  const stallHues = ['#ff5d73', '#ffb340', '#3fd0c9', '#9b7bff', '#ff8fab', '#7bd88f'];
  for (let tries = 0; tries < 900 && stalls.length < 46; tries++) {
    const p = pts[Math.floor(rng() * N)];
    const side = rng() < 0.5 ? -1 : 1;
    const off = HALF + 70 + rng() * 190;
    const x = p.x + p.nx * off * side, y = p.y + p.ny * off * side;
    if (nearestGlobal(x, y).dist < HALF + 46) continue;
    if (stalls.some(s => Math.hypot(s.x - x, s.y - y) < 150)) continue;
    stalls.push({ x, y, rot: Math.atan2(p.ty, p.tx) + (side > 0 ? 0 : Math.PI),
      hue: stallHues[Math.floor(rng() * stallHues.length)], w: 92 + rng() * 44 });
  }
  for (let tries = 0; tries < 700 && palms.length < 70; tries++) {
    const p = pts[Math.floor(rng() * N)];
    const side = rng() < 0.5 ? -1 : 1;
    const off = HALF + 34 + rng() * 320;
    const x = p.x + p.nx * off * side, y = p.y + p.ny * off * side;
    if (nearestGlobal(x, y).dist < HALF + 26) continue;
    palms.push({ x, y, r: 30 + rng() * 26, lean: rng() * Math.PI * 2 });
  }
  for (let i = 0; i < N; i += 14) {
    const p = pts[i];
    for (const side of [-1, 1]) {
      lanterns.push({ x: p.x + p.nx * (HALF + 16) * side,
        y: p.y + p.ny * (HALF + 16) * side,
        hue: stallHues[(i / 14 + (side > 0 ? 3 : 0)) % stallHues.length | 0] });
    }
  }
  for (let tries = 0; tries < 500 && crowd.length < 260; tries++) {
    const p = pts[Math.floor(rng() * N)];
    const side = rng() < 0.5 ? -1 : 1;
    const off = HALF + 22 + rng() * 60;
    const x = p.x + p.nx * off * side, y = p.y + p.ny * off * side;
    if (nearestGlobal(x, y).dist < HALF + 14) continue;
    crowd.push({ x, y, hue: stallHues[Math.floor(rng() * stallHues.length)],
      phase: rng() * Math.PI * 2 });
  }
  for (let tries = 0; tries < 300 && crates.length < 40; tries++) {
    const p = pts[Math.floor(rng() * N)];
    const side = rng() < 0.5 ? -1 : 1;
    const off = HALF + 30 + rng() * 90;
    const x = p.x + p.nx * off * side, y = p.y + p.ny * off * side;
    if (nearestGlobal(x, y).dist < HALF + 18) continue;
    crates.push({ x, y, rot: rng() * Math.PI });
  }
  // The bianglala (ferris wheel) anchors the infield north-east.
  const wheel = { x: 430, y: -330, r: 210 };
  // Item-box rows and coin arcs, fixed to the centreline.
  const itemRows = [0.10, 0.30, 0.52, 0.74, 0.90].map(f => Math.floor(f * N));
  const coinArcs = [0.05, 0.20, 0.40, 0.63, 0.83].map(f => Math.floor(f * N));

  return { pts, N, length, HALF, at, nearest, nearestGlobal,
    stalls, palms, lanterns, crowd, crates, wheel, itemRows, coinArcs };
})();
