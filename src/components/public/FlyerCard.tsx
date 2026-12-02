"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink, X, ZoomIn } from "lucide-react";
import { isValidHttpsUrl } from "@/lib/url";
import { useModalDialog } from "@/lib/useModalDialog";

interface FlyerCardProps {
  flyerUrl: string;
  title: string;
  monthLabel: string;
}

export function FlyerCard({ flyerUrl, title, monthLabel }: FlyerCardProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [imgError, setImgError] = useState(false);

  const safeUrl = isValidHttpsUrl(flyerUrl) ? flyerUrl.trim() : "";

  useEffect(() => {
    setImgError(false);
  }, [safeUrl]);

  useModalDialog(dialogRef, isOpen);

  if (!safeUrl || imgError) {
    return null;
  }

  const altText = `Flyer ${title} ${monthLabel}`.trim();

  return (
    <>
      <div className="md:sticky md:top-20">
        <div className="overflow-hidden rounded-2xl border border-line bg-surface p-2 shadow-[var(--shadow-card)]">
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            aria-label={`Lihat ukuran penuh: ${altText}`}
            className="group relative block w-full cursor-zoom-in overflow-hidden rounded-xl bg-surface-elevated"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={safeUrl}
              alt={altText}
              onError={() => setImgError(true)}
              className="block h-auto w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
            <span className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-navy-deep/85 px-3 py-1.5 text-xs font-semibold text-white shadow-sm backdrop-blur-xs transition-transform duration-200 group-hover:scale-105">
              <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
              Perbesar
            </span>
          </button>
        </div>
      </div>

      <dialog
        ref={dialogRef}
        {...({ closedby: "any" } as Record<string, string>)}
        onClose={() => setIsOpen(false)}
        aria-label={altText}
        className="app-dialog m-auto max-h-[92dvh] max-w-[min(94vw,960px)] overflow-visible bg-transparent p-0"
      >
        <div className="relative flex flex-col items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 shadow-2xl sm:p-4">
          <div className="flex w-full items-center justify-between gap-3 px-1">
            <p className="truncate text-sm font-bold text-ink">{altText}</p>
            <div className="flex shrink-0 items-center gap-2">
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-elevated px-2.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-line-strong"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                Tab baru
              </a>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Tutup tampilan flyer"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface-elevated text-ink transition-colors hover:border-line-strong"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="max-h-[80dvh] overflow-auto rounded-xl bg-surface-elevated">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={safeUrl}
              alt={altText}
              className="block max-h-[78dvh] w-auto max-w-full rounded-xl object-contain"
            />
          </div>
        </div>
      </dialog>
    </>
  );
}
