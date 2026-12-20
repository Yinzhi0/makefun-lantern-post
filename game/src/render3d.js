// Software 3D renderer on a 2D canvas: heightfield islands, sea, lighthouses with turning
// beams, mail hoops, the Post Isle strip, houses, pines and cloud puffs. Painter's algorithm.
import { LIGHTHOUSES, WORLD } from './config.js';
import { heightAt, isOverRunway, scatterHash } from './terrain.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rgbCache = new Map();
function rgb(hex) {
  if (!rgbCache.has(hex)) {
    const n = parseInt(hex.slice(1), 16);
    rgbCache.set(hex, [(n >> 16) & 255, (n >> 8) & 255, n & 255]);
  }
  return rgbCache.get(hex);
}
function mix(a, b, t) {
  const A = rgb(a), B = rgb(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
}
function shade(hex, f) {
  const A = hex.startsWith('#') ? rgb(hex) : hex.match(/\d+/g).map(Number);
  return `rgb(${A.map((v) => Math.round(clamp(v * f, 0, 255))).join(',')})`;
}

// Camera sits behind/above the plane (chase) or at the pilot's eyes (cockpit).
export function makeProjector(G, w, h) {
  const p = G.plane;
  const chase = G.camera === 'chase';
  const back = chase ? 26 : 0, up = chase ? 7.5 : 1.6;
  const dirX = Math.sin(p.heading), dirZ = Math.cos(p.heading);
  const cam = { x: p.x - dirX * back, y: p.y + up, z: p.z - dirZ * back };
  const camPitch = p.pitch * (chase ? 0.45 : 0.92) - (chase ? 0.045 : 0);
  const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
  const fwd = { x: dirX * cp, y: sp, z: dirZ * cp };
  const right = { x: dirZ, y: 0, z: -dirX };
  const upv = { x: -dirX * sp, y: cp, z: -dirZ * sp };
  const f = (h / 2) / Math.tan(0.6); // ~69 degree vertical field of view
  const bank = -p.roll * (chase ? 0.55 : 0.95);
  const cosB = Math.cos(bank), sinB = Math.sin(bank);
  function project(x, y, z) {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const cz = dx * fwd.x + dy * fwd.y + dz * fwd.z;
    if (cz < 2.5) return null;
    const cx = dx * right.x + dz * right.z;
    const cy = dx * upv.x + dy * upv.y + dz * upv.z;
    let sx = (cx / cz) * f, sy = -(cy / cz) * f;
    const rx = sx * cosB - sy * sinB, ry = sx * sinB + sy * cosB;
    return { x: w / 2 + rx, y: h / 2 + ry, depth: cz, scale: f / cz };
  }
  return { project, cam, camPitch, bank, focal: f };
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  pts.forEach((pt, i) => (i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawSkyAndSea(ctx, G, w, h, proj) {
  const pal = G.palette, p = G.plane;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, pal.skyTop); grad.addColorStop(0.52, pal.skyMid); grad.addColorStop(0.72, pal.skyLow);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);

  // Sun disc + halo, placed by azimuth/elevation relative to heading.
  const sunAz = pal.sunAzimuthDeg * Math.PI / 180;
  const rel = Math.atan2(Math.sin(sunAz - p.heading), Math.cos(sunAz - p.heading));
  if (Math.abs(rel) < 1.5) {
    const sx = w / 2 + Math.tan(rel) * proj.focal;
    const sy = h / 2 - Math.tan(pal.sunElevation - proj.camPitch) * proj.focal;
    const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, h * 0.42);
    halo.addColorStop(0, 'rgba(255,214,150,0.85)'); halo.addColorStop(0.18, 'rgba(255,180,110,0.35)');
    halo.addColorStop(1, 'rgba(255,180,110,0)');
    ctx.fillStyle = halo; ctx.fillRect(0, 0, w, h);
    ctx.beginPath(); ctx.arc(sx, sy, h * 0.035, 0, 7); ctx.fillStyle = pal.sun; ctx.fill();
  }

  // Sea below the (banked) horizon, with a lit path under the sun.
  const horizonY = h / 2 + Math.tan(proj.camPitch) * proj.focal;
  ctx.save();
  ctx.translate(w / 2, h / 2); ctx.rotate(proj.bank); ctx.translate(-w / 2, -h / 2);
  const sea = ctx.createLinearGradient(0, horizonY, 0, h * 1.3);
  sea.addColorStop(0, mix(pal.seaLit, pal.skyLow, 0.45));
  sea.addColorStop(0.25, pal.seaLit); sea.addColorStop(1, pal.seaDeep);
  ctx.fillStyle = sea;
  ctx.fillRect(-w * 0.6, horizonY, w * 2.2, h * 1.6);
  ctx.restore();

  // Wave sparkle: deterministic points on the water, brighter toward the sun bearing.
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 130; i++) {
    const gx = Math.floor(p.x / 160) + (i % 13) - 6;
    const gz = Math.floor(p.z / 160) + Math.floor(i / 13) - 5;
    const wx = gx * 160 + scatterHash(gx, gz) * 150;
    const wz = gz * 160 + scatterHash(gz, gx + 99) * 150;
    if (heightAt(wx, wz) > 0.4) continue;
    const pt = proj.project(wx, 0.3, wz);
    if (!pt || pt.depth > 2200) continue;
    const twinkle = 0.25 + 0.55 * Math.abs(Math.sin(G.time * 1.6 + i * 2.7));
    ctx.strokeStyle = `rgba(255,220,170,${(twinkle * clamp(1 - pt.depth / 2200, 0, 1)).toFixed(3)})`;
    const len = clamp(pt.scale * 7, 2, 26);
    ctx.beginPath(); ctx.moveTo(pt.x - len / 2, pt.y); ctx.lineTo(pt.x + len / 2, pt.y); ctx.stroke();
  }
}

function drawTerrain(ctx, G, proj) {
  const pal = G.palette, p = G.plane;
  const cell = 44, n = 56;
  const ox = Math.round(p.x / cell) * cell - (n / 2) * cell;
  const oz = Math.round(p.z / cell) * cell - (n / 2) * cell;
  const heights = [];
  for (let j = 0; j <= n; j++) {
    heights.push([]);
    for (let i = 0; i <= n; i++) heights[j].push(heightAt(ox + i * cell, oz + j * cell));
  }
  const sunAz = pal.sunAzimuthDeg * Math.PI / 180;
  const sunX = Math.sin(sunAz), sunZ = Math.cos(sunAz);
  const quads = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const hs = [heights[j][i], heights[j][i + 1], heights[j + 1][i + 1], heights[j + 1][i]];
    const top = Math.max(...hs);
    if (top < -1.5) continue;
    const cx = ox + (i + 0.5) * cell, cz = oz + (j + 0.5) * cell;
    const dist = Math.hypot(cx - proj.cam.x, cz - proj.cam.z);
    quads.push({ i, j, hs, top, dist });
  }
  quads.sort((a, b) => b.dist - a.dist);
  for (const q of quads) {
    const { i, j, hs } = q;
    const corners = [
      [ox + i * cell, hs[0], oz + j * cell], [ox + (i + 1) * cell, hs[1], oz + j * cell],
      [ox + (i + 1) * cell, hs[2], oz + (j + 1) * cell], [ox + i * cell, hs[3], oz + (j + 1) * cell],
    ];
    const pts = corners.map(([x, y, z]) => proj.project(x, Math.max(y, -0.6), z));
    if (pts.some((pt) => !pt)) continue;
    const avg = (hs[0] + hs[1] + hs[2] + hs[3]) / 4;
    const slopeX = (hs[1] + hs[2] - hs[0] - hs[3]) / (2 * cell);
    const slopeZ = (hs[2] + hs[3] - hs[0] - hs[1]) / (2 * cell);
    const lit = clamp(0.84 + (slopeX * sunX + slopeZ * sunZ) * 0.6, 0.62, 1.1) * pal.ambient + 0.16;
    let base;
    if (avg < 1.6) base = pal.sand;
    else if (avg < 7) base = mix(pal.sand, pal.grassLow, (avg - 1.6) / 5.4);
    else if (avg < 46) base = mix(pal.grassLow, pal.grassHigh, (avg - 7) / 39);
    else base = mix(pal.grassHigh, pal.rock, clamp((avg - 46) / 46, 0, 1));
    if (Math.hypot(slopeX, slopeZ) > 0.62 && avg > 4) base = pal.rock;
    poly(ctx, pts, shade(base, lit));
    if (q.dist > 1500) poly(ctx, pts, G.palette.fog.replace(/[\d.]+\)$/, `${clamp((q.dist - 1500) / 1600, 0, 0.5).toFixed(3)})`));
  }
}

function drawRunway(ctx, G, proj) {
  const rw = WORLD.runway, y = rw.elevation + 0.25;
  const c = [
    proj.project(rw.x - rw.halfWidth, y, rw.z - rw.halfLength),
    proj.project(rw.x + rw.halfWidth, y, rw.z - rw.halfLength),
    proj.project(rw.x + rw.halfWidth, y, rw.z + rw.halfLength),
    proj.project(rw.x - rw.halfWidth, y, rw.z + rw.halfLength),
  ];
  if (c.some((pt) => !pt)) return;
  poly(ctx, c, '#3d4149');
  // Threshold piano keys, centreline dashes, edge lines.
  ctx.fillStyle = '#e8e4d8';
  const strip = (x0, z0, x1, z1, wdt) => {
    const a = proj.project(x0 - wdt, y + 0.05, z0), b = proj.project(x0 + wdt, y + 0.05, z0);
    const d = proj.project(x1 + wdt, y + 0.05, z1), e = proj.project(x1 - wdt, y + 0.05, z1);
    if (a && b && d && e) poly(ctx, [a, b, d, e], '#e8e4d8');
  };
  for (let i = -3; i <= 3; i++) if (i !== 0) {
    strip(i * 4.6, rw.z - rw.halfLength + 8, i * 4.6, rw.z - rw.halfLength + 42, 1.1);
    strip(i * 4.6, rw.z + rw.halfLength - 42, i * 4.6, rw.z + rw.halfLength - 8, 1.1);
  }
  for (let z = -rw.halfLength + 70; z < rw.halfLength - 60; z += 46) strip(0, z, 0, z + 24, 0.55);
  strip(-rw.halfWidth + 1.6, rw.z - rw.halfLength + 4, -rw.halfWidth + 1.6, rw.z + rw.halfLength - 4, 0.5);
  strip(rw.halfWidth - 1.6, rw.z - rw.halfLength + 4, rw.halfWidth - 1.6, rw.z + rw.halfLength - 4, 0.5);
  // Lit edge lamps — amber beads down both sides.
  for (let z = -rw.halfLength; z <= rw.halfLength; z += 45) {
    for (const sx of [-rw.halfWidth - 1.5, rw.halfWidth + 1.5]) {
      const pt = proj.project(rw.x + sx, y + 0.8, rw.z + z);
      if (!pt) continue;
      const r = clamp(pt.scale * 0.85, 1, 5);
      const glow = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, r * 3.4);
      glow.addColorStop(0, 'rgba(255,196,96,0.95)'); glow.addColorStop(1, 'rgba(255,196,96,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, r * 3.4, 0, 7); ctx.fill();
    }
  }
  // Hangar + post office beside the strip.
  drawBox(ctx, proj, 62, rw.elevation, -120, 34, 13, 46, '#8a5a44', '#5d3b2e');
  drawBox(ctx, proj, 58, rw.elevation, -40, 20, 9, 26, '#d8c9a8', '#a03c30');
  drawBox(ctx, proj, -64, rw.elevation, 90, 24, 10, 30, '#cbb894', '#6e4a35');
}

function drawBox(ctx, proj, x, baseY, z, wdt, hgt, dep, wall, roof) {
  const c = [
    [x - wdt / 2, z - dep / 2], [x + wdt / 2, z - dep / 2],
    [x + wdt / 2, z + dep / 2], [x - wdt / 2, z + dep / 2],
  ];
  const bot = c.map(([cx, cz]) => proj.project(cx, baseY, cz));
  const top = c.map(([cx, cz]) => proj.project(cx, baseY + hgt, cz));
  if (bot.some((p) => !p) || top.some((p) => !p)) return;
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    poly(ctx, [bot[i], bot[j], top[j], top[i]], shade(wall, i % 2 ? 0.78 : 0.95));
  }
  poly(ctx, top, roof);
  // Lit windows on the long faces.
  ctx.fillStyle = 'rgba(255,205,110,0.9)';
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    for (let k = 1; k <= 3; k++) {
      const wx = bot[i].x + (bot[j].x - bot[i].x) * k / 4;
      const wy = bot[i].y + (top[i].y - bot[i].y) * 0.55;
      const s = clamp(bot[i].scale * 1.6, 1, 6);
      ctx.fillRect(wx - s / 2, wy - s / 2, s, s * 1.3);
    }
  }
}

function drawTreesAndHouses(ctx, G, proj) {
  const p = G.plane, cell = 95;
  const items = [];
  for (let gz = -9; gz <= 9; gz++) for (let gx = -9; gx <= 9; gx++) {
    const ci = Math.floor(p.x / cell) + gx, cj = Math.floor(p.z / cell) + gz;
    const hsh = scatterHash(ci, cj);
    if (hsh > 0.62) continue;
    const x = ci * cell + hsh * 80, z = cj * cell + scatterHash(cj, ci + 7) * 80;
    const y = heightAt(x, z);
    if (y < 3 || y > 62 || isOverRunway(x, z, 55)) continue;
    const dist = Math.hypot(x - p.x, z - p.z);
    if (dist > 1500) continue;
    items.push({ x, y, z, dist, hsh });
  }
  items.sort((a, b) => b.dist - a.dist);
  for (const t of items) {
    const base = proj.project(t.x, t.y, t.z);
    if (!base) continue;
    if (t.hsh < 0.09 && t.y < 30) { // a cottage with a lit window
      drawBox(ctx, proj, t.x, t.y, t.z, 13, 7, 16, '#d9c8a4', '#93402f');
      continue;
    }
    const hgt = (11 + t.hsh * 9) * base.scale;
    const wdt = clamp(hgt * 0.34, 1.5, 30);
    ctx.fillStyle = '#4a3826';
    ctx.fillRect(base.x - wdt * 0.07, base.y - hgt * 0.22, wdt * 0.14, hgt * 0.22);
    for (let tier = 0; tier < 3; tier++) {
      const ty = base.y - hgt * (0.18 + tier * 0.27);
      const tw = wdt * (1 - tier * 0.26);
      poly(ctx, [
        { x: base.x - tw / 2, y: ty }, { x: base.x + tw / 2, y: ty },
        { x: base.x, y: ty - hgt * 0.42 },
      ], tier % 2 ? '#2e5c38' : '#37704a');
    }
  }
}

function drawLighthouses(ctx, G, proj) {
  LIGHTHOUSES.forEach((lh, idx) => {
    const baseY = Math.max(heightAt(lh.x, lh.z), 2);
    const H = 46;
    const bot = proj.project(lh.x, baseY, lh.z);
    const top = proj.project(lh.x, baseY + H, lh.z);
    if (!bot || !top) return;
    // Turning beam first, so the tower paints over its root.
    const beamAngle = G.time * 0.55 + idx * 1.7;
    const bx = lh.x + Math.sin(beamAngle) * 620, bz = lh.z + Math.cos(beamAngle) * 620;
    const beamEnd = proj.project(bx, baseY + H - 26, bz);
    if (beamEnd && bot.depth < 3200) {
      const grad = ctx.createLinearGradient(top.x, top.y, beamEnd.x, beamEnd.y);
      grad.addColorStop(0, 'rgba(255,226,160,0.34)'); grad.addColorStop(1, 'rgba(255,226,160,0)');
      ctx.fillStyle = grad;
      const spread = clamp(beamEnd.scale * 46, 4, 90);
      poly(ctx, [{ x: top.x, y: top.y }, { x: beamEnd.x, y: beamEnd.y - spread }, { x: beamEnd.x, y: beamEnd.y + spread }], grad);
    }
    const bands = 6;
    for (let i = 0; i < bands; i++) {
      const t0 = i / bands, t1 = (i + 1) / bands;
      const y0 = bot.y + (top.y - bot.y) * t0, y1 = bot.y + (top.y - bot.y) * t1;
      const w0 = clamp(bot.scale * (7.5 - t0 * 2.6), 1.5, 60);
      const w1 = clamp(bot.scale * (7.5 - t1 * 2.6), 1.5, 60);
      poly(ctx, [
        { x: bot.x - w0 / 2, y: y0 }, { x: bot.x + w0 / 2, y: y0 },
        { x: top.x + w1 / 2, y: y1 }, { x: top.x - w1 / 2, y: y1 },
      ], i % 2 ? '#e8e0d0' : '#b03a30');
    }
    // Lamp room + glow.
    const lampR = clamp(top.scale * 4.4, 2, 26);
    ctx.fillStyle = '#2c2c34';
    ctx.fillRect(top.x - lampR * 0.8, top.y - lampR * 1.7, lampR * 1.6, lampR * 1.7);
    poly(ctx, [{ x: top.x - lampR, y: top.y - lampR * 1.7 }, { x: top.x + lampR, y: top.y - lampR * 1.7 },
               { x: top.x, y: top.y - lampR * 2.9 }], '#8c2f28');
    const glow = ctx.createRadialGradient(top.x, top.y - lampR * 0.85, 0, top.x, top.y - lampR * 0.85, lampR * 4.6);
    glow.addColorStop(0, 'rgba(255,232,170,0.95)'); glow.addColorStop(0.35, 'rgba(255,205,110,0.4)');
    glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(top.x, top.y - lampR * 0.85, lampR * 4.6, 0, 7); ctx.fill();
  });
}

function drawRings(ctx, G, proj) {
  const m = G.mission;
  m.route.rings.forEach((ring, idx) => {
    const h = ring.headingDeg * Math.PI / 180;
    const sideX = Math.cos(h), sideZ = -Math.sin(h);
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const a = i / 40 * Math.PI * 2;
      const pt = proj.project(
        ring.x + sideX * Math.cos(a) * ring.radius,
        ring.alt + Math.sin(a) * ring.radius,
        ring.z + sideZ * Math.cos(a) * ring.radius,
      );
      if (!pt) { pts.length = 0; break; }
      pts.push(pt);
    }
    if (!pts.length) return;
    const isNext = idx === m.nextRing, done = idx < m.nextRing;
    const centre = proj.project(ring.x, ring.alt, ring.z);
    if (isNext && centre) {
      // Light column so the next hoop reads from miles off.
      const foot = proj.project(ring.x, Math.max(heightAt(ring.x, ring.z), 0), ring.z);
      if (foot) {
        ctx.strokeStyle = 'rgba(255,205,110,0.28)';
        ctx.lineWidth = clamp(centre.scale * 3, 2, 14);
        ctx.beginPath(); ctx.moveTo(centre.x, centre.y); ctx.lineTo(foot.x, foot.y); ctx.stroke();
      }
      ctx.beginPath();
      pts.forEach((pt, i) => (i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)));
      ctx.closePath();
      ctx.fillStyle = `rgba(255,190,80,${0.1 + 0.05 * Math.sin(G.time * 4)})`;
      ctx.fill();
    }
    ctx.beginPath();
    pts.forEach((pt, i) => (i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)));
    ctx.closePath();
    ctx.strokeStyle = done ? 'rgba(110,220,140,0.55)' : isNext ? '#ffcf6e' : 'rgba(255,225,170,0.5)';
    ctx.lineWidth = clamp((centre ? centre.scale : 1) * (isNext ? 2.6 : 1.7), 2, 13);
    ctx.shadowColor = isNext ? 'rgba(255,190,80,0.9)' : 'transparent';
    ctx.shadowBlur = isNext ? 18 : 0;
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Lantern beads around the hoop.
    if (centre && centre.depth < 1600) {
      ctx.fillStyle = done ? '#8fe6a8' : '#ffe2a0';
      for (let i = 0; i < pts.length; i += 5) {
        ctx.beginPath(); ctx.arc(pts[i].x, pts[i].y, clamp(centre.scale * 0.9, 1.2, 5), 0, 7); ctx.fill();
      }
    }
  });
}

function drawCloudsAndBirds(ctx, G, proj) {
  const p = G.plane, cell = 850;
  for (let gz = -3; gz <= 3; gz++) for (let gx = -3; gx <= 3; gx++) {
    const ci = Math.floor(p.x / cell) + gx, cj = Math.floor(p.z / cell) + gz;
    const hsh = scatterHash(ci * 3 + 11, cj * 5 + 3);
    if (hsh > 0.55) continue;
    const x = ci * cell + hsh * 700 + G.time * 4, z = cj * cell + scatterHash(cj, ci) * 700;
    const pt = proj.project(x, 330 + hsh * 190, z);
    if (!pt || pt.depth > 4200) continue;
    const s = clamp(pt.scale * 120, 8, 175);
    ctx.fillStyle = 'rgba(255,235,220,0.2)';
    for (const [ox, oy, r] of [[0, 0, 0.85], [-0.62, 0.18, 0.58], [0.64, 0.16, 0.62], [0.08, -0.3, 0.55], [-0.3, -0.2, 0.5], [0.42, -0.14, 0.48]]) {
      ctx.beginPath();
      ctx.ellipse(pt.x + ox * s, pt.y + oy * s * 0.55, s * r, s * r * 0.42, 0, 0, 7);
      ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(40,34,52,0.8)';
  ctx.lineWidth = 2;
  for (const bird of G.birds) {
    const pt = proj.project(bird.x, bird.y, bird.z);
    if (!pt || pt.depth > 900) continue;
    const flap = Math.sin(G.time * 9 + bird.phase) * clamp(pt.scale * 2.2, 1, 9);
    const wdt = clamp(pt.scale * 3.4, 2, 16);
    ctx.beginPath();
    ctx.moveTo(pt.x - wdt, pt.y + flap);
    ctx.quadraticCurveTo(pt.x - wdt * 0.4, pt.y - flap * 0.4, pt.x, pt.y);
    ctx.quadraticCurveTo(pt.x + wdt * 0.4, pt.y - flap * 0.4, pt.x + wdt, pt.y + flap);
    ctx.stroke();
  }
}

function drawParticles(ctx, G, proj) {
  for (const pt of G.particles) {
    const s = proj.project(pt.x, pt.y, pt.z);
    if (!s) continue;
    ctx.globalAlpha = clamp(pt.life, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(s.x, s.y, clamp(s.scale * pt.size, 1, 9), 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function renderWorld(ctx, G, w, h) {
  const proj = makeProjector(G, w, h);
  drawSkyAndSea(ctx, G, w, h, proj);
  drawTerrain(ctx, G, proj);
  drawRunway(ctx, G, proj);
  drawTreesAndHouses(ctx, G, proj);
  drawLighthouses(ctx, G, proj);
  drawRings(ctx, G, proj);
  drawCloudsAndBirds(ctx, G, proj);
  drawParticles(ctx, G, proj);
  // Warm vignette to seat the scene.
  const vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
  vg.addColorStop(0, 'rgba(20,10,30,0)'); vg.addColorStop(1, 'rgba(20,10,30,0.34)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  return proj;
}
