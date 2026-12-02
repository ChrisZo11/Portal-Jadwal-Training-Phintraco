# Arsitektur Database & Storage — Portal Jadwal Training Phintraco

Dokumen ini menjelaskan rancangan skema database relasional (PostgreSQL), penyimpanan file flyer, keamanan akses (RLS), serta strategi operasional untuk aplikasi **Jadwal Training Phintraco**.

---

## 1. Pilihan Layanan & Alasan

### Rekomendasi Utama: **Supabase (PostgreSQL + Storage)**
- **All-in-One:** Database PostgreSQL dan Object Storage (untuk gambar flyer) berada dalam 1 dashboard (Free Tier: 500 MB database, 1 GB storage — sangat cukup untuk ratusan bulan jadwal & ratusan flyer).
- **Relasional Bersih & Fleksibel:** Data program dan jadwal per tanggal disimpan ternormalisasi (`training_months` → `training_programs` → `training_sessions`) sehingga setiap tanggal dalam satu program bisa memiliki jam sendiri dan bebas diubah kapan saja oleh admin.
- **Anti Auto-Pause (Free Tier):** Supabase Free Tier akan menghentikan sementara (*pause*) project jika tidak ada aktivitas query selama 7 hari. Solusinya: pasang **Vercel Cron Job** gratis yang memanggil endpoint `/api/health` (melakukan `SELECT 1` ringan) setiap 3 hari sekali.

### Alternatif: **Neon (Serverless PostgreSQL) + Vercel Blob / Cloudinary**
- Skema SQL di bawah **100% kompatibel** dengan Neon karena sama-sama PostgreSQL standar.

---

## 2. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    training_months ||--o{ training_programs : "memiliki"
    training_programs ||--o{ training_sessions : "memiliki jadwal"

    training_months {
        uuid id PK
        varchar month_key UK "Format YYYY-MM, misal 2026-12"
        varchar label "Contoh: Desember 2026"
        varchar short_label "Contoh: Des"
        varchar title "Judul program bulan ini"
        text flyer_url "URL publik gambar flyer"
        text flyer_storage_path "Path internal bucket untuk cleanup"
        timestamptz created_at
        timestamptz updated_at
    }

    training_programs {
        uuid id PK
        uuid month_id FK "Cascade delete"
        varchar name "Nama program training"
        varchar trainer "Nama trainer"
        varchar delivery_mode "Opsional: offline | online | hybrid | ''"
        varchar location "Opsional: nama ruangan / link meeting"
        smallint first_date "Tanggal terkecil untuk sorting cepat"
        timestamptz created_at
        timestamptz updated_at
    }

    training_sessions {
        uuid id PK
        uuid program_id FK "Cascade delete"
        smallint day "Tanggal 1..31"
        text_arr times "Array jam pada tanggal tsb, misal {'10.00','14.00'}"
        timestamptz created_at
        timestamptz updated_at
    }

    site_settings {
        smallint id PK "Selalu 1 (singleton row)"
        text register_url "Link pendaftaran eksternal"
        text note "Catatan umum di bawah judul"
        text contacts "Info kontak WA/telepon HR"
        text emails "Alamat email HR"
        text site_url "Opsional override URL untuk QR Code"
        timestamptz updated_at
    }
```

---

## 3. Skema SQL Lengkap (PostgreSQL)

Skema berikut siap langsung dijalankan di **Supabase SQL Editor** (atau lewat MCP/CLI Supabase).

```sql
-- 1. Tabel Bulan Jadwal Training
CREATE TABLE IF NOT EXISTS public.training_months (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    month_key          VARCHAR(7) NOT NULL UNIQUE
                       CHECK (month_key ~ '^\d{4}-(0[1-9]|1[0-2])$'),
    label              VARCHAR(50) NOT NULL,
    short_label        VARCHAR(10) NOT NULL,
    title              VARCHAR(150) NOT NULL DEFAULT 'Employee Assistance Program',
    flyer_url          TEXT NOT NULL DEFAULT '',
    flyer_storage_path TEXT NOT NULL DEFAULT '',
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_training_months_key_desc
    ON public.training_months (month_key DESC);


-- 2. Tabel Daftar Program per Bulan
CREATE TABLE IF NOT EXISTS public.training_programs (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    month_id      UUID NOT NULL
                  REFERENCES public.training_months(id)
                  ON DELETE CASCADE,
    name          VARCHAR(200) NOT NULL,
    trainer       VARCHAR(150) NOT NULL DEFAULT '',
    delivery_mode VARCHAR(20) NOT NULL DEFAULT ''
                  CHECK (delivery_mode IN ('', 'offline', 'online', 'hybrid')),
    location      VARCHAR(150) NOT NULL DEFAULT '',
    first_date    SMALLINT NOT NULL DEFAULT 99,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_training_programs_month_sort
    ON public.training_programs (month_id, first_date ASC, name ASC);


-- 3. Tabel Sesi Tanggal & Jam per Program (Fleksibel per Tanggal)
CREATE TABLE IF NOT EXISTS public.training_sessions (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    program_id UUID NOT NULL
               REFERENCES public.training_programs(id)
               ON DELETE CASCADE,
    day        SMALLINT NOT NULL CHECK (day BETWEEN 1 AND 31),
    times      TEXT[] NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (program_id, day)
);

CREATE INDEX IF NOT EXISTS idx_training_sessions_program_day
    ON public.training_sessions (program_id, day ASC);


-- 4. Tabel Pengaturan Umum Website (Single Row / Singleton)
CREATE TABLE IF NOT EXISTS public.site_settings (
    id           SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    register_url TEXT NOT NULL DEFAULT '',
    note         TEXT NOT NULL DEFAULT '',
    contacts     TEXT NOT NULL DEFAULT '',
    emails       TEXT NOT NULL DEFAULT '',
    site_url     TEXT NOT NULL DEFAULT '',
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);


-- 5. Trigger Otomatis Update Kolom updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_training_months_updated ON public.training_months;
CREATE TRIGGER trg_training_months_updated
    BEFORE UPDATE ON public.training_months
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_training_programs_updated ON public.training_programs;
CREATE TRIGGER trg_training_programs_updated
    BEFORE UPDATE ON public.training_programs
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_training_sessions_updated ON public.training_sessions;
CREATE TRIGGER trg_training_sessions_updated
    BEFORE UPDATE ON public.training_sessions
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_site_settings_updated ON public.site_settings;
CREATE TRIGGER trg_site_settings_updated
    BEFORE UPDATE ON public.site_settings
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
```

### Catatan Desain Kolom
- **Fleksibilitas Jadwal (`training_sessions`):** Setiap tanggal (`day`) punya daftar jam (`times`) sendiri. Admin bebas mengubah jam hanya untuk tanggal tertentu tanpa memengaruhi tanggal lain. Di tampilan publik, jika semua tanggal punya jam yang sama akan ditampilkan ringkas; jika berbeda akan ditampilkan per tanggal.
- **Field Opsional (`delivery_mode` & `location`):** Default string kosong `''`. Jika tidak diisi admin, tidak ditampilkan di kartu jadwal (mudah di-backtrack/disembunyikan kapan saja).
- **`ON DELETE CASCADE`:** Menghapus bulan otomatis menghapus program dan sesi di dalamnya.

---

## 4. Arsitektur Storage Flyer (Supabase Storage)

- **Nama Bucket:** `flyers`
- **Akses Bucket:** `Public` (read-only agar gambar cepat dimuat langsung oleh browser/CDN).
- **Akses Tulis/Hapus:** Hanya dilakukan dari server Next.js menggunakan `SUPABASE_SERVICE_ROLE_KEY` setelah session Admin terverifikasi.
- **Konvensi Path File:**
  ```text
  flyers/{month_key}/{timestamp}-{sanitized_filename}.{ext}
  ```
- **Cleanup Otomatis:** Saat flyer diganti atau bulan dihapus, file lama di `flyer_storage_path` ikut dihapus dari bucket.
- **Batasan Upload:** Maksimal **5 MB**, format `image/jpeg`, `image/png`, `image/webp`.

---

## 5. Keamanan Database (Row Level Security / RLS)

```sql
ALTER TABLE public.training_months   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings     ENABLE ROW LEVEL SECURITY;

-- Hanya izinkan SELECT publik; semua INSERT/UPDATE/DELETE lewat backend Next.js (service_role)
CREATE POLICY "Public read months"
    ON public.training_months FOR SELECT USING (true);

CREATE POLICY "Public read programs"
    ON public.training_programs FOR SELECT USING (true);

CREATE POLICY "Public read sessions"
    ON public.training_sessions FOR SELECT USING (true);

CREATE POLICY "Public read settings"
    ON public.site_settings FOR SELECT USING (true);
```

---

## 6. Data Awal (Seed Data dari Draft Desember 2026)

```sql
-- Seed Settings
INSERT INTO public.site_settings (id, register_url, note, contacts, emails, site_url)
VALUES (
    1,
    'https://bit.ly/formkonselingphintraco',
    'Training offline dapat diikuti oleh seluruh karyawan Phintraco Group.',
    'Anet (+62 821-5018-3470) · Ayesha (+62 813-4657-5855)',
    'hr.assessment@phintraco.com, hr.learning@phintraco.com',
    ''
)
ON CONFLICT (id) DO NOTHING;

-- Seed Bulan Desember 2026 + 7 Program + Sesi Jadwal Awal
DO $$
DECLARE
    v_month_id UUID;
    v_prog_id  UUID;
BEGIN
    INSERT INTO public.training_months (month_key, label, short_label, title)
    VALUES ('2026-12', 'Desember 2026', 'Des', 'Employee Assistance Program')
    ON CONFLICT (month_key) DO NOTHING
    RETURNING id INTO v_month_id;

    IF v_month_id IS NULL THEN
        RETURN;
    END IF;

    -- 1. Presentation Skill
    INSERT INTO public.training_programs (month_id, name, trainer, delivery_mode, first_date)
    VALUES (v_month_id, 'Presentation Skill', 'Bella Adventina', 'offline', 11) RETURNING id INTO v_prog_id;
    INSERT INTO public.training_sessions (program_id, day, times) VALUES (v_prog_id, 11, ARRAY['14.00–16.00']);

    -- 2. Problem Solving & Decision Making
    INSERT INTO public.training_programs (month_id, name, trainer, delivery_mode, first_date)
    VALUES (v_month_id, 'Problem Solving & Decision Making', 'Antonette Cleonisse', 'offline', 16) RETURNING id INTO v_prog_id;
    INSERT INTO public.training_sessions (program_id, day, times) VALUES (v_prog_id, 16, ARRAY['14.00–16.00']);

    -- 3. Stress Management
    INSERT INTO public.training_programs (month_id, name, trainer, delivery_mode, first_date)
    VALUES (v_month_id, 'Stress Management', 'Ayesha Najmagita', 'offline', 18) RETURNING id INTO v_prog_id;
    INSERT INTO public.training_sessions (program_id, day, times) VALUES (v_prog_id, 18, ARRAY['10.00–12.00']);

    -- 4. Corporate Champion Mentality
    INSERT INTO public.training_programs (month_id, name, trainer, delivery_mode, first_date)
    VALUES (v_month_id, 'Corporate Champion Mentality', 'Ayesha Najmagita', 'offline', 1) RETURNING id INTO v_prog_id;
    INSERT INTO public.training_sessions (program_id, day, times)
    SELECT v_prog_id, d, ARRAY['10.00','14.00'] FROM unnest(ARRAY[1,7,14,21]::SMALLINT[]) AS d;

    -- 5. Customer Service Mindset
    INSERT INTO public.training_programs (month_id, name, trainer, delivery_mode, first_date)
    VALUES (v_month_id, 'Customer Service Mindset', 'Ayesha Najmagita', 'offline', 2) RETURNING id INTO v_prog_id;
    INSERT INTO public.training_sessions (program_id, day, times)
    SELECT v_prog_id, d, ARRAY['10.00','14.00'] FROM unnest(ARRAY[2,8,15,22]::SMALLINT[]) AS d;

    -- 6. Basic Communication Skill
    INSERT INTO public.training_programs (month_id, name, trainer, delivery_mode, first_date)
    VALUES (v_month_id, 'Basic Communication Skill', 'Antonette Cleonisse', 'offline', 1) RETURNING id INTO v_prog_id;
    INSERT INTO public.training_sessions (program_id, day, times)
    SELECT v_prog_id, d, ARRAY['10.00','14.00'] FROM unnest(ARRAY[1,4,7,9,14,17,21,23]::SMALLINT[]) AS d;

    -- 7. Time Management
    INSERT INTO public.training_programs (month_id, name, trainer, delivery_mode, first_date)
    VALUES (v_month_id, 'Time Management', 'Mudita Valencia', 'offline', 2) RETURNING id INTO v_prog_id;
    INSERT INTO public.training_sessions (program_id, day, times)
    SELECT v_prog_id, d, ARRAY['10.00','14.00'] FROM unnest(ARRAY[2,4,8,9,15,17,22,23]::SMALLINT[]) AS d;
END $$;
```

---

## 7. Alur Data (Data Flow Ringkas)

```mermaid
flowchart LR
    Karyawan["Karyawan (Browser/HP)"] -->|GET /| Next["Next.js App (Vercel)"]
    Admin["Admin HR (Panel /admin)"] -->|Login PIN + CRUD + Upload| Next
    Next -->|Query & Mutasi via service_role| DB[("PostgreSQL (Supabase / Neon)")]
    Next -->|Upload & Hapus Flyer| Storage[("Object Storage (Bucket flyers)")]
    Storage -->|URL Publik CDN| Karyawan
    Cron["Vercel Cron (3 hari sekali)"] -->|GET /api/health| Next
```
