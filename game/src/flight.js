// Flight model: a forgiving little mail plane. Throttle, pitch, bank-to-turn, stall mush,
// ground roll, water/terrain strikes, and a landing judged on sink, speed and centreline.
import { PLANE, WORLD } from './config.js';
import { heightAt, isOverRunway } from './terrain.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DEG = Math.PI / 180;

export function newPlane() {
  const rw = WORLD.runway;
  return {
    x: rw.x, z: rw.z - rw.halfLength + 45, y: rw.elevation + 1.4,
    heading: 0, pitch: 0, roll: 0, speed: 0, vy: 0,
    throttle: 0, gear: true, flaps: false,
    fuel: 100, hull: PLANE.hull, onGround: true,
    stalled: false, engineOut: false, windX: 0, windZ: 0,
    lastTouchdown: null, groundSpeed: 0,
  };
}

export function headingVector(heading) {
  return { x: Math.sin(heading), z: Math.cos(heading) };
}

// input: {pitch:-1..1 (pull +), roll:-1..1, throttleDelta, brake}
// events: array the caller drains for sounds/messages: 'takeoff','touchdown','crash','scrape','splash'
export function stepFlight(p, input, dt, windStrength, time, events) {
  // --- controls ---------------------------------------------------------
  p.throttle = clamp(p.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  if (p.fuel <= 0) { p.engineOut = true; p.throttle = 0; }
  const authority = clamp(p.speed / 34, 0.25, 1); // controls bite harder with airflow
  p.pitch = clamp(p.pitch + input.pitch * dt * 0.85 * authority, -0.62, 0.55);
  p.pitch += (0 - p.pitch) * dt * 0.35;            // gentle pitch stability toward trim
  p.roll = clamp(p.roll + input.roll * dt * 2.4 * authority, -1.05, 1.05);
  if (input.roll === 0) p.roll += (0 - p.roll) * dt * 1.6; // wings level themselves

  // --- airspeed ---------------------------------------------------------
  const thrust = p.engineOut ? 0 : p.throttle * 13.5;
  const dragK = p.flaps ? 0.0042 : 0.0026;
  const gearDrag = p.gear ? 0.0007 : 0;
  let accel = thrust - (dragK + gearDrag) * p.speed * p.speed
            - Math.sin(p.pitch) * 9.8 * 0.72;      // climbs cost speed, dives buy it
  if (p.onGround) accel -= 1.6 + (input.brake ? 7 : 0);
  p.speed = clamp(p.speed + accel * dt, 0, PLANE.maxSpeed);

  // --- turn: bank is what turns her --------------------------------------
  if (!p.onGround && p.speed > 8) {
    p.heading += Math.tan(p.roll) * 9.8 / Math.max(p.speed, 18) * dt * 0.92;
  } else if (p.onGround && p.speed > 3) {
    p.heading += input.roll * dt * 0.22 * clamp(p.speed / 20, 0, 1); // nosewheel steering
  }

  // --- vertical ----------------------------------------------------------
  const liftSpeed = PLANE.stallSpeed * (p.flaps ? 0.82 : 1);
  p.stalled = !p.onGround && p.speed < liftSpeed;
  const mush = p.stalled ? (liftSpeed - p.speed) * 0.55 : 0;
  const targetVy = Math.sin(p.pitch) * p.speed - mush - (p.flaps ? 0.4 : 0);
  p.vy += (targetVy - p.vy) * Math.min(1, dt * 2.6);

  // --- wind: steady crosswind plus slow gusts ----------------------------
  const gust = Math.sin(time * 0.5) * 0.5 + Math.sin(time * 1.7 + 2) * 0.3;
  p.windX = windStrength * (0.8 + gust * 0.45);
  p.windZ = windStrength * 0.35 * Math.sin(time * 0.23);

  // --- integrate ---------------------------------------------------------
  const dir = headingVector(p.heading);
  const wasAirborne = !p.onGround;
  p.x += (dir.x * p.speed * Math.cos(p.pitch) + (p.onGround ? 0 : p.windX)) * dt;
  p.z += (dir.z * p.speed * Math.cos(p.pitch) + (p.onGround ? 0 : p.windZ)) * dt;
  p.y += p.vy * dt;
  p.groundSpeed = p.speed;

  // --- fuel --------------------------------------------------------------
  if (!p.engineOut) p.fuel = Math.max(0, p.fuel - PLANE.fuelBurnPerSec * Math.pow(p.throttle, 1.4) * dt * 2.1);

  // --- ground contact ------------------------------------------------------
  const ground = Math.max(heightAt(p.x, p.z), 0);
  const floorY = ground + 1.4;
  if (p.y <= floorY) {
    const overStrip = isOverRunway(p.x, p.z, 4) && ground > 2;
    if (wasAirborne) {
      const sink = -p.vy;
      p.lastTouchdown = { sink, speed: p.speed, centreline: Math.abs(p.x - WORLD.runway.x), overStrip, gear: p.gear };
      events.push({ type: 'touchdown', ...p.lastTouchdown });
      if (ground <= 0.5) { // ditched in the sea
        p.hull -= sink > 5 ? 70 : 38;
        events.push({ type: 'splash', sink });
      } else if (!overStrip) {
        p.hull -= sink > 6 || p.speed > 46 ? 65 : 30;
        events.push({ type: 'crash', sink });
      } else if (!p.gear) {
        p.hull -= 34;
        events.push({ type: 'belly', sink });
      } else if (sink > 7.5) {
        p.hull -= 45;
        events.push({ type: 'crash', sink });
      } else if (sink > 4.2) {
        p.hull -= 14;
        events.push({ type: 'hard', sink });
      }
    }
    p.y = floorY;
    if (p.vy < 0) p.vy = 0;
    p.onGround = true;
    p.pitch += (0 - p.pitch) * Math.min(1, dt * 6);
    p.roll += (0 - p.roll) * Math.min(1, dt * 6);
    if (ground <= 0.5) p.speed = Math.max(0, p.speed - dt * 22); // water stops her fast
  } else if (p.y > floorY + 0.6) {
    if (p.onGround && p.speed > liftSpeed * 0.92) events.push({ type: 'takeoff' });
    p.onGround = false;
  }

  // Rolling fast on rough ground rattles the airframe.
  if (p.onGround && p.speed > 26 && !isOverRunway(p.x, p.z, 4) && heightAt(p.x, p.z) > 0.5) {
    p.hull -= dt * 5;
    if (Math.random() < dt * 2) events.push({ type: 'scrape' });
  }
  p.hull = clamp(p.hull, 0, PLANE.hull);
  return p;
}

export function altitudeFt(p) { return Math.max(0, Math.round(p.y * 3.281)); }
export function speedKt(p) { return Math.round(p.speed * 1.944); }
export function headingDeg(p) { return ((Math.round(p.heading / DEG) % 360) + 360) % 360; }

// 0..100 with a word for the debrief card.
export function landingGrade(td) {
  if (!td || !td.overStrip) return { score: 0, word: 'No landing' };
  let s = 100;
  s -= Math.max(0, td.sink - 1.2) * 11;
  s -= Math.max(0, td.speed - 30) * 1.1;
  s -= td.centreline * 1.6;
  if (!td.gear) s -= 45;
  s = clamp(Math.round(s), 0, 100);
  const word = s >= 88 ? 'Greased it' : s >= 72 ? 'Smooth' : s >= 52 ? 'Firm' : s >= 32 ? 'Rough' : 'Heavy arrival';
  return { score: s, word };
}
