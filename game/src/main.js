'use strict';
/* Pasar Malam GP — race logic.
   8 karts, 5 laps around the night-market circuit. Items: Sambal Boost,
   Payung Shield, Petasan mine, Magnet Koin. Drift to charge a boost,
   cut across the grass and you slow down, cross the line first to win.
   Screens: menu -> countdown -> race -> results. Keys: arrows/WASD drive,
   Shift/Space drift, E or Enter use item, P pause, M mute, R restart. */

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const LAPS = 5;
const RACERS = [
  { name: 'Sinta',   hue: '#12b5a5', dark: '#0a6e64', light: '#5fe8d8', suit: '#083f4d' },
  { name: 'Bimo',    hue: '#ff5d73', dark: '#b02a3e', light: '#ffa3b1', suit: '#5e1220' },
  { name: 'Rara',    hue: '#ffb340', dark: '#b97a14', light: '#ffd98a', suit: '#5e3d08' },
  { name: 'Dimas',   hue: '#9b7bff', dark: '#5f3fb8', light: '#c9b3ff', suit: '#2e1a5e' },
  { name: 'Ayu',     hue: '#ff8fab', dark: '#c2507a', light: '#ffc2d4', suit: '#5e1e38' },
  { name: 'Galih',   hue: '#7bd88f', dark: '#3d9950', light: '#b5efc2', suit: '#174d26' },
  { name: 'Nadia',   hue: '#4da3ff', dark: '#2563b8', light: '#a3ccff', suit: '#122f5e' },
  { name: 'Rizky',   hue: '#f4f1e8', dark: '#9a9484', light: '#ffffff', suit: '#3d3a30' },
];
const ITEMS = [
  { id: 'boost',  label: 'SAMBAL BOOST', icon: '🌶', hue: '#ff5d3d' },
  { id: 'shield', label: 'PAYUNG SHIELD', icon: '☂', hue: '#3fd0c9' },
  { id: 'mine',   label: 'PETASAN', icon: '🧨', hue: '#e6455a' },
  { id: 'magnet', label: 'MAGNET KOIN', icon: '🧲', hue: '#ffd34d' },
];
const DIFFS = [
  { name: 'SANTAI', aiTop: 0.86, aiSkill: 0.82 },
  { name: 'RAMAI', aiTop: 0.94, aiSkill: 0.92 },
  { name: 'JAGOAN', aiTop: 1.0, aiSkill: 1.0 },
];

const G = {
  screen: 'menu', time: 0, raceTime: 0, countT: 0, diff: 1,
  karts: [], boxes: [], coins: [], mines: [], particles: [],
  message: '', messageT: 0, cam: { x: 0, y: 0 }, paused: false,
  finishedAt: 0, results: [], rng: mulberry32(777),
};
const keys = {};
let itemQueued = false;

function gridSlot(slot) {
  // Two columns behind the start line, pole on the inside.
  const row = Math.floor(slot / 2), col = slot % 2;
  const back = 70 + row * 86;
  const p = TRACK.at(-back / (TRACK.length / TRACK.N));
  const lat = col === 0 ? -42 : 42;
  return { x: p.x + p.nx * lat, y: p.y + p.ny * lat,
    angle: Math.atan2(p.ty, p.tx), index: p.i };
}

function resetRace() {
  G.rng = mulberry32(1000 + G.diff * 131);
  G.karts = RACERS.map((r, i) => {
    const slot = i === 0 ? 5 : (i < 5 ? i - 1 : i); // player starts 6th: a race to run
    const g = gridSlot(slot);
    return { ...r, isPlayer: i === 0, seed: i * 17.3,
      x: g.x, y: g.y, angle: g.angle, vx: 0, vy: 0, speed: 0,
      index: g.index, progress: -slot, lap: 1, place: slot + 1,
      item: null, boostT: 0, shieldT: 0, stunT: 0, magnetT: 0,
      driftCharge: 0, drifting: false, coins: 0, finished: false,
      finishTime: 0, lapStart: 0, bestLap: 0, aiLane: (G.rng() - 0.5) * 90,
      aiWobble: G.rng() * Math.PI * 2, itemCd: 2 + G.rng() * 4 };
  });
  G.boxes = [];
  for (const row of TRACK.itemRows) {
    for (const lat of [-52, 0, 52]) {
      const p = TRACK.at(row);
      G.boxes.push({ x: p.x + p.nx * lat, y: p.y + p.ny * lat,
        active: true, respawnT: 0, phase: G.rng() * 6 });
    }
  }
  G.coins = [];
  for (const arc of TRACK.coinArcs) {
    for (let j = 0; j < 7; j++) {
      const p = TRACK.at(arc + j * 7);
      const lat = Math.sin(j / 6 * Math.PI) * 56 - 28;
      G.coins.push({ x: p.x + p.nx * lat, y: p.y + p.ny * lat,
        taken: false, phase: G.rng() * 6 });
    }
  }
  G.mines = []; G.particles = []; G.results = [];
  G.raceTime = 0; G.countT = 3.6; G.screen = 'count'; G.paused = false;
  G.message = ''; G.messageT = 0;
  const pl = player();
  G.cam.x = pl.x; G.cam.y = pl.y;
}
const player = () => G.karts[0];
function say(msg, dur) { G.message = msg; G.messageT = dur || 2.2; }
function puff(x, y, hue, n, spd, r) {
  for (let i = 0; i < n; i++) {
    const a = G.rng() * Math.PI * 2, v = (0.3 + G.rng() * 0.7) * spd;
    G.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.5 + G.rng() * 0.5, maxLife: 1, r: r * (0.6 + G.rng() * 0.8), hue });
  }
}

function giveItem(k) {
  // Trailing karts draw stronger items — the comeback stays honest.
  const roll = G.rng();
  const back = (k.place - 1) / 7;
  let item;
  if (roll < 0.30 + back * 0.25) item = ITEMS[0];
  else if (roll < 0.55) item = ITEMS[1];
  else if (roll < 0.80) item = ITEMS[2];
  else item = ITEMS[3];
  k.item = item;
  if (k.isPlayer) { SND.pickup(); say(item.icon + ' ' + item.label + ' — press E', 1.8); }
}

function useItem(k) {
  if (!k.item || k.stunT > 0 || k.finished) return;
  const id = k.item.id; k.item = null;
  if (id === 'boost') {
    k.boostT = Math.max(k.boostT, 1.5);
    puff(k.x, k.y, '#ff8a3d', 16, 130, 7);
    if (k.isPlayer) SND.boost();
  } else if (id === 'shield') {
    k.shieldT = 7;
    if (k.isPlayer) SND.shield();
  } else if (id === 'mine') {
    G.mines.push({ x: k.x - Math.cos(k.angle) * 46, y: k.y - Math.sin(k.angle) * 46,
      owner: k, armT: 0.9 });
    if (k.isPlayer) SND.drop();
  } else if (id === 'magnet') {
    k.magnetT = 6;
    if (k.isPlayer) { SND.pickup(); say('🧲 Coins fly to you!', 1.6); }
  }
}

function stun(k, byMine) {
  if (k.shieldT > 0) {
    k.shieldT = 0;
    puff(k.x, k.y, '#aef3ee', 18, 160, 6);
    if (k.isPlayer) { SND.shield(); say('☂ Shield saved you!', 1.6); }
    return;
  }
  k.stunT = 1.5; k.boostT = 0; k.driftCharge = 0;
  k.vx *= 0.25; k.vy *= 0.25;
  puff(k.x, k.y, '#ffe98a', 22, 190, 7);
  if (k.isPlayer) { SND.stun(); say(byMine ? '🧨 Petasan! You spun out' : 'Spun out!', 1.8); }
}

function driveKart(k, input, dt) {
  const diff = DIFFS[G.diff];
  const near = TRACK.nearest(k.x, k.y, k.index);
  k.index = near.index;
  const offroad = Math.abs(near.lateral) > TRACK.HALF - 6;
  k.offroad = offroad;
  let top = k.isPlayer ? 468 : 468 * diff.aiTop * (0.97 + (k.seed % 5) * 0.012);
  // Gentle rubber-band keeps the pack honest without deciding the race.
  if (!k.isPlayer) {
    const gap = player().progress - k.progress;
    top *= 1 + Math.max(-0.045, Math.min(0.06, gap / 9000));
  }
  if (k.boostT > 0) { top *= 1.38; k.boostT -= dt; }
  if (offroad) top *= 0.52;
  if (k.stunT > 0) { k.stunT -= dt; top = 0; k.angle += dt * 9; }

  const fwdX = Math.cos(k.angle), fwdY = Math.sin(k.angle);
  const fwdSpeed = k.vx * fwdX + k.vy * fwdY;
  k.speed = fwdSpeed;
  if (input.throttle && k.stunT <= 0) {
    const accel = (k.boostT > 0 ? 560 : 385) * (offroad ? 0.55 : 1);
    k.vx += fwdX * accel * dt; k.vy += fwdY * accel * dt;
  }
  if (input.brake) {
    if (fwdSpeed > 30) { k.vx -= fwdX * 620 * dt; k.vy -= fwdY * 620 * dt; }
    else { k.vx -= fwdX * 190 * dt; k.vy -= fwdY * 190 * dt; }
  }
  // Steering: sharper while drifting, dead at a standstill.
  const steerAuthority = Math.min(1, Math.abs(fwdSpeed) / 150) * (fwdSpeed < 0 ? -1 : 1);
  const wantDrift = input.drift && Math.abs(input.steer) > 0 && fwdSpeed > 215 && k.stunT <= 0;
  if (wantDrift && !k.drifting) k.driftCharge = 0;
  k.drifting = wantDrift;
  if (k.drifting) {
    k.driftCharge = Math.min(1.6, k.driftCharge + dt);
    if (G.rng() < 0.75) puff(k.x - fwdX * 24, k.y - fwdY * 24,
      k.driftCharge > 0.85 ? '#ffb340' : '#aef3ee', 2, 60, 4.5);
  } else if (k.driftCharge > 0.45 && k.stunT <= 0) {
    k.boostT = Math.max(k.boostT, 0.55 + k.driftCharge * 0.55);
    if (k.isPlayer) { SND.boost(); say('Drift boost!', 0.9); }
    k.driftCharge = 0;
  } else k.driftCharge = 0;
  k.angle += input.steer * steerAuthority * (k.drifting ? 2.55 : 1.92) * dt;

  // Grip: kill sideways velocity, less while drifting or offroad.
  const nx = Math.cos(k.angle), ny = Math.sin(k.angle);
  const f = k.vx * nx + k.vy * ny;
  const latX = k.vx - nx * f, latY = k.vy - ny * f;
  const grip = k.drifting ? 2.1 : (offroad ? 4.2 : 7.5);
  const keep = Math.exp(-grip * dt);
  k.vx = nx * f + latX * keep;
  k.vy = ny * f + latY * keep;
  // Drag + top speed.
  const drag = Math.exp(-(input.throttle ? 0.16 : 0.85) * dt);
  k.vx *= drag; k.vy *= drag;
  const sp = Math.hypot(k.vx, k.vy);
  const cap = fwdSpeed < 0 ? 130 : top;
  if (sp > cap && fwdSpeed > 0) { k.vx *= cap / sp; k.vy *= cap / sp; }
  k.x += k.vx * dt; k.y += k.vy * dt;
  if (offroad && sp > 120 && G.rng() < 0.5) puff(k.x, k.y, '#8a7a5a', 2, 70, 6);
  if (k.boostT > 0 && G.rng() < 0.8) puff(k.x - nx * 28, k.y - ny * 28, '#ff8a3d', 2, 50, 6);
  if (k.shieldT > 0) k.shieldT -= dt;
  if (k.magnetT > 0) k.magnetT -= dt;
}

function aiInput(k, dt) {
  const diff = DIFFS[G.diff];
  k.aiWobble += dt * 0.35;
  const look = 9 + Math.abs(k.speed) / 26;
  const lane = k.aiLane + Math.sin(k.aiWobble) * 26;
  // Dodge a mine that sits right on the racing line.
  let dodge = 0;
  for (const m of G.mines) {
    const dx = m.x - k.x, dy = m.y - k.y;
    const ahead = dx * Math.cos(k.angle) + dy * Math.sin(k.angle);
    if (ahead > 0 && ahead < 130 && Math.abs(-dx * Math.sin(k.angle) + dy * Math.cos(k.angle)) < 44) {
      dodge = dx * Math.sin(k.angle) - dy * Math.cos(k.angle) > 0 ? 70 : -70;
    }
  }
  const p = TRACK.at(k.index + look);
  const tx = p.x + p.nx * (lane + dodge), ty = p.y + p.ny * (lane + dodge);
  let want = Math.atan2(ty - k.y, tx - k.x) - k.angle;
  while (want > Math.PI) want -= Math.PI * 2;
  while (want < -Math.PI) want += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, want * 2.4)) * diff.aiSkill;
  const sharp = Math.abs(want) > 0.62 && k.speed > 300;
  // Use items with a little theatre delay.
  k.itemCd -= dt;
  if (k.item && k.itemCd <= 0 && G.screen === 'race') {
    const straight = Math.abs(want) < 0.25;
    if (k.item.id !== 'boost' || straight) { useItem(k); k.itemCd = 3 + G.rng() * 4; }
  }
  return { throttle: !sharp, brake: sharp, steer,
    drift: Math.abs(want) > 0.5 && k.speed > 300 && diff.aiSkill > 0.85 };
}

function playerInput() {
  const left = keys.ArrowLeft || keys.KeyA, right = keys.ArrowRight || keys.KeyD;
  return {
    throttle: !!(keys.ArrowUp || keys.KeyW),
    brake: !!(keys.ArrowDown || keys.KeyS),
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    drift: !!(keys.ShiftLeft || keys.ShiftRight || keys.Space),
  };
}

function updateProgress(k) {
  const near = TRACK.nearest(k.x, k.y, k.index);
  let delta = near.index - k.index;
  if (delta > TRACK.N / 2) delta -= TRACK.N;
  if (delta < -TRACK.N / 2) delta += TRACK.N;
  k.index = near.index;
  if (G.screen === 'race' && !k.finished) {
    k.progress += delta;
    const lapNow = Math.floor(k.progress / TRACK.N) + 1;
    if (lapNow > k.lap && k.lap <= LAPS) {
      const lapTime = G.raceTime - k.lapStart;
      if (k.lap >= 1 && lapTime > 5 && (!k.bestLap || lapTime < k.bestLap)) k.bestLap = lapTime;
      k.lapStart = G.raceTime;
      k.lap = lapNow;
      if (k.isPlayer && lapNow <= LAPS) {
        SND.lap();
        say(lapNow === LAPS ? '🏁 FINAL LAP!' : 'Lap ' + lapNow + ' / ' + LAPS, 2);
      }
      if (lapNow > LAPS) finishKart(k);
    }
  }
}

function finishKart(k) {
  k.finished = true; k.finishTime = G.raceTime;
  G.results.push(k);
  if (k.isPlayer) {
    G.screen = 'results'; G.finishedAt = G.time;
    SND.finish(k.place === 1);
    // Confetti over the line.
    const hues = ['#ff5d73', '#ffb340', '#3fd0c9', '#9b7bff', '#ffd34d'];
    for (let i = 0; i < 130; i++) puff(k.x, k.y, hues[i % hues.length], 1, 340, 6);
  } else if (G.screen === 'race') {
    say(k.name + ' finished ' + ordinal(G.results.length) + '!', 1.8);
  }
}
const ordinal = n => n + (['th', 'st', 'nd', 'rd'][n % 10 > 3 || (n > 10 && n < 14) ? 0 : n % 10] || 'th');

function update(dt) {
  G.time += dt;
  if (G.messageT > 0) G.messageT -= dt;
  for (const p of G.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= Math.exp(-2.2 * dt); p.vy *= Math.exp(-2.2 * dt);
    p.life -= dt;
  }
  G.particles = G.particles.filter(p => p.life > 0);
  if (G.screen === 'menu' || G.paused) { SND.engine(0, false); return; }

  if (G.screen === 'count') {
    const before = Math.ceil(G.countT);
    G.countT -= dt;
    const after = Math.ceil(G.countT);
    if (after !== before && after >= 0) SND.count(after === 0);
    if (G.countT <= 0) { G.screen = 'race'; say('GO! 🏁', 1.2); }
    // Revving on the grid is allowed, moving is not.
    const pl = player();
    G.cam.x += (pl.x - G.cam.x) * Math.min(1, dt * 4);
    G.cam.y += (pl.y - G.cam.y) * Math.min(1, dt * 4);
    SND.engine(playerInput().throttle ? 0.55 : 0.12, true);
    return;
  }

  if (G.screen === 'race') G.raceTime += dt;
  const racing = G.screen === 'race' || G.screen === 'results';
  for (const k of G.karts) {
    const input = k.finished
      ? aiInput(k, dt)
      : (k.isPlayer && G.screen === 'race' ? playerInput() : aiInput(k, dt));
    if (k.isPlayer && itemQueued) { useItem(k); itemQueued = false; }
    driveKart(k, input, dt);
    updateProgress(k);
  }
  // Kart-on-kart: soft shove, a bump sound for the player.
  for (let i = 0; i < G.karts.length; i++) for (let j = i + 1; j < G.karts.length; j++) {
    const a = G.karts[i], b = G.karts[j];
    const dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.01 && d < 46) {
      const push = (46 - d) / 2, ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push;
      b.x += ux * push; b.y += uy * push;
      const rel = Math.abs((b.vx - a.vx) * ux + (b.vy - a.vy) * uy);
      a.vx -= ux * rel * 0.32; a.vy -= uy * rel * 0.32;
      b.vx += ux * rel * 0.32; b.vy += uy * rel * 0.32;
      if ((a.isPlayer || b.isPlayer) && rel > 90) SND.bump();
    }
  }
  // Pickups.
  for (const box of G.boxes) {
    if (!box.active) { box.respawnT -= dt; if (box.respawnT <= 0) box.active = true; continue; }
    for (const k of G.karts) {
      if (!k.item && Math.hypot(k.x - box.x, k.y - box.y) < 40) {
        box.active = false; box.respawnT = 6;
        giveItem(k);
        puff(box.x, box.y, '#3fd0c9', 12, 120, 5);
        break;
      }
    }
  }
  for (const c of G.coins) {
    if (c.taken) continue;
    for (const k of G.karts) {
      const d = Math.hypot(k.x - c.x, k.y - c.y);
      if (k.magnetT > 0 && d < 190 && d > 1) {
        c.x += (k.x - c.x) / d * 330 * dt;
        c.y += (k.y - c.y) / d * 330 * dt;
      }
      if (d < 36) {
        c.taken = true; k.coins++;
        if (k.coins % 5 === 0) k.boostT = Math.max(k.boostT, 0.7);
        if (k.isPlayer) SND.coin();
        puff(c.x, c.y, '#ffd34d', 6, 80, 4);
        break;
      }
    }
  }
  for (const m of G.mines) if (m.armT > 0) m.armT -= dt;
  G.mines = G.mines.filter(m => {
    if (m.armT > 0) return true;
    for (const k of G.karts) {
      if (k === m.owner && G.raceTime < 1) continue;
      if (Math.hypot(k.x - m.x, k.y - m.y) < 38) {
        puff(m.x, m.y, '#ff8a3d', 26, 230, 7);
        stun(k, true);
        return false;
      }
    }
    return true;
  });
  // Places by progress (finished karts keep their result order).
  const ranked = [...G.karts].sort((a, b) =>
    (b.finished - a.finished) || (b.progress - a.progress));
  ranked.forEach((k, i) => { if (!k.finished) k.place = i + 1; });
  G.results.forEach((k, i) => { k.place = i + 1; });

  const pl = player();
  const lookX = pl.x + pl.vx * 0.32, lookY = pl.y + pl.vy * 0.32;
  G.cam.x += (lookX - G.cam.x) * Math.min(1, dt * 5.5);
  G.cam.y += (lookY - G.cam.y) * Math.min(1, dt * 5.5);
  SND.engine(Math.min(1, Math.abs(pl.speed) / 520), racing);
}

/* ---------------- HUD & screens ---------------- */
function fmtTime(t) {
  if (!t && t !== 0) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}
function panel(x, y, w, h, alpha) {
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = 'rgba(18,10,40,' + (alpha || 0.72) + ')'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,179,64,0.45)'; ctx.stroke();
}
function drawHUD() {
  const pl = player();
  ctx.textBaseline = 'middle';
  // Position + lap, top-left.
  panel(22, 20, 238, 104);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 52px system-ui';
  ctx.fillText(ordinal(pl.place), 40, 58);
  ctx.font = 'bold 19px system-ui'; ctx.fillStyle = '#aef3ee';
  ctx.fillText('/ 8', 138, 66);
  ctx.font = 'bold 21px system-ui'; ctx.fillStyle = '#f4f1e8';
  ctx.fillText('LAP ' + Math.min(pl.lap, LAPS) + ' / ' + LAPS, 40, 102);
  // Race clock + best lap, top-right.
  panel(984, 20, 274, 104);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f4f1e8'; ctx.font = 'bold 34px system-ui';
  ctx.fillText(fmtTime(G.raceTime), 1236, 52);
  ctx.font = '17px system-ui'; ctx.fillStyle = '#c9b3ff';
  ctx.fillText('best lap ' + (pl.bestLap ? fmtTime(pl.bestLap) : '--:--.-'), 1236, 88);
  ctx.fillStyle = '#ffd34d'; ctx.font = 'bold 17px system-ui';
  ctx.fillText('🪙 ' + pl.coins + ' coins', 1236, 112);
  // Speed + item, bottom-right.
  panel(1010, 596, 248, 104);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 44px system-ui';
  ctx.fillText(String(Math.round(Math.abs(pl.speed) * 0.36)), 1166, 640);
  ctx.font = 'bold 16px system-ui'; ctx.fillStyle = '#c9b3ff';
  ctx.fillText('km/h', 1236, 652);
  ctx.textAlign = 'left'; ctx.font = 'bold 16px system-ui';
  if (pl.item) {
    ctx.fillStyle = pl.item.hue;
    ctx.fillText(pl.item.icon + ' ' + pl.item.label, 1028, 678);
    ctx.fillStyle = '#f4f1e8'; ctx.font = '14px system-ui';
    ctx.fillText('press E', 1196, 678);
  } else {
    ctx.fillStyle = 'rgba(244,241,232,0.55)';
    ctx.fillText('item: —  grab a ? crate', 1028, 678);
  }
  if (pl.driftCharge > 0.1) {
    rr(ctx, 1028, 604, 212, 9, 5); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill();
    rr(ctx, 1028, 604, 212 * Math.min(1, pl.driftCharge / 0.85), 9, 5);
    ctx.fillStyle = pl.driftCharge > 0.85 ? '#ffb340' : '#3fd0c9'; ctx.fill();
  }
  drawMinimap();
  drawStandings();
  if (G.messageT > 0 && G.message) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px system-ui';
    const w = ctx.measureText(G.message).width + 56;
    panel(640 - w / 2, 138, w, 56, 0.78);
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(G.message, 640, 167);
  }
  if (G.screen === 'count') {
    const n = Math.ceil(G.countT);
    ctx.textAlign = 'center';
    ctx.font = 'bold 150px system-ui';
    ctx.fillStyle = 'rgba(18,10,40,0.45)';
    ctx.beginPath(); ctx.arc(640, 330, 118, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = n === 0 ? '#7bd88f' : '#ffd34d';
    ctx.fillText(n === 0 ? 'GO!' : String(n), 640, 338);
    ctx.font = 'bold 24px system-ui'; ctx.fillStyle = '#f4f1e8';
    ctx.fillText('Hold ↑ to rev — the grid is yours at GO', 640, 492);
  }
  if (G.paused) {
    ctx.fillStyle = 'rgba(10,5,26,0.62)'; ctx.fillRect(0, 0, 1280, 720);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9b8';
    ctx.font = 'bold 58px system-ui'; ctx.fillText('PAUSED', 640, 330);
    ctx.font = '22px system-ui'; ctx.fillStyle = '#f4f1e8';
    ctx.fillText('P resume · R restart · M mute', 640, 386);
  }
}
function drawMinimap() {
  const x0 = 30, y0 = 452, w = 252, h = 238;
  panel(x0, y0, w, h, 0.62);
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of TRACK.pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const sc = Math.min((w - 34) / (maxX - minX), (h - 34) / (maxY - minY));
  const mx = x => x0 + w / 2 + (x - (minX + maxX) / 2) * sc;
  const my = y => y0 + h / 2 + (y - (minY + maxY) / 2) * sc;
  ctx.beginPath();
  TRACK.pts.forEach((p, i) => i === 0 ? ctx.moveTo(mx(p.x), my(p.y)) : ctx.lineTo(mx(p.x), my(p.y)));
  ctx.closePath();
  ctx.lineWidth = 13; ctx.strokeStyle = 'rgba(244,241,232,0.28)'; ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = '#ffb340'; ctx.stroke();
  const s = TRACK.pts[0];
  ctx.fillStyle = '#f4f1e8'; ctx.fillRect(mx(s.x) - 5, my(s.y) - 5, 10, 10);
  for (const k of G.karts) {
    ctx.beginPath(); ctx.arc(mx(k.x), my(k.y), k.isPlayer ? 7 : 5, 0, Math.PI * 2);
    ctx.fillStyle = k.hue; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = k.isPlayer ? '#ffffff' : 'rgba(10,8,24,0.7)'; ctx.stroke();
  }
}
function drawStandings() {
  const ranked = [...G.karts].sort((a, b) => a.place - b.place);
  panel(22, 140, 196, 8 * 27 + 16, 0.55);
  ctx.textAlign = 'left'; ctx.font = 'bold 16px system-ui';
  ranked.forEach((k, i) => {
    const y = 140 + 24 + i * 27;
    ctx.fillStyle = k.hue; ctx.beginPath(); ctx.arc(44, y, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = k.isPlayer ? '#aef3ee' : 'rgba(244,241,232,0.88)';
    ctx.fillText((i + 1) + '. ' + k.name + (k.finished ? ' 🏁' : ''), 60, y);
  });
}

function drawMenu() {
  // Slow orbit over the fairground behind the title.
  const t = G.time * 0.05;
  G.cam.x = Math.cos(t) * 420; G.cam.y = Math.sin(t) * 300 - 60;
  drawWorld(ctx, G, G.cam);
  ctx.fillStyle = 'rgba(12,5,30,0.52)'; ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 26px system-ui'; ctx.fillStyle = '#3fd0c9';
  ctx.fillText('🏮  KART CUP OF THE NIGHT MARKET  🏮', 640, 104);
  ctx.font = 'bold 104px system-ui';
  ctx.fillStyle = '#ffb340'; ctx.fillText('PASAR MALAM', 640, 182);
  ctx.fillStyle = '#ff5d73'; ctx.fillText('GP', 640, 282);
  ctx.font = '23px system-ui'; ctx.fillStyle = '#f4f1e8';
  ctx.fillText('8 karts · 5 laps · sambal boosts, payung shields and petasan mines', 640, 356);
  ctx.fillText('Drift the lantern bends, grab ? crates, cross the line first.', 640, 390);
  panel(390, 428, 500, 150, 0.8);
  ctx.font = 'bold 21px system-ui'; ctx.fillStyle = '#ffe9b8';
  ctx.fillText('↑ / W  drive      ↓ / S  brake      ← →  steer', 640, 462);
  ctx.fillText('SHIFT  drift (charge a boost)      E  use item', 640, 498);
  ctx.font = '19px system-ui'; ctx.fillStyle = '#c9b3ff';
  ctx.fillText('Difficulty:  ' + DIFFS.map((d, i) =>
    (i === G.diff ? '▶ ' : '') + (i + 1) + ' ' + d.name).join('    '), 640, 542);
  const pulse = 0.75 + Math.sin(G.time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.font = 'bold 34px system-ui'; ctx.fillStyle = '#7bd88f';
  ctx.fillText('PRESS ENTER OR CLICK TO RACE', 640, 640);
  ctx.globalAlpha = 1;
}

function drawResults() {
  drawWorld(ctx, G, G.cam);
  ctx.fillStyle = 'rgba(12,5,30,0.58)'; ctx.fillRect(0, 0, 1280, 720);
  const pl = player();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 30px system-ui'; ctx.fillStyle = '#3fd0c9';
  ctx.fillText('🏮 PASAR MALAM GP — RESULTS 🏮', 640, 66);
  ctx.font = 'bold 74px system-ui';
  ctx.fillStyle = pl.place === 1 ? '#ffd34d' : '#ffe9b8';
  ctx.fillText(pl.place === 1 ? '🏆 YOU WIN THE CUP!' : 'You finished ' + ordinal(pl.place), 640, 134);
  panel(360, 188, 560, 8 * 46 + 58, 0.85);
  const ranked = [...G.karts].sort((a, b) => a.place - b.place);
  ctx.font = 'bold 23px system-ui';
  ranked.forEach((k, i) => {
    const y = 188 + 44 + i * 46;
    if (k.isPlayer) {
      rr(ctx, 384, y - 20, 512, 40, 10);
      ctx.fillStyle = 'rgba(18,63,77,0.85)'; ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = i === 0 ? '#ffd34d' : '#f4f1e8';
    ctx.fillText((i + 1) + '.', 408, y);
    ctx.fillStyle = k.hue; ctx.beginPath(); ctx.arc(462, y, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = k.isPlayer ? '#aef3ee' : '#f4f1e8';
    ctx.fillText(k.name + (k.isPlayer ? ' (you)' : ''), 486, y);
    ctx.textAlign = 'right'; ctx.fillStyle = '#c9b3ff'; ctx.font = '20px system-ui';
    ctx.fillText(k.finished ? fmtTime(k.finishTime) : 'lap ' + Math.min(k.lap, LAPS) + ' · racing', 872, y);
    ctx.font = 'bold 23px system-ui';
  });
  ctx.textAlign = 'center';
  ctx.font = '20px system-ui'; ctx.fillStyle = '#f4f1e8';
  ctx.fillText('Your best lap ' + (pl.bestLap ? fmtTime(pl.bestLap) : '--') +
    ' · 🪙 ' + pl.coins + ' coins · difficulty ' + DIFFS[G.diff].name, 640, 188 + 8 * 46 + 78);
  const pulse = 0.75 + Math.sin(G.time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.font = 'bold 30px system-ui'; ctx.fillStyle = '#7bd88f';
  ctx.fillText('PRESS ENTER TO RACE AGAIN', 640, 668);
  ctx.globalAlpha = 1;
}

function draw() {
  if (G.screen === 'menu') { drawMenu(); return; }
  drawWorld(ctx, G, G.cam);
  if (G.screen === 'results') { drawResults(); return; }
  drawHUD();
}

/* ---------------- input & boot ---------------- */
window.addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  SND.ensure();
  if (e.code === 'KeyM') say(SND.toggleMute() ? '🔇 muted' : '🔊 sound on', 1.2);
  if (G.screen === 'menu') {
    if (e.code === 'Digit1') G.diff = 0;
    if (e.code === 'Digit2') G.diff = 1;
    if (e.code === 'Digit3') G.diff = 2;
    if (e.code === 'Enter') resetRace();
    return;
  }
  if (G.screen === 'results' && e.code === 'Enter') { resetRace(); return; }
  if (e.code === 'KeyP' && (G.screen === 'race' || G.screen === 'count')) G.paused = !G.paused;
  if (e.code === 'KeyR' && G.screen !== 'menu') resetRace();
  if ((e.code === 'KeyE' || e.code === 'Enter') && G.screen === 'race') itemQueued = true;
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
canvas.addEventListener('pointerdown', () => {
  SND.ensure();
  if (G.screen === 'menu' || G.screen === 'results') resetRace();
  else if (G.screen === 'race') itemQueued = true;
});

// Screenshot / demo states: ?shot=grid|race|item|finish builds a real,
// deterministic race moment so the dossier renders the game's own code.
function setupShot(kind) {
  resetRace();
  G.screen = 'race'; G.countT = 0;
  const step = (secs, aiPlayer) => {
    const n = Math.round(secs * 60);
    for (let i = 0; i < n; i++) {
      G.raceTime += 1 / 60; G.time += 1 / 60;
      for (const k of G.karts) {
        driveKart(k, aiInput(k, 1 / 60), 1 / 60);
        updateProgress(k);
      }
      const ranked = [...G.karts].sort((a, b) => b.progress - a.progress);
      ranked.forEach((k, i) => { k.place = i + 1; });
    }
  };
  if (kind === 'grid') {
    G.screen = 'count'; G.countT = 2.4; G.raceTime = 0;
    const pl = player(); G.cam.x = pl.x; G.cam.y = pl.y - 40;
  } else if (kind === 'race') {
    step(26); player().item = ITEMS[0];
    say('Lap 2 / ' + LAPS + ' — chase the lanterns!', 3);
  } else if (kind === 'item') {
    step(40);
    const pl = player();
    pl.item = ITEMS[2]; pl.shieldT = 5; pl.boostT = 1.2; pl.coins = 7;
    const rival = G.karts[1];
    G.mines.push({ x: pl.x + Math.cos(pl.angle) * 150, y: pl.y + Math.sin(pl.angle) * 150, owner: rival, armT: 0 });
    say('🧨 Petasan ahead — shield up!', 3);
  } else if (kind === 'finish') {
    step(30);
    const pl = player();
    // Park the player just past the line as winner, rivals behind.
    const p = TRACK.at(14);
    pl.x = p.x; pl.y = p.y; pl.angle = Math.atan2(p.ty, p.tx);
    pl.progress = TRACK.N * LAPS + 14; pl.lap = LAPS; pl.place = 1;
    pl.bestLap = 17.8; pl.coins = 12;
    G.raceTime = 94.2;
    finishKart(pl);
    G.karts.forEach((k, i) => { if (!k.isPlayer) { k.place = i + 1; k.lap = 5; } });
    pl.place = 1;
  }
  const pl = player();
  if (kind !== 'grid') { G.cam.x = pl.x + pl.vx * 0.2; G.cam.y = pl.y + pl.vy * 0.2; }
  draw();
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  setupShot(shot);
  window.__shotReady = true;
} else {
  // Menu backdrop needs karts on the grid.
  resetRace(); G.screen = 'menu';
  let last = performance.now();
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!G.paused) update(dt);
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
window.__game = G;
window.__resetRace = resetRace;
