// Taman Gravitasi — tetapan dunia dan daftar perkakas.
// Satu-satunya tempat angka-angka dunia tinggal, supaya berkas lain
// cukup mengimpor CONFIG dan tidak mengulang angka yang sama.

export const CONFIG = {
  // Ukuran kanvas logis (piksel). 1 meter = 40 piksel.
  width: 1280,
  height: 720,
  pxPerMeter: 40,
  // Lantai: garis atas tanah.
  groundTop: 660,
  // Gravitasi bumi dalam piksel/detik^2 (9,8 m/s^2 x 40 px/m).
  gravity: 392,
  // Batas jumlah benda agar simulasi tetap halus.
  maxBodies: 150,
  // Langkah fisika tetap, 60 kali per detik.
  stepSeconds: 1 / 60,
  // Warna tiap jenis benda — masing-masing bentuk punya warnanya sendiri.
  colors: {
    ball: '#ff5d5d',
    bouncy: '#ff9f1c',
    box: '#2ec4b6',
    plank: '#b08954',
    wheel: '#3a3a3a',
    crate: '#7b5ea7',
    chassis: '#e63946',
    rocket: '#f77f00',
    ground: '#57a773',
    wall: '#8d99ae',
  },
  // Tantangan utama: menara setinggi ini (meter) dianggap selesai.
  towerGoalMeters: 8,
  // Skyhook Yard: kolam air di tengah, zona target di kanan.
  // Peti (kargo) yang pusatnya masuk ke air tenggelam; yang sampai
  // ke zona target dihitung terkirim.
  skyhook: {
    water: { x0: 360, x1: 1020, top: 620 },
    target: { x0: 1040, x1: 1260, y0: 520 },
    thrustAccel: 1000,
    steerAccel: 900,
    deliveryScore: 100,
    strapDistance: 110,
    // Batas kecepatan rakitan roket supaya penerbangan terkendali
    // (tanpa batas, dorongan menahan Spasi akan melesat tanpa henti).
    maxRiseSpeed: 380,
    maxFlySpeed: 450,
    maxFallSpeed: 700,
  },
  // Jarak pandang jejak gerak: berapa titik terakhir yang digambar.
  trailLength: 14,
};

// Perkakas di toolbar, berurutan dengan tombol angka 1 sampai 0.
export const TOOLS = [
  { id: 'ball', key: '1', label: 'Bola', hint: 'Bola kayu ringan' },
  { id: 'box', key: '2', label: 'Kotak', hint: 'Kotak kayu untuk menara' },
  { id: 'plank', key: '3', label: 'Papan', hint: 'Papan panjang untuk jembatan' },
  { id: 'wheel', key: '4', label: 'Roda', hint: 'Roda yang menggelinding' },
  { id: 'bouncy', key: '5', label: 'Bola Kenyal', hint: 'Memantul sangat tinggi' },
  { id: 'crate', key: '6', label: 'Peti Berat', hint: 'Peti besi yang berat' },
  { id: 'vehicle', key: '7', label: 'Kendaraan', hint: 'Mobil kecil beroda dua' },
  { id: 'bomb', key: '8', label: 'Bom', hint: 'Ledakan yang melempar benda' },
  { id: 'grab', key: '9', label: 'Pegang', hint: 'Seret benda dengan mouse' },
  { id: 'erase', key: '0', label: 'Hapus', hint: 'Klik benda untuk menghapusnya' },
];

// Adegan siap pakai di toolbar preset.
export const PRESETS = [
  { id: 'tower', label: 'Menara' },
  { id: 'twin', label: 'Menara Kembar' },
  { id: 'bridge', label: 'Jembatan' },
  { id: 'suspension', label: 'Jembatan Gantung' },
  { id: 'domino', label: 'Domino' },
  { id: 'pyramid', label: 'Piramida' },
  { id: 'ramp', label: 'Jalan Miring' },
  { id: 'skyhook', label: 'Skyhook Yard' },
];
