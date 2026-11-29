// Taman Gravitasi — mesin fisika 2D buatan sendiri.
// Lingkaran dan persegi panjang yang berputar, gravitasi, tabrakan
// lingkaran-lingkaran, lingkaran-persegi dan persegi-persegi (uji sumbu
// pemisah), solver impuls berurutan dengan gesekan dan kelentingan,
// sendi jarak untuk as roda, pegas mouse, dan ledakan bom.
// Tidak ada pustaka fisika: semua rumus di bawah ditulis dari nol.

import { CONFIG } from './config.js';

// ---- benda ---------------------------------------------------------------

let nextBodyId = 1;

export function makeBody(options) {
  const body = {
    id: nextBodyId++,
    shape: options.shape, // 'circle' | 'rect'
    kind: options.kind || 'box',
    x: options.x,
    y: options.y,
    vx: 0,
    vy: 0,
    angle: options.angle || 0,
    angVel: 0,
    // Lingkaran: r. Persegi: w dan h (lebar, tinggi penuh).
    r: options.r || 0,
    w: options.w || 0,
    h: options.h || 0,
    restitution: options.restitution ?? 0.25,
    friction: options.friction ?? 0.55,
    color: options.color || '#2ec4b6',
    fixed: !!options.fixed,
    label: options.label || '',
    asleep: false,
  };
  const density = options.density ?? 1;
  if (body.shape === 'circle') {
    body.mass = density * Math.PI * body.r * body.r;
    body.inertia = 0.5 * body.mass * body.r * body.r;
  } else {
    body.mass = density * body.w * body.h;
    body.inertia = (body.mass * (body.w * body.w + body.h * body.h)) / 12;
  }
  if (body.fixed) {
    body.mass = 0;
    body.inertia = 0;
  }
  body.invMass = body.mass > 0 ? 1 / body.mass : 0;
  body.invInertia = body.inertia > 0 ? 1 / body.inertia : 0;
  return body;
}

// Sumbu lokal persegi: u = arah lebar, v = arah tinggi.
function rectAxes(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { ux: c, uy: s, vx: -s, vy: c };
}

export function rectVertices(body) {
  const { ux, uy, vx, vy } = rectAxes(body);
  const hw = body.w / 2;
  const hh = body.h / 2;
  return [
    { x: body.x - ux * hw - vx * hh, y: body.y - uy * hw - vy * hh },
    { x: body.x + ux * hw - vx * hh, y: body.y + uy * hw - vy * hh },
    { x: body.x + ux * hw + vx * hh, y: body.y + uy * hw + vy * hh },
    { x: body.x - ux * hw + vx * hh, y: body.y - uy * hw + vy * hh },
  ];
}

// ---- dunia ---------------------------------------------------------------

export function createWorld(onImpact) {
  const world = {
    bodies: [],
    joints: [],
    particles: [],
    skyhookZones: null, // { water, target } saat mode Skyhook Yard aktif
    gravity: CONFIG.gravity,
    gravityScale: 1,
    grab: null, // { body, lx, ly, tx, ty }
    time: 0,
    shake: 0, // getaran layar: meluruh tiap langkah, dipakai perender
    flash: 0, // kilat ledakan: meluruh tiap langkah, dipakai perender

    addBody(body) {
      if (this.bodies.length >= CONFIG.maxBodies) return null;
      this.bodies.push(body);
      return body;
    },

    removeBody(body) {
      const i = this.bodies.indexOf(body);
      if (i !== -1) this.bodies.splice(i, 1);
      this.joints = this.joints.filter((j) => j.a !== body && j.b !== body);
      if (this.grab && this.grab.body === body) this.grab = null;
    },

    clearDynamic() {
      this.bodies = this.bodies.filter((b) => b.fixed);
      this.joints = [];
      this.particles = [];
      this.grab = null;
      this.skyhookZones = null;
    },

    addDistanceJoint(a, b, ax, ay, bx, by) {
      const joint = { a, b, ax, ay, bx, by, rest: 0 };
      const pa = localToWorld(a, ax, ay);
      const pb = localToWorld(b, bx, by);
      joint.rest = Math.hypot(pb.x - pa.x, pb.y - pa.y);
      this.joints.push(joint);
      return joint;
    },

    // Ledakan: dorong semua benda di sekitar titik ledakan.
    applyBomb(x, y, radius, power) {
      let hit = 0;
      for (const body of this.bodies) {
        if (body.fixed) continue;
        const dx = body.x - x;
        const dy = body.y - y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist > radius + (body.shape === 'circle' ? body.r : Math.max(body.w, body.h) / 2)) continue;
        const fall = 1 - dist / radius;
        const push = power * Math.max(0.25, fall);
        body.vx += (dx / dist) * push;
        body.vy += (dy / dist) * push - push * 0.35;
        body.angVel += (Math.random() - 0.5) * 6 * fall;
        hit++;
      }
      // Api + puing beterbangan + asap tebal, layar bergetar + kilat.
      for (let i = 0; i < 64; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 120 + Math.random() * 560;
        this.particles.push({
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 140,
          life: 0.5 + Math.random() * 0.7,
          maxLife: 1.2,
          size: 3 + Math.random() * 7,
          color: ['#ff9f1c', '#ff5d5d', '#ffd166', '#8d99ae', '#6c757d'][i % 5],
        });
      }
      this.spawnSmoke(x, y, 14);
      this.shake = Math.max(this.shake, 16);
      this.flash = 0.9;
      return hit;
    },

    // Asap tebal: partikel abu-abu besar yang membumbung pelan dan
    // membesar sambil memudar — jejak roket dan sisa ledakan.
    spawnSmoke(x, y, count) {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 60,
          vy: -30 - Math.random() * 60,
          life: 0.9 + Math.random() * 0.9,
          maxLife: 1.8,
          size: 7 + Math.random() * 8,
          color: ['#9aa0a6', '#6c757d', '#adb5bd', '#ced4da'][i % 4],
          grav: 0.08,
          grow: 1.6,
        });
      }
    },

    // Debu benturan: partikel cokelat-abu yang menyembur dari tanah.
    spawnDust(x, y, count) {
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
        const speed = 60 + Math.random() * 180;
        this.particles.push({
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.4 + Math.random() * 0.5,
          maxLife: 0.9,
          size: 3 + Math.random() * 5,
          color: ['#b08954', '#8d99ae', '#d9c7a7'][i % 3],
          grav: 0.5,
        });
      }
    },

    spawnParticles(x, y, count, color, speed) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const s = speed * (0.3 + Math.random() * 0.7);
        this.particles.push({
          x, y,
          vx: Math.cos(angle) * s,
          vy: Math.sin(angle) * s,
          life: 0.3 + Math.random() * 0.4,
          maxLife: 0.7,
          size: 2 + Math.random() * 4,
          color,
        });
      }
    },

    step(dt) {
      this.time += dt;
      const g = this.gravity * this.gravityScale;
      // Integrasi: gravitasi, pegas mouse, lalu gerak.
      for (const body of this.bodies) {
        if (body.fixed) continue;
        body.vy += g * dt;
        // Redaman udara ringan supaya benda cepat tenang.
        body.vx *= 0.999;
        body.vy *= 0.999;
        body.angVel *= 0.995;
      }
      this.applyGrab(dt);
      for (const body of this.bodies) {
        if (body.fixed) continue;
        body.x += body.vx * dt;
        body.y += body.vy * dt;
        body.angle += body.angVel * dt;
      }
      // Beberapa iterasi: koreksi posisi sendi, lalu tabrakan.
      for (let iter = 0; iter < 4; iter++) {
        this.solveJoints();
        this.solveCollisions(iter === 0);
      }
      // Partikel: jatuh, memudar, hilang. Asap hampir tidak jatuh.
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vy += g * (p.grav ?? 0.6) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      // Getaran layar dan kilat ledakan meluruh cepat.
      this.shake = Math.max(0, this.shake - dt * 34);
      this.flash = Math.max(0, this.flash - dt * 2.4);
    },

    applyGrab(dt) {
      const grab = this.grab;
      if (!grab || !grab.body || grab.body.fixed) return;
      const anchor = localToWorld(grab.body, grab.lx, grab.ly);
      const dx = grab.tx - anchor.x;
      const dy = grab.ty - anchor.y;
      const k = 0.02;
      grab.body.vx += dx * k * dt * 60;
      grab.body.vy += dy * k * dt * 60;
      grab.body.vx *= 0.92;
      grab.body.vy *= 0.92;
      grab.body.angVel *= 0.9;
    },

    solveJoints() {
      for (const joint of this.joints) {
        const pa = localToWorld(joint.a, joint.ax, joint.ay);
        const pb = localToWorld(joint.b, joint.bx, joint.by);
        let dx = pb.x - pa.x;
        let dy = pb.y - pa.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        dx /= dist;
        dy /= dist;
        const error = dist - joint.rest;
        const totalInv = joint.a.invMass + joint.b.invMass;
        if (totalInv === 0) continue;
        // Koreksi 0,8 (bukan 0,6): sendi harus cukup kaku menahan
        // beban berat seperti kendaraan di atas Jembatan Gantung —
        // kalau tidak, dek melorot dalam dan terlipat.
        const correction = error * 0.8;
        joint.a.x += dx * correction * (joint.a.invMass / totalInv);
        joint.a.y += dy * correction * (joint.a.invMass / totalInv);
        joint.b.x -= dx * correction * (joint.b.invMass / totalInv);
        joint.b.y -= dy * correction * (joint.b.invMass / totalInv);
        // Kecepatan: hentikan gerak relatif sepanjang sumbu sendi, supaya
        // berat sasis diteruskan ke roda dan roda tidak tenggelam ke tanah.
        const va = contactVelocity(joint.a, pa.x, pa.y);
        const vb = contactVelocity(joint.b, pb.x, pb.y);
        const rvn = (vb.vx - va.vx) * dx + (vb.vy - va.vy) * dy;
        const jimp = (rvn * 0.5) / totalInv;
        joint.a.vx += dx * jimp * joint.a.invMass;
        joint.a.vy += dy * jimp * joint.a.invMass;
        joint.b.vx -= dx * jimp * joint.b.invMass;
        joint.b.vy -= dy * jimp * joint.b.invMass;
      }
    },

    solveCollisions(reportImpacts) {
      const list = this.bodies;
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i];
          const b = list[j];
          if (a.invMass === 0 && b.invMass === 0) continue;
          const contact = findContact(a, b);
          if (!contact) continue;
          // Benturan dilaporkan dari kecepatan hantam, bukan besar impuls:
          // kontak diam menahan berat pun impulsnya besar, tapi bukan hantaman.
          const hitSpeed = resolveContact(a, b, contact);
          if (reportImpacts && onImpact && hitSpeed > 150) {
            onImpact(Math.min(1, hitSpeed / 700), contact.x, contact.y, a.color);
          }
        }
      }
    },
  };
  return world;
}

function localToWorld(body, lx, ly) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
}

function worldToLocal(body, wx, wy) {
  const c = Math.cos(-body.angle);
  const s = Math.sin(-body.angle);
  const dx = wx - body.x;
  const dy = wy - body.y;
  return { x: dx * c - dy * s, y: dx * s + dy * c };
}

export { localToWorld, worldToLocal };

// ---- deteksi tabrakan -----------------------------------------------------

// Mengembalikan satu titik kontak atau null bila tidak bertabrakan.
// Titik kontak persegi-persegi berada di tengah permukaan kontak
// (tengah interval tumpang tindih sepanjang sumbu singgung).
function findContact(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return circleCircle(a, b);
  // circleRect mengembalikan normal dari persegi ke lingkaran, jadi
  // arahnya harus dibalik bila lingkaran adalah A (normal menunjuk A ke B).
  if (a.shape === 'circle' && b.shape === 'rect') {
    const c = circleRect(a, b);
    if (!c) return null;
    return { x: c.x, y: c.y, nx: -c.nx, ny: -c.ny, depth: c.depth };
  }
  if (a.shape === 'rect' && b.shape === 'circle') return circleRect(b, a);
  return rectRect(a, b);
}

function circleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const sum = a.r + b.r;
  if (dist >= sum || dist === 0) return null;
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, nx: dx / dist, ny: dy / dist, depth: sum - dist };
}

function circleRect(circle, rect) {
  const local = worldToLocal(rect, circle.x, circle.y);
  const hw = rect.w / 2;
  const hh = rect.h / 2;
  const cx = Math.max(-hw, Math.min(hw, local.x));
  const cy = Math.max(-hh, Math.min(hh, local.y));
  const closest = localToWorld(rect, cx, cy);
  let dx = circle.x - closest.x;
  let dy = circle.y - closest.y;
  let dist = Math.hypot(dx, dy);
  if (dist >= circle.r) return null;
  if (dist < 0.0001) {
    // Pusat lingkaran di dalam persegi: dorong ke sisi terdekat.
    const pushLeft = local.x + hw;
    const pushRight = hw - local.x;
    const pushTop = local.y + hh;
    const pushBottom = hh - local.y;
    const min = Math.min(pushLeft, pushRight, pushTop, pushBottom);
    let nx = 0;
    let ny = 0;
    if (min === pushLeft) nx = -1;
    else if (min === pushRight) nx = 1;
    else if (min === pushTop) ny = -1;
    else ny = 1;
    const c = Math.cos(rect.angle);
    const s = Math.sin(rect.angle);
    return { x: closest.x, y: closest.y, nx: nx * c - ny * s, ny: nx * s + ny * c, depth: circle.r + min };
  }
  dx /= dist;
  dy /= dist;
  return { x: closest.x, y: closest.y, nx: dx, ny: dy, depth: circle.r - dist };
}

function projectVertices(vertices, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const v of vertices) {
    const d = v.x * ax + v.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function rectRect(a, b) {
  const va = rectVertices(a);
  const vb = rectVertices(b);
  const aa = rectAxes(a);
  const ab = rectAxes(b);
  const axes = [
    { x: aa.ux, y: aa.uy },
    { x: aa.vx, y: aa.vy },
    { x: ab.ux, y: ab.uy },
    { x: ab.vx, y: ab.vy },
  ];
  let bestDepth = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = projectVertices(va, axis.x, axis.y);
    const pb = projectVertices(vb, axis.x, axis.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null; // ada sumbu pemisah: tidak bertabrakan
    if (overlap < bestDepth) {
      bestDepth = overlap;
      bestAxis = axis;
    }
  }
  // Arahkan normal dari A ke B.
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Titik kontak: rata-rata titik terdalam masing-masing persegi,
  // dijepit ke interval tumpang tindih sepanjang sumbu singgung — tanpa
  // penjepit ini, impuls pada lantai yang lebar jatuh ratusan piksel
  // dari kotak dan hampir seluruhnya berubah menjadi torsi.
  let deepestA = va[0];
  let deepestB = vb[0];
  let bestA = -Infinity;
  let bestB = -Infinity;
  for (const v of va) {
    const d = v.x * nx + v.y * ny;
    if (d > bestA) { bestA = d; deepestA = v; }
  }
  for (const v of vb) {
    const d = v.x * nx + v.y * ny;
    if (d < bestB) { bestB = d; deepestB = v; }
  }
  const tx = -ny;
  const ty = nx;
  const projA = projectVertices(va, tx, ty);
  const projB = projectVertices(vb, tx, ty);
  const overlapMin = Math.max(projA.min, projB.min);
  const overlapMax = Math.min(projA.max, projB.max);
  const midX = (deepestA.x + deepestB.x) / 2;
  const midY = (deepestA.y + deepestB.y) / 2;
  const normalCoord = midX * nx + midY * ny;
  // Titik kontak berada di TENGAH permukaan kontak (tengah interval
  // tumpang tindih sepanjang sumbu singgung): memakai rata-rata dua
  // sudut jauh memberi impuls di sudut kotak dan memutarnya tanpa henti.
  let tangentCoord = midX * tx + midY * ty;
  if (overlapMax > overlapMin) {
    tangentCoord = (overlapMin + overlapMax) / 2;
  }
  return {
    x: nx * normalCoord + tx * tangentCoord,
    y: ny * normalCoord + ty * tangentCoord,
    nx, ny,
    depth: bestDepth,
  };
}

// ---- solver impuls ---------------------------------------------------------

function contactVelocity(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return {
    vx: body.vx - body.angVel * ry,
    vy: body.vy + body.angVel * rx,
    rx, ry,
  };
}

function resolveContact(a, b, contact) {
  const { nx, ny, depth } = contact;
  const va = contactVelocity(a, contact.x, contact.y);
  const vb = contactVelocity(b, contact.x, contact.y);
  const rvx = vb.vx - va.vx;
  const rvy = vb.vy - va.vy;
  const velAlongNormal = rvx * nx + rvy * ny;
  const invMassSum = a.invMass + b.invMass;
  if (invMassSum === 0) return 0;

  // Koreksi posisi: pisahkan benda yang saling menembus.
  const percent = 0.5;
  const slop = 0.5;
  const correction = (Math.max(depth - slop, 0) / invMassSum) * percent;
  a.x -= nx * correction * a.invMass;
  a.y -= ny * correction * a.invMass;
  b.x += nx * correction * b.invMass;
  b.y += ny * correction * b.invMass;

  if (velAlongNormal > 0) return 0; // sudah saling menjauh
  const hitSpeed = -velAlongNormal;

  // Impuls normal, dengan kelentingan bila benturan cukup keras.
  const restitution = Math.min(a.restitution, b.restitution);
  const bounce = velAlongNormal < -120 ? restitution : 0;
  const rnA = va.rx * ny - va.ry * nx;
  const rnB = vb.rx * ny - vb.ry * nx;
  const denom = invMassSum + rnA * rnA * a.invInertia + rnB * rnB * b.invInertia;
  const jn = (-(1 + bounce) * velAlongNormal) / denom;
  const impulseX = jn * nx;
  const impulseY = jn * ny;
  applyImpulse(a, -impulseX, -impulseY, va.rx, va.ry);
  applyImpulse(b, impulseX, impulseY, vb.rx, vb.ry);

  // Gesekan Coulomb: lawan gerak tangensial, dibatasi koefisien gesek.
  const tx = -ny;
  const ty = nx;
  const velAlongTangent = (vb.vx - va.vx) * tx + (vb.vy - va.vy) * ty;
  const mu = Math.sqrt(a.friction * b.friction);
  let jt = -velAlongTangent / denom;
  const maxFriction = jn * mu;
  jt = Math.max(-maxFriction, Math.min(maxFriction, jt));
  applyImpulse(a, -jt * tx, -jt * ty, va.rx, va.ry);
  applyImpulse(b, jt * tx, jt * ty, vb.rx, vb.ry);

  return hitSpeed;
}

function applyImpulse(body, ix, iy, rx, ry) {
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  body.angVel += body.invInertia * (rx * iy - ry * ix);
}
