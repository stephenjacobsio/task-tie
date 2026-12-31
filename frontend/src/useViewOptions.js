import { useState } from "react";
import { loadViewOptions, normalizeViewOptions, saveViewOptions } from "./viewOptions.js";

function getStorage() {
  try { return window.localStorage; } catch { return null; }
}

export function useViewOptions(userId, view) {
  const [sessionOptions, setSessionOptions] = useState(() => new Map());
  const options = sessionOptions.get(view) || loadViewOptions(getStorage(), userId, view);
  function setOptions(next) {
    const safe = normalizeViewOptions(next);
    setSessionOptions(previous => new Map(previous).set(view, safe));
    saveViewOptions(getStorage(), userId, view, safe);
  }
  return [options, setOptions];
}
