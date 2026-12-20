// Mail-route logic: hoop passes (with a centre bonus and a clip penalty), scoring,
// and the end-of-route debrief. Pure state, no drawing.
import { ROUTES } from './config.js';
import { landingGrade } from './flight.js';

export function newMission(routeIndex) {
  const route = ROUTES[routeIndex];
  return {
    routeIndex, route,
    nextRing: 0, ringsHit: 0, score: 0, elapsed: 0,
    started: false, finished: false, landed: false,
    prevSide: null, message: '', messageUntil: 0,
    breakdown: [],
  };
}

export function say(m, text, now, holdSeconds = 3.2) {
  m.message = text;
  m.messageUntil = now + holdSeconds;
}

// Signed distance of the plane from the hoop's plane, plus radial offset from its centre.
function ringGeometry(plane, ring) {
  const h = ring.headingDeg * Math.PI / 180;
  const nx = Math.sin(h), nz = Math.cos(h);
  const dx = plane.x - ring.x, dz = plane.z - ring.z, dy = plane.y - ring.alt;
  const along = dx * nx + dz * nz;
  const side = dx * nz - dz * nx;
  return { along, radial: Math.hypot(side, dy) };
}

// Returns an event object or null: {type:'ring',points,centred} | {type:'clip'} | {type:'missed'}
export function checkRing(m, plane) {
  const ring = m.route.rings[m.nextRing];
  if (!ring) return null;
  const { along, radial } = ringGeometry(plane, ring);
  const prev = m.prevSide;
  m.prevSide = along;
  if (prev === null || prev === 0) return null;
  const crossed = (prev < 0 && along >= 0) || (prev > 0 && along <= 0);
  if (!crossed || Math.abs(along) > 60) return null;
  const rightWay = prev < 0; // approached from behind the hoop, flying its heading
  if (radial <= ring.radius) {
    const centred = radial < ring.radius * 0.38;
    const points = (rightWay ? 500 : 250) + (centred ? 250 : Math.round(120 * (1 - radial / ring.radius)));
    m.ringsHit += 1;
    m.score += points;
    m.breakdown.push(`Hoop ${m.nextRing + 1}${centred ? ' (dead centre)' : ''}  +${points}`);
    m.nextRing += 1;
    m.prevSide = null;
    return { type: 'ring', points, centred, done: m.nextRing >= m.route.rings.length };
  }
  if (radial <= ring.radius + 4) return { type: 'clip', radial };
  return null;
}

export function distanceToRing(m, plane) {
  const ring = m.route.rings[m.nextRing];
  if (!ring) return null;
  return Math.hypot(plane.x - ring.x, plane.z - ring.z, plane.y - ring.alt);
}

export function bearingTo(m, plane, tx, tz) {
  const deg = Math.atan2(tx - plane.x, tz - plane.z) * 180 / Math.PI;
  return ((deg % 360) + 360) % 360;
}

// Called once the plane stops on the strip (or the hull gives out).
export function finishMission(m, plane) {
  if (m.finished) return m;
  m.finished = true;
  const grade = landingGrade(plane.lastTouchdown);
  m.landed = grade.score > 0;
  if (m.landed) {
    const landingPoints = grade.score * 8;
    m.score += landingPoints;
    m.breakdown.push(`Landing — ${grade.word} (${grade.score}/100)  +${landingPoints}`);
  }
  const allHoops = m.ringsHit === m.route.rings.length;
  if (allHoops && m.landed) {
    const timeBonus = Math.max(0, Math.round((m.route.parTime - m.elapsed) * 4));
    const fuelBonus = Math.round(plane.fuel) * 6;
    const hullBonus = Math.round(plane.hull) * 5;
    m.score += timeBonus + fuelBonus + hullBonus;
    m.breakdown.push(`Route complete bonus  +${timeBonus + fuelBonus + hullBonus}`);
    m.breakdown.push(`  time +${timeBonus} · fuel left +${fuelBonus} · hull +${hullBonus}`);
  }
  m.grade = grade;
  m.allHoops = allHoops;
  return m;
}
