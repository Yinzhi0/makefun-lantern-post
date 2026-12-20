// Lantern Post — Dawn Mail Run. Game loop and state machine:
// title → flying ⇄ paused → debrief. Wires flight, missions, rendering, HUD and sound.
import { PALETTES, ROUTES, WORLD } from './config.js';
import { newPlane, stepFlight } from './flight.js';
import { checkRing, finishMission, newMission, say } from './missions.js';
import { renderWorld } from './render3d.js';
import { drawPanel, drawPlane } from './cockpit.js';
import { drawDebrief, drawHud, drawPause, drawTitle } from './hud.js';
import { drainPressed, flightInput, initInput } from './input.js';
import { engineSound, initAudio, sfx, toggleMute } from './audio.js';
import { isOverRunway } from './terrain.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
initInput(canvas);

const G = {
  state: 'title', // title | flying | paused | debrief
  routeIndex: 0,
  plane: newPlane(),
  mission: newMission(0),
  palette: PALETTES.dawn,
  camera: 'chase',
  time: 0,
  inputRoll: 0,
  particles: [],
  birds: [],
  tookOff: false,
  warnedFuel: false,
  shot: null,
};

function resetRoute(routeIndex, { airborne = false } = {}) {
  G.routeIndex = routeIndex;
  G.plane = newPlane();
  G.plane.fuel = ROUTES[routeIndex].fuel;
  G.mission = newMission(routeIndex);
  G.palette = PALETTES[ROUTES[routeIndex].palette];
  G.particles = [];
  G.tookOff = airborne;
  G.warnedFuel = false;
  spawnBirds();
  if (airborne) {
    Object.assign(G.plane, { x: -240, z: -900, y: 190, heading: 0.24, speed: 52, throttle: 0.72, gear: false, onGround: false });
  }
}

function spawnBirds() {
  G.birds = [];
  for (let i = 0; i < 26; i++) {
    const flock = Math.floor(i / 7);
    G.birds.push({
      x: -700 + flock * 620 + (i % 7) * 16,
      z: 500 + flock * 430 - (i % 7) * 22,
      y: 120 + flock * 36 + (i % 3) * 7,
      heading: 0.8 + flock * 0.7,
      speed: 11 + (i % 4),
      phase: i * 1.37,
    });
  }
}

function burst(x, y, z, color, count = 42, spread = 13) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI - Math.PI / 2;
    const v = spread * (0.4 + Math.random() * 0.9);
    G.particles.push({
      x, y, z,
      vx: Math.cos(a) * Math.cos(b) * v, vy: Math.sin(b) * v + 3, vz: Math.sin(a) * Math.cos(b) * v,
      life: 0.9 + Math.random() * 0.7, color, size: 1.1 + Math.random() * 1.4,
    });
  }
}

function startRoute(routeIndex) {
  resetRoute(routeIndex);
  G.state = 'flying';
  initAudio();
  sfx.click();
  say(G.mission, 'Throttle up with SHIFT — rotate at 55 kt, follow the gold hoop', G.time, 5);
}

function endRoute() {
  finishMission(G.mission, G.plane);
  G.state = 'debrief';
  if (G.mission.allHoops && G.mission.landed) sfx.fanfare();
  engineSound(0, 0, false);
}

function handlePresses() {
  for (const code of drainPressed()) {
    if (code === 'KeyM') { say(G.mission, toggleMute() ? 'Sound off' : 'Sound on', G.time, 1.6); continue; }
    if (code === 'KeyC' && G.state !== 'title') {
      G.camera = G.camera === 'chase' ? 'cockpit' : 'chase';
      say(G.mission, G.camera === 'cockpit' ? 'Cockpit view' : 'Chase view', G.time, 1.4);
      continue;
    }
    if (G.state === 'title') {
      if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') {
        titleBackdrop(Number(code.slice(-1)) - 1);
        sfx.click();
      } else if (code === 'Enter' || code === 'Space') startRoute(G.routeIndex);
    } else if (G.state === 'flying') {
      if (code === 'KeyP' || code === 'Escape') G.state = 'paused';
      else if (code === 'KeyR') startRoute(G.routeIndex);
      else if (code === 'KeyG') {
        if (G.plane.onGround) say(G.mission, 'Gear stays down on the ground', G.time, 1.8);
        else { G.plane.gear = !G.plane.gear; sfx.click(); say(G.mission, G.plane.gear ? 'Gear down' : 'Gear up', G.time, 1.4); }
      } else if (code === 'KeyF') {
        G.plane.flaps = !G.plane.flaps; sfx.click();
        say(G.mission, G.plane.flaps ? 'Flaps down — slower, draggier' : 'Flaps up', G.time, 1.6);
      } else if (code === 'WheelUp') G.plane.throttle = Math.min(1, G.plane.throttle + 0.07);
      else if (code === 'WheelDown') G.plane.throttle = Math.max(0, G.plane.throttle - 0.07);
    } else if (G.state === 'paused') {
      if (code === 'KeyP' || code === 'Escape' || code === 'Enter') G.state = 'flying';
      else if (code === 'KeyR') startRoute(G.routeIndex);
    } else if (G.state === 'debrief') {
      if (code === 'Enter') startRoute((G.routeIndex + 1) % ROUTES.length);
      else if (code === 'KeyR') startRoute(G.routeIndex);
      else if (code.startsWith('Digit')) startRoute(Number(code.slice(-1)) - 1);
    }
  }
}
canvas.addEventListener('pointerdown', () => {
  initAudio();
  if (G.state === 'title') startRoute(G.routeIndex);
});

function handleFlightEvents(events) {
  const p = G.plane, m = G.mission;
  for (const ev of events) {
    if (ev.type === 'takeoff') {
      G.tookOff = true;
      say(m, 'Airborne. Gear up with G when you are ready', G.time, 3.4);
    } else if (ev.type === 'touchdown') {
      sfx.thud();
      burst(p.x, p.y, p.z, 'rgba(230,210,170,0.9)', 18, 7);
    } else if (ev.type === 'splash') {
      sfx.splash();
      burst(p.x, 2, p.z, 'rgba(190,225,245,0.95)', 60, 15);
      say(m, 'Ditched! The mail is getting wet…', G.time, 4);
    } else if (ev.type === 'crash') {
      sfx.thud();
      burst(p.x, p.y + 2, p.z, 'rgba(255,150,90,0.95)', 46, 14);
      say(m, 'That was not a landing, that was an arrival', G.time, 4);
    } else if (ev.type === 'belly') {
      say(m, 'Belly landing — gear, next time (G)', G.time, 4);
    } else if (ev.type === 'hard') {
      say(m, 'Firm. The postmaster felt that one', G.time, 3);
    } else if (ev.type === 'scrape') {
      say(m, 'Rough ground is eating the hull', G.time, 2.2);
    }
  }
}

function update(dt) {
  G.time += dt;
  handlePresses();

  // Birds circle their flocks regardless of state; particles always settle.
  for (const bird of G.birds) {
    bird.heading += dt * 0.14;
    bird.x += Math.sin(bird.heading) * bird.speed * dt;
    bird.z += Math.cos(bird.heading) * bird.speed * dt;
    bird.y += Math.sin(G.time * 0.9 + bird.phase) * dt * 2.2;
  }
  G.particles = G.particles.filter((pt) => {
    pt.life -= dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
    pt.vy -= 9 * dt;
    return pt.life > 0;
  });

  if (G.state !== 'flying') return;
  const p = G.plane, m = G.mission;
  const input = flightInput(canvas.width, canvas.height);
  G.inputRoll = input.roll;
  if (p.throttle > 0.05 || p.speed > 2) m.started = true;
  if (m.started && !m.finished) m.elapsed += dt;

  const events = [];
  stepFlight(p, input, dt, m.route.wind, G.time, events);
  handleFlightEvents(events);
  engineSound(p.throttle, p.speed, !p.engineOut && p.hull > 0);

  // Hoop logic.
  if (!p.onGround) {
    const hit = checkRing(m, p);
    if (hit?.type === 'ring') {
      const ring = m.route.rings[m.nextRing - 1];
      burst(ring.x, ring.alt, ring.z, hit.centred ? '#ffe9a0' : '#ffcf6e', hit.centred ? 70 : 44, 16);
      sfx.hoop(hit.centred);
      say(m, hit.done
        ? 'Last hoop! Bring her home to the strip'
        : hit.centred ? `Dead centre! +${hit.points}` : `Hoop flown +${hit.points}`, G.time, 3.2);
    } else if (hit?.type === 'clip') {
      p.hull = Math.max(0, p.hull - 9);
      sfx.clip();
      burst(p.x, p.y, p.z, 'rgba(255,170,90,0.95)', 26, 10);
      say(m, 'Clipped the hoop — hull dented, hoop still counts as unflown', G.time, 3.4);
    }
  }

  if (p.fuel < 18 && !G.warnedFuel && !p.engineOut) {
    G.warnedFuel = true;
    sfx.warning();
    say(m, 'Fuel low — land on the strip to refuel, or finish quickly', G.time, 4);
  }
  if (p.engineOut && p.speed > 5 && !p.onGround && Math.random() < dt * 0.4) {
    say(m, 'Engine out. Glide her home, keep 60 kt', G.time, 3);
  }
  if (Math.hypot(p.x, p.z) > WORLD.bounds) {
    say(m, 'Open sea and no letters out there — turn back', G.time, 2.4);
    p.heading += dt * 0.35; // the postmaster's gentle hand
  }

  // Stopped on the strip: refuel/repair mid-route, or finish if every hoop is flown.
  const stopped = p.onGround && p.speed < 1.2 && G.tookOff;
  if (stopped && isOverRunway(p.x, p.z, 6)) {
    if (m.nextRing >= m.route.rings.length) { endRoute(); return; }
    if (p.fuel < 99 || p.hull < 99) {
      p.fuel = Math.min(100, p.fuel + dt * 9);
      p.hull = Math.min(100, p.hull + dt * 7);
      p.engineOut = p.fuel <= 0;
      if (Math.random() < dt) say(m, 'Refuelling and patching canvas… throttle up when ready', G.time, 2.4);
    }
  }
  if (p.hull <= 0 && p.speed < 3) { endRoute(); return; }
  if (stopped && p.engineOut && !isOverRunway(p.x, p.z, 6)) endRoute();
}

function draw() {
  const w = canvas.width, h = canvas.height;
  const proj = renderWorld(ctx, G, w, h);
  drawPlane(ctx, G, w, h);
  if (G.state !== 'title') drawPanel(ctx, G, w, h);
  if (G.state === 'flying' || G.state === 'paused') drawHud(ctx, G, w, h, proj);
  if (G.state === 'title') drawTitle(ctx, G, w, h);
  if (G.state === 'paused') { drawHud(ctx, G, w, h, proj); drawPause(ctx, G, w, h); }
  if (G.state === 'debrief') drawDebrief(ctx, G, w, h);
}

function resize() {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
}
addEventListener('resize', resize);
resize();

// Screenshot staging: ?shot=cover|approach|cockpit|harbour poses the real game mid-route
// (same renderer, same HUD) so the entry's screenshots are honest frames of play.
function stageShot(name) {
  G.shot = name;
  if (name === 'cover') {
    resetRoute(0, { airborne: true });
    Object.assign(G.plane, { x: 120, z: 330, y: 148, heading: 0.62, pitch: 0.05, roll: -0.34, speed: 54, throttle: 0.78, gear: false });
    G.mission.nextRing = 0; G.mission.ringsHit = 0; G.mission.score = 0; G.mission.elapsed = 42;
    say(G.mission, 'First hoop ahead — thread her through the gold', 0, 999);
  } else if (name === 'approach') {
    resetRoute(0, { airborne: true });
    Object.assign(G.plane, { x: 8, z: -505, y: 64, heading: 0.012, pitch: -0.07, roll: 0.06, speed: 34, throttle: 0.3, gear: true, flaps: true });
    G.mission.nextRing = 5; G.mission.ringsHit = 5; G.mission.score = 3650; G.mission.elapsed = 264;
    G.plane.fuel = 41;
    say(G.mission, 'Final approach — gear down, flaps down, mind the sink', 0, 999);
  } else if (name === 'cockpit') {
    resetRoute(2, { airborne: true });
    Object.assign(G.plane, { x: -90, z: 2170, y: 232, heading: 1.42, pitch: 0.03, roll: 0.3, speed: 57, throttle: 0.82, gear: false });
    G.camera = 'cockpit';
    G.mission.nextRing = 2; G.mission.ringsHit = 2; G.mission.score = 1500; G.mission.elapsed = 118;
    G.plane.fuel = 63;
    say(G.mission, 'Dusk over Emberpeak — lamps lit, hoop ahead', 0, 999);
  } else if (name === 'harbour') {
    resetRoute(1, { airborne: true });
    Object.assign(G.plane, { x: 1170, z: -130, y: 158, heading: 2.42, pitch: -0.04, roll: 0.42, speed: 59, throttle: 0.85, gear: false });
    G.mission.nextRing = 1; G.mission.ringsHit = 1; G.mission.score = 750; G.mission.elapsed = 96;
    G.plane.fuel = 74;
    say(G.mission, 'Banking for Widow Rock light', 0, 999);
  }
  G.plane.windX = G.mission.route.wind; G.plane.windZ = G.mission.route.wind * 0.3;
  G.state = 'flying';
  G.time = 12.4;
}

// Title backdrop: the Moth already aloft over the isles, so the menu sits on a living scene.
function titleBackdrop(routeIndex) {
  resetRoute(routeIndex, { airborne: true });
  Object.assign(G.plane, { x: -60, z: 120, y: 165, heading: 0.55, pitch: 0.04, roll: -0.22, speed: 52, throttle: 0.75, gear: false });
  G.state = 'title';
}

const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) stageShot(shotName);
else titleBackdrop(0);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (G.shot) { draw(); return; } // staged frame: hold the pose
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
