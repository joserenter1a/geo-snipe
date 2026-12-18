import { useEffect, useState } from "react";

export type ThemePref = "auto" | "light" | "dark";

// Keep in sync with the inline script in index.html, which applies the theme before first paint.
const KEY = "pindrop:v1:theme";
const THEME_COLOR = { light: "#d6e6f0", dark: "#0f1a24" };

export function getThemePref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "auto";
  } catch {
    return "auto";
  }
}

function systemDark() {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

export function applyTheme(pref: ThemePref) {
  const theme = pref === "auto" ? (systemDark() ? "dark" : "light") : pref;
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[theme]);
}

/** Theme preference (auto follows the device), persisted and applied to <html data-theme>. */
export function useTheme(): [ThemePref, (p: ThemePref) => void] {
  const [pref, setPref] = useState(getThemePref);

  useEffect(() => {
    applyTheme(pref);
    if (pref !== "auto") return;
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("auto");
    mq?.addEventListener("change", onChange);
    return () => mq?.removeEventListener("change", onChange);
  }, [pref]);

  function update(p: ThemePref) {
    try {
      if (p === "auto") localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, p);
    } catch {
      /* ignore */
    }
    setPref(p);
  }

  return [pref, update];
}
