"use client";
import type React from "react";
import { createContext, useContext, useEffect, useSyncExternalStore } from "react";
type ThemeMode = "light" | "dark" | "auto";
type ResolvedTheme = "light" | "dark";
type ThemeContextType = { theme: ResolvedTheme; themeMode: ThemeMode; setThemeMode: (mode: ThemeMode) => void; toggleTheme: () => void };
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);
const eventName = "az-admin:theme";
let fallback: ThemeMode = "light";
function getMode(): ThemeMode {
  try {
    const value = localStorage.getItem("theme-mode") || localStorage.getItem("theme");
    return value === "light" || value === "dark" || value === "auto" ? value : fallback;
  } catch { return fallback; }
}
function subscribeMode(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(eventName, listener);
  return () => { window.removeEventListener("storage", listener); window.removeEventListener(eventName, listener); };
}
function subscribeSystem(listener: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}
export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const themeMode = useSyncExternalStore(subscribeMode, getMode, (): ThemeMode => "light");
  const systemDark = useSyncExternalStore(subscribeSystem, () => window.matchMedia("(prefers-color-scheme: dark)").matches, () => false);
  const theme: ResolvedTheme = themeMode === "auto" ? (systemDark ? "dark" : "light") : themeMode;
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.setAttribute("data-color-scheme", theme);
  }, [theme]);
  function setThemeMode(mode: ThemeMode) {
    fallback = mode;
    try { localStorage.setItem("theme-mode", mode); } catch { /* preference remains in memory */ }
    window.dispatchEvent(new Event(eventName));
  }
  return <ThemeContext.Provider value={{ theme, themeMode, setThemeMode, toggleTheme: () => setThemeMode(theme === "light" ? "dark" : "light") }}>{children}</ThemeContext.Provider>;
};
export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within a ThemeProvider");
  return context;
}
