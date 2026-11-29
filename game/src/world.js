// Taman Gravitasi — dunia dan adegan siap pakai.
// Membangun lantai, dinding, dan lima preset: menara, jembatan,
// domino, piramida, dan jalan miring dengan bola; plus kendaraan
// (sasis kotak + dua roda yang diikat sendi jarak pada asnya).

import { CONFIG } from './config.js';
import { makeBody } from './physics.js';
import { makeRandom, randomRange } from './random.js';

// Lantai dan dinding pembatas — benda tetap yang tidak bisa bergerak.
export function buildBounds(world) {
  const ground = makeBody({
    shape: 'rect', kind: 'ground',
    x: CONFIG.width / 2, y: CONFIG.groundTop + 40,
    w: CONFIG.width + 400, h: 80,
    color: CONFIG.colors.ground, fixed: true, friction: 0.9,
  });
  const leftWall = makeBody({
    shape: 'rect', kind: 'wall',
    x: -30, y: CONFIG.height / 2,
    w: 60, h: CONFIG.height * 2,
    color: CONFIG.colors.wall, fixed: true,
  });
  const rightWall = makeBody({
    shape: 'rect', kind: 'wall',
    x: CONFIG.width + 30, y: CONFIG.height / 2,
    w: 60, h: CONFIG.height * 2,
    color: CONFIG.colors.wall, fixed: true,
  });
  world.addBody(ground);
  world.addBody(leftWall);
  world.addBody(rightWall);
  return { ground, leftWall, rightWall };
}

// ---- pembuat benda ---------------------------------------------------------

export function spawnBall(world, x, y, r = 22) {
  return world.addBody(makeBody({
    shape: 'circle', kind: 'ball', x, y, r,
    color: CONFIG.colors.ball, restitution: 0.35, density: 0.9,
  }));
}

export function spawnBouncy(world, x, y, r = 20) {
  return world.addBody(makeBody({
    shape: 'circle', kind: 'bouncy', x, y, r,
    color: CONFIG.colors.bouncy, restitution: 0.92, density: 0.7,
  }));
}

export function spawnBox(world, x, y, size = 52) {
  return world.addBody(makeBody({
    shape: 'rect', kind: 'box', x, y, w: size, h: size,
    color: CONFIG.colors.box, restitution: 0.15, density: 1,
  }));
}

export function spawnPlank(world, x, y, angle = 0) {
  return world.addBody(makeBody({
    shape: 'rect', kind: 'plank', x, y, w: 130, h: 18, angle,
    color: CONFIG.colors.plank, restitution: 0.1, density: 0.8,
  }));
}

export function spawnWheel(world, x, y, r = 26) {
  return world.addBody(makeBody({
    shape: 'circle', kind: 'wheel', x, y, r,
    color: CONFIG.colors.wheel, restitution: 0.3, friction: 0.9, density: 1.1,
  }));
}

export function spawnCrate(world, x, y, size = 58) {
  return world.addBody(makeBody({
    shape: 'rect', kind: 'crate', x, y, w: size, h: size,
    color: CONFIG.colors.crate, restitution: 0.05, density: 3.2, friction: 0.7,
  }));
}

// Kendaraan: sasis kotak + dua roda, diikat sendi jarak pada as roda.
// Roda berada 43 px di bawah pusat sasis (17 setengah tinggi sasis +
// 26 jari-jari roda) supaya puncak roda tepat menyentuh alas sasis.
export function spawnVehicle(world, x, y) {
  const chassis = world.addBody(makeBody({
    shape: 'rect', kind: 'chassis', x, y, w: 130, h: 34,
    color: CONFIG.colors.chassis, restitution: 0.15, density: 1,
  }));
  const wheelBack = spawnWheel(world, x - 42, y + 43, 26);
  const wheelFront = spawnWheel(world, x + 42, y + 43, 26);
  if (chassis && wheelBack) world.addDistanceJoint(chassis, wheelBack, -42, 17, 0, 0);
  if (chassis && wheelFront) world.addDistanceJoint(chassis, wheelFront, 42, 17, 0, 0);
  return { chassis, wheelBack, wheelFront };
}

// Kereta roket: sasis + dua roda seperti kendaraan biasa, tapi sasisnya
// berwarna oranye dan bisa didorong roket (lihat main.js skyhookPhysics).
export function spawnRocketCart(world, x, y) {
  const chassis = world.addBody(makeBody({
    shape: 'rect', kind: 'rocket', x, y, w: 130, h: 34,
    color: CONFIG.colors.rocket, restitution: 0.15, density: 1,
  }));
  const wheelBack = spawnWheel(world, x - 42, y + 43, 26);
  const wheelFront = spawnWheel(world, x + 42, y + 43, 26);
  if (chassis && wheelBack) world.addDistanceJoint(chassis, wheelBack, -42, 17, 0, 0);
  if (chassis && wheelFront) world.addDistanceJoint(chassis, wheelFront, 42, 17, 0, 0);
  return { chassis, wheelBack, wheelFront };
}

// Mengikat peti ke sasis kereta roket dengan sendi jarak (tali): peti
// ikut terbang bersama kereta, bukan jatuh. Mengembalikan sendi baru,
// atau null bila keduanya sudah terikat.
export function strapCargo(world, chassis, crate) {
  if (!chassis || !crate) return null;
  if (world.joints.some((j) => (j.a === chassis && j.b === crate) || (j.a === crate && j.b === chassis))) {
    return null;
  }
  crate.cargo = true;
  return world.addDistanceJoint(chassis, crate, 0, -17, 0, 0);
}

// ---- preset adegan ---------------------------------------------------------

// Skyhook Yard: landasan peluncuran di kiri, kolam air di tengah, zona
// target di kanan. Kereta roket muncul dengan satu peti kargo yang
// sudah terikat di atasnya, plus satu peti cadangan dan papan di landasan.
export function buildSkyhookYard(world) {
  world.skyhookZones = {
    water: { ...CONFIG.skyhook.water },
    target: { ...CONFIG.skyhook.target },
  };
  const cart = spawnRocketCart(world, 180, CONFIG.groundTop - 69);
  let cargo = null;
  if (cart.chassis) {
    cargo = spawnCrate(world, 180, CONFIG.groundTop - 69 - 17 - 29 - 2, 58);
    if (cargo) strapCargo(world, cart.chassis, cargo);
  }
  // Peti cadangan DI BELAKANG landasan, bukan di jalur lepas landas:
  // kereta yang melesat ke kanan sebelumnya menabrak peti dan papan
  // di depannya sampai tercebur ke air ("Kargo jatuh ke air!" padahal
  // kargo utama masih terikat). Peti cadangan tetap bisa diraih
  // dengan perkakas Pegang dan diikat dekat kereta.
  spawnCrate(world, 60, CONFIG.groundTop - 29, 58);
  return { cart, cargo };
}

export function buildTower(world, seed = 1) {
  const baseX = 200; // sisi kiri, jauh dari piramida di tengah
  const rows = 9;
  // Dua kolom kotak yang bersentuhan tepat (jarak 52 px = tinggi kotak)
  // dan sejajar: tanpa jatuh dan tanpa goyangan saat muncul, tumpukan
  // tinggi tetap stabil. Papan penghubung sengaja tidak dipakai di sini —
  // papan yang bertumpu pada dua kolom menggoyang tumpukan hingga roboh.
  // Bola merah duduk di puncak, tepat di atas kolom kiri — bukan di
  // celah antara dua kolom, karena bola di celah berfungsi seperti baji
  // yang membelah kedua kolom hingga menara roboh.
  void seed;
  for (let row = 0; row < rows; row++) {
    const y = CONFIG.groundTop - 26 - row * 52;
    spawnBox(world, baseX, y, 52);
    spawnBox(world, baseX + 56, y, 52);
  }
  const topY = CONFIG.groundTop - 26 - (rows - 1) * 52;
  spawnBall(world, baseX, topY - 26 - 24 - 2, 24);
}

// Menara Kembar: dua menara setinggi 8 baris yang dihubungkan papan di
// puncak, masing-masing dengan bola di atasnya. Satu bom di kaki menara
// kiri meruntuhkan keduanya berantai — papan penghubung menarik menara
// kedua ikut roboh. Dipakai juga adegan tangkapan "collapse".
export function buildTwinTowers(world) {
  const rows = 8;
  const towerXs = [260, 740];
  for (const baseX of towerXs) {
    for (let row = 0; row < rows; row++) {
      const y = CONFIG.groundTop - 26 - row * 52;
      spawnBox(world, baseX, y, 52);
      spawnBox(world, baseX + 56, y, 52);
    }
    const topY = CONFIG.groundTop - 26 - (rows - 1) * 52;
    spawnBall(world, baseX, topY - 26 - 24 - 2, 24);
  }
  // Papan penghubung di puncak: bertumpu pada kolom kanan menara kiri
  // dan kolom kiri menara kanan.
  const topY = CONFIG.groundTop - 26 - (rows - 1) * 52;
  world.addBody(makeBody({
    shape: 'rect', kind: 'plank', x: 528, y: topY - 26 - 9,
    w: 380, h: 18, angle: 0,
    color: CONFIG.colors.plank, restitution: 0.1, density: 0.8,
  }));
  // Bola kenyal di tengah papan penghubung — ikut terlempar saat runtuh.
  spawnBouncy(world, 528, topY - 26 - 18 - 22, 20);
}

// Jembatan Gantung: dua tiang tetap, dek dari 6 papan yang diikat sendi
// jarak ujung-ke-ujung sehingga bergoyang seperti tali. Kendaraan
// melintas dari kiri dengan kecepatan awal; bola kenyal yang jatuh di
// tengah membuat dek berayun. Landasan miring tetap di kedua ujung
// supaya kendaraan bisa naik ke dek.
//
// Geometri dijaga supaya tidak ada yang tumpang tindih saat muncul:
// dek SELURUHNYA berada di antara kedua tiang (tidak menyentuh tiang),
// dengan celah 8 px antar papan — papan yang bertumpu pada tiang atau
// bersentuhan tepat akan didorong solver tabrakan sampai rantai
// berputar dan terbalik.
export function buildSuspensionBridge(world) {
  const postXs = [380, 900];
  const postTop = 500;
  for (const x of postXs) {
    world.addBody(makeBody({
      shape: 'rect', kind: 'post', x, y: postTop + 80,
      w: 36, h: 160, angle: 0,
      color: '#8d5a2b', fixed: true, friction: 0.8,
    }));
  }
  // Landasan miring tetap dari tanah ke dekat ujung dek.
  for (const [cx, cy, angle] of [[300, 600, -0.62], [980, 600, 0.62]]) {
    world.addBody(makeBody({
      shape: 'rect', kind: 'plank', x: cx, y: cy, w: 210, h: 16, angle,
      color: CONFIG.colors.plank, fixed: true, friction: 0.6,
    }));
  }
  // Dek: 6 papan (lebar 68, jarak pusat 72 — celah hanya 4 px supaya
  // roda tidak terjedot di tiap sambungan), cukup berat supaya tidak
  // mudah terpelanting saat kendaraan melintas.
  const planks = [];
  const count = 6;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const x = 460 + i * 72;
    const y = postTop + 12 + 18 * Math.sin(Math.PI * t);
    const plank = world.addBody(makeBody({
      shape: 'rect', kind: 'plank', x, y, w: 68, h: 14, angle: 0,
      color: CONFIG.colors.plank, restitution: 0.1, density: 1.6,
    }));
    if (plank) planks.push(plank);
  }
  // Sendi: sudut atas-dalam tiang -> ujung papan pertama/terakhir,
  // dan antar papan. Titik jangkar di ujung papan (setengah lebar 34 px).
  const postLeft = world.bodies.find((b) => b.kind === 'post' && b.x === postXs[0]);
  const postRight = world.bodies.find((b) => b.kind === 'post' && b.x === postXs[1]);
  if (postLeft && planks[0]) world.addDistanceJoint(postLeft, planks[0], 18, -80, -34, 0);
  for (let i = 0; i + 1 < planks.length; i++) {
    world.addDistanceJoint(planks[i], planks[i + 1], 34, 0, -34, 0);
  }
  if (postRight && planks.length > 0) {
    world.addDistanceJoint(planks[planks.length - 1], postRight, 34, 0, -18, -80);
  }
  // Pengaku silang: sendi yang melompati satu papan (ujung kiri ke
  // ujung kiri, ujung kanan ke ujung kanan) membuat dek berperilaku
  // seperti balok lentur, bukan rantai lemas — dek tetap bergoyang
  // dari tali ujungnya, tapi tidak terlipat di bawah kendaraan.
  for (let i = 0; i + 2 < planks.length; i++) {
    world.addDistanceJoint(planks[i], planks[i + 2], -34, 0, -34, 0);
    world.addDistanceJoint(planks[i], planks[i + 2], 34, 0, 34, 0);
  }
  // Kendaraan melintas dari ujung kiri dek dengan kecepatan awal
  // yang cukup untuk menaklukkan lengkung dek.
  const deckY = postTop + 12 + 18 * Math.sin(Math.PI * (1.5 / count));
  const car = spawnVehicle(world, 500, deckY - 77);
  if (car.chassis) {
    car.chassis.vx = 280;
    if (car.wheelBack) car.wheelBack.vx = 280;
    if (car.wheelFront) car.wheelFront.vx = 280;
  }
  // Bola kenyal jatuh di tengah dek — memantul-mantul dan membuat
  // dek berayun tanpa meruntuhkannya (peti berat terlalu berat).
  spawnBouncy(world, 640, 300, 20);
  return { planks };
}

export function buildBridge(world) {
  // Empat penopang dan tiga papan panjang yang ujungnya hanya bersentuhan
  // (tidak tumpang tindih — papan yang saling menembus akan didorong
  // solver ke arah vertikal dan meruntuhkan jembatan). Tiap papan
  // bertumpu pada dua penopang sekaligus. Jembatan mulai di x=420
  // supaya tidak menyentuh menara di x=200–282.
  for (const x of [420, 620, 820, 1020]) {
    spawnCrate(world, x, CONFIG.groundTop - 60, 90);
  }
  for (const x of [520, 720, 920]) {
    world.addBody(makeBody({
      shape: 'rect', kind: 'plank', x, y: CONFIG.groundTop - 114,
      w: 200, h: 18, angle: 0,
      color: CONFIG.colors.plank, restitution: 0.1, density: 0.8,
    }));
  }
  spawnBall(world, 520, CONFIG.groundTop - 220, 22);
  spawnBall(world, 920, CONFIG.groundTop - 220, 22);
}

export function buildDominoes(world, seed = 1) {
  const rng = makeRandom(seed);
  const count = 14;
  for (let i = 0; i < count; i++) {
    const x = 180 + i * 62;
    const tilt = i === count - 1 ? 0.12 : 0;
    world.addBody(makeBody({
      shape: 'rect', kind: 'plank', x, y: CONFIG.groundTop - 48,
      w: 16, h: 96, angle: tilt,
      color: i % 2 === 0 ? '#ef476f' : '#ffd166',
      restitution: 0.1, density: 0.7,
    }));
  }
  // Bola pendorong di ujung kiri.
  const ball = spawnBall(world, 110, CONFIG.groundTop - 24, 24);
  if (ball) ball.vx = 260;
  void rng;
}

export function buildPyramid(world) {
  const rows = 5;
  const size = 52;
  const baseY = CONFIG.groundTop - size / 2;
  const centerX = CONFIG.width / 2;
  for (let row = 0; row < rows; row++) {
    const count = rows - row;
    const y = baseY - row * (size + 2);
    for (let i = 0; i < count; i++) {
      const x = centerX + (i - (count - 1) / 2) * (size + 2);
      spawnBox(world, x, y, size);
    }
  }
  spawnBouncy(world, centerX - 260, CONFIG.groundTop - 140, 20);
  spawnBouncy(world, centerX + 260, CONFIG.groundTop - 140, 20);
}

export function buildRamp(world) {
  // Jalan miring dari papan-papan, bola menunggu di puncak.
  const ramp = world.addBody(makeBody({
    shape: 'rect', kind: 'plank', x: 330, y: CONFIG.groundTop - 190,
    w: 520, h: 20, angle: -0.42,
    color: CONFIG.colors.plank, fixed: true, friction: 0.4,
  }));
  const support = spawnCrate(world, 120, CONFIG.groundTop - 110, 90);
  void support;
  const ball = spawnBall(world, 150, CONFIG.groundTop - 330, 24);
  if (ball) ball.vx = 60;
  spawnVehicle(world, 1150, CONFIG.groundTop - 69);
  return ramp;
}

// Adegan pembuka yang ramai: menara kecil, piramida, dan bola-bola.
export function buildOpeningScene(world, seed = 7) {
  const rng = makeRandom(seed);
  buildPyramid(world);
  for (let i = 0; i < 5; i++) {
    spawnBall(world, 120 + i * 90, 120 + randomRange(rng, 0, 120), 20 + rng() * 8);
  }
  spawnBouncy(world, 150, 200, 20);
  spawnBouncy(world, 1130, 180, 20);
}
