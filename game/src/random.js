// Taman Gravitasi — generator angka acak berbibit (mulberry32).
// Adegan tangkapan layar harus sama setiap kali dibuka, jadi semua
// keacakan di permainan ini lewat generator ini, bukan Math.random.

export function makeRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

// Angka acak dalam rentang [min, max).
export function randomRange(rng, min, max) {
  return min + rng() * (max - min);
}

// Satu unsur acak dari sebuah daftar.
export function randomPick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// Bilangan bulat acak dalam rentang [min, max].
export function randomInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Bibit dari parameter ?seed= di alamat, atau 1 bila tidak ada.
export function seedFromUrl(search) {
  const params = new URLSearchParams(search || '');
  const raw = Number.parseInt(params.get('seed') || '1', 10);
  return Number.isFinite(raw) ? raw : 1;
}
