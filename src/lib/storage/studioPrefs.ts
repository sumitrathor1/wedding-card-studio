/**
 * Lightweight localStorage preferences only.
 * Never store PDFs, templates, or Base64 images here.
 */

const PREFS_KEY = "wedding_studio_ui_prefs_v1";

export interface StudioUiPrefs {
  lastProjectId: string | null;
  zoomPreference: number; // 0 = fit-to-screen, -1 = fit-to-width, >0 = explicit scale
  selectedTab: "pages" | "templates" | "text" | "fonts" | "uploads" | "layers";
  snapToCenter: boolean;
  showGuides: boolean;
}

const DEFAULT_PREFS: StudioUiPrefs = {
  lastProjectId: null,
  zoomPreference: 0,
  selectedTab: "pages",
  snapToCenter: true,
  showGuides: true,
};

export function loadStudioUiPrefs(): StudioUiPrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveStudioUiPrefs(patch: Partial<StudioUiPrefs>): void {
  if (typeof window === "undefined") return;
  try {
    const next = { ...loadStudioUiPrefs(), ...patch };
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
