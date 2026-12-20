// The aeroplane herself (chase view) and the lit instrument panel both views share.
// She is "Moth", a cream-and-crimson high-wing mail plane with a lantern on her tail.
import { altitudeFt, speedKt } from './flight.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function drawPlane(ctx, G, w, h) {
  const p = G.plane;
  if (G.camera !== 'chase') { drawNose(ctx, G, w, h); return; }
  const bob = Math.sin(G.time * 2.1) * 3 + (p.stalled ? Math.sin(G.time * 31) * 3.5 : 0);
  const cx = w / 2 - p.roll * w * 0.035;
  const cy = h * 0.7 + bob - p.pitch * h * 0.05;
  const s = h / 720 * 0.84;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.roll * 0.82);
  ctx.scale(s, s);

  // Soft shadow blob is skipped (altitude varies); instead a warm rim light sells the dawn.
  // Main wing (high-wing, slight dihedral), ailerons deflect with roll input.
  const wing = (side) => {
    ctx.beginPath();
    ctx.moveTo(side * 18, -34);
    ctx.lineTo(side * 238, -58);
    ctx.quadraticCurveTo(side * 252, -58, side * 250, -44);
    ctx.lineTo(side * 246, -30 + (G.inputRoll * side * 9));
    ctx.lineTo(side * 20, -8);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -62, 0, -4);
    g.addColorStop(0, '#f4e3c2'); g.addColorStop(1, '#cdb088');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(90,50,30,0.55)'; ctx.lineWidth = 2; ctx.stroke();
    // Crimson tip + roundel-ish post horn stripe.
    ctx.beginPath();
    ctx.moveTo(side * 206, -55); ctx.lineTo(side * 238, -58);
    ctx.lineTo(side * 246, -32 + G.inputRoll * side * 9); ctx.lineTo(side * 208, -29);
    ctx.closePath(); ctx.fillStyle = '#a8322c'; ctx.fill();
    ctx.beginPath(); ctx.arc(side * 150, -38, 15, 0, 7);
    ctx.fillStyle = '#a8322c'; ctx.fill();
    ctx.beginPath(); ctx.arc(side * 150, -38, 9.5, 0, 7);
    ctx.fillStyle = '#f4e3c2'; ctx.fill();
    ctx.fillStyle = '#a8322c';
    ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('✉', side * 150, -33);
    // Strut down to the fuselage.
    ctx.strokeStyle = '#6e4a35'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(side * 128, -34); ctx.lineTo(side * 26, 34); ctx.stroke();
  };
  wing(-1); wing(1);

  // Tailplane + elevator.
  ctx.beginPath();
  ctx.moveTo(-96, 92); ctx.lineTo(96, 92); ctx.lineTo(84, 112); ctx.lineTo(-84, 112);
  ctx.closePath();
  ctx.fillStyle = '#e9d3ab'; ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,30,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#a8322c';
  ctx.fillRect(-96, 92, 26, 20); ctx.fillRect(70, 92, 26, 20);

  // Fuselage: tapered body from spinner (far, up-screen) to tail (near, down-screen).
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, '#b99a6e'); body.addColorStop(0.32, '#f7e8c8');
  body.addColorStop(0.55, '#fdf3da'); body.addColorStop(1, '#a9885e');
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.quadraticCurveTo(30, -104, 34, -52);
  ctx.quadraticCurveTo(36, 6, 22, 62);
  ctx.quadraticCurveTo(14, 96, 7, 112);
  ctx.lineTo(-7, 112);
  ctx.quadraticCurveTo(-14, 96, -22, 62);
  ctx.quadraticCurveTo(-36, 6, -34, -52);
  ctx.quadraticCurveTo(-30, -104, 0, -118);
  ctx.closePath();
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,30,0.6)'; ctx.lineWidth = 2; ctx.stroke();

  // Crimson cheatline + registration.
  ctx.beginPath();
  ctx.moveTo(-33, -18); ctx.quadraticCurveTo(0, -6, 33, -18);
  ctx.lineTo(30, 2); ctx.quadraticCurveTo(0, 13, -30, 2);
  ctx.closePath(); ctx.fillStyle = '#a8322c'; ctx.fill();
  ctx.fillStyle = '#5d3b2e';
  ctx.font = 'bold 17px Georgia, serif'; ctx.textAlign = 'center';
  ctx.save(); ctx.translate(180, -50); ctx.rotate(-0.045); ctx.fillText('LP-7', 0, 0); ctx.restore();

  // Canopy glass with dawn glint and the pilot's silhouette.
  const glass = ctx.createLinearGradient(0, -96, 0, -34);
  glass.addColorStop(0, '#ffe0ae'); glass.addColorStop(0.45, '#7e94b8'); glass.addColorStop(1, '#33415e');
  ctx.beginPath();
  ctx.moveTo(0, -98);
  ctx.quadraticCurveTo(23, -92, 24, -58);
  ctx.quadraticCurveTo(23, -38, 0, -34);
  ctx.quadraticCurveTo(-23, -38, -24, -58);
  ctx.quadraticCurveTo(-23, -92, 0, -98);
  ctx.closePath(); ctx.fillStyle = glass; ctx.fill();
  ctx.strokeStyle = '#5d3b2e'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -62, 10, 0, 7); ctx.fillStyle = 'rgba(38,28,40,0.85)'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -44, 13, 9, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,210,0.75)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-14, -90); ctx.quadraticCurveTo(-18, -64, -12, -46); ctx.stroke();

  // Mail sacks slung either side, stencilled POST.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 40, 26, 15, 24, side * 0.16, 0, 7);
    ctx.fillStyle = '#8a6b45'; ctx.fill();
    ctx.strokeStyle = '#5d4630'; ctx.lineWidth = 2; ctx.stroke();
    ctx.save();
    ctx.translate(side * 40, 26); ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#f0dfba'; ctx.font = 'bold 10px Georgia, serif';
    ctx.fillText('POST', 0, 3.5);
    ctx.restore();
  }

  // Fin + rudder with the lantern emblem; tail lantern actually glows.
  ctx.beginPath();
  ctx.moveTo(0, 58); ctx.quadraticCurveTo(4, 30, 10, 34);
  ctx.lineTo(12, 104); ctx.lineTo(-12, 104); ctx.lineTo(-10, 34);
  ctx.quadraticCurveTo(-4, 30, 0, 58);
  ctx.closePath(); ctx.fillStyle = '#a8322c'; ctx.fill();
  ctx.strokeStyle = 'rgba(70,30,24,0.7)'; ctx.stroke();
  const lampGlow = ctx.createRadialGradient(0, 112, 0, 0, 112, 42);
  lampGlow.addColorStop(0, 'rgba(255,224,150,0.95)'); lampGlow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = lampGlow;
  ctx.beginPath(); ctx.arc(0, 112, 42, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 112, 6, 0, 7); ctx.fillStyle = '#ffe9b0'; ctx.fill();
  ctx.strokeStyle = '#5d3b2e'; ctx.lineWidth = 2; ctx.stroke();

  // Propeller blur disc at the nose.
  if (p.throttle > 0.02 || p.speed > 4) {
    ctx.beginPath(); ctx.ellipse(0, -122, 64, 13, 0, 0, 7);
    ctx.fillStyle = 'rgba(60,44,36,0.28)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,230,190,0.35)'; ctx.lineWidth = 2; ctx.stroke();
    const a = G.time * (14 + p.throttle * 46);
    ctx.strokeStyle = 'rgba(46,32,26,0.75)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * -60, -122 + Math.sin(a) * -11);
    ctx.lineTo(Math.cos(a) * 60, -122 + Math.sin(a) * 11);
    ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(0, -120, 8, 0, 7); ctx.fillStyle = '#a8322c'; ctx.fill();

  // Fixed gear legs + spats when the gear is down.
  if (p.gear) {
    ctx.strokeStyle = '#4c3a2c'; ctx.lineWidth = 5;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 24, 6); ctx.lineTo(side * 46, 52); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(side * 48, 60, 10, 17, side * 0.2, 0, 7);
      ctx.fillStyle = '#a8322c'; ctx.fill();
    }
  }
  ctx.restore();
}

// Cockpit view: cowling, windscreen frame and the spinning prop arc.
function drawNose(ctx, G, w, h) {
  const p = G.plane, s = h / 720;
  ctx.save();
  ctx.translate(w / 2, h);
  ctx.rotate(p.roll * 0.12);
  ctx.scale(s, s);
  const cowl = ctx.createLinearGradient(0, -190, 0, 0);
  cowl.addColorStop(0, '#8c2f28'); cowl.addColorStop(1, '#5d201c');
  ctx.beginPath();
  ctx.moveTo(-330, 0); ctx.quadraticCurveTo(-300, -150, -120, -182);
  ctx.quadraticCurveTo(0, -200, 120, -182);
  ctx.quadraticCurveTo(300, -150, 330, 0);
  ctx.closePath(); ctx.fillStyle = cowl; ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,150,0.5)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-120, -182); ctx.quadraticCurveTo(0, -200, 120, -182); ctx.stroke();
  if (p.throttle > 0.02 || p.speed > 4) {
    ctx.beginPath(); ctx.ellipse(0, -196, 205, 34, 0, 0, 7);
    ctx.fillStyle = 'rgba(50,38,32,0.1)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,230,190,0.3)'; ctx.lineWidth = 3; ctx.stroke();
  }
  ctx.restore();
  // Windscreen posts.
  ctx.strokeStyle = 'rgba(44,32,30,0.9)'; ctx.lineWidth = 10 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(w * 0.06, h); ctx.lineTo(w * 0.2, h * 0.34); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.94, h); ctx.lineTo(w * 0.8, h * 0.34); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.2, h * 0.34); ctx.quadraticCurveTo(w / 2, h * 0.26, w * 0.8, h * 0.34); ctx.stroke();
}

// --- Instrument panel ------------------------------------------------------
function gauge(ctx, x, y, r, label, frac, text, danger) {
  const face = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
  face.addColorStop(0, '#3a2f28'); face.addColorStop(1, '#191411');
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = face; ctx.fill();
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 2.5; ctx.stroke();
  // Lit amber backlight wash.
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 1.25);
  glow.addColorStop(0, 'rgba(255,190,90,0.20)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, r * 1.25, 0, 7); ctx.fill();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
    ctx.strokeStyle = i >= 9 && danger ? '#ff7a5c' : '#f0d9a8';
    ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
    ctx.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  const na = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(na) * r * 0.82, y + Math.sin(na) * r * 0.82); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.1, 0, 7); ctx.fillStyle = '#c9a45c'; ctx.fill();
  ctx.fillStyle = '#e8cf9e'; ctx.font = `bold ${Math.max(9, r * 0.3)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 0.52);
  ctx.fillStyle = '#ffe9bb'; ctx.font = `bold ${Math.max(10, r * 0.36)}px "Courier New", monospace`;
  ctx.fillText(text, x, y - r * 0.34);
}

function horizonGauge(ctx, x, y, r, pitch, roll) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
  ctx.translate(x, y); ctx.rotate(-roll);
  const off = clamp(pitch * r * 1.5, -r, r);
  ctx.fillStyle = '#7e94b8'; ctx.fillRect(-r * 1.4, -r * 1.4 + off, r * 2.8, r * 1.4);
  ctx.fillStyle = '#8a5f3d'; ctx.fillRect(-r * 1.4, off, r * 2.8, r * 1.4);
  ctx.strokeStyle = '#ffe9bb'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r, off); ctx.lineTo(r, off); ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.55, y); ctx.lineTo(x - r * 0.18, y); ctx.lineTo(x, y + r * 0.14);
  ctx.lineTo(x + r * 0.18, y); ctx.lineTo(x + r * 0.55, y);
  ctx.stroke();
  ctx.fillStyle = '#e8cf9e'; ctx.font = `bold ${Math.max(9, r * 0.3)}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.fillText('HORIZON', x, y + r * 0.62);
}

export function drawPanel(ctx, G, w, h) {
  const p = G.plane;
  const panelH = G.camera === 'cockpit' ? h * 0.21 : h * 0.155;
  const top = h - panelH;
  const wood = ctx.createLinearGradient(0, top, 0, h);
  wood.addColorStop(0, '#4a3222'); wood.addColorStop(0.12, '#3a2718'); wood.addColorStop(1, '#241708');
  ctx.fillStyle = wood; ctx.fillRect(0, top, w, panelH);
  ctx.fillStyle = '#c9a45c'; ctx.fillRect(0, top, w, 3);
  // Wood grain streaks.
  ctx.strokeStyle = 'rgba(220,170,100,0.13)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.moveTo(0, top + 12 + i * panelH / 7);
    ctx.bezierCurveTo(w * 0.3, top + 8 + i * panelH / 7, w * 0.7, top + 18 + i * panelH / 7, w, top + 12 + i * panelH / 7);
    ctx.stroke();
  }
  const cy = top + panelH * 0.54;
  const r = panelH * 0.4;
  const cx = w / 2;
  const gap = r * 2.35;
  gauge(ctx, cx - gap * 2, cy, r, 'SPEED kt', speedKt(p) / 160, String(speedKt(p)), true);
  gauge(ctx, cx - gap, cy, r, 'ALT ft', (altitudeFt(p) % 1000) / 1000, String(altitudeFt(p)), false);
  horizonGauge(ctx, cx, cy, r, p.pitch, p.roll);
  gauge(ctx, cx + gap, cy, r, 'FUEL', p.fuel / 100, `${Math.round(p.fuel)}%`, false);
  gauge(ctx, cx + gap * 2, cy, r, 'THR', p.throttle, `${Math.round(p.throttle * 100)}%`, true);

  // Warning lamps row, left of the gauges.
  const lamps = [
    ['STALL', p.stalled, '#ff5c48'],
    ['GEAR', p.gear, '#7fe08c'],
    ['FLAPS', p.flaps, '#ffd98a'],
    ['FUEL', p.fuel < 18, '#ffb03a'],
  ];
  lamps.forEach(([label, lit, color], i) => {
    const lx = w * 0.038 + i * panelH * 0.46;
    ctx.beginPath(); ctx.arc(lx, cy - r * 0.35, panelH * 0.085, 0, 7);
    ctx.fillStyle = lit ? color : '#33291f'; ctx.fill();
    if (lit) { ctx.shadowColor = color; ctx.shadowBlur = 14; ctx.fill(); ctx.shadowBlur = 0; }
    ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = lit ? '#ffe9bb' : '#8a7658';
    ctx.font = `bold ${Math.max(9, panelH * 0.1)}px Georgia, serif`; ctx.textAlign = 'center';
    ctx.fillText(label, lx, cy + r * 0.32);
  });
  // Brass plaque, right side.
  ctx.fillStyle = '#c9a45c';
  ctx.font = `italic bold ${Math.max(11, panelH * 0.14)}px Georgia, serif`;
  ctx.textAlign = 'right';
  ctx.fillText('Lantern Post · Moth', w * 0.975, cy - r * 0.1);
  ctx.fillStyle = '#a88d5f';
  ctx.font = `${Math.max(9, panelH * 0.1)}px Georgia, serif`;
  ctx.fillText(p.engineOut ? 'ENGINE OUT — GLIDE HER HOME' : 'mind the lamps, mind the fuel', w * 0.975, cy + r * 0.34);
}
