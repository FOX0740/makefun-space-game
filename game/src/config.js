// Kestrel's Veil: every number that tunes the game, and every world in the
// Shattered Reach. One file, so balancing the mission means editing here.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const WORLD_RADIUS = 1180;

// Mission clock: one sol is this many real seconds; the survey window is this many sols.
export const SOL_SECONDS = 45;
export const MISSION_SOLS = 12;
export const DATA_GOAL = 100;

// The ship.
export const SHIP = {
  radius: 13,
  thrustAccel: 150,
  rotateSpeed: 3.4,
  drag: 0.1,
  maxSpeed: 300,
  fuelMax: 100,
  fuelBurnPerSecond: 1.5,
  hullMax: 100,
  scanCost: 3,
  scanRange: 240,
  landRange: 52,
  landMaxSpeed: 80,
  dockRange: 78,
  dockMaxSpeed: 46,
};

// What a scan of one anomaly is worth, and the fuel a thermal vent gives back.
export const SCAN_DATA = 4;
export const VENT_FUEL = 15;

// The star at the middle of the Reach.
export const STAR = { x: 0, y: 0, radius: 48, flareRange: 330, flareDamagePerSecond: 6 };

// The asteroid belt: a ring of drifting rock between these radii from the star.
export const BELT = { inner: 640, outer: 690, rocks: 64 };

// Home base. Dock here (slow, close) to refuel and repair.
export const STATION = {
  id: 'lantern',
  name: 'Lantern Station',
  epithet: 'home base — dock to refuel and repair',
  orbit: 195,
  angle: -0.7,
  radius: 17,
  period: 420,
};

// The six worlds worth reaching. orbit is distance from the star, angle the
// starting bearing, period the seconds for one slow orbit. data is what a
// landing charts; each anomaly adds SCAN_DATA when scanned up close.
export const WORLDS = [
  {
    id: 'cinder', name: 'Cinder', epithet: 'the ember world',
    orbit: 305, angle: 0.9, radius: 24, period: 300, data: 12,
    kind: 'lava',
    colors: { base: '#8a2f16', light: '#ff7a2f', dark: '#3d130a', glow: 'rgba(255,110,40,0.55)' },
    blurb: 'A world still cooling from its birth. Rivers of magma light the night side.',
    anomalies: [
      { name: 'Magma Sea', hint: 'a lake of fire bigger than a continent' },
      { name: 'Obsidian Spires', hint: 'glass towers grown from a volcano' },
    ],
  },
  {
    id: 'tideglass', name: 'Tideglass', epithet: 'the glass ocean',
    orbit: 455, angle: 2.4, radius: 32, period: 380, data: 16,
    kind: 'ocean',
    colors: { base: '#0d5e6e', light: '#37c8d8', dark: '#062f3a', glow: 'rgba(60,200,220,0.5)' },
    blurb: 'One endless ocean under a thin sky. Something warm glows in the deep.',
    anomalies: [
      { name: 'Glass Reefs', hint: 'crystal shelves singing in the current' },
      { name: 'Thermal Vent', hint: 'a hot spring that could top up our tanks' },
    ],
  },
  {
    id: 'hollowspire', name: 'Hollowspire', epithet: 'the silent station',
    orbit: 585, angle: 4.2, radius: 16, period: 460, data: 20,
    kind: 'station',
    colors: { base: '#5a6470', light: '#aeb9c6', dark: '#232a33', glow: 'rgba(170,190,210,0.5)' },
    blurb: 'A ring station, dark for a hundred years. Its beacon still answers, weakly.',
    anomalies: [
      { name: 'Dead Beacon', hint: 'a distress call on endless repeat' },
      { name: 'Crew Log', hint: 'the last entry of a crew that never came home' },
    ],
  },
  {
    id: 'frostmere', name: 'Frostmere', epithet: 'the frozen mirror',
    orbit: 725, angle: 5.3, radius: 28, period: 540, data: 18,
    kind: 'ice',
    colors: { base: '#7fa8c9', light: '#dff2ff', dark: '#2c4a63', glow: 'rgba(160,210,255,0.5)' },
    blurb: 'Ice to the horizon, auroras overhead, and a sea that never froze underneath.',
    anomalies: [
      { name: 'Frozen Ocean', hint: 'waves caught mid-crash a thousand years ago' },
      { name: 'Aurora Caves', hint: 'light that pools underground like water' },
    ],
  },
  {
    id: 'gloamwood', name: 'Gloamwood', epithet: 'the breathing jungle',
    orbit: 885, angle: 1.7, radius: 34, period: 620, data: 22,
    kind: 'jungle',
    colors: { base: '#2e6b34', light: '#7fd069', dark: '#12351a', glow: 'rgba(120,220,110,0.45)' },
    blurb: 'A jungle that covers the whole world and hums at night. It noticed us first.',
    anomalies: [
      { name: 'Canopy Cities', hint: 'hollow trees holding whole silent towns' },
      { name: 'Spore Storms', hint: 'glowing weather that drifts like snow' },
    ],
  },
  {
    id: 'maw', name: 'The Quiet Maw', epithet: 'the dark between stars',
    orbit: 1045, angle: 3.6, radius: 20, period: 720, data: 30,
    kind: 'maw',
    colors: { base: '#0a0616', light: '#b678ff', dark: '#000000', glow: 'rgba(150,90,255,0.6)' },
    blurb: 'A hole in the sky, ringed with stolen light. It pulls at the ship. It pulls at the mind.',
    anomalies: [
      { name: 'Event Horizon', hint: 'the edge where light gives up' },
      { name: 'Lost Probe', hint: 'a surveyor from the first expedition, still transmitting' },
    ],
  },
];

// How far the camera may drift from the ship while the title screen idles.
export const TITLE_PAN = 260;
