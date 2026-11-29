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
  buildRamp, buildSkyhookYard, buildSuspensionBridge, buildTower,
  buildTwinTowers, strapCargo,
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
  // Mode Skyhook Yard: null bila tidak aktif, kalau tidak { cart, delivered }.
  skyhook: null,
  // Kendali roket: Spasi / tombol Dorong menahan thrustHeld; A/D atau
  // panah kiri-kanan mengisi steerHeld (-1, 0, 1); tombol layar mengisi
  // btnLeft / btnRight. Dibaca tiap frame oleh skyhookPhysics.
  thrustHeld: false,
  steerHeld: 0,
  btnLeft: false,
  btnRight: false,
  toastTimer: 0,
};

// ---- skor dan tantangan ----------------------------------------------------

function onImpact(strength, x, y, color) {
  game.sound.impact(strength);
  const gained = Math.round(strength * 5);
  game.score += gained;
  game.world.spawnParticles(x, y, Math.round(3 + strength * 8), color, 140);
  // Benturan keras: debu menyembur dan layar bergetar sedikit.
  if (strength > 0.45) {
    game.world.spawnDust(x, y, Math.round(4 + strength * 10));
    game.world.shake = Math.max(game.world.shake, strength * 7);
  }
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
  game.skyhook = null;
  game.thrustHeld = false;
  game.steerHeld = 0;
  game.btnLeft = false;
  game.btnRight = false;
  document.getElementById('skyhook-banner').classList.add('hidden');
  document.getElementById('skyhook-controls').classList.add('hidden');
  document.getElementById('skyhook-toast').classList.add('hidden');
  updateHud();
};

// ---- mode Skyhook Yard -------------------------------------------------------

function effectiveSteer() {
  let steer = game.steerHeld || 0;
  if (game.btnLeft) steer -= 1;
  if (game.btnRight) steer += 1;
  return Math.max(-1, Math.min(1, steer));
}

// Pesan singkat di tengah layar, hilang sendiri setelah 2,6 detik.
game.showSkyhookMessage = function showSkyhookMessage(text) {
  const toast = document.getElementById('skyhook-toast');
  toast.textContent = text;
  toast.classList.remove('hidden');
  clearTimeout(game.toastTimer);
  game.toastTimer = setTimeout(() => toast.classList.add('hidden'), 2600);
};

// Memulai mode Skyhook Yard: adegan lama dibersihkan, lalu yard dibangun
// (landasan, kolam air, zona target, kereta roket + kargo terikat).
game.enableSkyhook = function enableSkyhook() {
  game.clearAll();
  const built = buildSkyhookYard(game.world);
  game.skyhook = { cart: built.cart, cargo: built.cargo, delivered: 0 };
  game.started = true;
  game.paused = false;
  document.getElementById('title-screen').classList.add('hidden');
  document.getElementById('btn-pause').textContent = 'Jeda';
  document.getElementById('skyhook-banner').classList.remove('hidden');
  document.getElementById('skyhook-controls').classList.remove('hidden');
  updateHud();
};

// Satu langkah kendali roket + aturan yard: dorongan, setir, ikat kargo
// yang diletakkan dekat kereta, kirim kargo yang sampai, tenggelamkan
// kargo yang menyentuh air. Dipanggil tiap frame (dan tiap langkah
// simulasi oleh adegan tangkapan layar).
function skyhookPhysics(dt) {
  const sk = game.skyhook;
  if (!sk || !sk.cart || !sk.cart.chassis) return;
  const chassis = sk.cart.chassis;
  // Bagian kereta yang ikut didorong: sasis, kedua roda, dan peti kargo
  // yang terikat — semuanya mendapat percepatan yang sama supaya
  // rakitan terangkat serentak dan sendi tidak tertarik lepas.
  const parts = [chassis, sk.cart.wheelBack, sk.cart.wheelFront].filter(Boolean);
  for (const joint of game.world.joints) {
    if (joint.a === chassis && joint.b.kind === 'crate') parts.push(joint.b);
    else if (joint.b === chassis && joint.a.kind === 'crate') parts.push(joint.a);
  }
  const z = CONFIG.skyhook;
  if (game.thrustHeld) {
    for (const part of parts) part.vy -= z.thrustAccel * dt;
    // Api pendorong di bawah sasis + jejak asap tebal.
    const c = Math.cos(chassis.angle);
    const s = Math.sin(chassis.angle);
    const nx = chassis.x - s * 20;
    const ny = chassis.y + c * 20;
    game.world.spawnParticles(nx, ny, 2, '#ff9f1c', 190);
    game.world.spawnParticles(nx, ny, 1, '#ffd166', 150);
    game.world.spawnSmoke(nx, ny + 6, 3);
  }
  const steer = effectiveSteer();
  if (steer !== 0) {
    for (const part of parts) part.vx += steer * z.steerAccel * dt;
  }
  // Batas kecepatan: rakitan tidak boleh melesat tanpa henti.
  for (const part of parts) {
    if (part.vy < -z.maxRiseSpeed) part.vy = -z.maxRiseSpeed;
    if (part.vy > z.maxFallSpeed) part.vy = z.maxFallSpeed;
    if (part.vx > z.maxFlySpeed) part.vx = z.maxFlySpeed;
    if (part.vx < -z.maxFlySpeed) part.vx = -z.maxFlySpeed;
  }
  // Ikat otomatis: peti yang diletakkan dekat kereta menempel lewat tali.
  for (const body of game.world.bodies) {
    if (body.kind !== 'crate' || body.delivered || body.cargo) continue;
    if (Math.hypot(body.x - chassis.x, body.y - chassis.y) < z.strapDistance) {
      strapCargo(game.world, chassis, body);
    }
  }
  // Kargo di air tenggelam; kargo di zona target terkirim (+100).
  for (const body of [...game.world.bodies]) {
    if (body.kind !== 'crate') continue;
    if (body.y > z.water.top && body.x > z.water.x0 && body.x < z.water.x1) {
      game.world.removeBody(body);
      game.world.spawnParticles(body.x, z.water.top, 26, '#90e0ef', 260);
      game.world.spawnParticles(body.x, z.water.top, 12, '#ffffff', 180);
      game.sound.impact(0.6);
      game.showSkyhookMessage('Kargo jatuh ke air!');
      continue;
    }
    if (!body.delivered && body.x > z.target.x0 && body.x < z.target.x1
      && body.y > z.target.y0 && body.y < CONFIG.groundTop) {
      body.delivered = true;
      body.label = '✓';
      game.score += z.deliveryScore;
      sk.delivered++;
      game.world.spawnParticles(body.x, body.y, 30, '#80ed99', 260);
      game.sound.place();
      game.showSkyhookMessage('Kargo sampai! +100');
      // Lepas tali supaya peti tinggal di zona target.
      game.world.joints = game.world.joints.filter((j) => j.a !== body && j.b !== body);
      updateHud();
    }
  }
}

// Dipakai adegan tangkapan layar untuk mensimulasikan penerbangan.
game.skyhookStep = function skyhookStep(dt) {
  skyhookPhysics(dt);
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
      button.blur();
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
      button.blur();
    });
    presets.appendChild(button);
  }
}

function applyPreset(id) {
  if (id === 'tower') buildTower(game.world, 3);
  else if (id === 'twin') buildTwinTowers(game.world);
  else if (id === 'bridge') buildBridge(game.world);
  else if (id === 'suspension') buildSuspensionBridge(game.world);
  else if (id === 'domino') buildDominoes(game.world, 5);
  else if (id === 'pyramid') buildPyramid(game.world);
  else if (id === 'ramp') buildRamp(game.world);
  else if (id === 'skyhook') {
    game.enableSkyhook();
    return;
  }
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
    if (game.skyhook) skyhookPhysics(dt);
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

  // Tombol layar mode Skyhook Yard: tahan untuk dorong / setir.
  function holdButton(id, on, off) {
    const button = document.getElementById(id);
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      on();
      game.sound.unlock();
    });
    for (const name of ['pointerup', 'pointerleave', 'pointercancel']) {
      button.addEventListener(name, off);
    }
  }
  holdButton('btn-thrust', () => { game.thrustHeld = true; }, () => { game.thrustHeld = false; });
  holdButton('btn-left', () => { game.btnLeft = true; }, () => { game.btnLeft = false; });
  holdButton('btn-right', () => { game.btnRight = true; }, () => { game.btnRight = false; });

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
