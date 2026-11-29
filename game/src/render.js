// Taman Gravitasi — perender kanvas.
// Langit bergradasi, matahari, awan yang hanyut, tanah hijau bertekstur,
// benda berwarna dengan bayangan lembut, jejak gerak, dan partikel.
// Semua gambar digambar dengan kode — tanpa berkas gambar.

import { CONFIG } from './config.js';
import { localToWorld, rectVertices } from './physics.js';
import { makeRandom } from './random.js';

// Awan dan rumput dibuat sekali dari bibit tetap supaya tidak berkedip.
const cloudSeed = makeRandom(42);
const clouds = [];
for (let i = 0; i < 7; i++) {
  clouds.push({
    x: cloudSeed() * CONFIG.width,
    y: 50 + cloudSeed() * 130,
    scale: 0.7 + cloudSeed() * 0.9,
    speed: 6 + cloudSeed() * 10,
  });
}
const grassSeed = makeRandom(99);
const grassTufts = [];
for (let i = 0; i < 90; i++) {
  grassTufts.push({
    x: grassSeed() * CONFIG.width,
    y: CONFIG.groundTop + 4 + grassSeed() * 44,
    tall: 5 + grassSeed() * 9,
    lean: (grassSeed() - 0.5) * 6,
  });
}
const speckles = [];
for (let i = 0; i < 120; i++) {
  speckles.push({
    x: grassSeed() * CONFIG.width,
    y: CONFIG.groundTop + 6 + grassSeed() * 46,
    r: 1 + grassSeed() * 2.5,
  });
}
// Bunga-bunga kecil di tanah — taman, bukan sekadar lapangan.
const flowers = [];
const flowerColors = ['#ff5d8f', '#ffd166', '#f4f4f4', '#c77dff'];
for (let i = 0; i < 14; i++) {
  flowers.push({
    x: 30 + grassSeed() * (CONFIG.width - 60),
    y: CONFIG.groundTop + 14 + grassSeed() * 36,
    color: flowerColors[i % flowerColors.length],
    petals: 5,
  });
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (n & 255) + amount));
  return `rgb(${r},${g},${b})`;
}

export function drawWorld(ctx, world, time, trails) {
  drawSky(ctx, time);
  drawGround(ctx);
  if (world.skyhookZones) {
    drawWater(ctx, world.skyhookZones.water, time);
    drawTargetZone(ctx, world.skyhookZones.target, time);
  }
  drawTrails(ctx, trails);
  for (const body of world.bodies) drawBody(ctx, body);
  if (world.skyhookZones) drawStraps(ctx, world);
  drawParticles(ctx, world.particles);
  if (world.grab) drawGrabLine(ctx, world.grab);
}

// Kolam air Skyhook Yard: permukaan bergelombang di atas tanah.
function drawWater(ctx, water, time) {
  const grad = ctx.createLinearGradient(0, water.top, 0, CONFIG.height);
  grad.addColorStop(0, 'rgba(33, 158, 188, 0.9)');
  grad.addColorStop(1, 'rgba(2, 62, 138, 0.95)');
  ctx.fillStyle = grad;
  ctx.fillRect(water.x0, water.top, water.x1 - water.x0, CONFIG.height - water.top);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = water.x0; x <= water.x1; x += 16) {
    const y = water.top + Math.sin(x * 0.03 + time * 2.2) * 3;
    if (x === water.x0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AIR — JANGAN JATUH!', (water.x0 + water.x1) / 2, water.top + 28);
}

// Zona target di kanan: kotak hijau bergaris putus-putus + bendera.
function drawTargetZone(ctx, target, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(128, 237, 153, 0.35)';
  ctx.fillRect(target.x0, target.y0, target.x1 - target.x0, CONFIG.groundTop - target.y0);
  ctx.strokeStyle = '#2a9d8f';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.strokeRect(target.x0, target.y0, target.x1 - target.x0, CONFIG.groundTop - target.y0);
  ctx.setLineDash([]);
  // Tiang bendera di sudut kanan zona.
  const poleX = target.x1 - 16;
  ctx.strokeStyle = '#1d3557';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(poleX, CONFIG.groundTop);
  ctx.lineTo(poleX, target.y0 + 8);
  ctx.stroke();
  ctx.fillStyle = '#80ed99';
  ctx.beginPath();
  ctx.moveTo(poleX, target.y0 + 8);
  ctx.lineTo(poleX + 34 + Math.sin(time * 3) * 4, target.y0 + 20);
  ctx.lineTo(poleX, target.y0 + 32);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1d3557';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ZONA TARGET', (target.x0 + target.x1) / 2, target.y0 + 28);
  ctx.restore();
}

// Tali yang mengikat peti kargo ke kereta roket.
function drawStraps(ctx, world) {
  ctx.save();
  ctx.strokeStyle = '#5a3e1b';
  ctx.lineWidth = 3;
  for (const joint of world.joints) {
    const isStrap = (joint.a.kind === 'rocket' && joint.b.kind === 'crate')
      || (joint.b.kind === 'rocket' && joint.a.kind === 'crate');
    if (!isStrap) continue;
    const pa = localToWorld(joint.a, joint.ax, joint.ay);
    const pb = localToWorld(joint.b, joint.bx, joint.by);
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSky(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, CONFIG.height);
  sky.addColorStop(0, '#7ec8f7');
  sky.addColorStop(0.55, '#aee3f9');
  sky.addColorStop(1, '#e8f7e3');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

  // Matahari dengan sinar.
  const sunX = 1090;
  const sunY = 92;
  ctx.save();
  ctx.fillStyle = '#ffd93b';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 217, 59, 0.55)';
  ctx.lineWidth = 6;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + time * 0.05;
    ctx.beginPath();
    ctx.moveTo(sunX + Math.cos(a) * 54, sunY + Math.sin(a) * 54);
    ctx.lineTo(sunX + Math.cos(a) * 72, sunY + Math.sin(a) * 72);
    ctx.stroke();
  }
  ctx.restore();

  // Awan hanyut perlahan.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  for (const cloud of clouds) {
    const cx = ((cloud.x + time * cloud.speed) % (CONFIG.width + 220)) - 110;
    const cy = cloud.y;
    const s = cloud.scale;
    ctx.beginPath();
    ctx.arc(cx, cy, 26 * s, 0, Math.PI * 2);
    ctx.arc(cx + 28 * s, cy - 8 * s, 22 * s, 0, Math.PI * 2);
    ctx.arc(cx + 56 * s, cy, 24 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGround(ctx) {
  const g = ctx.createLinearGradient(0, CONFIG.groundTop, 0, CONFIG.height);
  g.addColorStop(0, '#6cbf7f');
  g.addColorStop(1, '#3e8e52');
  ctx.fillStyle = g;
  ctx.fillRect(0, CONFIG.groundTop, CONFIG.width, CONFIG.height - CONFIG.groundTop);
  // Garis rumput di tepi atas tanah.
  ctx.fillStyle = '#2f7a44';
  ctx.fillRect(0, CONFIG.groundTop, CONFIG.width, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (const s of speckles) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#2f7a44';
  ctx.lineWidth = 2;
  for (const tuft of grassTufts) {
    ctx.beginPath();
    ctx.moveTo(tuft.x, tuft.y);
    ctx.lineTo(tuft.x + tuft.lean, tuft.y - tuft.tall);
    ctx.stroke();
  }
  for (const flower of flowers) {
    ctx.fillStyle = flower.color;
    for (let p = 0; p < flower.petals; p++) {
      const a = (p / flower.petals) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(flower.x + Math.cos(a) * 4, flower.y + Math.sin(a) * 4, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.arc(flower.x, flower.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTrails(ctx, trails) {
  if (!trails) return;
  for (const trail of trails) {
    if (trail.points.length < 2) continue;
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = trail.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(trail.points[0].x, trail.points[0].y);
    for (const p of trail.points) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.restore();
  }
}

function drawBody(ctx, body) {
  // Bayangan lembut di tanah, memudar bila benda tinggi.
  const groundGap = CONFIG.groundTop - body.y;
  const shadowAlpha = Math.max(0, 0.22 - Math.max(0, groundGap) * 0.00035);
  if (shadowAlpha > 0.01 && !body.fixed) {
    const width = body.shape === 'circle' ? body.r * 1.6 : body.w * 0.6;
    ctx.save();
    ctx.fillStyle = `rgba(20, 60, 30, ${shadowAlpha})`;
    ctx.beginPath();
    ctx.ellipse(body.x, CONFIG.groundTop + 8, width, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  if (body.shape === 'circle') {
    const grad = ctx.createRadialGradient(-body.r * 0.35, -body.r * 0.35, body.r * 0.2, 0, 0, body.r);
    grad.addColorStop(0, shade(body.color, 55));
    grad.addColorStop(1, shade(body.color, -35));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, body.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = shade(body.color, -70);
    ctx.lineWidth = 3;
    ctx.stroke();
    // Garis putar supaya putaran roda terlihat.
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(body.r * 0.8, 0);
    ctx.stroke();
    if (body.kind === 'wheel') {
      ctx.fillStyle = '#f4f4f4';
      ctx.beginPath();
      ctx.arc(0, 0, body.r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const hw = body.w / 2;
    const hh = body.h / 2;
    if (body.kind === 'ground') {
      ctx.restore();
      return;
    }
    if (body.kind === 'wall') {
      ctx.restore();
      return;
    }
    const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
    grad.addColorStop(0, shade(body.color, 45));
    grad.addColorStop(1, shade(body.color, -30));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, body.w, body.h, 6);
    ctx.fill();
    ctx.strokeStyle = shade(body.color, -70);
    ctx.lineWidth = 3;
    ctx.stroke();
    // Tekstur: serat kayu pada papan, baut pada peti, jendela pada sasis.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    if (body.kind === 'plank') {
      ctx.beginPath();
      ctx.moveTo(-hw + 8, 0);
      ctx.lineTo(hw - 8, 0);
      ctx.stroke();
    } else if (body.kind === 'crate') {
      ctx.beginPath();
      ctx.moveTo(-hw, -hh);
      ctx.lineTo(hw, hh);
      ctx.moveTo(hw, -hh);
      ctx.lineTo(-hw, hh);
      ctx.stroke();
    } else if (body.kind === 'chassis' || body.kind === 'rocket') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.roundRect(-hw + 16, -hh + 6, 26, 14, 3);
      ctx.roundRect(hw - 46, -hh + 6, 26, 14, 3);
      ctx.fill();
      if (body.kind === 'rocket') {
        // Nosel roket di bawah sasis.
        ctx.fillStyle = '#f77f00';
        ctx.beginPath();
        ctx.moveTo(-14, hh - 2);
        ctx.lineTo(14, hh - 2);
        ctx.lineTo(0, hh + 12);
        ctx.closePath();
        ctx.fill();
      }
    } else if (body.kind === 'box') {
      ctx.beginPath();
      ctx.moveTo(-hw + 6, -hh + 6);
      ctx.lineTo(hw - 6, -hh + 6);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Label kecil di atas benda yang ditandai (misalnya bom tidak berlabel).
  if (body.label) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(body.label, body.x, body.y - (body.shape === 'circle' ? body.r : body.h / 2) - 8);
    ctx.restore();
  }
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawGrabLine(ctx, grab) {
  const body = grab.body;
  if (!body) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(body.x, body.y);
  ctx.lineTo(grab.tx, grab.ty);
  ctx.stroke();
  ctx.restore();
}

export { rectVertices };
