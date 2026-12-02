"use client";

import { useEffect } from "react";
import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "color-scheme";

function getSystemScheme(): "light" | "dark" {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getStoredScheme(): "light" | "dark" | null {
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    return val === "light" || val === "dark" ? val : null;
  } catch {
    return null;
  }
}

function applyMetaScheme(value: "light" | "dark" | null) {
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]'
  );
  if (meta) {
    meta.content = value ?? "light dark";
  }
}

export function ThemeToggle() {
  useEffect(() => {
    function handleStorage(e: StorageEvent) {
      if (e.key !== STORAGE_KEY) return;
      const next =
        e.newValue === "light" || e.newValue === "dark" ? e.newValue : null;
      applyMetaScheme(next);
    }
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  function handleToggle() {
    const system = getSystemScheme();
    const currentRendered = getStoredScheme() ?? system;
    const target: "light" | "dark" =
      currentRendered === "dark" ? "light" : "dark";

    // Two-state toggle: if target matches system preference, remove override
    // so the site follows future OS changes again.
    if (target === system) {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
      applyMetaScheme(null);
    } else {
      try {
        window.localStorage.setItem(STORAGE_KEY, target);
      } catch {
        // Ignore storage errors
      }
      applyMetaScheme(target);
    }
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface text-ink transition-colors hover:border-line-strong hover:bg-surface-elevated"
    >
      <span className="theme-icon-sun items-center justify-center">
        <Sun className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">Beralih ke mode terang</span>
      </span>
      <span className="theme-icon-moon items-center justify-center">
        <Moon className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">Beralih ke mode gelap</span>
      </span>
    </button>
  );
}
