// Deterministic island heightfield. Same maths drives the mesh, collisions and the minimap,
// so what you see is exactly what you can hit.
import { ISLANDS, WORLD } from './config.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Cheap value noise from layered sines — no tables, identical on every machine.
function ridge(x, z) {
  return Math.sin(x * 0.011 + Math.sin(z * 0.007) * 2.1) * 0.55
       + Math.sin(z * 0.017 + Math.sin(x * 0.005) * 1.7) * 0.3
       + Math.sin((x + z) * 0.031) * 0.15;
}

export function heightAt(x, z) {
  let h = -14; // sea floor
  for (const isle of ISLANDS) {
    const dx = x - isle.x, dz = z - isle.z;
    const d = Math.hypot(dx, dz) / isle.r;
    if (d >= 1.25) continue;
    const dome = Math.pow(Math.max(0, 1 - d * d), 1.35);
    const bump = dome * isle.h * (1 + ridge(x, z) * 0.22 * isle.rough * dome);
    h = Math.max(h, bump - 10 * smooth(0.85, 1.25, d));
  }
  // Flatten the airfield shelf on Post Isle so the strip sits level.
  const rw = WORLD.runway;
  const ax = Math.abs(x - rw.x), az = Math.abs(z - rw.z);
  const shelf = (1 - smooth(rw.halfWidth + 26, rw.halfWidth + 150, ax))
              * (1 - smooth(rw.halfLength + 40, rw.halfLength + 210, az));
  if (shelf > 0) h = h * (1 - shelf) + rw.elevation * shelf;
  return h;
}

export function isOverRunway(x, z, pad = 0) {
  const rw = WORLD.runway;
  return Math.abs(x - rw.x) <= rw.halfWidth + pad && Math.abs(z - rw.z) <= rw.halfLength + pad;
}

// Deterministic scatter (trees, houses) seeded by cell so the world never reshuffles.
export function scatterHash(i, j) {
  let n = (i * 374761393 + j * 668265263) | 0;
  n = (n ^ (n >> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967296;
}
