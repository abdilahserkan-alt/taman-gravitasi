// Taman Gravitasi — pengendali permainan.
// Loop utama, skor, tantangan menara, jeda, gravitasi, dan jembatan
// antara dunia fisika, perender, dan tombol-tombol di halaman.

import { CONFIG, PRESETS, TOOLS } from './config.js';
import { createSoundBank } from './audio.js';
import { createInput } from './input.js';
import { createWorld } from './physics.js';
import { drawWorld } from './render.js';
import { applyShot, exposeTaman, markShotReady, shotNameFromUrl } from './shots.js';
import { seedFromUrl } from './random.js';
import {
  buildBridge, buildBounds, buildDominoes, buildOpeningScene, buildPyramid,
  buildRamp, buildTower,
} from './world.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const game = {
  world: null,
  sound: createSoundBank(),
  input: null,
  started: false,
  paused: false,
  score: 0,
  tallestMeters: 0,
  collapseBonus: 0,
  lastFrame: 0,
  trails: new Map(),
  presetButtons: {},
};

// ---- skor dan tantangan ----------------------------------------------------

function onImpact(strength, x, y, color) {
  game.sound.impact(strength);
  const gained = Math.round(strength * 5);
  game.score += gained;
  game.world.spawnParticles(x, y, Math.round(3 + strength * 8), color, 140);
  // Runtuh: banyak benturan keras dalam waktu singkat memberi bonus.
  game.collapseBonus += gained;
}

function measureTallest() {
  let top = CONFIG.groundTop;
  for (const body of game.world.bodies) {
    if (body.fixed) continue;
    // Hanya benda persegi yang sudah hampir diam dan tetap tegak yang
    // dihitung: bola yang jatuh, kotak yang terlempar bom, atau benda
    // yang sedang terguling bukan menara.
    if (body.shape !== 'rect') continue;
    if (Math.hypot(body.vx, body.vy) > 120) continue;
    if (Math.abs(Math.atan2(Math.sin(body.angle), Math.cos(body.angle))) > 0.3) continue;
    const bodyTop = body.y - body.h / 2;
    if (bodyTop < top) top = bodyTop;
  }
  const meters = Math.max(0, (CONFIG.groundTop - top) / CONFIG.pxPerMeter);
  if (meters > game.tallestMeters) game.tallestMeters = meters;
  return meters;
}

function updateHud() {
  document.getElementById('hud-score').textContent = String(game.score);
  document.getElementById('hud-parts').textContent = String(
    game.world.bodies.filter((b) => !b.fixed).length,
  );
  const meters = measureTallest();
  document.getElementById('hud-height').textContent = `${meters.toFixed(1)} m`;
  const gravityText = game.world.gravityScale === 0
    ? '0 (melayang)'
    : `${game.world.gravityScale.toFixed(1)}x`;
  document.getElementById('hud-gravity').textContent = gravityText;
  document.getElementById('hud-state').textContent = game.paused ? 'Jeda' : 'Berjalan';

  const goal = CONFIG.towerGoalMeters;
  const progress = Math.min(1, meters / goal);
  document.getElementById('challenge-fill').style.width = `${Math.round(progress * 100)}%`;
  document.getElementById('challenge-text').textContent =
    meters >= goal
      ? `Menara ${goal} m tercapai! Hebat!`
      : `Tantangan: bangun menara setinggi ${goal} m — sekarang ${meters.toFixed(1)} m`;
  document.getElementById('challenge-banner').classList.toggle('done', meters >= goal);
}

// ---- aksi permainan ----------------------------------------------------------

game.togglePause = function togglePause() {
  game.paused = !game.paused;
  document.getElementById('btn-pause').textContent = game.paused ? 'Lanjut' : 'Jeda';
  updateHud();
};

game.flipGravity = function flipGravity() {
  game.world.gravityScale *= -1;
  updateHud();
};

game.clearAll = function clearAll() {
  game.world.clearDynamic();
  game.score = 0;
  game.tallestMeters = 0;
  game.collapseBonus = 0;
  game.trails.clear();
  updateHud();
};

game.restart = function restart() {
  game.clearAll();
  buildOpeningScene(game.world, 7);
  game.started = true;
  game.paused = false;
  document.getElementById('title-screen').classList.add('hidden');
  document.getElementById('btn-pause').textContent = 'Jeda';
  updateHud();
};

game.detonate = function detonate(x, y, silent) {
  const hit = game.world.applyBomb(x, y, 260, 650);
  game.score += hit * 5;
  if (!silent) game.sound.explosion();
  updateHud();
};

game.showTitle = function showTitle() {
  game.started = false;
  document.getElementById('title-screen').classList.remove('hidden');
};

game.hideTitle = function hideTitle() {
  game.started = true;
  document.getElementById('title-screen').classList.add('hidden');
};

game.startPlaying = function startPlaying() {
  game.hideTitle();
  game.sound.unlock();
  updateHud();
};

game.refreshToolbar = function refreshToolbar() {
  for (const tool of TOOLS) {
    const button = document.getElementById(`tool-${tool.id}`);
    if (button) button.classList.toggle('active', game.input.tool === tool.id);
  }
  document.getElementById('tool-hint').textContent =
    (TOOLS.find((t) => t.id === game.input.tool) || {}).hint || '';
};

// ---- membangun toolbar -------------------------------------------------------

function buildToolbar() {
  const bar = document.getElementById('toolbar');
  for (const tool of TOOLS) {
    const button = document.createElement('button');
    button.id = `tool-${tool.id}`;
    button.className = 'tool-btn';
    button.type = 'button';
    button.textContent = `${tool.label} (${tool.key})`;
    button.title = tool.hint;
    button.addEventListener('click', () => {
      game.input.tool = tool.id;
      game.refreshToolbar();
      game.sound.unlock();
    });
    bar.appendChild(button);
  }
  const presets = document.getElementById('presets');
  for (const preset of PRESETS) {
    const button = document.createElement('button');
    button.className = 'preset-btn';
    button.type = 'button';
    button.textContent = preset.label;
    button.addEventListener('click', () => {
      applyPreset(preset.id);
      game.sound.unlock();
    });
    presets.appendChild(button);
  }
}

function applyPreset(id) {
  if (id === 'tower') buildTower(game.world, 3);
  else if (id === 'bridge') buildBridge(game.world);
  else if (id === 'domino') buildDominoes(game.world, 5);
  else if (id === 'pyramid') buildPyramid(game.world);
  else if (id === 'ramp') buildRamp(game.world);
  updateHud();
}

// ---- loop utama ---------------------------------------------------------------

function updateTrails() {
  for (const body of game.world.bodies) {
    if (body.fixed) continue;
    const speed = Math.hypot(body.vx, body.vy);
    if (speed < 320 || body.shape !== 'circle') {
      game.trails.delete(body.id);
      continue;
    }
    let trail = game.trails.get(body.id);
    if (!trail) {
      trail = { color: body.color, points: [] };
      game.trails.set(body.id, trail);
    }
    trail.points.push({ x: body.x, y: body.y });
    if (trail.points.length > CONFIG.trailLength) trail.points.shift();
  }
  for (const id of [...game.trails.keys()]) {
    if (!game.world.bodies.some((b) => b.id === id)) game.trails.delete(id);
  }
}

function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - game.lastFrame) / 1000 || 0.016);
  game.lastFrame = timestamp;
  if (game.started && !game.paused) {
    // Dua langkah kecil per frame supaya tabrakan cepat tetap stabil.
    game.world.step(dt / 2);
    game.world.step(dt / 2);
    updateTrails();
    updateHud();
  }
  drawWorld(ctx, game.world, timestamp / 1000, [...game.trails.values()]);
  requestAnimationFrame(frame);
}

// ---- mulai --------------------------------------------------------------------

function boot() {
  game.world = createWorld(onImpact);
  buildBounds(game.world);
  game.input = createInput(canvas, game);
  buildToolbar();
  game.refreshToolbar();

  document.getElementById('btn-start').addEventListener('click', game.startPlaying);
  document.getElementById('btn-pause').addEventListener('click', game.togglePause);
  document.getElementById('btn-flip').addEventListener('click', game.flipGravity);
  document.getElementById('btn-clear').addEventListener('click', game.clearAll);
  document.getElementById('btn-restart').addEventListener('click', game.restart);
  const slider = document.getElementById('gravity-slider');
  slider.addEventListener('input', () => {
    game.world.gravityScale = Number(slider.value);
    updateHud();
  });
  slider.addEventListener('change', () => game.sound.unlock());

  // Adegan tangkapan layar (?shot=...) atau adegan pembuka biasa.
  const shot = shotNameFromUrl(window.location.search);
  const seed = seedFromUrl(window.location.search);
  if (shot) {
    const screen = applyShot(game, shot, seed);
    game.paused = true;
    updateHud();
    markShotReady(game, screen);
    // Bekukan satu frame terakhir supaya tangkapan stabil.
    drawWorld(ctx, game.world, 1.2, []);
  } else {
    buildOpeningScene(game.world, 7);
    game.showTitle();
  }
  exposeTaman(game, shot || 'play');
  updateHud();
  requestAnimationFrame(frame);
}

boot();
