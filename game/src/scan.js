// Survey work: scanning anomalies, landing to chart a world, docking to
// refuel, and the discovery log that remembers what was found. Every entry
// the log gains is stamped with the current sol.
import { DATA_GOAL, SCAN_DATA, SHIP, STATION, VENT_FUEL } from './config.js';
import { shipSpeed } from './ship.js';

/** Add a line to the discovery log, stamped with the current sol. */
export function logDiscovery(game, text) {
  game.log.push({ sol: game.sol, text });
  if (game.log.length > 40) game.log.shift();
}

/** A short-lived banner across the middle of the screen. */
export function showBanner(game, title, sub) {
  game.banner = { title, sub, t: 0, life: 3.2 };
}

/** Can the ship scan this body right now? Close enough, and something left to find. */
export function canScan(game, body) {
  if (!body || body.def.id === 'lantern') return false;
  const d = Math.hypot(game.ship.x - body.x, game.ship.y - body.y) - body.def.radius;
  return d <= SHIP.scanRange && body.scanned.some((s) => !s);
}

/** Fire a scan pulse at the nearest scannable body. Returns the body or null. */
export function tryScan(game) {
  const ship = game.ship;
  if (ship.docked || ship.landedOn || ship.fuel < SHIP.scanCost) return null;
  let best = null;
  let bestD = Infinity;
  for (const body of game.world.bodies) {
    if (!canScan(game, body)) continue;
    const d = Math.hypot(ship.x - body.x, ship.y - body.y);
    if (d < bestD) {
      bestD = d;
      best = body;
    }
  }
  if (!best) return null;
  ship.fuel = Math.max(0, ship.fuel - SHIP.scanCost);
  game.scanPulse = { x: ship.x, y: ship.y, t: 0, target: best };
  const index = best.scanned.findIndex((s) => !s);
  const anomaly = best.def.anomalies[index];
  best.scanned[index] = true;
  game.data += SCAN_DATA;
  logDiscovery(game, `Scanned ${anomaly.name} on ${best.def.name} — ${anomaly.hint}. (+${SCAN_DATA} data)`);
  showBanner(game, `DISCOVERY — ${anomaly.name}`, `${best.def.name} · ${anomaly.hint}`);
  game.events.push('scan');
  if (best.def.id === 'tideglass' && anomaly.name === 'Thermal Vent') {
    ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + VENT_FUEL);
    logDiscovery(game, `Thermal Vent harvested: +${VENT_FUEL} fuel from the deep.`);
  }
  if (best.scanned.every((s) => s)) {
    game.data += 2;
    logDiscovery(game, `${best.def.name} fully surveyed. (+2 data)`);
  }
  return best;
}

/** Can the ship land on this body right now? Close, slow, and uncharted or not. */
export function canLand(game, body) {
  if (!body || body.def.id === 'lantern') return false;
  const d = Math.hypot(game.ship.x - body.x, game.ship.y - body.y) - body.def.radius;
  return d <= SHIP.landRange && shipSpeed(game.ship) <= SHIP.landMaxSpeed;
}

/**
 * Touch down on a body. The first landing charts it and banks its data;
 * later landings just rest the crew. Returns the body or null.
 */
export function tryLand(game, body) {
  if (!canLand(game, body)) return null;
  const ship = game.ship;
  ship.landedOn = body;
  ship.vx = 0;
  ship.vy = 0;
  game.navTarget = null;
  const d = Math.hypot(ship.x - body.x, ship.y - body.y) || 1;
  ship.x = body.x + ((ship.x - body.x) / d) * (body.def.radius + SHIP.radius * 0.5);
  ship.y = body.y + ((ship.y - body.y) / d) * (body.def.radius + SHIP.radius * 0.5);
  ship.angle = Math.atan2(ship.y - body.y, ship.x - body.x);
  game.events.push('land');
  if (!body.charted) {
    body.charted = true;
    body.landed = true;
    game.data += body.def.data;
    logDiscovery(game, `Charted ${body.def.name} — ${body.def.epithet}. (+${body.def.data} data)`);
    showBanner(game, `CHARTED — ${body.def.name}`, body.def.blurb);
  } else {
    logDiscovery(game, `Set down again on ${body.def.name}. The crew stretches its legs.`);
  }
  return body;
}

/** Lift off from a landed world. */
export function liftOff(game) {
  const ship = game.ship;
  if (!ship.landedOn) return;
  const body = ship.landedOn;
  ship.landedOn = null;
  game.navTarget = null;
  const d = Math.hypot(ship.x - body.x, ship.y - body.y) || 1;
  ship.vx = ((ship.x - body.x) / d) * 30;
  ship.vy = ((ship.y - body.y) / d) * 30;
  game.events.push('liftoff');
}

/** Can the ship dock at Lantern Station right now? */
export function canDock(game) {
  const ship = game.ship;
  const s = game.world.station;
  const d = Math.hypot(ship.x - s.x, ship.y - s.y) - STATION.radius;
  return d <= SHIP.dockRange && shipSpeed(ship) <= SHIP.dockMaxSpeed && !ship.docked;
}

/** Dock at the station. While docked, fuel and hull refill every step. */
export function tryDock(game) {
  if (!canDock(game)) return false;
  game.ship.docked = true;
  game.ship.vx = 0;
  game.ship.vy = 0;
  game.navTarget = null;
  logDiscovery(game, 'Docked at Lantern Station. Tanks and hull being serviced.');
  game.events.push('dock');
  return true;
}

/** Undock: push gently away from the station and take control. */
export function undock(game) {
  const ship = game.ship;
  if (!ship.docked) return;
  ship.docked = false;
  game.navTarget = null;
  const s = game.world.station;
  const d = Math.hypot(ship.x - s.x, ship.y - s.y) || 1;
  ship.vx = ((ship.x - s.x) / d) * 40;
  ship.vy = ((ship.y - s.y) / d) * 40;
  game.events.push('undock');
}

/** Refill while docked: fuel fast, hull slow. */
export function serviceDocked(game, dt) {
  const ship = game.ship;
  if (!ship.docked) return;
  ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 30 * dt);
  ship.hull = Math.min(SHIP.hullMax, ship.hull + 6 * dt);
}

/** Has the mission been won? Enough data, and safely home at the station. */
export function missionWon(game) {
  return game.data >= DATA_GOAL && game.ship.docked;
}
