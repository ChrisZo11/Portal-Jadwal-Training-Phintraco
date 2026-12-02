# Spesifikasi Project — Portal Jadwal Training Phintraco

Dokumen ini merangkum spesifikasi produk, fitur, arsitektur teknis, dan rancangan implementasi website **Jadwal Training Phintraco** berbasis **Next.js (App Router) + Vercel** dengan database cloud (**Supabase PostgreSQL + Storage**, atau alternatif **Neon + Vercel Blob**).

---

## 1. Tujuan & Gambaran Umum

Membangun web aplikasi yang cepat, responsif (mobile-first), dan mudah dikelola oleh tim HR non-teknis untuk:
1. **Menampilkan jadwal training bulanan** (seperti *Employee Assistance Program*) beserta flyer, daftar program, trainer, tanggal, jam, tombol pendaftaran, kontak HR, dan QR Code untuk karyawan.
2. **Menyediakan Panel Admin sederhana** langsung di dalam website agar tim HR bisa menambah/mengubah jadwal, mengunggah flyer, mencari arsip training, dan mengunduh rekap data (CSV/Excel) tanpa perlu menyentuh database atau Google Apps Script secara manual.

---

## 2. Role & Akses Pengguna

| Role | Cara Akses | Hak Akses |
| :--- | :--- | :--- |
| **Karyawan (Publik)** | Buka URL website atau scan QR Code (tanpa login) | Melihat jadwal per bulan, klik flyer ukuran penuh, klik tombol pendaftaran eksternal, salin tautan / scan QR Code. |
| **Admin HR** | Klik tombol **Admin** → masukkan **PIN Admin** | Mengelola bulan & program training, mengunggah/menghapus flyer, mencari & mengunduh CSV/Excel bank data, serta mengubah kontak & info umum. |

---

## 3. Spesifikasi Fitur

### 3.1. Halaman Publik (`/`)
1. **Header & Info Bulan Aktif**
   - Menampilkan **Logo Phintraco Group** (`logo/phintraco-logo.png`, akan diletakkan di `public/logo/phintraco-logo.png`) + judul program bulan terpilih (default: *Employee Assistance Program*).
   - Subjudul otomatis: `Jadwal training [Bulan Tahun]. [Catatan umum]`.
   - Tombol **Admin** di pojok kanan atas untuk masuk ke panel HR.
2. **Navigasi Tab Bulan**
   - Menampilkan daftar bulan yang tersedia, diurutkan dari bulan terbaru ke terlama (`DESC`).
   - Klik tab langsung mengganti flyer dan daftar program bulan tersebut.
3. **Konten Utama (Grid 2 Kolom Desktop / 1 Kolom Mobile)**
   - **Kolom Kiri — Flyer:** Menampilkan gambar flyer bulan terpilih. Klik gambar membuka ukuran penuh (lightbox atau tab baru). Jika tidak ada flyer, kolom menyesuaikan rapi.
   - **Kolom Kanan — Daftar Program:**
     - Setiap kartu program menampilkan: **Nama Program**, **Nama Trainer**, badge opsional **Mode (`Offline` / `Online` / `Hybrid`)** & **Lokasi** (hanya tampil jika diisi admin), serta **Tanggal & Jam** yang fleksibel:
       - Jika semua tanggal dalam 1 program memakai jam yang sama → tampil ringkas dalam 2 baris chip (**Tanggal** & **Jam**).
       - Jika ada tanggal yang jamnya berbeda → tampil per sesi tanggal + jamnya masing-masing.
     - Diurutkan otomatis berdasarkan tanggal paling awal pada bulan tersebut.
4. **Call-to-Action & Kontak HR**
   - Tombol utama **"Daftar training"** mengarah ke link pendaftaran eksternal (buka tab baru).
   - Info kontak WhatsApp/Telepon dan email HR.
5. **QR Code & Bagikan Tautan**
   - Generator QR Code otomatis berdasarkan URL website aktif (atau custom URL dari pengaturan).
   - Tombol **"Salin tautan"** dengan notifikasi status (`Tautan disalin`).
6. **Tema & Responsivitas**
   - Mendukung **Light Mode & Dark Mode** (ikut preferensi perangkat + opsional toggle manual).
   - Font utama: `Plus Jakarta Sans`, palet warna biru navy Phintraco (`#123173` / `#14284b`) + aksen biru/pink yang harmonis dengan logo.

### 3.2. Panel Admin (`/admin`)
Diproteksi oleh login PIN Admin (disimpan dalam `HttpOnly` signed session cookie). Terdiri dari 3 tab utama:

1. **Tab Kelola Bulan**
   - Daftar tombol bulan tersimpan + form **Tambah Bulan Baru** (`input type="month"`).
   - **Form Edit Bulan:**
     - Judul program bulan tersebut.
     - **Upload Flyer** langsung dari HP/laptop (maks. 5 MB, format JPG/PNG/WebP) dengan preview instan sebelum disimpan, *atau* input URL gambar manual.
     - **Daftar Program Dinamis:** Tambah baris program, edit Nama Program, Trainer, **Mode (`Offline` / `Online` / `Hybrid`, opsional)**, **Lokasi (opsional)**, serta **Sesi Tanggal & Jam fleksibel** (setiap tanggal bisa punya jam sendiri dan bisa diubah kapan saja; tersedia juga tombol bantu cepat untuk mengisi jam yang sama ke beberapa tanggal sekaligus).
     - Tombol **Simpan Perubahan** & **Hapus Bulan** (dengan dialog konfirmasi).
2. **Tab Bank Data (Arsip & Export)**
   - Kolom pencarian real-time (cari berdasarkan nama program, trainer, atau bulan).
   - Tabel rekap seluruh program dari semua bulan.
   - Tombol **Unduh CSV** (dengan UTF-8 BOM agar rapi dibuka di Microsoft Excel / Google Sheets). *(Opsional: tombol Unduh `.xlsx` langsung).*
3. **Tab Kontak & Info Umum**
   - Edit Link Pendaftaran (`https://...`).
   - Edit Link Utama Website (opsional, untuk override target QR Code & Salin Tautan).
   - Edit Catatan Umum, Kontak HR, dan Email HR.
   - Tombol **Simpan Pengaturan**.

---

## 4. Tech Stack & Arsitektur Aplikasi

- **Framework:** Next.js 15+ (App Router, TypeScript)
- **Styling:** Tailwind CSS (mendukung dark mode & responsive grid)
- **Database & Storage:** Supabase (PostgreSQL + Supabase Storage untuk flyer)
  - *Alternatif:* Neon (Serverless PostgreSQL) + Vercel Blob / Cloudinary
- **QR Code:** `qrcode` / `qrcode.react` (client-side rendering, ringan, tanpa CDN eksternal)
- **Hosting & Deployment:** Vercel (Hobby / Free Tier)

### Struktur Folder Rencana
```text
src/
├── app/
│   ├── page.tsx                     # Halaman publik jadwal training (SSR/ISR)
│   ├── admin/
│   │   └── page.tsx                 # Halaman panel admin HR
│   └── api/
│       ├── schedule/route.ts        # GET semua bulan + settings (publik)
│       ├── admin/
│       │   ├── login/route.ts       # POST verifikasi PIN & set session cookie
│       │   ├── logout/route.ts      # POST hapus session cookie
│       │   ├── months/route.ts      # POST buat/update bulan + program
│       │   ├── months/[id]/route.ts # DELETE hapus bulan + cleanup flyer
│       │   ├── upload/route.ts      # POST upload gambar flyer ke Storage
│       │   └── settings/route.ts    # PUT update pengaturan umum
│       └── health/route.ts          # GET ping ringan (opsional untuk Vercel Cron)
├── components/
│   ├── public/                      # MonthTabs, FlyerCard, ProgramCard, QrShareSection
│   └── admin/                       # PinGate, MonthEditor, BankDataTable, SettingsForm
└── lib/
    ├── supabase.ts                  # Server-only Supabase client (service_role)
    ├── auth.ts                      # Verifikasi PIN & HMAC session cookie
    └── validators.ts                # Validasi input (Zod)
```

---

## 5. Kontrak API (Ringkas)

| Endpoint | Method | Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `/api/schedule` | `GET` | Publik | Mengembalikan `{ months, settings }` terbaru. |
| `/api/admin/login` | `POST` | Publik | Body `{ pin }`. Jika valid, set cookie `admin_session` (`HttpOnly`, `Secure`, `SameSite=Lax`). |
| `/api/admin/logout` | `POST` | Admin | Menghapus cookie `admin_session`. |
| `/api/admin/months` | `POST` | Admin | Upsert 1 bulan beserta daftar `programs`-nya dalam satu transaksi. |
| `/api/admin/months/[id]` | `DELETE` | Admin | Menghapus bulan, seluruh program di dalamnya (cascade), dan file flyer terkait di storage. |
| `/api/admin/upload` | `POST` | Admin | Multipart form-data upload gambar flyer → mengembalikan `{ url, storagePath }`. |
| `/api/admin/settings` | `PUT` | Admin | Memperbarui `site_settings` (register URL, note, contacts, emails, site URL). |

---

## 6. Keamanan & Environment Variables

Semua kredensial sensitif hanya hidup di sisi server (Vercel Environment Variables) dan tidak pernah diekspos ke browser:

```env
# Database & Storage (Supabase)
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJhbGci...

# Admin Auth
ADMIN_PIN=123456                  # Ganti dengan PIN 6+ digit yang kuat
SESSION_SECRET=random-32-byte-hex # Kunci penandatanganan HMAC cookie admin
```

**Catatan Keamanan:**
- PIN diverifikasi di server menggunakan *constant-time comparison* (`crypto.timingSafeEqual`).
- Rate limiting sederhana pada `/api/admin/login` untuk mencegah brute-force PIN.
- Validasi tipe MIME dan ukuran file (maks. 5 MB) saat upload flyer di sisi server.
- Validasi URL (`https://`) untuk link pendaftaran dan URL flyer agar mencegah XSS (`javascript:` URL).

---

## 7. Keputusan & Catatan Review

- **Branding:** Menggunakan logo resmi Phintraco Group (`logo/phintraco-logo.png`).
- **Detail Program:** Field `delivery_mode` (**Offline / Online / Hybrid**) dan `location` (**Lokasi**) **ditambahkan dulu sebagai field opsional** (mudah disembunyikan/di-backtrack nanti saat review dengan kakak).
- **Fleksibilitas Jadwal:** Setiap tanggal dalam satu program dapat memiliki jam berbeda dan bebas diubah kapan saja oleh Admin.
- **Form Pendaftaran:** Tetap diarahkan ke link eksternal (`bit.ly` / Google Form).
- **PIN Admin:** Menggunakan 1 PIN bersama (disimpan di env server) dengan session cookie yang aman; dapat di-upgrade ke akun per orang nanti bila diperlukan.
