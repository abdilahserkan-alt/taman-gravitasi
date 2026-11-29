// Taman Gravitasi — adegan tangkapan layar yang deterministik.
// Dibuka dengan ?shot=<nama>&seed=<angka>. Setiap adegan membangun
// dunianya sendiri, menjalankan simulasi beberapa detik, lalu menandai
// window.__shotReady = true supaya alat tangkap tahu adegan siap.
// window.__taman memuat nama layar, skor, dan jumlah benda untuk uji main.

import { CONFIG } from './config.js';
import { makeRandom, randomRange } from './random.js';
import {
  buildBridge, buildDominoes, buildOpeningScene, buildPyramid, buildRamp, buildTower,
  spawnBall, spawnBouncy, spawnBox, spawnVehicle,
} from './world.js';

// Menjalankan simulasi tanpa menggambar, supaya benda jatuh dan bergerak.
function settle(game, seconds) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) game.world.step(1 / 60);
}

export function shotNameFromUrl(search) {
  const params = new URLSearchParams(search || '');
  return params.get('shot') || '';
}

export function applyShot(game, name, seed) {
  const world = game.world;
  const rng = makeRandom(seed * 31 + 7);

  if (name === 'start') {
    // Layar judul di atas adegan pembuka yang ramai.
    buildOpeningScene(world, seed);
    game.showTitle();
    return 'start';
  }

  if (name === 'tower') {
    // Menara tinggi, bola-bola berjatuhan, semua sedang bergerak.
    game.hideTitle();
    buildTower(world, seed);
    buildBridge(world);
    for (let i = 0; i < 6; i++) {
      const ball = spawnBall(world, 300 + rng() * 680, 60 + rng() * 120, 18 + rng() * 10);
      if (ball) ball.vx = randomRange(rng, -60, 60);
    }
    spawnBouncy(world, 500, 120, 20);
    spawnBouncy(world, 1150, 100, 20);
    settle(game, 1.2);
    return 'tower';
  }

  if (name === 'collapse') {
    // Menara yang baru saja diledakkan: papan dan kotak beterbangan.
    game.hideTitle();
    buildTower(world, seed);
    buildPyramid(world);
    settle(game, 0.4);
    game.detonate(230, CONFIG.groundTop - 260, true);
    settle(game, 0.55);
    return 'collapse';
  }

  if (name === 'vehicle') {
    // Kendaraan di udara di atas jalan miring, jembatan terlihat.
    game.hideTitle();
    buildRamp(world);
    buildBridge(world);
    const car = spawnVehicle(world, 250, CONFIG.groundTop - 460);
    if (car.chassis) {
      car.chassis.vx = 460;
      car.chassis.vy = -170;
      car.chassis.angVel = 0.4;
    }
    if (car.wheelBack) car.wheelBack.vx = 460;
    if (car.wheelFront) car.wheelFront.vx = 460;
    spawnBox(world, 700, 200, 52);
    spawnBall(world, 950, 140, 22);
    settle(game, 0.55);
    return 'vehicle';
  }

  if (name === 'skyhook') {
    // Kereta roket + kargo terikat sedang terbang di atas kolam air.
    game.hideTitle();
    game.enableSkyhook();
    game.thrustHeld = true;
    game.steerHeld = 1;
    for (let i = 0; i < 54; i++) {
      game.skyhookStep(1 / 60);
      world.step(1 / 60);
    }
    game.thrustHeld = false;
    game.steerHeld = 0;
    settle(game, 0.25);
    return 'skyhook';
  }

  return '';
}

// Menandai adegan siap ditangkap dan membuka info uji main.
export function markShotReady(game, screen) {
  window.__shotReady = true;
  exposeTaman(game, screen);
}

// Info uji main yang selalu tersedia: layar, skor, jumlah benda,
// dan ketinggian tertinggi — dibaca langsung dari dunia yang hidup.
export function exposeTaman(game, screen) {
  window.__taman = {
    screen,
    get score() { return game.score; },
    get bodies() { return game.world.bodies.length; },
    get dynamicBodies() { return game.world.bodies.filter((b) => !b.fixed).length; },
    get tallestMeters() { return game.tallestMeters; },
    // Status Skyhook Yard (null bila mode tidak aktif).
    get skyhook() {
      const sk = game.skyhook;
      if (!sk) return null;
      const c = sk.cart && sk.cart.chassis;
      return {
        active: true,
        cartX: c ? c.x : null,
        cartY: c ? c.y : null,
        cartVx: c ? c.vx : null,
        cartVy: c ? c.vy : null,
        joints: game.world.joints.length,
        delivered: sk.delivered,
        zones: game.world.skyhookZones,
        crates: game.world.bodies
          .filter((b) => b.kind === 'crate')
          .map((b) => ({ x: b.x, y: b.y, delivered: !!b.delivered, cargo: !!b.cargo })),
      };
    },
    // Diagnostik: semua benda dinamis (jenis, posisi, kecepatan, sudut).
    get debugBodies() {
      return game.world.bodies.filter((b) => !b.fixed).map((b) => ({
        kind: b.kind, x: b.x, y: b.y,
        speed: Math.hypot(b.vx, b.vy), angle: b.angle,
      }));
    },
  };
}
