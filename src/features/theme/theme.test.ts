import { describe, expect, it } from "vitest";
import { runInNewContext } from "node:vm";

import {
  isTheme,
  resolveTheme,
  themeInitializationScript,
} from "@/features/theme/theme";

function runInitializationScript({
  storedTheme,
  prefersDark,
  storageAvailable = true,
}: {
  storedTheme: string | null;
  prefersDark: boolean;
  storageAvailable?: boolean;
}) {
  const root = { dataset: {} as Record<string, string> };
  let themeColor = "";

  runInNewContext(themeInitializationScript, {
    document: { documentElement: root, getElementById: () => ({
      setAttribute: (_name: string, value: string) => { themeColor = value; },
    }) },
    window: {
      localStorage: {
        getItem: () => {
          if (!storageAvailable) throw new Error("Storage unavailable");
          return storedTheme;
        },
      },
      matchMedia: () => ({ matches: prefersDark }),
    },
  });

  return { ...root.dataset, themeColor };
}

describe("theme preferences", () => {
  it("honors an explicit stored preference", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("uses the system preference when no valid selection is stored", () => {
    expect(resolveTheme(null, true)).toBe("dark");
    expect(resolveTheme(undefined, false)).toBe("light");
    expect(resolveTheme("unknown", true)).toBe("dark");
  });

  it("distinguishes explicit themes from the system preference", () => {
    expect(isTheme("light")).toBe(true);
    expect(isTheme("dark")).toBe(true);
    expect(isTheme("system")).toBe(false);
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("system", true)).toBe("dark");
  });

  it("initializes the document before hydration from storage or the system", () => {
    expect(runInitializationScript({ storedTheme: "light", prefersDark: true })).toEqual({ theme: "light", themePreference: "light", themeColor: "#112a58" });
    expect(runInitializationScript({ storedTheme: "dark", prefersDark: false })).toEqual({ theme: "dark", themePreference: "dark", themeColor: "#0e1728" });
    expect(runInitializationScript({ storedTheme: null, prefersDark: true })).toMatchObject({ theme: "dark", themePreference: "system" });
    expect(runInitializationScript({ storedTheme: "system", prefersDark: false })).toMatchObject({ theme: "light", themePreference: "system" });
    expect(
      runInitializationScript({
        storedTheme: null,
        prefersDark: false,
        storageAvailable: false,
      }),
    ).toMatchObject({ theme: "light", themePreference: "system" });
  });
});
