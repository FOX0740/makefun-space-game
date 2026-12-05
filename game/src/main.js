// Kestrel's Veil: the game itself. createGame builds a fresh mission;
// stepFixed advances it one fixed step (the rules); frameStep reads the
// keyboard once per animation frame; render draws the current screen.
// The loop is a fixed-step accumulator, so the sim runs at the same speed
// on any display — and a staged screenshot is the same frame every time.
import { MISSION_SOLS, SHIP, SOL_SECONDS, STAR, STEP, VIEW } from './config.js';
import { createWorld, flareWarning, nearestTarget, stepWorld } from './world.js';
import {
  autopilotInput, createShip, inFlareZone, keepOutOfStar, mawPull, shipSpeed, stepShip,
} from './ship.js';
import { attachInput, clearEdges, createInput, heldInput } from './input.js';
import {
  canDock, canLand, canScan, liftOff, logDiscovery, missionWon, serviceDocked,
  showBanner, tryDock, tryLand, tryScan, undock,
} from './scan.js';
import { drawGame } from './render.js';
import {
  drawBanner, drawHelp, drawHintBar, drawLogPanel, drawLose, drawMinimap,
  drawObjective, drawPaused, drawStatusPanel, drawTitle, drawWin,
} from './hud.js';
import { stageShot } from './shots.js';
import {
  playCharted, playDiscovery, playHit, playLand, playScan, setThrustHum,
  toggleMute, unlockAudio,
} from './audio.js';

/** A fresh mission: a new system, a docked ship, an empty log. */
export function createGame(seed = 1) {
  const world = createWorld(seed);
  const game = {
    seed,
    world,
    ship: createShip(world.station),
    input: createInput(),
    screen: 'title',
    help: false,
    soundOn: false,
    elapsed: 0,
    sol: 0,
    data: 0,
    score: 0,
    log: [],
    banner: null,
    scanPulse: null,
    particles: [],
    trail: [],
    events: [],
    camera: { x: 0, y: 0 },
    navTarget: null,
    nearScan: false,
    nearLand: false,
    nearDock: false,
    loseReason: '',
    invuln: 0,
    strandedTimer: 0,
    flareWarned: false,
    flareWarnedOnce: false,
    frozen: false,
    trailTimer: 0,
  };
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
  return game;
}

/** Back to the start: a new system from the same seed, everything reset. */
export function resetGame(game) {
  // Keep the same input object: the keyboard listeners close over it.
  const input = game.input;
  const fresh = createGame(game.seed);
  for (const key of Object.keys(fresh)) game[key] = fresh[key];
  game.input = input;
  input.up = input.down = input.left = input.right = false;
  input._keys.clear();
  clearEdges(input);
}

/** Leave the title screen: undock, and log the launch. */
export function startGame(game) {
  game.screen = 'play';
  undock(game);
  logDiscovery(game, 'Launched from Lantern Station. The Reach is open — six worlds to chart.');
  showBanner(game, 'THE REACH IS OPEN', 'Chart six worlds. Bring 100 survey data home.');
}

/** Push the ship out of a solid body and kill the inward velocity. */
function restOnSurface(ship, cx, cy, radius) {
  const d = Math.hypot(ship.x - cx, ship.y - cy);
  const min = radius + SHIP.radius;
  if (d >= min || d < 0.01) return;
  const nx = (ship.x - cx) / d;
  const ny = (ship.y - cy) / d;
  ship.x = cx + nx * min;
  ship.y = cy + ny * min;
  const inward = ship.vx * nx + ship.vy * ny;
  if (inward < 0) {
    ship.vx -= nx * inward;
    ship.vy -= ny * inward;
  }
}

/** Hurt the ship; a breach ends the mission. */
function damageShip(game, amount, reason) {
  const ship = game.ship;
  if (game.invuln > 0 || ship.docked || ship.landedOn) return;
  ship.hull = Math.max(0, ship.hull - amount);
  game.invuln = 0.6;
  spawnSparks(game, ship.x, ship.y, 10, '#ffb347');
  if (ship.hull <= 0) endMission(game, 'lose', reason);
}

function spawnSparks(game, x, y, count, color) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 90;
    game.particles.push({
      x, y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      life: 0.7, maxLife: 0.7,
      size: 2 + Math.random() * 2,
      color,
    });
  }
}

function spawnThrustPuff(game) {
  const ship = game.ship;
  const back = ship.angle + Math.PI;
  game.particles.push({
    x: ship.x + Math.cos(back) * 14,
    y: ship.y + Math.sin(back) * 14,
    vx: Math.cos(back) * 40 - ship.vx * 0.2 + (Math.random() - 0.5) * 20,
    vy: Math.sin(back) * 40 - ship.vy * 0.2 + (Math.random() - 0.5) * 20,
    life: 0.5, maxLife: 0.5,
    size: 2.5,
    color: '#ff9a3c',
  });
}

function endMission(game, screen, reason) {
  game.screen = screen;
  game.loseReason = reason;
  game.navTarget = null;
  setThrustHum(false);
  if (screen === 'win') {
    game.score = Math.floor(game.data) * 10 + Math.floor(game.ship.hull) + Math.floor(game.ship.fuel)
      + (MISSION_SOLS - Math.floor(game.sol)) * 20;
    logDiscovery(game, `Survey complete. ${Math.floor(game.data)} data brought home.`);
  }
}

/**
 * One fixed step of the rules. `override` is a held-input object
 * ({ thrust, left, right }) used by the screenshot autopilot; without it the
 * keyboard state drives the ship.
 */
export function stepFixed(game, override = null) {
  const dt = STEP;
  const ship = game.ship;
  const world = game.world;
  if (game.screen === 'title') {
    stepWorld(world, dt);
    // Slow drift around the system while the title waits.
    game.camera.x = Math.cos(world.time * 0.05) * 260;
    game.camera.y = Math.sin(world.time * 0.04) * 200;
    return;
  }
  if (game.screen !== 'play') return;
  game.elapsed += dt;
  game.sol = game.elapsed / SOL_SECONDS;
  stepWorld(world, dt);
  if (game.invuln > 0) game.invuln -= dt;

  // Fly: the player's hands, or the autopilot when a course is set. The
  // autopilot parks off the target and holds there — close for a world or
  // the station, far off for the Maw, whose pull makes a close park deadly.
  const keys = heldInput(game.input);
  const manual = keys.thrust || keys.left || keys.right;
  let input = override ?? keys;
  if (!override && !manual && game.navTarget && !ship.docked && !ship.landedOn) {
    const target = game.navTarget;
    const radius = target.def ? target.def.radius : 17;
    const isMaw = target.def && target.def.id === 'maw';
    input = autopilotInput(ship, target.x, target.y, isMaw ? radius + 130 : radius + 20);
  }
  const burning = stepShip(ship, input, dt);
  if (burning && Math.random() < 0.6) spawnThrustPuff(game);

  // Solid ground: the ship rests on a world's surface instead of flying
  // through it, and on the station's ring. The inward push is removed so a
  // ship that lands (or parks against a world) stays put.
  if (!ship.landedOn && !ship.docked) {
    for (const body of world.bodies) {
      restOnSurface(ship, body.x, body.y, body.def.radius);
    }
    restOnSurface(ship, world.station.x, world.station.y, 17);
  }

  // The Maw pulls; the star burns; the belt bruises.
  const maw = world.bodies.find((b) => b.def.id === 'maw');
  if (maw && !ship.docked && !ship.landedOn) {
    mawPull(ship, maw, dt);
    const dMaw = Math.hypot(ship.x - maw.x, ship.y - maw.y) - maw.def.radius;
    if (dMaw < 46) damageShip(game, 10 * dt, 'The Quiet Maw swallowed the Kestrel whole.');
  }
  if (keepOutOfStar(ship)) damageShip(game, 5, 'The Kestrel flew into Ember and burned.');
  if (inFlareZone(world, ship) && !ship.docked && !ship.landedOn) {
    ship.hull = Math.max(0, ship.hull - STAR.flareDamagePerSecond * dt);
    if (ship.hull <= 0) endMission(game, 'lose', 'A solar flare caught the Kestrel near Ember.');
  }
  for (const rock of world.asteroids) {
    const d = Math.hypot(ship.x - rock.x, ship.y - rock.y);
    if (d < rock.r + SHIP.radius && game.invuln <= 0 && !ship.docked && !ship.landedOn) {
      damageShip(game, 10, 'The Kestrel broke apart in the asteroid belt.');
      const away = Math.atan2(ship.y - rock.y, ship.x - rock.x) || 0;
      ship.vx = Math.cos(away) * 120;
      ship.vy = Math.sin(away) * 120;
      break;
    }
  }
  // The Reach has an edge: past it, a gentle current turns the ship home.
  const fromStar = Math.hypot(ship.x, ship.y);
  if (fromStar > 1350) {
    ship.vx -= (ship.x / fromStar) * 30 * dt;
    ship.vy -= (ship.y / fromStar) * 30 * dt;
  }

  // Stranded: no fuel, no speed, nowhere to dock.
  if (ship.fuel <= 0 && shipSpeed(ship) < 8 && !ship.docked && !ship.landedOn) {
    game.strandedTimer += dt;
    if (game.strandedTimer > 4) {
      endMission(game, 'lose', 'Out of fuel, adrift in the dark between worlds.');
    }
  } else {
    game.strandedTimer = 0;
  }

  // A flare warning, once per flare — and logged only the first time, so the
  // log is not three copies of the same warning.
  if (flareWarning(world) && !game.flareWarned) {
    game.flareWarned = true;
    if (!game.flareWarnedOnce) {
      game.flareWarnedOnce = true;
      logDiscovery(game, 'WARNING: solar flare building on Ember. Keep your distance.');
    }
  }
  if (!flareWarning(world)) game.flareWarned = false;

  serviceDocked(game, dt);

  // What is in reach, for the hint bar.
  const near = nearestTarget(world, ship.x, ship.y);
  game.nearScan = near.target && near.target.def && canScan(game, near.target);
  game.nearLand = near.target && near.target.def && canLand(game, near.target);
  game.nearDock = canDock(game);

  // Trail, particles, scan pulse, banner.
  game.trailTimer += dt;
  if (game.trailTimer > 0.12 && !ship.docked && !ship.landedOn) {
    game.trailTimer = 0;
    game.trail.push({ x: ship.x, y: ship.y });
    if (game.trail.length > 70) game.trail.shift();
  }
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  if (game.scanPulse) {
    game.scanPulse.t += dt;
    if (game.scanPulse.t > 1.4) game.scanPulse = null;
  }
  if (game.banner) {
    game.banner.t += dt;
    if (game.banner.t > game.banner.life) game.banner = null;
  }

  // Score, live.
  game.score = Math.floor(game.data) * 10 + Math.floor(ship.hull) + Math.floor(ship.fuel);

  // The clock.
  if (game.sol >= MISSION_SOLS) {
    endMission(game, 'lose', 'The survey window closed with worlds still uncharted.');
    return;
  }
  if (missionWon(game)) {
    endMission(game, 'win', '');
    return;
  }

  // Camera follows the ship.
  const k = Math.min(1, dt * 4);
  game.camera.x += (ship.x - game.camera.x) * k;
  game.camera.y += (ship.y - game.camera.y) * k;

  // Sounds for this step's events.
  if (game.soundOn) {
    for (const event of game.events) {
      if (event === 'scan') playScan();
      else if (event === 'land') playLand();
      else if (event === 'dock') playLand();
      else if (event === 'charted') playCharted();
    }
    setThrustHum(burning);
  }
  game.events.length = 0;
}

/** Read the keyboard once per frame and step the game. Returns nothing. */
export function frameStep(game) {
  const input = game.input;
  if (input.helpPressed) game.help = !game.help;
  if (game.help && (input.confirmPressed || input.scanPressed)) game.help = false;
  if (game.screen === 'title') {
    if (input.confirmPressed || input.clickWorld) startGame(game);
  } else if (game.screen === 'play') {
    if (input.pausePressed) {
      game.screen = 'paused';
      setThrustHum(false);
    } else {
      if (input.scanPressed) {
        const body = tryScan(game);
        if (body && game.soundOn) playDiscovery();
      }
      if (input.landPressed) {
        if (game.ship.landedOn) liftOff(game);
        else if (game.ship.docked) undock(game);
        else {
          const near = nearestTarget(game.world, game.ship.x, game.ship.y);
          if (near.target && near.target.def && near.target.def.id !== 'lantern' && canLand(game, near.target)) {
            const wasCharted = near.target.charted;
            tryLand(game, near.target);
            if (!wasCharted && game.soundOn) playCharted();
          } else if (canDock(game)) {
            tryDock(game);
          }
        }
      }
      if (input.clickWorld) {
        const near = nearestTarget(game.world, input.clickWorld.x, input.clickWorld.y);
        game.navTarget = near.distance < 140 ? near.target : null;
      }
    }
  } else if (game.screen === 'paused') {
    if (input.pausePressed || input.confirmPressed) game.screen = 'play';
  }
  clearEdges(input);
  if (game.screen === 'play' || game.screen === 'title') stepFixed(game);
}

/** Draw the current screen. */
export function render(game, ctx) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  // The title screen is a backdrop, not a map: hide the name labels so the
  // title text stays clean.
  drawGame(ctx, game, game.screen !== 'title');
  if (game.screen === 'title') {
    drawTitle(ctx, game);
    return;
  }
  drawStatusPanel(ctx, game);
  drawMinimap(ctx, game);
  drawLogPanel(ctx, game);
  drawObjective(ctx, game);
  drawHintBar(ctx, game);
  drawBanner(ctx, game);
  if (game.screen === 'paused') drawPaused(ctx);
  else if (game.screen === 'win') drawWin(ctx, game);
  else if (game.screen === 'lose') drawLose(ctx, game);
  if (game.help) drawHelp(ctx);
}

/** Boot the game on a canvas. Handles ?shot= staging and the frame loop. */
export function boot(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') || 1) || 1;
  const game = createGame(seed);
  window.__kestrel = game;
  attachInput(game.input, canvas, (sx, sy) => ({
    x: sx - VIEW.width / 2 + game.camera.x,
    y: sy - VIEW.height / 2 + game.camera.y,
  }));
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM') {
      toggleMute();
    }
    if (event.code === 'KeyR' && (game.screen === 'win' || game.screen === 'lose' || game.screen === 'paused')) {
      resetGame(game);
    }
    if (!game.soundOn && ['Enter', 'Space', 'KeyW', 'KeyE'].includes(event.code)) {
      game.soundOn = true;
      unlockAudio();
    }
  });
  canvas.addEventListener('click', () => {
    if (!game.soundOn) {
      game.soundOn = true;
      unlockAudio();
    }
  });

  const shot = params.get('shot');
  if (shot) {
    stageShot(shot, game);
    game.frozen = true;
    render(game, ctx);
    window.__ready = true;
    return game;
  }

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      frameStep(game);
      acc -= STEP;
    }
    render(game, ctx);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return game;
}
