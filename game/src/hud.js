// Heads-up display: ALT/SPD/HDG readout, compass tape, mission card, minimap,
// next-hoop marker, and the title / pause / debrief overlays.
import { ISLANDS, ROUTES, WORLD } from './config.js';
import { altitudeFt, headingDeg, speedKt } from './flight.js';
import { bearingTo, distanceToRing } from './missions.js';
import { heightAt } from './terrain.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const INK = '#ffeec9', DIM = 'rgba(255,238,201,0.72)', GOLD = '#ffcf6e';

function card(ctx, x, y, wdt, hgt) {
  ctx.fillStyle = 'rgba(24,16,34,0.62)';
  ctx.strokeStyle = 'rgba(255,207,110,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, wdt, hgt, 10); ctx.fill(); ctx.stroke();
}

function bar(ctx, x, y, wdt, frac, color) {
  ctx.fillStyle = 'rgba(255,238,201,0.18)';
  ctx.beginPath(); ctx.roundRect(x, y, wdt, 8, 4); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(4, wdt * clamp(frac, 0, 1)), 8, 4); ctx.fill();
}

export function drawHud(ctx, G, w, h, proj) {
  const p = G.plane, m = G.mission;
  const u = h / 720;

  // --- ALT / SPD / HDG block, top left -----------------------------------
  card(ctx, 16 * u, 16 * u, 252 * u, 130 * u);
  ctx.textAlign = 'left';
  const rows = [
    ['ALT', `${altitudeFt(p)} ft`],
    ['SPD', `${speedKt(p)} kt`],
    ['HDG', `${String(headingDeg(p)).padStart(3, '0')}°`],
  ];
  rows.forEach(([label, value], i) => {
    const y = (48 + i * 32) * u;
    ctx.fillStyle = GOLD; ctx.font = `bold ${19 * u}px Georgia, serif`;
    ctx.fillText(label, 32 * u, y);
    ctx.fillStyle = INK; ctx.font = `bold ${25 * u}px "Courier New", monospace`;
    ctx.fillText(value, 96 * u, y);
  });
  const agl = Math.max(0, Math.round((p.y - Math.max(heightAt(p.x, p.z), 0)) * 3.281));
  ctx.fillStyle = agl < 120 && !p.onGround ? '#ff9a7a' : DIM;
  ctx.font = `${14 * u}px Georgia, serif`;
  ctx.fillText(`ground ${agl} ft · ${p.vy >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(p.vy * 197))} fpm`, 32 * u, 136 * u);

  // --- Compass tape, top centre -------------------------------------------
  const tapeW = 380 * u, tapeX = w / 2 - tapeW / 2, tapeY = 16 * u;
  card(ctx, tapeX, tapeY, tapeW, 44 * u);
  const hdg = headingDeg(p);
  ctx.textAlign = 'center';
  ctx.save();
  ctx.beginPath(); ctx.roundRect(tapeX, tapeY, tapeW, 44 * u, 10 * u); ctx.clip();
  for (let b = Math.floor((hdg - 60) / 5) * 5; b <= hdg + 60; b += 5) {
    const d = b - hdg;
    const bearing = ((b % 360) + 360) % 360;
    const x = w / 2 + d / 60 * tapeW / 2;
    if (bearing % 45 === 0) {
      const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
      ctx.fillStyle = bearing === 0 ? '#ff9a7a' : INK;
      ctx.font = `bold ${19 * u}px Georgia, serif`;
      ctx.fillText(names[bearing], x, tapeY + 30 * u);
    } else if (bearing % 30 === 0) {
      ctx.fillStyle = DIM; ctx.font = `${13 * u}px "Courier New", monospace`;
      ctx.fillText(String(Math.round(bearing / 10) % 36).padStart(2, '0'), x, tapeY + 29 * u);
    } else {
      ctx.fillStyle = DIM; ctx.fillRect(x - 1, tapeY + 26 * u, 2, 8 * u);
    }
  }
  // Next-hoop / home bug on the tape.
  const ring = m.route.rings[m.nextRing];
  const target = ring ? { x: ring.x, z: ring.z } : { x: WORLD.runway.x, z: WORLD.runway.z };
  let rel = bearingTo(m, p, target.x, target.z) - hdg;
  rel = ((rel + 540) % 360) - 180;
  if (Math.abs(rel) <= 60) {
    const x = w / 2 + rel / 60 * tapeW / 2;
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(x, tapeY + 40 * u); ctx.lineTo(x - 7 * u, tapeY + 52 * u); ctx.lineTo(x + 7 * u, tapeY + 52 * u);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(w / 2, tapeY + 4 * u); ctx.lineTo(w / 2 - 8 * u, tapeY - 8 * u); ctx.lineTo(w / 2 + 8 * u, tapeY - 8 * u);
  ctx.closePath(); ctx.fill();

  // --- Mission card, top right ---------------------------------------------
  const cardW = 286 * u, cardX = w - cardW - 16 * u;
  card(ctx, cardX, 16 * u, cardW, 150 * u);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD; ctx.font = `bold ${17 * u}px Georgia, serif`;
  ctx.fillText(m.route.name, cardX + 16 * u, 44 * u);
  ctx.fillStyle = INK; ctx.font = `${16 * u}px Georgia, serif`;
  const dist = distanceToRing(m, p);
  ctx.fillText(ring
    ? `Hoop ${m.nextRing + 1} of ${m.route.rings.length} · ${Math.round(dist)} m`
    : 'All hoops flown — land on the strip', cardX + 16 * u, 70 * u);
  const mins = Math.floor(m.elapsed / 60), secs = Math.floor(m.elapsed % 60);
  ctx.fillStyle = DIM; ctx.font = `${15 * u}px "Courier New", monospace`;
  ctx.fillText(`SCORE ${m.score}  TIME ${mins}:${String(secs).padStart(2, '0')}  WIND ${Math.round(Math.hypot(p.windX, p.windZ) * 1.944)}kt`,
    cardX + 16 * u, 94 * u);
  ctx.fillStyle = DIM; ctx.font = `${13 * u}px Georgia, serif`;
  ctx.fillText('FUEL', cardX + 16 * u, 118 * u);
  bar(ctx, cardX + 62 * u, 109 * u, cardW - 80 * u, p.fuel / 100, p.fuel < 18 ? '#ff8a5c' : GOLD);
  ctx.fillText('HULL', cardX + 16 * u, 142 * u);
  bar(ctx, cardX + 62 * u, 133 * u, cardW - 80 * u, p.hull / 100, p.hull < 35 ? '#ff6a55' : '#8fe6a8');

  // --- Centre reticle + next-hoop marker ------------------------------------
  ctx.strokeStyle = 'rgba(255,238,201,0.65)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(w / 2, h * 0.44, 13 * u, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w / 2 - 26 * u, h * 0.44); ctx.lineTo(w / 2 - 16 * u, h * 0.44);
  ctx.moveTo(w / 2 + 16 * u, h * 0.44); ctx.lineTo(w / 2 + 26 * u, h * 0.44);
  ctx.stroke();
  if (proj) {
    const pt = proj.project(target.x, ring ? ring.alt : WORLD.runway.elevation + 6, target.z);
    const label = ring ? `${Math.round(dist)} m` : 'STRIP';
    if (pt && pt.x > 30 && pt.x < w - 30 && pt.y > 70 * u && pt.y < h * 0.8) {
      ctx.save();
      ctx.translate(pt.x, pt.y); ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4;
      ctx.strokeRect(-10 * u, -10 * u, 20 * u, 20 * u);
      ctx.restore();
      ctx.fillStyle = GOLD; ctx.font = `bold ${15 * u}px "Courier New", monospace`; ctx.textAlign = 'center';
      ctx.fillText(label, pt.x, pt.y - 20 * u);
    } else {
      // Off-screen: an arrow at the screen edge pointing the way.
      const ang = Math.atan2(-(rel), 40) + (rel >= 0 ? 0 : 0);
      const ex = clamp(w / 2 + Math.sin(rel * Math.PI / 180) * w * 0.44, 44 * u, w - 44 * u);
      const ey = h * 0.4;
      ctx.save(); ctx.translate(ex, ey); ctx.rotate((rel > 0 ? 1 : -1) * Math.PI / 2 + ang * 0);
      ctx.fillStyle = GOLD;
      ctx.beginPath(); ctx.moveTo(0, -16 * u); ctx.lineTo(-11 * u, 10 * u); ctx.lineTo(11 * u, 10 * u);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = GOLD; ctx.font = `bold ${15 * u}px "Courier New", monospace`; ctx.textAlign = 'center';
      ctx.fillText(label, ex, ey + 34 * u);
    }
  }

  // --- Minimap, bottom right above the panel --------------------------------
  drawMinimap(ctx, G, w, h);

  // --- Centre message ---------------------------------------------------------
  if (m.message && G.time < m.messageUntil) {
    ctx.textAlign = 'center';
    ctx.font = `italic bold ${27 * u}px Georgia, serif`;
    ctx.fillStyle = 'rgba(24,16,34,0.55)';
    const tw = ctx.measureText(m.message).width;
    ctx.beginPath(); ctx.roundRect(w / 2 - tw / 2 - 22 * u, h * 0.155, tw + 44 * u, 46 * u, 12 * u); ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillText(m.message, w / 2, h * 0.155 + 32 * u);
  }
  if (p.stalled) {
    ctx.textAlign = 'center';
    ctx.fillStyle = Math.sin(G.time * 10) > 0 ? '#ff6a55' : '#ffb03a';
    ctx.font = `bold ${30 * u}px Georgia, serif`;
    ctx.fillText('STALL — NOSE DOWN', w / 2, h * 0.3);
  }
}

function drawMinimap(ctx, G, w, h) {
  const u = h / 720, p = G.plane, m = G.mission;
  const r = 86 * u;
  const cx = w - r - 22 * u;
  const cy = h - (G.camera === 'cockpit' ? h * 0.21 : h * 0.155) - r - 18 * u;
  const scale = r / 2950;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  ctx.fillStyle = 'rgba(18,44,66,0.88)'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  for (const isle of ISLANDS) {
    ctx.beginPath();
    ctx.arc(cx + isle.x * scale, cy - isle.z * scale, isle.r * scale, 0, 7);
    ctx.fillStyle = '#55794a'; ctx.fill();
    ctx.strokeStyle = 'rgba(217,184,120,0.8)'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  // Runway tick.
  ctx.fillStyle = '#e8e4d8';
  ctx.fillRect(cx - 2 * u, cy - WORLD.runway.halfLength * scale, 4 * u, WORLD.runway.halfLength * 2 * scale);
  // Hoops: flown green, next gold and pulsing, rest pale.
  m.route.rings.forEach((ring, i) => {
    const x = cx + ring.x * scale, y = cy - ring.z * scale;
    ctx.beginPath();
    ctx.arc(x, y, (i === m.nextRing ? 6 + Math.sin(G.time * 5) * 1.6 : 4.4) * u, 0, 7);
    ctx.fillStyle = i < m.nextRing ? '#8fe6a8' : i === m.nextRing ? GOLD : 'rgba(255,238,201,0.75)';
    ctx.fill();
    ctx.fillStyle = '#241a30'; ctx.font = `bold ${10 * u}px Georgia, serif`; ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), x, y + 3.5 * u);
  });
  // The Moth herself.
  ctx.save();
  ctx.translate(cx + p.x * scale, cy - p.z * scale);
  ctx.rotate(p.heading);
  ctx.fillStyle = '#fff3da';
  ctx.beginPath();
  ctx.moveTo(0, -10 * u); ctx.lineTo(-6.5 * u, 7 * u); ctx.lineTo(0, 3.5 * u); ctx.lineTo(6.5 * u, 7 * u);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7);
  ctx.strokeStyle = 'rgba(255,207,110,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = GOLD; ctx.font = `bold ${15 * u}px Georgia, serif`; ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - r + 17 * u);
}

// --- Overlays ---------------------------------------------------------------
function veil(ctx, w, h, alpha = 0.45) {
  ctx.fillStyle = `rgba(18,12,30,${alpha})`;
  ctx.fillRect(0, 0, w, h);
}

export function drawTitle(ctx, G, w, h) {
  const u = h / 720;
  veil(ctx, w, h, 0.38);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = `${21 * u}px Georgia, serif`;
  ctx.fillText('✦  THE EMBER ISLES POSTAL SERVICE PRESENTS  ✦', w / 2, h * 0.16);
  ctx.fillStyle = INK;
  ctx.font = `bold ${84 * u}px Georgia, serif`;
  ctx.shadowColor = 'rgba(255,170,80,0.65)'; ctx.shadowBlur = 26 * u;
  ctx.fillText('LANTERN POST', w / 2, h * 0.16 + 92 * u);
  ctx.shadowBlur = 0;
  ctx.font = `italic ${30 * u}px Georgia, serif`;
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText('— Dawn Mail Run —', w / 2, h * 0.16 + 140 * u);
  ctx.font = `${19 * u}px Georgia, serif`;
  ctx.fillStyle = INK;
  ctx.fillText('Thread the golden hoops round the lighthouse isles before your fuel — or the light — runs out,', w / 2, h * 0.16 + 186 * u);
  ctx.fillText('then put the Moth down gently on the Post Isle strip.', w / 2, h * 0.16 + 214 * u);

  // Route cards.
  ROUTES.forEach((route, i) => {
    const cw = 330 * u, ch = 118 * u;
    const x = w / 2 + (i - 1) * (cw + 22 * u) - cw / 2;
    const y = h * 0.56;
    const chosen = G.routeIndex === i;
    ctx.fillStyle = chosen ? 'rgba(92,54,30,0.88)' : 'rgba(24,16,34,0.72)';
    ctx.strokeStyle = chosen ? GOLD : 'rgba(255,207,110,0.4)';
    ctx.lineWidth = chosen ? 3 : 1.5;
    ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 14 * u); ctx.fill(); ctx.stroke();
    ctx.fillStyle = chosen ? GOLD : INK;
    ctx.font = `bold ${20 * u}px Georgia, serif`;
    ctx.fillText(route.name, x + cw / 2, y + 34 * u);
    ctx.fillStyle = DIM; ctx.font = `${15.5 * u}px Georgia, serif`;
    wrapText(ctx, route.brief, x + cw / 2, y + 60 * u, cw - 34 * u, 21 * u);
    ctx.fillStyle = GOLD; ctx.font = `bold ${15 * u}px "Courier New", monospace`;
    ctx.fillText(`press ${i + 1}`, x + cw / 2, y + ch - 14 * u);
  });

  ctx.fillStyle = INK; ctx.font = `bold ${23 * u}px Georgia, serif`;
  if (Math.sin(G.time * 3.2) > -0.35) ctx.fillText('Press ENTER or click to take off', w / 2, h * 0.56 + 168 * u);
  ctx.fillStyle = DIM; ctx.font = `${16.5 * u}px Georgia, serif`;
  ctx.fillText('W/S pitch · A/D bank · SHIFT/CTRL throttle · hold mouse to steer · wheel = throttle', w / 2, h - 58 * u);
  ctx.fillText('G gear · F flaps · B brake · C cockpit/chase · P pause · R restart · M mute', w / 2, h - 32 * u);
}

function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxWidth && line) {
      ctx.fillText(line, cx, yy); yy += lineHeight; line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) ctx.fillText(line, cx, yy);
}

export function drawPause(ctx, G, w, h) {
  const u = h / 720;
  veil(ctx, w, h, 0.5);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK; ctx.font = `bold ${46 * u}px Georgia, serif`;
  ctx.fillText('Holding pattern', w / 2, h * 0.42);
  ctx.fillStyle = DIM; ctx.font = `${20 * u}px Georgia, serif`;
  ctx.fillText('P to resume · R to restart the route · C for cockpit / chase', w / 2, h * 0.42 + 44 * u);
  ctx.fillText('W/S pitch · A/D bank · SHIFT/CTRL throttle · G gear · F flaps · B brake', w / 2, h * 0.42 + 76 * u);
}

export function drawDebrief(ctx, G, w, h) {
  const u = h / 720, m = G.mission, p = G.plane;
  veil(ctx, w, h, 0.52);
  const cw = 560 * u;
  const lines = m.breakdown.length;
  const ch = (300 + lines * 30) * u;
  const x = w / 2 - cw / 2, y = h / 2 - ch / 2 - 30 * u;
  ctx.fillStyle = 'rgba(30,20,40,0.94)';
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 18 * u); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD; ctx.font = `${18 * u}px Georgia, serif`;
  ctx.fillText('✉  POSTMASTER’S REPORT  ✉', w / 2, y + 44 * u);
  ctx.fillStyle = INK; ctx.font = `bold ${40 * u}px Georgia, serif`;
  const headline = p.hull <= 0 ? 'The Moth is down'
    : m.allHoops && m.landed ? 'Every letter delivered'
    : m.landed ? 'Home, with letters undelivered' : 'Route abandoned';
  ctx.fillText(headline, w / 2, y + 96 * u);
  ctx.font = `${19 * u}px Georgia, serif`; ctx.fillStyle = DIM;
  ctx.fillText(`${m.route.name} · hoops ${m.ringsHit}/${m.route.rings.length} · landing ${m.grade ? m.grade.word : '—'}`, w / 2, y + 130 * u);
  ctx.textAlign = 'left';
  ctx.font = `${18 * u}px "Courier New", monospace`; ctx.fillStyle = INK;
  m.breakdown.forEach((line, i) => ctx.fillText(line, x + 52 * u, y + (176 + i * 30) * u));
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD; ctx.font = `bold ${38 * u}px Georgia, serif`;
  ctx.fillText(`SCORE  ${m.score}`, w / 2, y + ch - 78 * u);
  ctx.fillStyle = INK; ctx.font = `${19 * u}px Georgia, serif`;
  const next = G.routeIndex < ROUTES.length - 1 ? 'ENTER — next route' : 'ENTER — fly Route 1 again';
  ctx.fillText(`${next}   ·   R — retry this route   ·   1/2/3 — choose route`, w / 2, y + ch - 36 * u);
}
