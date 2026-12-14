export const THEME_STORAGE_KEY = "jombubox-theme";
export const THEME_CHANGE_EVENT = "jombubox:theme-change";
export const THEME_MEDIA_QUERY = "(prefers-color-scheme: dark)";
export const themeColors = { light: "#112a58", dark: "#0e1728" } as const;

export type Theme = "light" | "dark";
export type ThemePreference = Theme | "system";

export function isTheme(value: string | null | undefined): value is Theme {
  return value === "light" || value === "dark";
}

export function resolveTheme(
  preference: string | null | undefined,
  prefersDark: boolean,
): Theme {
  return isTheme(preference) ? preference : prefersDark ? "dark" : "light";
}

export const themeInitializationScript = `
(() => {
  const root = document.documentElement;
  let preference = "system";

  try {
    const stored = window.localStorage.getItem("${THEME_STORAGE_KEY}");
    if (stored === "light" || stored === "dark") preference = stored;
  } catch {}

  const theme = preference === "system"
    ? (window.matchMedia("${THEME_MEDIA_QUERY}").matches ? "dark" : "light")
    : preference;

  root.dataset.theme = theme;
  root.dataset.themePreference = preference;
  document.getElementById("app-theme-color")?.setAttribute("content", ${JSON.stringify(themeColors)}[theme]);
})();
`;
