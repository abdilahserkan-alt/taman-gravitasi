[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/abdilahserkan-alt/taman-gravitasi/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/abdilahserkan-alt/taman-gravitasi/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

# Taman Gravitasi

**Taman Gravitasi** adalah permainan sandbox fisika 2D orisinal yang berjalan di peramban desktop, tanpa jaringan. Bangun menara dari kotak dan papan, rentangkan jembatan, susun domino, rakit kendaraan beroda, lalu jatuhkan, ledakkan, dan bangun lagi — semuanya dengan mesin fisika buatan sendiri (JavaScript polos, tanpa pustaka).

## Fitur

- **Mesin fisika sendiri** — lingkaran dan persegi berputar, gravitasi, tabrakan lingkaran–lingkaran, lingkaran–persegi, dan persegi–persegi (uji sumbu pemisah), solver impuls berurutan dengan gesekan dan kelentingan, sendi jarak untuk as roda, pegas mouse untuk menyeret benda, dan bom berimpuls radial.
- **Toolbar bangun** — bola, kotak, papan, roda, bola kenyal, peti berat, kendaraan, bom, pegang, dan hapus; plus adegan siap pakai: menara, menara kembar, jembatan, jembatan gantung, domino, piramida, dan jalan miring.
- **Tantangan** — bangun menara setinggi 8 meter; skor naik dari benturan dan keruntuhan. HUD menampilkan skor, jumlah bagian, ketinggian tertinggi, dan gravitasi.
- **Kendala seru** — jeda, penggeser gravitasi (0–2x), tombol balik gravitasi, dan bersihkan semua.
- **Suasana senja** — langit bergradasi ungu-oranye, matahari terbenam, bintang berkelip, awan hangat, kunang-kunang, tanah hijau gelap bertekstur, bayangan lembut, jejak gerak, dan bunyi pop/thud/ledakan dari WebAudio.
- **Efek dramatis** — partikel debu saat benturan, ledakan bom dengan puing dan asap, jejak asap roket yang tebal, cipratan air, getaran layar (screen shake) saat ledakan dan runtuhan besar, serta kilat oranye sesaat setelah bom meledak.
- **Menara Kembar** — dua menara yang dihubungkan papan di puncak; satu bom di kakinya meruntuhkan keduanya berantai. **Jembatan Gantung** — dek papan berayun di antara dua tiang; kendaraan melintas di atasnya selagi bola kenyal memantul di tengah dek.

## Cara bermain

Jalankan server lokal lalu buka http://localhost:8080:

```sh
node serve.ts
```

Pilih perkakas di toolbar, lalu klik di taman untuk meletakkan benda. Seret benda dengan perkakas Pegang. Klik tombol preset untuk memunculkan adegan siap pakai.

## Tangkapan layar

Empat adegan deterministik di `shots.json` (dibuka dengan `?shot=<nama>&seed=1`):

1. `1-start.jpg` — layar judul di atas adegan pembuka
2. `2-skyhook.jpg` — kereta roket + kargo terikat terbang di atas air dengan jejak asap tebal
3. `3-collapse.jpg` — Menara Kembar runtuh sesaat setelah bom meledak
4. `4-vehicle.jpg` — kendaraan melintasi Jembatan Gantung yang bergoyang

## Kontrol

| Tombol | Fungsi |
| ------ | ------ |
| 1–0 | Pilih perkakas (bola, kotak, papan, roda, bola kenyal, peti berat, kendaraan, bom, pegang, hapus) |
| Klik mouse | Pakai perkakas di posisi klik |
| Seret mouse | Pindahkan benda (perkakas Pegang) |
| Spasi | Jeda / lanjut |
| G | Balik gravitasi |
| C | Bersihkan semua benda |
| R | Mulai ulang |

## Struktur kode

- `game/index.html` — halaman dan antarmuka (toolbar, HUD, layar judul)
- `game/src/config.js` — tetapan dunia dan daftar perkakas
- `game/src/random.js` — generator acak berbibit
- `game/src/audio.js` — bunyi synth WebAudio
- `game/src/physics.js` — mesin fisika
- `game/src/world.js` — lantai, dinding, dan adegan siap pakai
- `game/src/render.js` — gambar kanvas (langit, tanah, benda, partikel)
- `game/src/input.js` — mouse dan keyboard
- `game/src/shots.js` — adegan tangkapan layar deterministik
- `game/src/main.js` — loop permainan, skor, dan HUD
- `main.ts` — program penyerahan (menulis dossier.json)
- `serve.ts` — server statis lokal
