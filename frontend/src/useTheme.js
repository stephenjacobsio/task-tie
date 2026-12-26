import { useEffect, useState } from "react";
import { applyTheme, DARK_QUERY, readPreference, resolveTheme, savePreference } from "./theme.js";

function getStorage() {
  try { return window.localStorage; } catch { return null; }
}

export function useTheme() {
  const [preference, setPreference] = useState(() => readPreference(getStorage()));
  const [systemDark, setSystemDark] = useState(() => window.matchMedia(DARK_QUERY).matches);
  const theme = resolveTheme(preference, systemDark);
  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY);
    const handleChange = (event) => setSystemDark(event.matches);
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, []);
  useEffect(() => applyTheme(document, theme), [theme]);
  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    savePreference(getStorage(), next);
    setPreference(next);
  }
  return { theme, toggleTheme };
}
