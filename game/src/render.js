// Everything the eye sees in space: the starfield, the nebulae, the star,
// the six worlds, the station, the belt, the Kestrel herself, and the
// effects — thrust, scan pulses, trails, sparks. Pure drawing: it reads the
// game state and never changes it.
import { SHIP, STAR, VIEW } from './config.js';
import { flareActive, flareWarning } from './world.js';

/** World coordinates to screen coordinates through the camera. */
export function toScreen(game, x, y) {
  return { x: x - game.camera.x + VIEW.width / 2, y: y - game.camera.y + VIEW.height / 2 };
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

/** The deep-space backdrop: gradient, nebulae, three parallax star layers. */
export function drawBackground(ctx, game) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#070a18');
  grad.addColorStop(0.55, '#0a0f26');
  grad.addColorStop(1, '#05060f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cam = game.camera;
  for (const neb of game.world.nebulae) {
    const sx = neb.x - cam.x * 0.2 + VIEW.width / 2;
    const sy = neb.y - cam.y * 0.2 + VIEW.height / 2;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.r);
    g.addColorStop(0, `${neb.hue}0.10)`);
    g.addColorStop(1, `${neb.hue}0)`);
    ctx.fillStyle = g;
    ctx.fillRect(sx - neb.r, sy - neb.r, neb.r * 2, neb.r * 2);
  }
  const t = game.world.time;
  for (const layer of game.world.stars) {
    for (const star of layer) {
      const sx = star.x - cam.x * star.parallax + VIEW.width / 2;
      const sy = star.y - cam.y * star.parallax + VIEW.height / 2;
      if (sx < -4 || sx > VIEW.width + 4 || sy < -4 || sy > VIEW.height + 4) continue;
      const tw = 0.55 + 0.45 * Math.sin(t * 1.7 + star.twinkle);
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#dfe8ff';
      ctx.fillRect(sx - star.r / 2, sy - star.r / 2, star.r, star.r);
    }
  }
  ctx.globalAlpha = 1;
}

/** Faint dashed rings showing every orbit, so the map reads at a glance. */
function drawOrbits(ctx, game) {
  ctx.save();
  ctx.strokeStyle = 'rgba(160,180,230,0.13)';
  ctx.setLineDash([4, 9]);
  ctx.lineWidth = 1;
  for (const body of game.world.bodies) {
    const c = toScreen(game, 0, 0);
    circle(ctx, c.x, c.y, body.def.orbit);
    ctx.stroke();
  }
  const sc = toScreen(game, 0, 0);
  circle(ctx, sc.x, sc.y, 195);
  ctx.stroke();
  ctx.restore();
}

/** The star Ember, with a corona that flares red while a flare burns. */
function drawStar(ctx, game) {
  const c = toScreen(game, 0, 0);
  const flaring = flareActive(game.world);
  const warning = flareWarning(game.world);
  const glowR = STAR.radius * (flaring ? 4.6 : 3.4);
  const glow = ctx.createRadialGradient(c.x, c.y, STAR.radius * 0.4, c.x, c.y, glowR);
  glow.addColorStop(0, flaring ? 'rgba(255,70,30,0.55)' : 'rgba(255,190,90,0.5)');
  glow.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(c.x - glowR, c.y - glowR, glowR * 2, glowR * 2);
  const body = ctx.createRadialGradient(c.x - 10, c.y - 12, 4, c.x, c.y, STAR.radius);
  body.addColorStop(0, '#fff6d8');
  body.addColorStop(0.55, '#ffb347');
  body.addColorStop(1, '#e2601a');
  circle(ctx, c.x, c.y, STAR.radius);
  ctx.fillStyle = body;
  ctx.fill();
  if (warning) {
    ctx.save();
    ctx.strokeStyle = `rgba(255,80,40,${0.35 + 0.3 * Math.sin(game.world.time * 6)})`;
    ctx.lineWidth = 3;
    circle(ctx, c.x, c.y, STAR.radius + 10);
    ctx.stroke();
    ctx.restore();
  }
}

/** One world's disc: gradient, seeded surface marks, atmosphere rim, night side. */
function drawBody(ctx, game, body, showLabels) {
  const def = body.def;
  const c = toScreen(game, body.x, body.y);
  const r = def.radius;
  if (c.x < -r - 80 || c.x > VIEW.width + r + 80 || c.y < -r - 80 || c.y > VIEW.height + r + 80) return;
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(c.x, c.y, r * 0.8, c.x, c.y, r * 1.7);
  glow.addColorStop(0, def.colors.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(c.x - r * 1.7, c.y - r * 1.7, r * 3.4, r * 3.4);
  if (def.kind === 'maw') {
    drawMaw(ctx, game, c, r);
  } else if (def.kind === 'station') {
    drawDerelict(ctx, game, c, r);
  } else {
    const g = ctx.createRadialGradient(c.x - r * 0.35, c.y - r * 0.4, r * 0.1, c.x, c.y, r);
    g.addColorStop(0, def.colors.light);
    g.addColorStop(0.55, def.colors.base);
    g.addColorStop(1, def.colors.dark);
    circle(ctx, c.x, c.y, r);
    ctx.fillStyle = g;
    ctx.fill();
    // Seeded surface marks.
    for (const mark of body.marks) {
      const mx = c.x + Math.cos(mark.a) * mark.d * r;
      const my = c.y + Math.sin(mark.a) * mark.d * r;
      const mr = mark.r * r;
      ctx.globalAlpha = 0.28 + mark.shade * 0.25;
      ctx.fillStyle = mark.shade > 0.5 ? def.colors.light : def.colors.dark;
      circle(ctx, mx, my, mr);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (def.kind === 'lava') {
      // Glowing cracks across the ember world.
      ctx.save();
      ctx.strokeStyle = 'rgba(255,190,80,0.85)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i += 1) {
        const mark = body.marks[i];
        ctx.beginPath();
        ctx.moveTo(c.x + Math.cos(mark.a) * 0.2 * r, c.y + Math.sin(mark.a) * 0.2 * r);
        ctx.lineTo(c.x + Math.cos(mark.a + 0.9) * 0.8 * r, c.y + Math.sin(mark.a + 0.9) * 0.8 * r);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (def.kind === 'ice') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r * 0.72, 0.4, 2.2);
      ctx.stroke();
      ctx.restore();
    }
  }
  // Night side: the half turned away from the star goes dark.
  const toStar = Math.atan2(-body.y, -body.x);
  const night = ctx.createLinearGradient(
    c.x + Math.cos(toStar) * r, c.y + Math.sin(toStar) * r,
    c.x - Math.cos(toStar) * r, c.y - Math.sin(toStar) * r,
  );
  night.addColorStop(0, 'rgba(0,0,10,0)');
  night.addColorStop(1, 'rgba(0,0,10,0.42)');
  circle(ctx, c.x, c.y, r);
  ctx.fillStyle = night;
  ctx.fill();
  // Rim light.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.2;
  circle(ctx, c.x, c.y, r);
  ctx.stroke();
  ctx.restore();
  // Name label, and a tick when charted.
  if (showLabels) {
    ctx.save();
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(230,238,255,0.92)';
    ctx.fillText(body.charted ? `✓ ${def.name}` : def.name, c.x, c.y + r + 18);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(180,195,230,0.75)';
    ctx.fillText(def.epithet, c.x, c.y + r + 33);
    ctx.restore();
  }
  // Unscanned anomalies glimmer as a question mark beacon.
  const left = body.scanned.filter((s) => !s).length;
  if (left > 0 && !body.charted) {
    const pulse = 0.5 + 0.5 * Math.sin(game.world.time * 3 + body.def.orbit);
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.45 * pulse;
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 1.6;
    circle(ctx, c.x, c.y - r - 14, 7);
    ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', c.x, c.y - r - 10);
    ctx.restore();
  }
}

/** The Quiet Maw: a black heart, a spinning accretion ring, a violet halo. */
function drawMaw(ctx, game, c, r) {
  const t = game.world.time;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(t * 0.25);
  for (let i = 0; i < 3; i += 1) {
    ctx.strokeStyle = i === 0 ? 'rgba(190,120,255,0.75)' : 'rgba(255,150,80,0.5)';
    ctx.lineWidth = i === 0 ? 5 : 3;
    ctx.beginPath();
    ctx.arc(0, 0, r + 8 + i * 7, i * 1.9, i * 1.9 + Math.PI * 1.2);
    ctx.stroke();
  }
  ctx.restore();
  const g = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, r);
  g.addColorStop(0, '#000000');
  g.addColorStop(0.75, '#0a0616');
  g.addColorStop(1, '#3d1a66');
  circle(ctx, c.x, c.y, r);
  ctx.fillStyle = g;
  ctx.fill();
}

/** Hollowspire: a dead ring station with one blinking light. */
function drawDerelict(ctx, game, c, r) {
  const t = game.world.time;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(t * 0.08);
  ctx.strokeStyle = '#8b98a8';
  ctx.lineWidth = 5;
  circle(ctx, 0, 0, r);
  ctx.stroke();
  ctx.strokeStyle = '#5a6470';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.fillStyle = '#aeb9c6';
  circle(ctx, 0, 0, 5);
  ctx.fill();
  ctx.restore();
  const blink = Math.sin(t * 2.4) > 0.6;
  ctx.fillStyle = blink ? '#ff5a4a' : 'rgba(255,90,74,0.25)';
  circle(ctx, c.x + r * 0.7, c.y - r * 0.7, 2.5);
  ctx.fill();
}

/** Lantern Station: a small lit ring with a docking arm. */
function drawStation(ctx, game, showLabels) {
  const s = game.world.station;
  const c = toScreen(game, s.x, s.y);
  const r = 17;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(game.world.time * 0.15);
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 3;
  circle(ctx, 0, 0, r);
  ctx.stroke();
  ctx.fillStyle = '#2b3547';
  circle(ctx, 0, 0, r - 5);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  for (let i = 0; i < 3; i += 1) {
    const a = (i * Math.PI * 2) / 3;
    circle(ctx, Math.cos(a) * (r - 5), Math.sin(a) * (r - 5), 1.8);
    ctx.fill();
  }
  ctx.restore();
  if (!showLabels) return;
  ctx.save();
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,215,106,0.95)';
  ctx.fillText('Lantern Station', c.x, c.y + r + 18);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200,205,220,0.75)';
  ctx.fillText('dock to refuel + repair', c.x, c.y + r + 33);
  ctx.restore();
}

/** The drifting rocks of the belt. */
function drawAsteroids(ctx, game) {
  ctx.save();
  for (const rock of game.world.asteroids) {
    const c = toScreen(game, rock.x, rock.y);
    if (c.x < -30 || c.x > VIEW.width + 30 || c.y < -30 || c.y > VIEW.height + 30) continue;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(rock.rot);
    ctx.beginPath();
    for (let i = 0; i < rock.verts.length; i += 1) {
      const a = (i / rock.verts.length) * Math.PI * 2;
      const rr = rock.r * rock.verts[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = '#6d5a4a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,200,170,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** The Kestrel: a dart with a survey dish, drawn nose-first along her angle. */
function drawShip(ctx, game) {
  const ship = game.ship;
  const c = toScreen(game, ship.x, ship.y);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 14 + Math.sin(game.world.time * 42) * 5;
    const flame = ctx.createLinearGradient(-10, 0, -10 - flick - 12, 0);
    flame.addColorStop(0, 'rgba(255,220,120,0.95)');
    flame.addColorStop(0.5, 'rgba(255,120,40,0.8)');
    flame.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-10 - flick - 12, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a sleek survey dart.
  ctx.fillStyle = '#e8eef7';
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-8, -9);
  ctx.lineTo(-13, -4);
  ctx.lineTo(-13, 4);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1d5f7a';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Teal stripe and the survey dish on her back.
  ctx.fillStyle = '#19b8c4';
  ctx.fillRect(-6, -2, 10, 4);
  ctx.fillStyle = '#c8d4e6';
  circle(ctx, -2, -7, 3.2);
  ctx.fill();
  ctx.fillStyle = '#ff8c2f';
  circle(ctx, 12, 0, 2);
  ctx.fill();
  ctx.restore();
  // A soft engine glow so she reads against dark space.
  const glow = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, 26);
  glow.addColorStop(0, 'rgba(120,220,255,0.16)');
  glow.addColorStop(1, 'rgba(120,220,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(c.x - 26, c.y - 26, 52, 52);
}

/** The fading trail behind the ship, and the dotted line to the nav target. */
function drawTrailAndNav(ctx, game) {
  const trail = game.trail;
  if (trail.length > 1) {
    ctx.save();
    ctx.strokeStyle = 'rgba(90,200,230,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < trail.length; i += 1) {
      const p = toScreen(game, trail[i].x, trail[i].y);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.restore();
  }
  const nav = game.navTarget;
  if (nav && !game.ship.docked && !game.ship.landedOn) {
    const a = toScreen(game, game.ship.x, game.ship.y);
    const b = toScreen(game, nav.x, nav.y);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,215,106,0.55)';
    ctx.setLineDash([3, 8]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    // Rotating corner brackets on the target.
    const r = (nav.def ? nav.def.radius : 17) + 12;
    const rot = game.world.time * 0.8;
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const ang = rot + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, ang, ang + 0.5);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** Particles: thrust sparks, impact bursts, discovery glints. */
function drawParticles(ctx, game) {
  ctx.save();
  for (const p of game.particles) {
    const c = toScreen(game, p.x, p.y);
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    circle(ctx, c.x, c.y, p.size);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

/** The expanding scan ring, centred on the ship, reaching for its target. */
function drawScanPulse(ctx, game) {
  const pulse = game.scanPulse;
  if (!pulse) return;
  const c = toScreen(game, pulse.x, pulse.y);
  const t = pulse.t;
  const radius = 20 + t * 320;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - t / 1.4);
  ctx.strokeStyle = '#7fe8ff';
  ctx.lineWidth = 2.5;
  circle(ctx, c.x, c.y, radius);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(127,232,255,0.4)';
  circle(ctx, c.x, c.y, radius * 0.66);
  ctx.stroke();
  ctx.restore();
}

/** A red wash at the edges while a flare burns or the hull is critical. */
function drawDangerVignette(ctx, game) {
  const flaring = flareActive(game.world);
  const critical = game.ship.hull < 25 && !game.ship.docked;
  if (!flaring && !critical) return;
  const alpha = flaring ? 0.22 + 0.08 * Math.sin(game.world.time * 8) : 0.14 + 0.05 * Math.sin(game.world.time * 5);
  const g = ctx.createRadialGradient(
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.32,
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.75,
  );
  g.addColorStop(0, 'rgba(255,40,20,0)');
  g.addColorStop(1, `rgba(255,40,20,${alpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

/** Draw the whole in-play scene. Screens (title, win, lose) are drawn by hud.js. */
export function drawGame(ctx, game, showLabels = true) {
  drawBackground(ctx, game);
  drawOrbits(ctx, game);
  drawStar(ctx, game);
  for (const body of game.world.bodies) drawBody(ctx, game, body, showLabels);
  drawStation(ctx, game, showLabels);
  drawAsteroids(ctx, game);
  drawTrailAndNav(ctx, game);
  drawParticles(ctx, game);
  drawShip(ctx, game);
  drawScanPulse(ctx, game);
  drawDangerVignette(ctx, game);
}
