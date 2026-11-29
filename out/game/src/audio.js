// Taman Gravitasi — bunyi-bunyian sederhana dari WebAudio.
// Tidak ada berkas suara: semua bunyi disintesis dari osilator,
// jadi permainan tetap jalan tanpa jaringan.

// Bunyi "pop" pendek untuk benturan ringan.
function pop(context, strength) {
  const osc = context.createOscillator();
  const gain = context.createGain();
  const now = context.currentTime;
  osc.type = 'sine';
  osc.frequency.setValueAtTime(320 + strength * 240, now);
  osc.frequency.exponentialRampToValueAtTime(90, now + 0.09);
  gain.gain.setValueAtTime(Math.min(0.25, 0.05 + strength * 0.2), now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
  osc.connect(gain).connect(context.destination);
  osc.start(now);
  osc.stop(now + 0.14);
}

// Bunyi "dug" rendah untuk benturan berat atau ledakan.
function thud(context, strength) {
  const osc = context.createOscillator();
  const gain = context.createGain();
  const now = context.currentTime;
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(140, now);
  osc.frequency.exponentialRampToValueAtTime(45, now + 0.22);
  gain.gain.setValueAtTime(Math.min(0.4, 0.1 + strength * 0.3), now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
  osc.connect(gain).connect(context.destination);
  osc.start(now);
  osc.stop(now + 0.28);
}

// Bunyi letupan bom: derau putih yang difilter rendah.
function boom(context) {
  const length = Math.floor(context.sampleRate * 0.5);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.5, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.5);
  source.connect(filter).connect(gain).connect(context.destination);
  source.start();
}

export function createSoundBank() {
  let context = null;
  let lastPlay = 0;

  function ensure() {
    if (!context) {
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return null;
        context = new AudioContextClass();
      } catch {
        return null;
      }
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  return {
    // Dipanggil sekali saat pemain pertama kali berinteraksi.
    unlock() {
      ensure();
    },
    // Benturan: kekuatan 0..1 menentukan pop atau thud.
    impact(strength) {
      const now = performance.now();
      if (now - lastPlay < 45) return; // batasi agar tidak berisik
      lastPlay = now;
      const ctx = ensure();
      if (!ctx) return;
      try {
        if (strength > 0.45) thud(ctx, strength);
        else pop(ctx, strength);
      } catch {
        // Bunyi tidak boleh mematikan permainan.
      }
    },
    explosion() {
      const ctx = ensure();
      if (!ctx) return;
      try {
        boom(ctx);
      } catch {
        // Abaikan kegagalan bunyi.
      }
    },
    // Bunyi "klik" ringan saat pemain meletakkan benda baru.
    place() {
      const ctx = ensure();
      if (!ctx) return;
      try {
        pop(ctx, 0.15);
      } catch {
        // Abaikan kegagalan bunyi.
      }
    },
  };
}
