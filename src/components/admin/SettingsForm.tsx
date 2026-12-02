"use client";

import { useEffect, useState, FormEvent } from "react";
import { Loader2, Save, Globe, Link2, FileText, Phone, Mail } from "lucide-react";
import { isValidOptionalHttpsUrl } from "@/lib/url";
import type { SchedulePayload, SiteSettings } from "@/types/schedule";

interface SettingsFormProps {
  settings: SiteSettings;
  onScheduleUpdated: (payload: SchedulePayload) => void;
  onNotify: (type: "success" | "error" | "info", message: string) => void;
  onUnauthorized: () => void;
}

export default function SettingsForm({
  settings,
  onScheduleUpdated,
  onNotify,
  onUnauthorized,
}: SettingsFormProps) {
  const [registerUrl, setRegisterUrl] = useState(settings.register_url);
  const [siteUrl, setSiteUrl] = useState(settings.site_url);
  const [note, setNote] = useState(settings.note);
  const [contacts, setContacts] = useState(settings.contacts);
  const [emails, setEmails] = useState(settings.emails);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setRegisterUrl(settings.register_url);
    setSiteUrl(settings.site_url);
    setNote(settings.note);
    setContacts(settings.contacts);
    setEmails(settings.emails);
  }, [settings]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!isValidOptionalHttpsUrl(registerUrl)) {
      onNotify(
        "error",
        "Link pendaftaran harus diawali dengan https:// atau dikosongkan."
      );
      return;
    }

    if (!isValidOptionalHttpsUrl(siteUrl)) {
      onNotify(
        "error",
        "Link utama website untuk QR Code harus diawali dengan https:// atau dikosongkan."
      );
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          register_url: registerUrl.trim(),
          site_url: siteUrl.trim(),
          note: note.trim(),
          contacts: contacts.trim(),
          emails: emails.trim(),
        }),
      });

      if (res.status === 401) {
        onUnauthorized();
        return;
      }

      const data = (await res.json().catch(() => ({}))) as SchedulePayload & {
        error?: string;
      };

      if (!res.ok) {
        onNotify(
          "error",
          data.error || "Gagal menyimpan pengaturan. Silakan coba lagi."
        );
        return;
      }

      onScheduleUpdated(data);
      onNotify("success", "Pengaturan kontak & info umum berhasil disimpan.");
    } catch {
      onNotify(
        "error",
        "Tidak dapat terhubung ke server. Periksa koneksi internet Anda."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
      <div className="mb-5">
        <h2 className="text-lg font-extrabold text-ink">
          Kontak &amp; Informasi Umum
        </h2>
        <p className="mt-1 text-sm text-muted">
          Pengaturan ini tampil di halaman karyawan untuk semua bulan jadwal
          training.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5 max-w-2xl">
        <div>
          <label
            htmlFor="set-register-url"
            className="flex items-center gap-1.5 text-sm font-semibold text-ink mb-1.5"
          >
            <Link2 className="h-4 w-4 text-blue" aria-hidden="true" />
            <span>Link Pendaftaran Training</span>
          </label>
          <input
            id="set-register-url"
            type="url"
            value={registerUrl}
            onChange={(e) => setRegisterUrl(e.target.value)}
            placeholder="https://bit.ly/formkonselingphintraco"
            className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70"
          />
          <p className="mt-1 text-xs text-muted">
            Harus diawali <code className="font-mono">https://</code>. Kosongkan
            jika tombol &ldquo;Daftar training&rdquo; ingin disembunyikan.
          </p>
        </div>

        <div>
          <label
            htmlFor="set-site-url"
            className="flex items-center gap-1.5 text-sm font-semibold text-ink mb-1.5"
          >
            <Globe className="h-4 w-4 text-blue" aria-hidden="true" />
            <span>Link Utama Website untuk QR Code (Opsional)</span>
          </label>
          <input
            id="set-site-url"
            type="url"
            value={siteUrl}
            onChange={(e) => setSiteUrl(e.target.value)}
            placeholder="Kosongkan untuk otomatis memakai URL website saat ini"
            className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70"
          />
          <p className="mt-1 text-xs text-muted">
            Isi dengan <code className="font-mono">https://...</code> hanya jika
            Anda ingin QR Code &amp; tombol Salin Tautan mengarah ke alamat
            khusus.
          </p>
        </div>

        <div>
          <label
            htmlFor="set-note"
            className="flex items-center gap-1.5 text-sm font-semibold text-ink mb-1.5"
          >
            <FileText className="h-4 w-4 text-blue" aria-hidden="true" />
            <span>Catatan Umum</span>
          </label>
          <textarea
            id="set-note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Training offline dapat diikuti oleh seluruh karyawan Phintraco Group."
            className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 resize-y"
          />
          <p className="mt-1 text-xs text-muted">
            Ditampilkan di bawah judul bulan pada halaman karyawan.
          </p>
        </div>

        <div>
          <label
            htmlFor="set-contacts"
            className="flex items-center gap-1.5 text-sm font-semibold text-ink mb-1.5"
          >
            <Phone className="h-4 w-4 text-blue" aria-hidden="true" />
            <span>Kontak HR (WhatsApp / Telepon)</span>
          </label>
          <input
            id="set-contacts"
            type="text"
            value={contacts}
            onChange={(e) => setContacts(e.target.value)}
            placeholder="Anet (+62 821-5018-3470) · Ayesha (+62 813-4657-5855)"
            className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70"
          />
        </div>

        <div>
          <label
            htmlFor="set-emails"
            className="flex items-center gap-1.5 text-sm font-semibold text-ink mb-1.5"
          >
            <Mail className="h-4 w-4 text-blue" aria-hidden="true" />
            <span>Email HR</span>
          </label>
          <input
            id="set-emails"
            type="text"
            value={emails}
            onChange={(e) => setEmails(e.target.value)}
            placeholder="hr.assessment@phintraco.com, hr.learning@phintraco.com"
            className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70"
          />
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-pink hover:bg-pink-hover text-white font-bold px-5 py-2.5 text-sm transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>Simpan Pengaturan</span>
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
