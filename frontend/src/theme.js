export const THEME_KEY = "tasktie.theme";
export const DARK_QUERY = "(prefers-color-scheme: dark)";

export function resolveTheme(preference, systemDark = false) {
  return preference === "light" || preference === "dark"
    ? preference
    : systemDark ? "dark" : "light";
}

export function readPreference(storage) {
  try {
    const value = storage?.getItem(THEME_KEY);
    return value === "dark" || value === "light" ? value : null;
  } catch {
    return null;
  }
}

export function savePreference(storage, theme) {
  if (theme !== "dark" && theme !== "light") return false;
  try {
    storage.setItem(THEME_KEY, theme);
    return true;
  } catch {
    return false;
  }
}

export function applyTheme(document, theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute(
    "content", theme === "dark" ? "#151e2b" : "#f7f8fb",
  );
}
