// Taman Gravitasi — masukan pemain: mouse dan keyboard.
// Klik kanvas memakai perkakas aktif; tombol angka memilih perkakas,
// spasi menjeda, G membalik gravitasi, C membersihkan, R memulai ulang.

import { CONFIG, TOOLS } from './config.js';
import { worldToLocal } from './physics.js';
import {
  spawnBall, spawnBouncy, spawnBox, spawnCrate, spawnPlank, spawnVehicle, spawnWheel,
} from './world.js';

export function createInput(canvas, game) {
  const input = {
    tool: 'box',
    mouse: { x: 0, y: 0, down: false },
    hoverBody: null,
    keys: { left: false, right: false },
  };

  function updateSteer() {
    game.steerHeld = (input.keys.right ? 1 : 0) - (input.keys.left ? 1 : 0);
  }

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (CONFIG.width / rect.width),
      y: (event.clientY - rect.top) * (CONFIG.height / rect.height),
    };
  }

  // Benda dinamis teratas di bawah titik (dicari dari yang terbaru).
  function pickBody(x, y) {
    const bodies = game.world.bodies;
    for (let i = bodies.length - 1; i >= 0; i--) {
      const body = bodies[i];
      if (body.fixed) continue;
      if (body.shape === 'circle') {
        if (Math.hypot(x - body.x, y - body.y) <= body.r + 4) return body;
      } else {
        const local = worldToLocal(body, x, y);
        if (Math.abs(local.x) <= body.w / 2 + 4 && Math.abs(local.y) <= body.h / 2 + 4) return body;
      }
    }
    return null;
  }

  function useTool(x, y) {
    const world = game.world;
    const spawned = input.tool !== 'grab' && input.tool !== 'erase' && input.tool !== 'bomb';
    switch (input.tool) {
      case 'ball': spawnBall(world, x, y); break;
      case 'box': spawnBox(world, x, y); break;
      case 'plank': spawnPlank(world, x, y); break;
      case 'wheel': spawnWheel(world, x, y); break;
      case 'bouncy': spawnBouncy(world, x, y); break;
      case 'crate': spawnCrate(world, x, y); break;
      case 'vehicle': spawnVehicle(world, x, y); break;
      case 'bomb': game.detonate(x, y); break;
      case 'grab': {
        const body = pickBody(x, y);
        if (body) {
          const local = worldToLocal(body, x, y);
          world.grab = { body, lx: local.x, ly: local.y, tx: x, ty: y };
        }
        break;
      }
      case 'erase': {
        const body = pickBody(x, y);
        if (body) {
          world.spawnParticles(body.x, body.y, 10, '#8d99ae', 160);
          world.removeBody(body);
        }
        break;
      }
      default: break;
    }
    if (spawned) game.sound.place();
    game.sound.unlock();
  }

  canvas.addEventListener('pointerdown', (event) => {
    const p = canvasPoint(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    canvas.setPointerCapture(event.pointerId);
    if (game.started) useTool(p.x, p.y);
  });

  canvas.addEventListener('pointermove', (event) => {
    const p = canvasPoint(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    if (game.world.grab) {
      game.world.grab.tx = p.x;
      game.world.grab.ty = p.y;
    }
    input.hoverBody = pickBody(p.x, p.y);
  });

  canvas.addEventListener('pointerup', () => {
    input.mouse.down = false;
    game.world.grab = null;
  });

  canvas.addEventListener('pointerleave', () => {
    input.mouse.down = false;
    game.world.grab = null;
  });

  window.addEventListener('keydown', (event) => {
    // Di mode Skyhook Yard, Spasi menahan pendorong roket (bukan jeda);
    // jeda pindah ke P. Tombol permainan tetap jalan walau fokus ada di
    // tombol antarmuka; hanya kolom isian yang menghalangi.
    if (event.target && event.target.tagName === 'INPUT' && event.key !== ' ') return;
    if (event.code === 'Space') {
      event.preventDefault();
      if (game.skyhook) game.thrustHeld = true;
      else game.togglePause();
      return;
    }
    if (event.code === 'KeyA' || event.code === 'ArrowLeft') {
      input.keys.left = true;
      updateSteer();
      return;
    }
    if (event.code === 'KeyD' || event.code === 'ArrowRight') {
      input.keys.right = true;
      updateSteer();
      return;
    }
    if (event.key === 'p' || event.key === 'P') {
      game.togglePause();
      return;
    }
    const tool = TOOLS.find((t) => t.key === event.key);
    if (tool) {
      input.tool = tool.id;
      game.refreshToolbar();
      return;
    }
    if (event.key === 'g' || event.key === 'G') {
      game.flipGravity();
    } else if (event.key === 'c' || event.key === 'C') {
      game.clearAll();
    } else if (event.key === 'r' || event.key === 'R') {
      game.restart();
    }
  });

  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') {
      game.thrustHeld = false;
      return;
    }
    if (event.code === 'KeyA' || event.code === 'ArrowLeft') {
      input.keys.left = false;
      updateSteer();
      return;
    }
    if (event.code === 'KeyD' || event.code === 'ArrowRight') {
      input.keys.right = false;
      updateSteer();
    }
  });

  return input;
}
