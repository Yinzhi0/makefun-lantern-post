// Lantern Post — Dawn Mail Run. Static world data: islands, lighthouses, mail routes, palettes.
// All distances are metres, altitudes metres above the sea, headings degrees clockwise from north (+z).

export const WORLD = {
  seaLevel: 0,
  runway: { x: 0, z: 0, halfLength: 270, halfWidth: 19, elevation: 18, headingDeg: 0 },
  bounds: 3400, // soft edge: the postmaster turns you back beyond this
};

// Island bumps: centre, radius, peak height, ruggedness. Home island is first.
export const ISLANDS = [
  { x: 0,     z: 0,     r: 560, h: 52,  rough: 0.35, name: 'Post Isle' },
  { x: 1050,  z: 780,   r: 430, h: 88,  rough: 0.8,  name: 'Gullspire' },
  { x: -980,  z: 1150,  r: 500, h: 74,  rough: 0.65, name: 'Sister Cay' },
  { x: 420,   z: 2050,  r: 620, h: 118, rough: 1.0,  name: 'Emberpeak' },
  { x: -1500, z: -420,  r: 460, h: 66,  rough: 0.7,  name: 'Low Lantern' },
  { x: 1450,  z: -950,  r: 540, h: 96,  rough: 0.9,  name: 'Widow Rock' },
  { x: -350,  z: -1650, r: 580, h: 82,  rough: 0.75, name: 'South Shoal' },
  { x: 1900,  z: 1500,  r: 380, h: 58,  rough: 0.6,  name: 'Far Post' },
];

// Lighthouses stand on the named islands; their lamps are the mail-route landmarks.
export const LIGHTHOUSES = [
  { x: 330,   z: 300,   island: 0 },
  { x: 1050,  z: 900,   island: 1 },
  { x: -980,  z: 1280,  island: 2 },
  { x: 420,   z: 2180,  island: 3 },
  { x: -1500, z: -300,  island: 4 },
  { x: 1450,  z: -820,  island: 5 },
  { x: -350,  z: -1520, island: 6 },
];

// A ring: fly through its centre. headingDeg is the direction you should be travelling.
const ring = (x, z, alt, headingDeg, radius = 26) => ({ x, z, alt, headingDeg, radius });

export const ROUTES = [
  {
    name: 'Route 1 · First Light',
    brief: 'Five hoops round the near lights, then bring her home to Post Isle strip.',
    wind: 1.2, fuel: 100, parTime: 300,
    palette: 'dawn',
    rings: [
      ring(330, 620, 150, 40),
      ring(1050, 1180, 185, 0),
      ring(-180, 1750, 210, 285),
      ring(-980, 1500, 175, 215),
      ring(-520, 520, 140, 150),
    ],
  },
  {
    name: 'Route 2 · The Long Round',
    brief: 'Seven hoops, a freshening crosswind, and Emberpeak in the way. Mind the fuel.',
    wind: 3.4, fuel: 92, parTime: 420,
    palette: 'morning',
    rings: [
      ring(700, 420, 130, 55, 24),
      ring(1500, -500, 170, 150, 24),
      ring(1450, -1150, 150, 200, 23),
      ring(-60, -1500, 165, 265, 23),
      ring(-1500, -80, 145, 330, 22),
      ring(-980, 1450, 190, 25, 22),
      ring(420, 2350, 255, 90, 24),
    ],
  },
  {
    name: 'Route 3 · Dusk Lanterns',
    brief: 'Last post of the day. Low hoops, gusty air, every lamp lit. Land before dark.',
    wind: 5.2, fuel: 88, parTime: 400,
    palette: 'dusk',
    rings: [
      ring(-520, 700, 115, 320, 21),
      ring(-1150, 1500, 140, 20, 21),
      ring(250, 2250, 235, 105, 22),
      ring(1650, 1250, 150, 165, 21),
      ring(1500, -620, 135, 205, 20),
      ring(-350, -1350, 130, 280, 20),
      ring(-1400, -180, 120, 45, 20),
      ring(520, 380, 105, 205, 20),
    ],
  },
];

export const PALETTES = {
  dawn: {
    skyTop: '#2b3a6e', skyMid: '#7e6aa8', skyLow: '#f2a65e', sun: '#ffd9a0',
    seaDeep: '#173d5c', seaLit: '#2e6b8a', fog: 'rgba(242,166,94,0.16)',
    grassLow: '#4d7a45', grassHigh: '#8a9a52', rock: '#7a6a5e', sand: '#d9b878',
    sunAzimuthDeg: 78, sunElevation: 0.16, ambient: 0.72,
  },
  morning: {
    skyTop: '#3a6ea8', skyMid: '#8fc3dd', skyLow: '#eaf3e8', sun: '#fff3cf',
    seaDeep: '#14506e', seaLit: '#2f8aa8', fog: 'rgba(220,240,240,0.12)',
    grassLow: '#3f7d3e', grassHigh: '#7fa653', rock: '#7d7468', sand: '#e2c98c',
    sunAzimuthDeg: 115, sunElevation: 0.55, ambient: 0.95,
  },
  dusk: {
    skyTop: '#1d2347', skyMid: '#5c4470', skyLow: '#e2703a', sun: '#ffb37a',
    seaDeep: '#12283f', seaLit: '#27506b', fog: 'rgba(226,112,58,0.15)',
    grassLow: '#3c5c3a', grassHigh: '#6d7a45', rock: '#65564e', sand: '#c9a468',
    sunAzimuthDeg: 282, sunElevation: 0.1, ambient: 0.6,
  },
};

export const PLANE = {
  stallSpeed: 23,      // m/s, below this she mushes and drops
  maxSpeed: 82,
  cruiseThrottle: 0.62,
  fuelBurnPerSec: 0.16, // at full throttle; scaled by throttle^1.4
  hull: 100,
};
