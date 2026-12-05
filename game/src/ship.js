// The survey skiff Kestrel: thrust, drift, rotation and the autopilot that
// flies her when the player clicks a destination. Physics only — the rules
// about scanning and landing live in scan.js, the damage in main.js.
import { SHIP, STAR } from './config.js';
import { flareActive } from './world.js';

/** The ship as she starts, docked at Lantern Station. */
export function createShip(station) {
  return {
    x: station.x + 34,
    y: station.y + 20,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    docked: true,
    landedOn: null,
    thrusting: false,
  };
}

/**
 * Fly one fixed step. `input` is { thrust, left, right } (or an autopilot
 * input of the same shape). Returns true while the main engine is burning.
 */
export function stepShip(ship, input, dt) {
  if (ship.landedOn || ship.docked) {
    ship.vx = 0;
    ship.vy = 0;
    ship.thrusting = false;
    return false;
  }
  if (input.left) ship.angle -= SHIP.rotateSpeed * dt;
  if (input.right) ship.angle += SHIP.rotateSpeed * dt;
  let burning = false;
  if (input.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurnPerSecond * dt);
    burning = true;
  }
  // A whisper of drag, so drift stays controllable without killing the feel.
  ship.vx *= 1 - SHIP.drag * dt;
  ship.vy *= 1 - SHIP.drag * dt;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.thrusting = burning;
  return burning;
}

/** Current speed in pixels per second. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

function normAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Steer toward a point like a careful pilot: chase a desired velocity that
 * points at the target and shrinks as it gets closer, so the ship brakes
 * early and arrives slow instead of overshooting. `standoff` holds the ship
 * that many pixels off the target's centre — a parking orbit — instead of
 * flying into it. Returns an input shaped like the keyboard's, so the same
 * stepShip runs it.
 */
export function autopilotInput(ship, targetX, targetY, standoff = 0) {
  const dx0 = targetX - ship.x;
  const dy0 = targetY - ship.y;
  const d0 = Math.hypot(dx0, dy0);
  if (d0 < 1) return { thrust: false, left: false, right: false };
  // The aim point sits `standoff` off the target, on the ship's side of it,
  // so the ship parks there and holds — even if it starts too close.
  const ax = targetX - (dx0 / d0) * standoff;
  const ay = targetY - (dy0 / d0) * standoff;
  const dx = ax - ship.x;
  const dy = ay - ship.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 12) return { thrust: false, left: false, right: false };
  const desiredSpeed = Math.max(16, Math.min(230, distance * 0.6));
  const dvx = (dx / distance) * desiredSpeed - ship.vx;
  const dvy = (dy / distance) * desiredSpeed - ship.vy;
  const dv = Math.hypot(dvx, dvy);
  if (dv < 10) return { thrust: false, left: false, right: false };
  const diff = normAngle(Math.atan2(dvy, dvx) - ship.angle);
  if (diff > 0.15) return { thrust: false, left: false, right: true };
  if (diff < -0.15) return { thrust: false, left: true, right: false };
  return { thrust: true, left: false, right: false };
}

/** The Maw's pull on the ship: stronger the closer she gets. Returns the acceleration. */
export function mawPull(ship, maw, dt) {
  const dx = maw.x - ship.x;
  const dy = maw.y - ship.y;
  const d = Math.hypot(dx, dy);
  if (d > 300 || d < 1) return;
  const pull = 26000 / (d * d) * 10;
  const a = Math.min(pull, 90) * dt;
  ship.vx += (dx / d) * a;
  ship.vy += (dy / d) * a;
}

/** Push the ship out of the star's corona; returns true when it touched. */
export function keepOutOfStar(ship) {
  const d = Math.hypot(ship.x - STAR.x, ship.y - STAR.y);
  const min = STAR.radius + SHIP.radius;
  if (d < min && d > 0.01) {
    ship.x = STAR.x + ((ship.x - STAR.x) / d) * min;
    ship.y = STAR.y + ((ship.y - STAR.y) / d) * min;
    const away = Math.atan2(ship.y - STAR.y, ship.x - STAR.x);
    ship.vx = Math.cos(away) * 60;
    ship.vy = Math.sin(away) * 60;
    return true;
  }
  return false;
}

/** Is the ship inside the burning flare zone right now? */
export function inFlareZone(world, ship) {
  return flareActive(world) && Math.hypot(ship.x - STAR.x, ship.y - STAR.y) < STAR.flareRange;
}
