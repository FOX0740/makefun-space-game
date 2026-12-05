// The screenshot scenes behind ?shot=title|flight|discovery|charted. Each one
// plays the real rules forward from a fresh mission for a fixed stretch,
// steered by the same autopilot a player gets from clicking a destination,
// so the frame is what real play looks like and the same seed always gives
// the same frame. Staging tops the tanks up between legs: these are
// snapshots of a good run, not a full playthrough.
import { SHIP, STEP } from './config.js';
import { shipSpeed } from './ship.js';
import { liftOff, tryLand, tryScan } from './scan.js';
import { resetGame, startGame, stepFixed } from './main.js';

const STEPS_PER_SECOND = Math.round(1 / STEP);

/** Run the real rules for `seconds`, steering with the autopilot's nav target. */
function simulate(game, seconds) {
  const steps = Math.round(seconds * STEPS_PER_SECOND);
  for (let i = 0; i < steps; i += 1) {
    stepFixed(game);
    if (game.screen !== 'play') break;
  }
}

/** Fuel and hull back to full, so one rough leg never ends the staged run. */
function topUp(game) {
  game.ship.fuel = SHIP.fuelMax;
  game.ship.hull = SHIP.hullMax;
}

function bodyById(game, id) {
  return game.world.bodies.find((b) => b.def.id === id);
}

/**
 * Fly to a world and stop in landing range, slow enough to touch down.
 * Returns true when the ship arrived ready to land.
 */
function flyTo(game, body, maxSeconds) {
  topUp(game);
  game.navTarget = body;
  const steps = Math.round(maxSeconds * STEPS_PER_SECOND);
  for (let i = 0; i < steps; i += 1) {
    if (!game.navTarget && !game.ship.landedOn) game.navTarget = body;
    stepFixed(game);
    if (game.screen !== 'play') return false;
    if (i % 600 === 0) topUp(game);
    const d = Math.hypot(game.ship.x - body.x, game.ship.y - body.y) - body.def.radius;
    if (d <= SHIP.landRange && shipSpeed(game.ship) <= SHIP.landMaxSpeed) return true;
  }
  return false;
}

/** Scan once, land, rest a moment, then lift off again. */
function surveyWorld(game, body) {
  if (!flyTo(game, body, 70)) return false;
  tryScan(game);
  simulate(game, 0.4);
  if (tryLand(game, body)) {
    simulate(game, 1.4);
    liftOff(game);
    simulate(game, 0.6);
    return true;
  }
  return false;
}

/**
 * Set `game` to the named scene (title, flight, discovery or charted) and
 * leave it frozen there for the screenshot.
 */
export function stageShot(name, game) {
  resetGame(game);
  if (name !== 'flight' && name !== 'discovery' && name !== 'charted') {
    simulate(game, 8);
    game.screen = 'title';
    return;
  }
  startGame(game);
  if (name === 'flight') {
    const tideglass = bodyById(game, 'tideglass');
    flyTo(game, tideglass, 60);
    tryScan(game);
    simulate(game, 0.6);
    return;
  }
  if (name === 'discovery') {
    const cinder = bodyById(game, 'cinder');
    const tideglass = bodyById(game, 'tideglass');
    surveyWorld(game, cinder);
    flyTo(game, tideglass, 60);
    tryScan(game);
    simulate(game, 0.6);
    return;
  }
  // charted: a late-mission frame — three worlds charted, holding off the Maw.
  surveyWorld(game, bodyById(game, 'cinder'));
  surveyWorld(game, bodyById(game, 'tideglass'));
  surveyWorld(game, bodyById(game, 'frostmere'));
  // Close on the Maw and hold there: the autopilot parks off it at scan
  // range, so the frame shows the ship, the Maw and the trail home.
  game.navTarget = bodyById(game, 'maw');
  simulate(game, 16);
  simulate(game, 1);
}
