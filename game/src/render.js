'use strict';
/* Pasar Malam GP — all drawing. A dusk-purple fairground: striped market
   stalls, lantern strings, palms, a turning bianglala, crowd dots that
   bounce, and karts with drivers, exhaust puffs and drift sparks.
   Camera follows the player; the HUD is drawn in screen space. */

const VIEW = { w: 1280, h: 720 };

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawWorld(ctx, G, cam) {
  const T = TRACK;
  ctx.save();
  ctx.translate(VIEW.w / 2 - cam.x, VIEW.h / 2 - cam.y);
  const vx0 = cam.x - VIEW.w / 2 - 160, vx1 = cam.x + VIEW.w / 2 + 160;
  const vy0 = cam.y - VIEW.h / 2 - 160, vy1 = cam.y + VIEW.h / 2 + 160;
  const seen = p => p.x > vx0 && p.x < vx1 && p.y > vy0 && p.y < vy1;

  // Ground: deep dusk grass with mown stripes.
  ctx.fillStyle = '#1d3a2e';
  ctx.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  const stripe = 180;
  for (let x = Math.floor(vx0 / stripe) * stripe; x < vx1; x += stripe * 2) {
    ctx.fillRect(x, vy0, stripe, vy1 - vy0);
  }
  // Fairground plaza under the wheel.
  ctx.beginPath(); ctx.arc(T.wheel.x, T.wheel.y, T.wheel.r + 90, 0, Math.PI * 2);
  ctx.fillStyle = '#2c2150'; ctx.fill();
  ctx.beginPath(); ctx.arc(T.wheel.x, T.wheel.y, T.wheel.r + 90, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,179,64,0.35)'; ctx.lineWidth = 4; ctx.stroke();

  // Road ribbon: shoulder, asphalt, kerbs, centre dashes.
  const ribbon = (half, style) => {
    ctx.beginPath();
    for (let i = 0; i <= T.N; i++) {
      const p = T.pts[i % T.N];
      const x = p.x + p.nx * half, y = p.y + p.ny * half;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    for (let i = T.N; i >= 0; i--) {
      const p = T.pts[i % T.N];
      ctx.lineTo(p.x - p.nx * half, p.y - p.ny * half);
    }
    ctx.closePath(); ctx.fillStyle = style; ctx.fill();
  };
  ribbon(T.HALF + 26, '#3a2a5e');           // apron
  ribbon(T.HALF + 10, '#e8e3d8');           // kerb base
  // Red/white kerb blocks.
  for (let i = 0; i < T.N; i += 6) {
    if ((i / 6) % 2) continue;
    const a = T.pts[i], b = T.pts[(i + 6) % T.N];
    ctx.fillStyle = '#e6455a';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(a.x + a.nx * (T.HALF + 10) * s, a.y + a.ny * (T.HALF + 10) * s);
      ctx.lineTo(b.x + b.nx * (T.HALF + 10) * s, b.y + b.ny * (T.HALF + 10) * s);
      ctx.lineTo(b.x + b.nx * T.HALF * s, b.y + b.ny * T.HALF * s);
      ctx.lineTo(a.x + a.nx * T.HALF * s, a.y + a.ny * T.HALF * s);
      ctx.closePath(); ctx.fill();
    }
  }
  ribbon(T.HALF, '#33324a');                // asphalt
  ctx.strokeStyle = 'rgba(255,214,120,0.75)'; ctx.lineWidth = 5;
  ctx.setLineDash([34, 40]); ctx.beginPath();
  for (let i = 0; i <= T.N; i++) {
    const p = T.pts[i % T.N];
    i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
  }
  ctx.stroke(); ctx.setLineDash([]);

  // Start/finish chequer + banner arch.
  const s0 = T.pts[0];
  ctx.save(); ctx.translate(s0.x, s0.y); ctx.rotate(Math.atan2(s0.ty, s0.tx));
  const cell = (T.HALF * 2) / 8;
  for (let rI = 0; rI < 2; rI++) for (let cI = 0; cI < 8; cI++) {
    ctx.fillStyle = (rI + cI) % 2 ? '#14141f' : '#f4f1e8';
    ctx.fillRect(-cell / 1.4 + rI * cell / 1.4, -T.HALF + cI * cell, cell / 1.4, cell);
  }
  ctx.fillStyle = '#ffb340';
  ctx.fillRect(-8, -T.HALF - 34, 16, 22); ctx.fillRect(-8, T.HALF + 12, 16, 22);
  ctx.fillStyle = '#7a1f3d'; rr(ctx, -30, -T.HALF - 30, 60, T.HALF * 2 + 60, 10); ctx.globalAlpha = 0.001; ctx.fill(); ctx.globalAlpha = 1;
  ctx.restore();
  drawBanner(ctx, s0);

  // Coins.
  for (const c of G.coins) {
    if (c.taken || !seen(c)) continue;
    const bob = Math.sin(G.time * 4 + c.phase) * 3;
    ctx.beginPath(); ctx.arc(c.x, c.y + bob, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd34d'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#c98a12'; ctx.stroke();
    ctx.fillStyle = '#c98a12'; ctx.font = 'bold 12px system-ui';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Rp', c.x, c.y + bob + 1);
  }
  // Item boxes: glowing crates with a question lantern.
  for (const b of G.boxes) {
    if (!b.active || !seen(b)) continue;
    const bob = Math.sin(G.time * 3 + b.phase) * 4;
    ctx.save(); ctx.translate(b.x, b.y + bob); ctx.rotate(Math.sin(G.time * 2 + b.phase) * 0.14);
    ctx.shadowColor = '#3fd0c9'; ctx.shadowBlur = 18;
    rr(ctx, -17, -17, 34, 34, 7); ctx.fillStyle = '#123f4d'; ctx.fill();
    ctx.shadowBlur = 0; ctx.lineWidth = 3; ctx.strokeStyle = '#3fd0c9'; ctx.stroke();
    ctx.fillStyle = '#aef3ee'; ctx.font = 'bold 24px system-ui';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, 1);
    ctx.restore();
  }
  // Dropped petasan (firecracker mines).
  for (const m of G.mines) {
    if (!seen(m)) continue;
    ctx.save(); ctx.translate(m.x, m.y);
    ctx.fillStyle = '#c22e3e'; rr(ctx, -8, -13, 16, 26, 4); ctx.fill();
    ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.quadraticCurveTo(7, -22, 3, -27); ctx.stroke();
    if (Math.sin(G.time * 14) > 0) { ctx.fillStyle = '#ffe98a'; ctx.beginPath(); ctx.arc(3, -28, 4, 0, 7); ctx.fill(); }
    ctx.restore();
  }

  // Decor: crates, stalls, palms, lanterns, crowd, wheel.
  for (const c of T.crates) {
    if (!seen(c)) continue;
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
    ctx.fillStyle = '#8a5a33'; rr(ctx, -17, -17, 34, 34, 3); ctx.fill();
    ctx.strokeStyle = '#5f3c1f'; ctx.lineWidth = 3; ctx.strokeRect(-17, -17, 34, 34);
    ctx.beginPath(); ctx.moveTo(-17, -17); ctx.lineTo(17, 17); ctx.moveTo(17, -17); ctx.lineTo(-17, 17); ctx.stroke();
    ctx.restore();
  }
  for (const s of T.stalls) if (seen(s)) drawStall(ctx, s, G.time);
  for (const p of T.palms) if (seen(p)) drawPalm(ctx, p);
  for (const l of T.lanterns) {
    if (!seen(l)) continue;
    ctx.strokeStyle = 'rgba(20,16,40,0.8)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(l.x, l.y + 14); ctx.lineTo(l.x, l.y - 16); ctx.stroke();
    ctx.save(); ctx.shadowColor = l.hue; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.ellipse(l.x, l.y - 24, 9, 12, 0, 0, Math.PI * 2);
    ctx.fillStyle = l.hue; ctx.fill(); ctx.restore();
  }
  for (const c of T.crowd) {
    if (!seen(c)) continue;
    const bounce = Math.abs(Math.sin(G.time * 5 + c.phase)) * 4;
    ctx.beginPath(); ctx.arc(c.x, c.y - bounce, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = c.hue; ctx.fill();
    ctx.beginPath(); ctx.arc(c.x, c.y - bounce - 8, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = '#f2c79b'; ctx.fill();
  }
  if (seen({ x: T.wheel.x, y: T.wheel.y })) drawWheel(ctx, T.wheel, G.time);

  // Particles under karts, then karts sorted by y.
  for (const p of G.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.85;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = p.hue; ctx.fill();
  }
  ctx.globalAlpha = 1;
  const order = [...G.karts].sort((a, b) => a.y - b.y);
  for (const k of order) drawKart(ctx, k, G.time);
  ctx.restore();

  // Dusk vignette.
  const grad = ctx.createRadialGradient(640, 340, 380, 640, 360, 860);
  grad.addColorStop(0, 'rgba(30,10,60,0)');
  grad.addColorStop(1, 'rgba(18,6,38,0.42)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

function drawBanner(ctx, s0) {
  ctx.save(); ctx.translate(s0.x, s0.y); ctx.rotate(Math.atan2(s0.ty, s0.tx) + Math.PI / 2);
  ctx.fillStyle = '#241243';
  ctx.fillRect(-TRACK.HALF - 46, -14, 14, 28); ctx.fillRect(TRACK.HALF + 32, -14, 14, 28);
  rr(ctx, -TRACK.HALF - 40, -26, TRACK.HALF * 2 + 80, 40, 9);
  ctx.fillStyle = '#7a1f3d'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#ffb340'; ctx.stroke();
  ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 25px system-ui';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('PASAR MALAM GP', 0, -5);
  ctx.restore();
}

function drawStall(ctx, s, time) {
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot);
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; rr(ctx, -s.w / 2 + 5, -24, s.w, 58, 6); ctx.fill();
  ctx.fillStyle = '#4a2f1d'; rr(ctx, -s.w / 2, -30, s.w, 58, 6); ctx.fill();
  // Striped awning.
  const stripes = 7, sw = s.w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#f4f1e8' : s.hue;
    ctx.fillRect(-s.w / 2 + i * sw, -42, sw, 30);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(-s.w / 2, -16, s.w, 4);
  // Goods: glowing jars and fruit piles.
  for (let i = 0; i < 5; i++) {
    const gx = -s.w / 2 + 14 + i * (s.w - 28) / 4;
    ctx.beginPath(); ctx.arc(gx, 8, 8, 0, Math.PI * 2);
    ctx.fillStyle = ['#ffb340', '#ff5d73', '#7bd88f', '#ffd34d', '#3fd0c9'][i]; ctx.fill();
    ctx.beginPath(); ctx.arc(gx - 3, 5, 3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
  }
  ctx.save(); ctx.shadowColor = '#ffd34d'; ctx.shadowBlur = 12 + Math.sin(time * 3 + s.x) * 4;
  ctx.beginPath(); ctx.arc(0, -50, 6, 0, Math.PI * 2); ctx.fillStyle = '#ffe98a'; ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawPalm(ctx, p) {
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(6, 8, p.r * 0.9, p.r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 7; i++) {
    const a = p.lean + i * (Math.PI * 2 / 7);
    ctx.strokeStyle = i % 2 ? '#1f7a4d' : '#27a35f'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(Math.cos(a) * p.r * 0.7, Math.sin(a) * p.r * 0.7,
      Math.cos(a) * p.r * 1.25, Math.sin(a) * p.r * 1.25 + 9);
    ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fillStyle = '#6b4423'; ctx.fill();
  ctx.restore();
}

function drawWheel(ctx, w, time) {
  ctx.save(); ctx.translate(w.x, w.y);
  ctx.strokeStyle = '#3a2a6e'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-70, 150); ctx.lineTo(0, 0); ctx.lineTo(70, 150); ctx.stroke();
  const rot = time * 0.07;
  ctx.strokeStyle = '#ffb340'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(0, 0, w.r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,233,184,0.65)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, w.r * 0.72, 0, Math.PI * 2); ctx.stroke();
  const cabins = 12, hues = ['#ff5d73', '#3fd0c9', '#ffb340', '#9b7bff'];
  for (let i = 0; i < cabins; i++) {
    const a = rot + i * Math.PI * 2 / cabins;
    const x = Math.cos(a) * w.r, y = Math.sin(a) * w.r;
    ctx.strokeStyle = 'rgba(255,233,184,0.5)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x, y); ctx.stroke();
    ctx.save(); ctx.translate(x, y); ctx.shadowColor = hues[i % 4]; ctx.shadowBlur = 13;
    rr(ctx, -17, -4, 34, 27, 8); ctx.fillStyle = hues[i % 4]; ctx.fill(); ctx.restore();
    ctx.fillStyle = 'rgba(20,16,40,0.75)'; rr(ctx, -11, 1, 22, 11, 4); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fillStyle = '#ffe98a'; ctx.fill();
  ctx.fillStyle = '#7a1f3d'; ctx.font = 'bold 15px system-ui';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('GP', 0, 1);
  ctx.restore();
}

function drawKart(ctx, k, time) {
  ctx.save(); ctx.translate(k.x, k.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(4, 9, 27, 16, k.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(k.angle);
  // Wheels.
  ctx.fillStyle = '#14141f';
  for (const [wx, wy] of [[15, -17], [15, 17], [-16, -18], [-16, 18]]) {
    rr(ctx, wx - 8, wy - 6, 16, 12, 4); ctx.fill();
  }
  // Body.
  const grad = ctx.createLinearGradient(-24, 0, 26, 0);
  grad.addColorStop(0, k.dark); grad.addColorStop(0.55, k.hue); grad.addColorStop(1, k.light);
  rr(ctx, -25, -16, 52, 32, 13); ctx.fillStyle = grad; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(10,8,24,0.55)'; ctx.stroke();
  // Nose stripe + spoiler.
  ctx.fillStyle = '#f4f1e8'; rr(ctx, 12, -5, 15, 10, 4); ctx.fill();
  ctx.fillStyle = k.dark; rr(ctx, -30, -19, 9, 38, 3); ctx.fill();
  // Seat + driver.
  ctx.beginPath(); ctx.arc(-4, 0, 13, 0, Math.PI * 2); ctx.fillStyle = '#241243'; ctx.fill();
  ctx.beginPath(); ctx.arc(-3, 0, 10.5, 0, Math.PI * 2); ctx.fillStyle = k.suit; ctx.fill();
  ctx.beginPath(); ctx.arc(1, 0, 8.6, 0, Math.PI * 2); ctx.fillStyle = k.hue; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; rr(ctx, 2, -6.4, 7.5, 12.8, 3.5); ctx.fill();
  // Exhaust flames while boosting.
  if (k.boostT > 0) {
    const fl = 26 + Math.sin(time * 40 + k.seed) * 9;
    const fg = ctx.createLinearGradient(-28, 0, -28 - fl, 0);
    fg.addColorStop(0, '#ffe98a'); fg.addColorStop(0.5, '#ff8a3d'); fg.addColorStop(1, 'rgba(255,60,60,0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.moveTo(-27, -8); ctx.lineTo(-28 - fl, 0); ctx.lineTo(-27, 8); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // Shield bubble.
  if (k.shieldT > 0) {
    ctx.save(); ctx.translate(k.x, k.y);
    ctx.beginPath(); ctx.arc(0, 0, 38 + Math.sin(time * 6) * 2.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(63,208,201,0.16)'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(174,243,238,0.85)'; ctx.stroke();
    ctx.restore();
  }
  // Stun stars.
  if (k.stunT > 0) {
    ctx.save(); ctx.translate(k.x, k.y - 30);
    ctx.fillStyle = '#ffe98a'; ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = time * 7 + i * 2.1;
      ctx.fillText('✦', Math.cos(a) * 17, Math.sin(a) * 6);
    }
    ctx.restore();
  }
  // Name plate for the player and the current leader.
  if (k.isPlayer || k.place === 1) {
    ctx.save(); ctx.translate(k.x, k.y - 46);
    ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center';
    const label = k.isPlayer ? '▼ YOU' : '▼ ' + k.name;
    const w = ctx.measureText(label).width + 18;
    rr(ctx, -w / 2, -13, w, 24, 12);
    ctx.fillStyle = k.isPlayer ? 'rgba(18,63,77,0.88)' : 'rgba(58,30,8,0.88)'; ctx.fill();
    ctx.fillStyle = k.isPlayer ? '#aef3ee' : '#ffd34d';
    ctx.textBaseline = 'middle'; ctx.fillText(label, 0, 0);
    ctx.restore();
  }
}
