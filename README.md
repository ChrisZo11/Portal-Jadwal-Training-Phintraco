<div align="center">

<img src="public/logo/phintraco-logo.png" alt="Phintraco Group" width="220" />

# Portal Jadwal Training Phintraco

**Aplikasi web internal untuk publikasi jadwal training bulanan & manajemen arsip HR Training & Assessment — Phintraco Group.**

[![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-149ECA?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%2B_Storage-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)

[Preview UI](#-preview-tampilan-ui) · [Fitur Utama](#-fitur-utama) · [Tech Stack](#-arsitektur--tech-stack) · [Keamanan](#-keamanan)

</div>

---

## ✨ Tentang Aplikasi

**Portal Jadwal Training Phintraco** dirancang khusus untuk kebutuhan internal **HR Training & Assessment — Phintraco Group** agar publikasi jadwal training bulanan (seperti *Employee Assistance Program*, *Mandatory Online*, *Assessment*, dan *Improvement*) dapat diakses dengan cepat, rapi, dan responsif (*mobile-first*) oleh seluruh karyawan.

Dilengkapi dengan **Panel Admin HR** terintegrasi untuk mengelola jadwal bulanan, unggah flyer ke cloud storage, pencarian arsip *Bank Data*, hingga ekspor laporan **Excel (`.xlsx`) berwarna** dan **CSV** siap distribusi.

---

## 🖼️ Preview Tampilan UI

### Halaman Publik — Light Mode & Dark Mode (Desktop)

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/public-light.png" alt="Portal Jadwal Training - Light Mode" />
      <br />
      <sub><b>☀️ Light Mode</b> — Header Phintraco, hero banner, tab bulan, flyer interaktif, dan kartu jadwal</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/public-dark.png" alt="Portal Jadwal Training - Dark Mode" />
      <br />
      <sub><b>🌙 Dark Mode</b> — Mengikuti preferensi sistem secara otomatis + toggle manual tanpa kedip</sub>
    </td>
  </tr>
</table>

### Mobile Responsive & Panel Admin HR

<table>
  <tr>
    <td align="center" width="35%">
      <img src="docs/screenshots/public-mobile.png" alt="Portal Jadwal Training - Mobile View" width="260" />
      <br />
      <sub><b>📱 Tampilan Mobile (390px)</b> — Tata letak 1 kolom yang optimal untuk perangkat ponsel</sub>
    </td>
    <td align="center" width="65%">
      <img src="docs/screenshots/admin-login.png" alt="Panel Admin HR - PIN Gate" />
      <br />
      <sub><b>🔐 Panel Admin HR</b> — Proteksi PIN dengan signed <code>HttpOnly</code> session cookie &amp; rate limiting</sub>
    </td>
  </tr>
</table>

---

## 🚀 Fitur Utama

### 🌐 Portal Karyawan
- **Navigasi Tab Bulan**: Daftar bulan tersimpan otomatis terurut dari terbaru ke terlama (`DESC`) lengkap dengan jumlah program per bulan.
- **Flyer Interaktif + Lightbox**: Preview flyer dengan layout *sticky* di desktop dan tampilan ukuran penuh berbasis native `<dialog>`.
- **Kartu Jadwal Cerdas**:
  - Menampilkan nama program, trainer, badge opsional **Mode** (`Offline` / `Online` / `Hybrid`), dan **Lokasi**.
  - Menyesuaikan tampilan jadwal secara otomatis: ringkas dalam 2 baris chip (*Tanggal* & *Jam*) jika seluruh tanggal memiliki jam sama, atau terperinci per tanggal jika jam berbeda.
- **Light & Dark Mode Tanpa FOUC**: Otomatis mengikuti tema perangkat dengan tombol pergantian instan.
- **Kontak HR Terintegrasi**: Informasi kontak dan tautan email HR langsung di halaman utama.

### 🛠️ Panel Admin HR
- **Manajemen Jadwal Bulanan**:
  - Tambah, ubah, dan hapus bulan beserta seluruh program dan sesi di dalamnya.
  - Upload gambar flyer langsung ke cloud storage (JPG/PNG/WebP, maks. 5 MB) dengan preview langsung serta penghapusan otomatis file lama saat diganti/dihapus.
  - **Editor Jadwal Anti-Typo**: Kalender mini untuk pilih banyak tanggal sekaligus + dropdown jam terstruktur agar format jadwal konsisten.
  - Kategorisasi program untuk pewarnaan laporan Excel (*Training Mandatory Online*, *Training Hasil Assessment*, *Training Improvement*, dan *Umum*).
- **Bank Data & Ekspor Laporan**:
  - Filter rentang waktu (*Semua Waktu*, *Bulan Ini*, *3 Bulan*, *6 Bulan*, *YTD*, *1 Tahun*, *Custom Tanggal*, atau per bulan) + pencarian real-time.
  - **Export Excel (`.xlsx`)**: Format siap cetak (*A4 landscape*) dengan warna kategori, *merge cell* otomatis untuk tanggal & lokasi berurutan, dan legenda warna.
  - **Export CSV**: Format UTF-8 BOM terurut per hari & jam dengan pemisah antar tanggal.
- **Pengaturan Kontak & Info Umum**: Pengelolaan catatan umum, kontak WhatsApp/telepon, dan email HR dari satu tempat.

---

## 🏗️ Arsitektur & Tech Stack

| Layer | Teknologi |
| :--- | :--- |
| **Framework** | Next.js 15 (App Router) & React 19 |
| **Bahasa** | TypeScript 5 (`strict mode`) |
| **Styling & UI** | Tailwind CSS v4, Plus Jakarta Sans, Lucide React |
| **Database & Storage** | Supabase (PostgreSQL + Cloud Object Storage) |
| **Validasi & Export** | Zod, ExcelJS (`.xlsx`) |
| **Deployment** | Vercel (Serverless + Scheduled Health Check) |

---

## 🔒 Keamanan

- **Server-Side Isolation**: Seluruh kredensial sensitif dan operasi mutasi database/storage hanya dieksekusi di sisi server dan tidak pernah diekspos ke klien.
- **Row Level Security (RLS)**: Database membatasi akses publik hanya untuk membaca data jadwal; seluruh perubahan memerlukan sesi admin terverifikasi.
- **Autentikasi Admin Aman**: Verifikasi PIN menggunakan SHA-256 + *constant-time comparison* (`crypto.timingSafeEqual`), cookie sesi `HttpOnly` bertanda tangan HMAC-SHA256, dan *rate limiting* anti *brute-force*.
- **Validasi Input & Upload**: Validasi skema ketat menggunakan Zod, proteksi URL khusus `https://` (anti-XSS), serta validasi tipe MIME dan batas ukuran file pada unggahan flyer.

---

<div align="center">
  <sub><b>HR Training &amp; Assessment — Phintraco Group</b></sub>
</div>
