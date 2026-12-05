// The interface on top of space: resource bars, the objective, the
// discovery log, the minimap, the banners, and the title / pause / win /
// lose screens. It reads the game state and never changes it.
import { DATA_GOAL, MISSION_SOLS, SOL_SECONDS, VIEW } from './config.js';
import { chartedCount, flareWarning } from './world.js';

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.save();
  ctx.fillStyle = `rgba(8,14,28,${alpha})`;
  ctx.strokeStyle = 'rgba(140,170,220,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function bar(ctx, x, y, w, h, fraction, fill, label, text) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  const fw = Math.max(0, Math.min(1, fraction)) * w;
  if (fw > 0) {
    ctx.beginPath();
    ctx.roundRect(x, y, fw, h, 4);
    ctx.fill();
  }
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = '#e8eef7';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 4);
  if (text) {
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 6, y + h - 4);
  }
  ctx.restore();
}

/** Top-left: mission clock, survey data, fuel and hull. */
export function drawStatusPanel(ctx, game) {
  const ship = game.ship;
  panel(ctx, 14, 14, 250, 132);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76a';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(`SOL ${Math.min(MISSION_SOLS, Math.floor(game.sol) + 1)} / ${MISSION_SOLS}`, 26, 36);
  ctx.fillStyle = ship.hull < 25 ? '#ff6a4a' : '#e8eef7';
  ctx.font = '600 12px system-ui, sans-serif';
  const clock = `T-${Math.max(0, Math.ceil((MISSION_SOLS - game.sol) * SOL_SECONDS))}s left`;
  ctx.fillText(clock, 150, 36);
  bar(ctx, 26, 46, 226, 16, game.data / DATA_GOAL, '#37c8d8', 'DATA', `${Math.floor(game.data)} / ${DATA_GOAL}`);
  const fuelColor = ship.fuel < 20 ? '#ff6a4a' : '#ffb347';
  bar(ctx, 26, 68, 226, 16, ship.fuel / 100, fuelColor, 'FUEL', `${Math.floor(ship.fuel)}`);
  const hullColor = ship.hull < 25 ? '#ff6a4a' : '#7fd069';
  bar(ctx, 26, 90, 226, 16, ship.hull / 100, hullColor, 'HULL', `${Math.floor(ship.hull)}`);
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = '#e8eef7';
  ctx.fillText(`Worlds charted: ${chartedCount(game.world)} / 6`, 26, 132);
  ctx.restore();
  if (flareWarning(game.world)) {
    ctx.save();
    ctx.fillStyle = '#ff6a4a';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('⚠ SOLAR FLARE INCOMING — keep clear of Ember', 26, 168);
    ctx.restore();
  }
}

/** Top-right: a live map of the whole system. */
export function drawMinimap(ctx, game) {
  const size = 168;
  const x0 = VIEW.width - size - 14;
  const y0 = 14;
  panel(ctx, x0, y0, size, size + 22);
  const scale = size / 2 / 1180;
  const cx = x0 + size / 2;
  const cy = y0 + size / 2;
  ctx.save();
  ctx.strokeStyle = 'rgba(160,180,230,0.25)';
  ctx.beginPath();
  ctx.arc(cx, cy, 195 * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  for (const body of game.world.bodies) {
    ctx.fillStyle = body.charted ? '#7fd069' : body.def.colors.light;
    ctx.beginPath();
    ctx.arc(cx + body.x * scale, cy + body.y * scale, body.charted ? 4.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const s = game.world.station;
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(cx + s.x * scale - 3, cy + s.y * scale - 3, 6, 6);
  const ship = game.ship;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx + ship.x * scale, cy + ship.y * scale, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.arc(cx + ship.x * scale, cy + ship.y * scale, 6, 0, Math.PI * 2);
  ctx.stroke();
  if (game.navTarget) {
    ctx.strokeStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(cx + game.navTarget.x * scale, cy + game.navTarget.y * scale, 8, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = '#c8d4e6';
  ctx.textAlign = 'center';
  ctx.fillText('THE SHATTERED REACH', cx, y0 + size + 14);
  ctx.restore();
}

/** Right side: the discovery log, newest at the bottom, only what fits. */
export function drawLogPanel(ctx, game) {
  const w = 288;
  const x0 = VIEW.width - w - 14;
  const y0 = 206;
  const h = 196;
  panel(ctx, x0, y0, w, h);
  ctx.save();
  ctx.fillStyle = '#ffd76a';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', x0 + 12, y0 + 20);
  ctx.font = '12px ui-monospace, Menlo, monospace';
  const entries = game.log.slice(-6);
  if (entries.length === 0) {
    ctx.fillStyle = 'rgba(200,212,230,0.7)';
    ctx.fillText('Nothing found yet. Fly close', x0 + 12, y0 + 46);
    ctx.fillText('to a world and press SPACE', x0 + 12, y0 + 64);
    ctx.fillText('to scan it.', x0 + 12, y0 + 82);
    ctx.restore();
    return;
  }
  // Lay entries out from the bottom up, newest last, stopping when the panel
  // runs out of room — so text never spills past the panel's edge.
  const bottom = y0 + h - 8;
  let y = bottom;
  const blocks = [];
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    const lines = wrapLines(ctx, entries[i].text, w - 50);
    const blockH = lines.length * 15;
    if (y - blockH < y0 + 28) break;
    y -= blockH;
    blocks.unshift({ entry: entries[i], lines, y });
  }
  for (const block of blocks) {
    ctx.fillStyle = '#8fb8d8';
    ctx.fillText(`S${Math.floor(block.entry.sol) + 1}`, x0 + 12, block.y + 15);
    ctx.fillStyle = '#e8eef7';
    block.lines.forEach((line, li) => ctx.fillText(line, x0 + 38, block.y + 15 + li * 15));
  }
  ctx.restore();
}

function wrapLines(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Bottom-centre context hint: what the keys do right now. */
export function drawHintBar(ctx, game) {
  const ship = game.ship;
  let hint = 'W/S thrust · A/D turn · Click a world to set course · SPACE scan · H help';
  if (ship.docked) hint = 'Docked at Lantern Station — refuelling… · W to launch';
  else if (ship.landedOn) hint = 'On the surface — press E or W to lift off';
  else if (game.nearLand) hint = 'In landing range — press E to touch down';
  else if (game.nearDock) hint = 'In docking range — press E to dock';
  else if (game.nearScan) hint = 'In scan range — press SPACE to scan for anomalies';
  else if (game.navTarget) hint = `Autopilot holding off ${game.navTarget.def.name} — click elsewhere to change course`;
  ctx.save();
  ctx.font = '600 13px system-ui, sans-serif';
  const w = ctx.measureText(hint).width + 28;
  panel(ctx, (VIEW.width - w) / 2, VIEW.height - 34, w, 24, 0.66);
  ctx.fillStyle = '#e8eef7';
  ctx.textAlign = 'center';
  ctx.fillText(hint, VIEW.width / 2, VIEW.height - 17);
  ctx.restore();
}

/** A discovery or charted banner across the middle of the screen. */
export function drawBanner(ctx, game) {
  const banner = game.banner;
  if (!banner) return;
  const t = banner.t / banner.life;
  const alpha = t < 0.12 ? t / 0.12 : t > 0.75 ? Math.max(0, (1 - t) / 0.25) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = '700 30px Georgia, serif';
  ctx.fillText(banner.title, VIEW.width / 2, 168);
  ctx.fillStyle = '#e8eef7';
  ctx.font = '16px Georgia, serif';
  ctx.fillText(banner.sub, VIEW.width / 2, 196);
  ctx.restore();
}

/** The objective line under the top bar. */
export function drawObjective(ctx, game) {
  const next = game.world.bodies.find((b) => !b.charted);
  const text = game.data >= DATA_GOAL
    ? 'Survey complete — return to Lantern Station and dock'
    : next
      ? `Next: chart ${next.def.name} (${next.def.epithet}) — ${chartedCount(game.world)}/6 worlds`
      : 'All worlds charted — head home';
  ctx.save();
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(232,238,247,0.9)';
  ctx.fillText(text, VIEW.width / 2, 36);
  ctx.restore();
}

/** The title screen: name, promise, controls, over a slow pan of the system. */
export function drawTitle(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,14,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('A SURVEY OF THE SHATTERED REACH', VIEW.width / 2, 128);
  ctx.fillStyle = '#f2f6ff';
  ctx.font = '700 64px Georgia, serif';
  ctx.fillText("KESTREL'S VEIL", VIEW.width / 2, 196);
  ctx.fillStyle = '#c8d4e6';
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText('Six worlds. One small ship. Twelve sols to chart them all.', VIEW.width / 2, 234);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#e8eef7';
  const lines = [
    'W / S — thrust and brake      A / D — turn      Click a world — set course',
    'SPACE — scan for anomalies      E — land / dock      P — pause      H — help',
    'Fuel burns when you thrust. Dock at Lantern Station to refuel and repair.',
    'Scan every anomaly, land on every world, and bring 100 survey data home.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 296 + i * 26));
  const pulse = 0.6 + 0.4 * Math.sin(game.world.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd76a';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('— PRESS ENTER OR CLICK TO LAUNCH —', VIEW.width / 2, 470);
  ctx.restore();
}

/** Pause overlay. */
export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,14,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2f6ff';
  ctx.font = '700 44px Georgia, serif';
  ctx.fillText('PAUSED', VIEW.width / 2, 320);
  ctx.fillStyle = '#c8d4e6';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('P or Esc to resume · R to restart the mission', VIEW.width / 2, 360);
  ctx.restore();
}

/** Help overlay: the full control list. */
export function drawHelp(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,14,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 330, 150, 660, 400);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76a';
  ctx.font = '700 20px Georgia, serif';
  ctx.fillText('HOW TO SURVEY THE REACH', VIEW.width / 2 - 300, 192);
  ctx.fillStyle = '#e8eef7';
  ctx.font = '15px system-ui, sans-serif';
  const rows = [
    ['W / S', 'thrust forward / cut the engine (drift is real — brake early)'],
    ['A / D', 'turn the ship'],
    ['Mouse click', 'set a course — the autopilot flies you there'],
    ['SPACE', 'scan: reveals an anomaly when close to a world (−3 fuel)'],
    ['E', 'land on a world to chart it, or dock at Lantern Station'],
    ['M', 'mute the sound'],
    ['P / Esc', 'pause'],
    ['R', 'restart the mission'],
    ['', ''],
    ['Win', 'gather 100 survey data, then dock at Lantern Station'],
    ['Lose', 'hull reaches 0, fuel runs out adrift, or Sol 12 ends'],
    ['Danger', 'solar flares near Ember, the asteroid belt, the Maw’s pull'],
  ];
  rows.forEach(([key, text], i) => {
    const y = 228 + i * 26;
    ctx.fillStyle = '#ffd76a';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(key, VIEW.width / 2 - 300, y);
    ctx.fillStyle = '#e8eef7';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(text, VIEW.width / 2 - 170, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#c8d4e6';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('H or click to close', VIEW.width / 2, 524);
  ctx.restore();
}

/** The win screen: the survey is complete. */
export function drawWin(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,8,16,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7fd069';
  ctx.font = '700 52px Georgia, serif';
  ctx.fillText('SURVEY COMPLETE', VIEW.width / 2, 250);
  ctx.fillStyle = '#f2f6ff';
  ctx.font = '20px Georgia, serif';
  ctx.fillText('The Kestrel is home, her holds full of starlight and strange names.', VIEW.width / 2, 296);
  ctx.fillStyle = '#e8eef7';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(`Survey data: ${Math.floor(game.data)}  ·  Worlds charted: ${chartedCount(game.world)} / 6`, VIEW.width / 2, 344);
  ctx.fillText(`Anomalies found: ${game.world.bodies.reduce((n, b) => n + b.scanned.filter(Boolean).length, 0)} / 12  ·  Score: ${game.score}`, VIEW.width / 2, 374);
  ctx.fillStyle = '#ffd76a';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('Press R to fly the Reach again', VIEW.width / 2, 440);
  ctx.restore();
}

/** The lose screen: what ended the mission. */
export function drawLose(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,4,6,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6a4a';
  ctx.font = '700 52px Georgia, serif';
  ctx.fillText('MISSION LOST', VIEW.width / 2, 250);
  ctx.fillStyle = '#f2f6ff';
  ctx.font = '20px Georgia, serif';
  ctx.fillText(game.loseReason, VIEW.width / 2, 296);
  ctx.fillStyle = '#e8eef7';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(`Survey data: ${Math.floor(game.data)}  ·  Worlds charted: ${chartedCount(game.world)} / 6`, VIEW.width / 2, 344);
  ctx.fillStyle = '#ffd76a';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('Press R to try the Reach again', VIEW.width / 2, 440);
  ctx.restore();
}
