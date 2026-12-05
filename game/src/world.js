// The Shattered Reach itself: builds the star system from a seed and steps it
// forward — orbits, drifting asteroids, solar flares. Nothing here reads the
// keyboard; it only answers questions about where things are.
import { BELT, STAR, STATION, WORLD_RADIUS, WORLDS } from './config.js';
import { intRange, makeRng, range } from './random.js';

export const FLARE_WARN_SECONDS = 5;
export const FLARE_ACTIVE_SECONDS = 6;
export const FLARE_EVERY_SECONDS = 52;

/** Build a fresh system. `seed` fixes every rock, crater and star. */
export function createWorld(seed) {
  const rng = makeRng(seed);
  const bodies = WORLDS.map((def) => ({
    def,
    angle: def.angle,
    x: 0,
    y: 0,
    scanned: def.anomalies.map(() => false),
    charted: false,
    landed: false,
    // Surface detail, seeded once: craters, continents, bands.
    marks: Array.from({ length: def.kind === 'maw' ? 0 : 9 }, () => ({
      a: range(rng, 0, Math.PI * 2),
      d: range(rng, 0.1, 0.82),
      r: range(rng, 0.08, 0.3),
      shade: rng(),
    })),
  }));
  const station = { def: STATION, angle: STATION.angle, x: 0, y: 0 };
  const asteroids = [];
  for (let i = 0; i < BELT.rocks; i += 1) {
    const a = range(rng, 0, Math.PI * 2);
    const d = range(rng, BELT.inner, BELT.outer);
    const verts = [];
    const n = intRange(rng, 6, 9);
    for (let v = 0; v < n; v += 1) verts.push(range(rng, 0.6, 1.25));
    asteroids.push({
      x: Math.cos(a) * d,
      y: Math.sin(a) * d,
      vx: -Math.sin(a) * range(rng, 4, 12),
      vy: Math.cos(a) * range(rng, 4, 12),
      r: range(rng, 5, 13),
      rot: range(rng, 0, Math.PI * 2),
      vr: range(rng, -0.5, 0.5),
      verts,
    });
  }
  // Three layers of background stars, seeded, for parallax.
  const stars = [0.25, 0.5, 1].map((parallax) => {
    const layer = [];
    for (let i = 0; i < 130; i += 1) {
      layer.push({
        x: range(rng, -WORLD_RADIUS, WORLD_RADIUS),
        y: range(rng, -WORLD_RADIUS, WORLD_RADIUS),
        r: range(rng, 0.5, 1.8),
        twinkle: range(rng, 0, Math.PI * 2),
        parallax,
      });
    }
    return layer;
  });
  // Soft nebula blobs, seeded, drawn far behind everything.
  const nebulae = Array.from({ length: 5 }, () => ({
    x: range(rng, -900, 900),
    y: range(rng, -900, 900),
    r: range(rng, 260, 520),
    hue: pickHue(rng),
  }));
  const world = {
    seed,
    time: 0,
    bodies,
    station,
    asteroids,
    stars,
    nebulae,
    flare: { nextIn: 34, warn: 0, active: 0 },
  };
  placeBodies(world);
  return world;
}

function pickHue(rng) {
  const hues = ['rgba(90,60,180,', 'rgba(30,120,140,', 'rgba(180,60,110,', 'rgba(60,90,200,'];
  return hues[Math.floor(rng() * hues.length)];
}

/** Put every orbiting body at its current angle. Called after time moves. */
export function placeBodies(world) {
  for (const body of world.bodies) {
    body.x = Math.cos(body.angle) * body.def.orbit;
    body.y = Math.sin(body.angle) * body.def.orbit;
  }
  world.station.x = Math.cos(world.station.angle) * STATION.orbit;
  world.station.y = Math.sin(world.station.angle) * STATION.orbit;
}

/** Advance orbits, asteroids and the flare clock by `dt` seconds. */
export function stepWorld(world, dt) {
  world.time += dt;
  for (const body of world.bodies) {
    body.angle += ((Math.PI * 2) / body.def.period) * dt;
  }
  world.station.angle += ((Math.PI * 2) / STATION.period) * dt;
  placeBodies(world);
  for (const rock of world.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.vr * dt;
    const d = Math.hypot(rock.x, rock.y);
    if (d < BELT.inner - 40 || d > BELT.outer + 40) {
      // A rock that wandered off is re-seeded onto the belt, so the belt never thins out.
      const a = Math.atan2(rock.y, rock.x) + Math.PI;
      rock.x = Math.cos(a) * ((BELT.inner + BELT.outer) / 2);
      rock.y = Math.sin(a) * ((BELT.inner + BELT.outer) / 2);
    }
  }
  const flare = world.flare;
  if (flare.active > 0) {
    flare.active -= dt;
  } else if (flare.warn > 0) {
    flare.warn -= dt;
    if (flare.warn <= 0) flare.active = FLARE_ACTIVE_SECONDS;
  } else {
    flare.nextIn -= dt;
    if (flare.nextIn <= 0) flare.warn = FLARE_WARN_SECONDS;
  }
  if (flare.active <= 0 && flare.warn <= 0 && flare.nextIn <= 0) {
    flare.nextIn = FLARE_EVERY_SECONDS;
  }
}

/** Is a flare burning right now? */
export function flareActive(world) {
  return world.flare.active > 0;
}

/** Is a flare about to burn (the warning window)? */
export function flareWarning(world) {
  return world.flare.warn > 0;
}

/** Distance from a point to the star. */
export function distanceToStar(x, y) {
  return Math.hypot(x - STAR.x, y - STAR.y);
}

/** The nearest chartable body (or the station) to a point, with its distance. */
export function nearestTarget(world, x, y) {
  let best = null;
  let bestD = Infinity;
  const consider = (target, radius) => {
    const d = Math.hypot(target.x - x, target.y - y) - radius;
    if (d < bestD) {
      bestD = d;
      best = target;
    }
  };
  for (const body of world.bodies) consider(body, body.def.radius);
  consider(world.station, STATION.radius);
  return { target: best, distance: bestD };
}

/** How many worlds have been charted (landed on) so far. */
export function chartedCount(world) {
  return world.bodies.filter((b) => b.charted).length;
}

/** The nearest world that is still uncharted, or null when all are charted. */
export function nextUncharted(world) {
  return world.bodies.find((b) => !b.charted) ?? null;
}
