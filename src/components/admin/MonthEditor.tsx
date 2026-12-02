"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarPlus,
  ExternalLink,
  ImagePlus,
  Loader2,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
  AlertTriangle,
} from "lucide-react";
import SessionScheduleEditor, {
  parseTimesList,
  type SessionDraftItem,
} from "./SessionScheduleEditor";
import { isValidHttpsUrl, isValidOptionalHttpsUrl } from "@/lib/url";
import { useModalDialog } from "@/lib/useModalDialog";
import {
  MN,
  PROGRAM_CATEGORY_LABELS,
  formatMonthKey,
  type DeliveryMode,
  type ProgramCategory,
  type SchedulePayload,
  type TrainingMonth,
  type UpsertMonthInput,
  type UpsertProgramInput,
  type UpsertSessionInput,
} from "@/types/schedule";

interface MonthEditorProps {
  months: TrainingMonth[];
  onScheduleUpdated: (payload: SchedulePayload) => void;
  onNotify: (type: "success" | "error" | "info", message: string) => void;
  onUnauthorized: () => void;
}

interface ProgramDraft {
  uid: string;
  id?: string;
  name: string;
  trainer: string;
  category: ProgramCategory;
  delivery_mode: DeliveryMode;
  location: string;
  sessions: SessionDraftItem[];
}

interface MonthDraft {
  id: string | null;
  isNew: boolean;
  month_key: string;
  label: string;
  short_label: string;
  title: string;
  flyer_url: string;
  flyer_storage_path: string;
  programs: ProgramDraft[];
}

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_FLYER_BYTES = 5 * 1024 * 1024; // 5MB

let uidCounter = 1;
function nextUid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}-${uidCounter}-${Date.now()}`;
}

function monthToDraft(m: TrainingMonth): MonthDraft {
  return {
    id: m.id,
    isNew: false,
    month_key: m.month_key,
    label: m.label,
    short_label: m.short_label,
    title: m.title,
    flyer_url: m.flyer_url || "",
    flyer_storage_path: m.flyer_storage_path || "",
    programs: (m.programs || []).map((p) => ({
      uid: nextUid("prog"),
      id: p.id,
      name: p.name,
      trainer: p.trainer || "",
      category: p.category || "",
      delivery_mode: p.delivery_mode || "",
      location: p.location || "",
      sessions: [...(p.sessions || [])]
        .sort((a, b) => a.day - b.day)
        .map((s) => ({
          uid: nextUid("sess"),
          day: String(s.day),
          timesText: (s.times || []).join(", "),
        })),
    })),
  };
}

function createEmptyProgram(): ProgramDraft {
  return {
    uid: nextUid("prog"),
    name: "",
    trainer: "",
    category: "",
    delivery_mode: "",
    location: "",
    sessions: [],
  };
}

export default function MonthEditor({
  months,
  onScheduleUpdated,
  onNotify,
  onUnauthorized,
}: MonthEditorProps) {
  const sortedMonths = useMemo(
    () => [...months].sort((a, b) => b.month_key.localeCompare(a.month_key)),
    [months]
  );

  const [draft, setDraft] = useState<MonthDraft | null>(() =>
    sortedMonths[0] ? monthToDraft(sortedMonths[0]) : null
  );
  const currentYear = new Date().getFullYear();
  const yearOptions = useMemo(
    () => Array.from({ length: 6 }, (_, i) => String(currentYear - 1 + i)),
    [currentYear]
  );
  const [newMonthNum, setNewMonthNum] = useState("");
  const [newYearNum, setNewYearNum] = useState(() => String(currentYear));
  const [uploadingFlyer, setUploadingFlyer] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const deleteDialogRef = useRef<HTMLDialogElement | null>(null);

  useModalDialog(deleteDialogRef, showDeleteConfirm);

  // If no draft is selected yet and months become available, auto-select newest.
  useEffect(() => {
    if (!draft && sortedMonths.length > 0) {
      setDraft(monthToDraft(sortedMonths[0]));
    }
  }, [draft, sortedMonths]);

  function selectSavedMonth(m: TrainingMonth) {
    setDraft(monthToDraft(m));
    setShowDeleteConfirm(false);
  }

  function handleAddMonth() {
    if (!newMonthNum || !newYearNum) {
      onNotify("info", "Pilih bulan dan tahun terlebih dahulu.");
      return;
    }

    const combinedKey = `${newYearNum}-${newMonthNum}`;
    let formatted;
    try {
      formatted = formatMonthKey(combinedKey);
    } catch {
      onNotify("error", "Format bulan tidak valid. Pilih bulan dan tahun dari daftar.");
      return;
    }

    const existing = sortedMonths.find(
      (m) => m.month_key === formatted.month_key
    );
    if (existing) {
      setDraft(monthToDraft(existing));
      setNewMonthNum("");
      onNotify(
        "info",
        `Bulan ${existing.label} sudah ada. Membuka data bulan tersebut.`
      );
      return;
    }

    setDraft({
      id: null,
      isNew: true,
      month_key: formatted.month_key,
      label: formatted.label,
      short_label: formatted.short_label,
      title: "Employee Assistance Program",
      flyer_url: "",
      flyer_storage_path: "",
      programs: [createEmptyProgram()],
    });
    setNewMonthNum("");
    onNotify(
      "info",
      `Draft bulan ${formatted.label} dibuat. Isi program lalu klik Simpan Perubahan.`
    );
  }

  async function handleFlyerUpload(file: File | undefined) {
    if (!file || !draft) return;

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      onNotify(
        "error",
        "Format file tidak didukung. Gunakan gambar JPG, PNG, atau WebP."
      );
      return;
    }

    if (file.size > MAX_FLYER_BYTES) {
      onNotify("error", "Ukuran file terlalu besar. Maksimal 5 MB.");
      return;
    }

    setUploadingFlyer(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("monthKey", draft.month_key);

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });

      if (res.status === 401) {
        onUnauthorized();
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        storagePath?: string;
        error?: string;
      };

      if (!res.ok || !data.url) {
        onNotify(
          "error",
          data.error || "Gagal mengunggah flyer. Silakan coba lagi."
        );
        return;
      }

      setDraft((prev) =>
        prev
          ? {
              ...prev,
              flyer_url: data.url!,
              flyer_storage_path: data.storagePath || "",
            }
          : prev
      );
      onNotify(
        "success",
        "Flyer berhasil diunggah. Jangan lupa klik Simpan Perubahan."
      );
    } catch {
      onNotify(
        "error",
        "Tidak dapat terhubung ke server saat mengunggah flyer."
      );
    } finally {
      setUploadingFlyer(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  function updateProgram(
    progUid: string,
    updater: (prog: ProgramDraft) => ProgramDraft
  ) {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        programs: prev.programs.map((p) =>
          p.uid === progUid ? updater(p) : p
        ),
      };
    });
  }

  function removeProgram(progUid: string) {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        programs: prev.programs.filter((p) => p.uid !== progUid),
      };
    });
  }

  function addProgram() {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        programs: [...prev.programs, createEmptyProgram()],
      };
    });
  }

  async function handleSaveMonth() {
    if (!draft) return;

    const title = draft.title.trim();
    if (!title) {
      onNotify("error", "Judul program bulan ini wajib diisi.");
      return;
    }

    const flyerUrl = draft.flyer_url.trim();
    if (!isValidOptionalHttpsUrl(flyerUrl)) {
      onNotify(
        "error",
        "Tautan flyer harus diawali dengan https:// atau dikosongkan."
      );
      return;
    }

    const preparedPrograms: UpsertProgramInput[] = [];

    for (let i = 0; i < draft.programs.length; i++) {
      const p = draft.programs[i];
      const name = p.name.trim();
      const trainer = p.trainer.trim();
      const location = p.location.trim();

      // Skip completely blank program cards
      const hasAnySessionContent = p.sessions.some(
        (s) => s.day.trim() !== "" || s.timesText.trim() !== ""
      );
      if (!name && !trainer && !location && !hasAnySessionContent) {
        continue;
      }

      if (!name) {
        onNotify("error", `Nama program pada Program #${i + 1} belum diisi.`);
        return;
      }

      // Parse & deduplicate sessions by day
      const sessionMap = new Map<number, string[]>();
      for (const s of p.sessions) {
        if (s.day.trim() === "" && s.timesText.trim() === "") continue;
        const dayNum = Number(s.day.trim());
        if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 31) {
          onNotify(
            "error",
            `Tanggal pada "${name}" harus berupa angka 1 sampai 31.`
          );
          return;
        }
        const times = parseTimesList(s.timesText);
        if (times.length === 0) {
          onNotify(
            "error",
            `Jam untuk tanggal ${dayNum} ${draft.short_label} pada "${name}" belum diisi.`
          );
          return;
        }
        const existingTimes = sessionMap.get(dayNum) || [];
        sessionMap.set(
          dayNum,
          Array.from(new Set([...existingTimes, ...times]))
        );
      }

      const sessions: UpsertSessionInput[] = Array.from(sessionMap.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([day, times]) => ({ day, times }));

      preparedPrograms.push({
        ...(p.id ? { id: p.id } : {}),
        name,
        trainer,
        category: p.category,
        delivery_mode: p.delivery_mode,
        location,
        sessions,
      });
    }

    const payload: UpsertMonthInput = {
      month_key: draft.month_key,
      title,
      flyer_url: flyerUrl,
      flyer_storage_path: flyerUrl ? draft.flyer_storage_path : "",
      programs: preparedPrograms,
    };

    setSaving(true);
    try {
      const res = await fetch("/api/admin/months", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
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
          data.error || "Gagal menyimpan jadwal bulan ini. Silakan coba lagi."
        );
        return;
      }

      onScheduleUpdated(data);
      const savedMonth = (data.months || []).find(
        (m) => m.month_key === draft.month_key
      );
      if (savedMonth) {
        setDraft(monthToDraft(savedMonth));
      }
      onNotify("success", `Jadwal bulan ${draft.label} berhasil disimpan.`);
    } catch {
      onNotify(
        "error",
        "Tidak dapat terhubung ke server. Periksa koneksi internet Anda."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!draft) return;

    if (draft.isNew || !draft.id) {
      setShowDeleteConfirm(false);
      const fallback = sortedMonths[0] ? monthToDraft(sortedMonths[0]) : null;
      setDraft(fallback);
      onNotify("info", `Draft bulan ${draft.label} dibatalkan.`);
      return;
    }

    setDeleting(true);
    try {
      const res = await fetch(
        `/api/admin/months/${encodeURIComponent(draft.id)}`,
        {
          method: "DELETE",
        }
      );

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
          data.error || "Gagal menghapus bulan. Silakan coba lagi."
        );
        return;
      }

      const deletedLabel = draft.label;
      setShowDeleteConfirm(false);
      onScheduleUpdated(data);
      const nextList = [...(data.months || [])].sort((a, b) =>
        b.month_key.localeCompare(a.month_key)
      );
      setDraft(nextList[0] ? monthToDraft(nextList[0]) : null);
      onNotify("success", `Jadwal bulan ${deletedLabel} berhasil dihapus.`);
    } catch {
      onNotify(
        "error",
        "Tidak dapat terhubung ke server saat menghapus bulan."
      );
    } finally {
      setDeleting(false);
    }
  }

  const hasValidPreview = Boolean(draft && isValidHttpsUrl(draft.flyer_url));

  return (
    <div className="space-y-5">
      {/* Month selector & Add new month */}
      <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
          <div className="flex-1">
            <h2 className="text-base font-extrabold text-ink mb-2.5">
              Bulan Tersimpan
            </h2>
            {sortedMonths.length === 0 ? (
              <p className="text-sm text-muted">
                Belum ada bulan tersimpan. Tambahkan bulan baru di samping.
              </p>
            ) : (
              <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-label="Pilih bulan tersimpan"
              >
                {sortedMonths.map((m) => {
                  const isActive =
                    draft !== null && draft.month_key === m.month_key;
                  return (
                    <button
                      key={m.id || m.month_key}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => selectSavedMonth(m)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                        isActive
                          ? "bg-blue border-blue text-white"
                          : "bg-surface-elevated border-line text-ink hover:border-blue/60"
                      }`}
                    >
                      <span>{m.label}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-xs font-bold ${
                          isActive
                            ? "bg-white/20 text-white"
                            : "bg-chip text-chip-ink"
                        }`}
                      >
                        {m.programs?.length || 0}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="w-full lg:w-auto lg:min-w-[340px] pt-4 lg:pt-0 border-t lg:border-t-0 lg:border-l border-line lg:pl-5">
            <label
              htmlFor="new-month-select"
              className="block text-sm font-bold text-ink mb-1.5"
            >
              Tambah Bulan Baru
            </label>
            <div className="flex flex-wrap sm:flex-nowrap gap-2">
              <select
                id="new-month-select"
                aria-label="Pilih bulan"
                value={newMonthNum}
                onChange={(e) => setNewMonthNum(e.target.value)}
                className="flex-1 min-w-[140px] rounded-xl border border-line bg-bg px-3 py-2 text-sm text-ink cursor-pointer"
              >
                <option value="">Pilih bulan...</option>
                {MN.map((monthName, idx) => {
                  const val = String(idx + 1).padStart(2, "0");
                  return (
                    <option key={val} value={val}>
                      {monthName}
                    </option>
                  );
                })}
              </select>

              <select
                id="new-year-select"
                aria-label="Pilih tahun"
                value={newYearNum}
                onChange={(e) => setNewYearNum(e.target.value)}
                className="w-24 rounded-xl border border-line bg-bg px-3 py-2 text-sm text-ink tabular-nums cursor-pointer"
              >
                {yearOptions.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleAddMonth}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-blue bg-blue/10 hover:bg-blue hover:text-white text-blue font-bold px-3.5 py-2 text-sm transition-colors cursor-pointer shrink-0"
              >
                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                <span>Tambah</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Month Edit Form */}
      {!draft ? (
        <section className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
          <p className="text-base font-bold text-ink">
            Pilih bulan di atas atau tambahkan bulan baru
          </p>
          <p className="mt-1 text-sm text-muted">
            Anda dapat mengatur judul, mengunggah flyer, dan menyusun daftar
            program training beserta jadwalnya.
          </p>
        </section>
      ) : (
        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 shadow-xs space-y-6">
          {/* Edit header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-line">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl font-extrabold text-ink">
                Edit {draft.label}
              </h2>
              {draft.isNew && (
                <span className="inline-flex items-center rounded-full bg-pink/15 text-pink px-2.5 py-0.5 text-xs font-bold">
                  Draft Baru · Belum Tersimpan
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-danger/40 text-danger hover:bg-danger/10 font-semibold px-3.5 py-2 text-xs sm:text-sm transition-colors cursor-pointer"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>{draft.isNew ? "Batalkan Draft" : "Hapus Bulan"}</span>
              </button>
            </div>
          </div>

          {/* Title & Flyer */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Title + Flyer URL */}
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="month-title"
                  className="block text-sm font-bold text-ink mb-1.5"
                >
                  Judul Program Bulan Ini
                </label>
                <input
                  id="month-title"
                  type="text"
                  value={draft.title}
                  onChange={(e) =>
                    setDraft((prev) =>
                      prev ? { ...prev, title: e.target.value } : prev
                    )
                  }
                  placeholder="Contoh: Employee Assistance Program"
                  className="w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-ink mb-1.5">
                  Upload Gambar Flyer (Maks. 5 MB · JPG, PNG, WebP)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => handleFlyerUpload(e.target.files?.[0])}
                  className="sr-only"
                  id="flyer-file-input"
                />
                <div className="flex flex-wrap items-center gap-2.5">
                  <label
                    htmlFor="flyer-file-input"
                    className={`inline-flex items-center gap-2 rounded-xl border border-blue bg-blue/10 hover:bg-blue hover:text-white text-blue font-bold px-4 py-2.5 text-sm transition-colors cursor-pointer ${
                      uploadingFlyer ? "opacity-60 pointer-events-none" : ""
                    }`}
                  >
                    {uploadingFlyer ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Mengunggah Flyer...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4" aria-hidden="true" />
                        <span>Pilih Gambar Flyer</span>
                      </>
                    )}
                  </label>

                  {draft.flyer_url && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) =>
                          prev
                            ? { ...prev, flyer_url: "", flyer_storage_path: "" }
                            : prev
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-danger/40 text-danger hover:bg-danger/10 font-semibold px-3 py-2.5 text-sm transition-colors cursor-pointer"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                      <span>Hapus Flyer</span>
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="flyer-url-input"
                  className="block text-xs font-semibold text-muted mb-1"
                >
                  Atau tempel tautan gambar flyer eksternal (https://...)
                </label>
                <input
                  id="flyer-url-input"
                  type="url"
                  value={draft.flyer_url}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            flyer_url: val,
                            // Clear storage path if admin manually edits URL
                            flyer_storage_path:
                              val === prev.flyer_url
                                ? prev.flyer_storage_path
                                : "",
                          }
                        : prev
                    );
                  }}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-line bg-bg px-3.5 py-2 text-sm text-ink placeholder:text-muted/70"
                />
              </div>
            </div>

            {/* Live Flyer Preview */}
            <div>
              <p className="text-sm font-bold text-ink mb-1.5">
                Preview Flyer
              </p>
              {hasValidPreview ? (
                <div className="rounded-xl border border-line bg-surface-elevated p-3 flex flex-col items-center gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={draft.flyer_url}
                    alt={`Preview flyer ${draft.label}`}
                    className="max-h-60 w-auto rounded-lg border border-line object-contain"
                  />
                  <a
                    href={draft.flyer_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue hover:underline"
                  >
                    <span>Buka gambar ukuran penuh</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-line bg-surface-elevated px-4 py-10 flex flex-col items-center justify-center text-center text-muted">
                  <ImagePlus
                    className="h-8 w-8 mb-2 opacity-60"
                    aria-hidden="true"
                  />
                  <p className="text-sm font-semibold text-ink/80">
                    Belum ada flyer
                  </p>
                  <p className="text-xs mt-0.5 max-w-xs">
                    Opsional. Jika tidak ada flyer, daftar program akan tetap
                    tampil rapi di halaman karyawan.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Programs Section */}
          <div className="pt-4 border-t border-line space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold text-ink">
                  Daftar Program Training ({draft.programs.length})
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  Setiap tanggal bisa punya jam sendiri dan bebas diubah kapan
                  saja. Mode &amp; Lokasi bersifat opsional.
                </p>
              </div>
              <button
                type="button"
                onClick={addProgram}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface-elevated hover:border-blue text-ink font-bold px-3.5 py-2 text-sm transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4 text-blue" aria-hidden="true" />
                <span>Tambah Program</span>
              </button>
            </div>

            {draft.programs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line bg-surface-elevated p-6 text-center">
                <p className="text-sm font-semibold text-ink">
                  Belum ada program di bulan {draft.label}.
                </p>
                <button
                  type="button"
                  onClick={addProgram}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-blue hover:bg-blue-hover text-white font-bold px-4 py-2 text-sm transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Tambah Program Pertama</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {draft.programs.map((prog, index) => (
                  <div
                    key={prog.uid}
                    className="rounded-2xl border border-line bg-surface-elevated/60 p-4 sm:p-5 space-y-4"
                  >
                    {/* Program header */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-lg bg-chip px-2.5 py-1 text-xs font-extrabold text-chip-ink">
                        Program #{index + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeProgram(prog.uid)}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-danger hover:bg-danger/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Hapus Program</span>
                      </button>
                    </div>

                    {/* Basic fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                      <div className="sm:col-span-2 lg:col-span-1">
                        <label
                          htmlFor={`prog-name-${prog.uid}`}
                          className="block text-xs font-bold text-ink mb-1"
                        >
                          Nama Program <span className="text-danger">*</span>
                        </label>
                        <input
                          id={`prog-name-${prog.uid}`}
                          type="text"
                          value={prog.name}
                          onChange={(e) =>
                            updateProgram(prog.uid, (p) => ({
                              ...p,
                              name: e.target.value,
                            }))
                          }
                          placeholder="Contoh: Presentation Skill"
                          className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted/70"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`prog-trainer-${prog.uid}`}
                          className="block text-xs font-bold text-ink mb-1"
                        >
                          Trainer
                        </label>
                        <input
                          id={`prog-trainer-${prog.uid}`}
                          type="text"
                          value={prog.trainer}
                          onChange={(e) =>
                            updateProgram(prog.uid, (p) => ({
                              ...p,
                              trainer: e.target.value,
                            }))
                          }
                          placeholder="Contoh: Bella Adventina"
                          className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted/70"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`prog-cat-${prog.uid}`}
                          className="block text-xs font-bold text-ink mb-1"
                        >
                          Kategori (Warna Excel)
                        </label>
                        <select
                          id={`prog-cat-${prog.uid}`}
                          value={prog.category}
                          onChange={(e) =>
                            updateProgram(prog.uid, (p) => ({
                              ...p,
                              category: e.target.value as ProgramCategory,
                            }))
                          }
                          className="w-full cursor-pointer rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
                        >
                          <option value="">Umum (Putih)</option>
                          <option value="mandatory_online">
                            Biru · {PROGRAM_CATEGORY_LABELS.mandatory_online}
                          </option>
                          <option value="assessment">
                            Pink · {PROGRAM_CATEGORY_LABELS.assessment}
                          </option>
                          <option value="improvement">
                            Hijau · {PROGRAM_CATEGORY_LABELS.improvement}
                          </option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor={`prog-mode-${prog.uid}`}
                          className="block text-xs font-bold text-ink mb-1"
                        >
                          Mode (Opsional)
                        </label>
                        <select
                          id={`prog-mode-${prog.uid}`}
                          value={prog.delivery_mode}
                          onChange={(e) =>
                            updateProgram(prog.uid, (p) => ({
                              ...p,
                              delivery_mode: e.target.value as DeliveryMode,
                            }))
                          }
                          className="w-full cursor-pointer rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink"
                        >
                          <option value="">Tidak ditampilkan</option>
                          <option value="offline">Offline</option>
                          <option value="online">Online</option>
                          <option value="hybrid">Hybrid</option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor={`prog-loc-${prog.uid}`}
                          className="block text-xs font-bold text-ink mb-1"
                        >
                          Lokasi (Opsional)
                        </label>
                        <input
                          id={`prog-loc-${prog.uid}`}
                          type="text"
                          value={prog.location}
                          onChange={(e) =>
                            updateProgram(prog.uid, (p) => ({
                              ...p,
                              location: e.target.value,
                            }))
                          }
                          placeholder="Zoom Meeting / TBA"
                          className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted/70"
                        />
                      </div>
                    </div>

                    {/* Flexible Per-Date Sessions Editor (Anti-Typo Dropdowns) */}
                    <SessionScheduleEditor
                      monthKey={draft.month_key}
                      shortLabel={draft.short_label}
                      sessions={prog.sessions}
                      onChange={(nextSessions) =>
                        updateProgram(prog.uid, (p) => ({
                          ...p,
                          sessions: nextSessions,
                        }))
                      }
                      onNotify={onNotify}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Bottom Save Bar */}
          <div className="pt-4 border-t border-line flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={addProgram}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface-elevated hover:border-blue text-ink font-bold px-4 py-2.5 text-sm transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4 text-blue" aria-hidden="true" />
              <span>Tambah Program</span>
            </button>

            <button
              type="button"
              onClick={handleSaveMonth}
              disabled={saving || uploadingFlyer}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-pink hover:bg-pink-hover text-white font-extrabold px-6 py-2.5 text-sm transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed shadow-xs"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Menyimpan Perubahan...</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>Simpan Perubahan</span>
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* Delete Month Confirmation Dialog (Native Top-Layer + Light Dismiss) */}
      <dialog
        ref={deleteDialogRef}
        {...({ closedby: "any" } as Record<string, string>)}
        onClose={() => setShowDeleteConfirm(false)}
        aria-labelledby="delete-month-title"
        className="app-dialog m-auto w-[min(92vw,28rem)] overflow-visible bg-transparent p-0"
      >
        {draft && (
          <div className="space-y-4 rounded-2xl border border-line bg-surface p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="shrink-0 rounded-xl bg-danger/10 p-2.5 text-danger">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3
                  id="delete-month-title"
                  className="text-base font-extrabold text-ink"
                >
                  {draft.isNew
                    ? `Batalkan draft ${draft.label}?`
                    : `Hapus jadwal ${draft.label}?`}
                </h3>
                <p className="mt-1 text-sm text-muted">
                  {draft.isNew
                    ? "Draft yang belum disimpan akan dibuang."
                    : "Seluruh program, jadwal sesi, dan file flyer bulan ini akan dihapus permanen."}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setShowDeleteConfirm(false)}
                className="cursor-pointer rounded-xl border border-line bg-surface-elevated px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-bg disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-danger px-4 py-2 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {deleting ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Menghapus...</span>
                  </>
                ) : (
                  <span>Ya, Hapus</span>
                )}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
