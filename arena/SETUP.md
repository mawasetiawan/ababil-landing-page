# Roundbox Arena v0.1.0 — Setup dan batasan

## Test lokal
Buka GitHub Pages, isi nama lalu tekan **Test 3D lokal** di area Online players / Rooms (atau pilihan lokal jika Firebase belum siap). Masuk room waiting, pilih Dummy jika ingin target uji, kemudian Start. WASD / panah: bergerak; E: ambil/drop; F: pukul; Q: lempar; RMB drag: orbit; scroll: zoom. Mobile menyediakan tombol arah dan aksi. Console > Camera untuk tilt, yaw, FOV, zoom, smoothing dan parameter lain. Save pada test lokal hanya menyimpan ke browser.

## Firebase — wajib sebelum multiplayer
1. Masuk Firebase Console dengan akun pemilik proyek yang sudah digunakan Mawa Game. Config web dari baseline Mawa Game (proyek `mawa-game`) digunakan kembali; bukan password atau service-account key.
2. Authentication: aktifkan Anonymous jika ingin nama tanpa popup. Google provider dari game lama dapat dipakai melalui Google / Admin. Pastikan domain `mawasetiawan.github.io` diizinkan.
3. Realtime Database > Rules: backup aturan LIVE. Tambahkan hanya key `roundbox` dari `firebase.roundbox.rules.json` ke dalam object `rules` yang sudah ada. Jangan mengganti seluruh aturan lama. Pastikan tidak ada izin root/ancestor yang terlalu terbuka. Gunakan Rules Playground/emulator untuk memeriksa izin sebelum publish.
4. Buka halaman, pilih Google / Admin, login sebagai pemilik. ID Firebase (UID) muncul pada status jika belum admin. Di tab Data Firebase, buat `roundbox/v1/admins/<UID>` bernilai boolean true. Reload dan login kembali jika perlu. Jangan beri role admin kepada semua pemain.
5. Dua browser/profil berbeda: isi nama, hubungkan Firebase, Play pada host, Join pada client atau terima undangan, Start. Verifikasi member count, posisi, chat, pickup, hit, respawn, KO dan hasil. Coba Join dari akun ketiga sesudah Start (harus ditolak). Save kamera dari akun admin lalu pastikan kedua klien menerima aturan yang sama.
6. Tidak perlu mengaktifkan billing. Cek kuota Spark; tidak ada Cloud Functions/Cloud Run dalam prototype.

## Architecture
- Namespace `roundbox/v1`; tidak menyentuh `partyRooms`, `maps`, atau data Mawa Game.
- Profil Firebase UID, presence per koneksi + heartbeat, satu seat aktif per UID dengan lease. Bukan identifikasi IP; NAT membuat satu IP publik tidak cocok sebagai identitas komputer. Anonymous UID dapat hilang bila storage dihapus.
- Host memproses input dan seluruh HP/score/prop state; snapshot 10 Hz, simulasi 20 Hz. Input berubah dikirim segera pada tick berikutnya; heartbeat idle sekitar 0.9 detik. Host browser dipercaya; bukan dedicated anti-cheat server. Jika host terputus, status tampil dan pemain dapat kembali ke lobby; host migration belum ada.
- Host memproses join requests dan start; admission hanya saat waiting. Start mengunci anggota pada client normal. Game 5 menit (240–360 detik), KO last hit, respawn 2.5 detik. Play again membuat waiting room baru; join/invite lagi untuk rematch bersama.
- Capsule collision adalah solver kinematik sederhana horizontal; proxy prop memakai lemparan gravitasi dan swept horizontal collision, bukan full rigid-body engine. Benda berat/ringan memiliki damage, cooldown, range, throw speed dan socket berbeda. GLB URL dan nama klip tersedia; belum ada upload binary dari console. Socket bone opsional; fallback socket transform pada capsule.
- Shared settings hanya writable admin. Parameter kamera berlaku sebagai default bersama, orbit/zoom tetap kontrol masing-masing pemain dalam batasnya. Model GLB mengganti visual, bukan collider. Clip kosong masih memungkinkan aksi proxy pada prototype ini; jangan membawa aturan gate animasi Mawa Game tanpa keputusan baru.
- `playground.js` latihan lama disimpan tetapi tidak lagi menjadi entry point; landing grafis/layout v7 dipertahankan.

## Verification
Core logic diuji di JS: waiting blocks pickup, pickup, throw detach, swept projectile KO, dedupe, respawn, wall clamp, end timer, ranking, config bounds. Syntax modul diperiksa tanpa import runtime. Renderer browser, Firebase rules deploy, session multi-client, GLB assets, dan Pages deployment harus diverifikasi terpisah. Ini build prototype, bukan klaim multiplayer sudah live.
