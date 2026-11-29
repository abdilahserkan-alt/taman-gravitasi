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
// Bintang-bintang di langit senja dan kunang-kunang di atas tanah.
const starSeed = makeRandom(7);
const stars = [];
for (let i = 0; i < 70; i++) {
  stars.push({
    x: starSeed() * CONFIG.width,
    y: starSeed() * 220,
    r: 0.8 + starSeed() * 1.6,
    phase: starSeed() * Math.PI * 2,
  });
}
const fireflySeed = makeRandom(1234);
const fireflies = [];
for (let i = 0; i < 22; i++) {
  fireflies.push({
    x: fireflySeed() * CONFIG.width,
    y: CONFIG.groundTop - 160 + fireflySeed() * 150,
    phase: fireflySeed() * Math.PI * 2,
    speed: 0.4 + fireflySeed() * 0.8,
    range: 18 + fireflySeed() * 30,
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
  ctx.save();
  // Getaran layar saat ledakan / runtuhan besar.
  if (world.shake > 0.2) {
    const s = world.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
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
  drawFireflies(ctx, time);
  // Kilat oranye sesaat setelah ledakan.
  if (world.flash > 0.01) {
    ctx.fillStyle = `rgba(255, 150, 40, ${world.flash * 0.28})`;
    ctx.fillRect(-20, -20, CONFIG.width + 40, CONFIG.height + 40);
  }
  ctx.restore();
}

// Kunang-kunang: titik kuning berdenyut yang melayang di atas tanah.
function drawFireflies(ctx, time) {
  for (const f of fireflies) {
    const x = f.x + Math.sin(time * f.speed + f.phase) * f.range;
    const y = f.y + Math.cos(time * f.speed * 0.7 + f.phase) * 12;
    const glow = 0.35 + 0.65 * Math.max(0, Math.sin(time * 1.6 + f.phase));
    ctx.save();
    ctx.globalAlpha = glow;
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.arc(x, y, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = glow * 0.25;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Kolam air Skyhook Yard: permukaan berombak di atas tanah, dengan
// buih dan pantulan matahari senja.
function drawWater(ctx, water, time) {
  const grad = ctx.createLinearGradient(0, water.top, 0, CONFIG.height);
  grad.addColorStop(0, 'rgba(23, 120, 170, 0.92)');
  grad.addColorStop(1, 'rgba(6, 40, 90, 0.96)');
  ctx.fillStyle = grad;
  ctx.fillRect(water.x0, water.top, water.x1 - water.x0, CONFIG.height - water.top);
  // Pantulan matahari: garis-garis oranye yang bergoyang.
  ctx.fillStyle = 'rgba(255, 159, 28, 0.35)';
  for (let i = 0; i < 5; i++) {
    const y = water.top + 12 + i * 12;
    const w = 60 + ((i * 37) % 90);
    const x = (water.x0 + water.x1) / 2 - w / 2 + Math.sin(time * 1.8 + i * 1.3) * 14;
    ctx.fillRect(x, y, w, 3);
  }
  // Dua lapis ombak.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = water.x0; x <= water.x1; x += 14) {
    const y = water.top + Math.sin(x * 0.03 + time * 2.4) * 5 + Math.sin(x * 0.011 - time * 1.4) * 3;
    if (x === water.x0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(144, 224, 239, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = water.x0; x <= water.x1; x += 14) {
    const y = water.top + 10 + Math.sin(x * 0.025 - time * 1.9) * 4;
    if (x === water.x0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // Buih putih yang muncul-hilang di permukaan.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  for (let i = 0; i < 12; i++) {
    const fx = water.x0 + ((i * 97 + time * 22) % (water.x1 - water.x0));
    const fy = water.top + 6 + Math.sin(fx * 0.05 + time * 3) * 4;
    ctx.beginPath();
    ctx.arc(fx, fy, 2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AIR — JANGAN JATUH!', (water.x0 + water.x1) / 2, water.top + 34);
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

// Langit senja yang dramatis: ungu pekat di atas, oranye membara di
// cakrawala, matahari terbenam besar, bintang yang mulai muncul, dan
// awan hangat yang hanyut.
function drawSky(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, CONFIG.height);
  sky.addColorStop(0, '#241b4d');
  sky.addColorStop(0.35, '#6d3b8e');
  sky.addColorStop(0.62, '#e2607a');
  sky.addColorStop(0.8, '#ff9e5e');
  sky.addColorStop(1, '#ffd166');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

  // Bintang-bintang yang berkelip di langit atas.
  for (const star of stars) {
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.4 + star.phase));
    ctx.save();
    ctx.globalAlpha = twinkle * 0.9;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Matahari terbenam: besar, oranye, dengan halo.
  const sunX = 1060;
  const sunY = 470;
  ctx.save();
  const halo = ctx.createRadialGradient(sunX, sunY, 20, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255, 190, 80, 0.55)');
  halo.addColorStop(1, 'rgba(255, 190, 80, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 190, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffbe50';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff8c42';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Awan senja: ungu-merah muda, hanyut perlahan.
  for (const cloud of clouds) {
    const cx = ((cloud.x + time * cloud.speed) % (CONFIG.width + 220)) - 110;
    const cy = cloud.y;
    const s = cloud.scale;
    ctx.fillStyle = 'rgba(255, 183, 197, 0.55)';
    ctx.beginPath();
    ctx.arc(cx, cy + 6 * s, 26 * s, 0, Math.PI * 2);
    ctx.arc(cx + 28 * s, cy - 2 * s, 22 * s, 0, Math.PI * 2);
    ctx.arc(cx + 56 * s, cy + 6 * s, 24 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 236, 210, 0.75)';
    ctx.beginPath();
    ctx.arc(cx, cy, 26 * s, 0, Math.PI * 2);
    ctx.arc(cx + 28 * s, cy - 8 * s, 22 * s, 0, Math.PI * 2);
    ctx.arc(cx + 56 * s, cy, 24 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGround(ctx) {
  const g = ctx.createLinearGradient(0, CONFIG.groundTop, 0, CONFIG.height);
  g.addColorStop(0, '#4e9a5f');
  g.addColorStop(1, '#27543a');
  ctx.fillStyle = g;
  ctx.fillRect(0, CONFIG.groundTop, CONFIG.width, CONFIG.height - CONFIG.groundTop);
  // Garis rumput di tepi atas tanah.
  ctx.fillStyle = '#1e4a2c';
  ctx.fillRect(0, CONFIG.groundTop, CONFIG.width, 5);
  // Cahaya senja menyapu tepi atas tanah.
  ctx.fillStyle = 'rgba(255, 158, 94, 0.35)';
  ctx.fillRect(0, CONFIG.groundTop, CONFIG.width, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (const s of speckles) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#1e4a2c';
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
    // Asap membesar sambil memudar.
    const size = p.size * (1 + (1 - p.life / p.maxLife) * (p.grow || 0));
    ctx.beginPath();
    ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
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
