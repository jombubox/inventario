"use client";

import { useEffect, useState } from "react";

import { Icon } from "@/components/ui/icon";
import {
  isTheme,
  resolveTheme,
  THEME_CHANGE_EVENT,
  THEME_MEDIA_QUERY,
  THEME_STORAGE_KEY,
  themeColors,
  type ThemePreference,
} from "@/features/theme/theme";

export function ThemeToggle() {
  const [preference, setPreference] = useState<ThemePreference>("system");

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia(THEME_MEDIA_QUERY);

    function sync() {
      const stored = root.dataset.themePreference;
      const next = isTheme(stored) ? stored : "system";
      const theme = resolveTheme(next, media.matches);
      root.dataset.theme = theme;
      document.getElementById("app-theme-color")?.setAttribute("content", themeColors[theme]);
      setPreference(next);
    }

    function syncStorage(event: StorageEvent) {
      if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
      root.dataset.themePreference = isTheme(event.newValue) ? event.newValue : "system";
      sync();
    }

    sync();
    media.addEventListener("change", sync);
    window.addEventListener("storage", syncStorage);
    window.addEventListener(THEME_CHANGE_EVENT, sync);
    return () => {
      media.removeEventListener("change", sync);
      window.removeEventListener("storage", syncStorage);
      window.removeEventListener(THEME_CHANGE_EVENT, sync);
    };
  }, []);

  function changePreference(value: string) {
    const next = isTheme(value) ? value : "system";
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // The preference still works for this visit when storage is unavailable.
    }
    document.documentElement.dataset.themePreference = next;
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }

  return (
    <label className="theme-control relative inline-grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg border border-current/20 transition-colors hover:bg-current/10 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-current" title="Tema de color">
      <Icon name="sun" className="theme-icon-light" />
      <Icon name="moon" className="theme-icon-dark" />
      <Icon name="monitor" className="theme-icon-system" />
      <select
        aria-label="Tema de color"
        value={preference}
        onChange={(event) => changePreference(event.target.value)}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      >
        <option value="light">Claro</option>
        <option value="dark">Oscuro</option>
        <option value="system">Sistema</option>
      </select>
    </label>
  );
}
