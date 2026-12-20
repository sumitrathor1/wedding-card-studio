import { FONT_CATALOG } from "@/constants/fonts";
import { assetUrl } from "@/lib/utils";

const loadedFonts = new Set<string>();
let catalogRegistered = false;

export async function ensureFontLoaded(
  fontFamily: string,
  weight = 400,
  style: "normal" | "italic" = "normal"
): Promise<void> {
  if (typeof document === "undefined" || !("fonts" in document)) return;

  if (!catalogRegistered) {
    catalogRegistered = true;
    for (const f of FONT_CATALOG) {
      try {
        const face = new FontFace(
          f.family,
          `url("${assetUrl(f.fileUrl)}") format("truetype")`,
          { weight: String(f.defaultWeight), style: "normal" }
        );
        document.fonts.add(face);
      } catch {
        // Ignore if already registered via CSS
      }
    }
  }

  const key = `${style}-${weight}-${fontFamily}`;
  if (loadedFonts.has(key)) return;

  try {
    await document.fonts.load(`${style} ${weight} 32px "${fontFamily}"`);
    await document.fonts.ready;
    loadedFonts.add(key);
  } catch {
    // Fallback gracefully if browser rejects a specific weight descriptor
    try {
      await document.fonts.load(`32px "${fontFamily}"`);
      await document.fonts.ready;
      loadedFonts.add(key);
    } catch {
      // Ignore; font may still be loading via CSS
    }
  }
}

export async function ensureFontsForLayers(
  layers: Array<{ fontFamily: string; fontWeight?: number; fontStyle?: "normal" | "italic" }>
): Promise<void> {
  const unique = new Map<string, { fontFamily: string; weight: number; style: "normal" | "italic" }>();
  for (const l of layers) {
    const weight = l.fontWeight ?? 400;
    const style = l.fontStyle ?? "normal";
    unique.set(`${style}-${weight}-${l.fontFamily}`, {
      fontFamily: l.fontFamily,
      weight,
      style,
    });
  }
  await Promise.all(
    Array.from(unique.values()).map((item) =>
      ensureFontLoaded(item.fontFamily, item.weight, item.style)
    )
  );
}

export async function preloadCatalogFonts(): Promise<void> {
  if (typeof document === "undefined") return;
  await Promise.all(
    FONT_CATALOG.map((f) => ensureFontLoaded(f.family, f.defaultWeight, "normal"))
  );
}

/**
 * Verifies that a font actually renders Devanagari characters distinctly
 * rather than falling back to missing-glyph boxes.
 */
export function verifyDevanagariGlyphCoverage(fontFamily: string): boolean {
  if (typeof document === "undefined") return true;
  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 48;
  const ctx = canvas.getContext("2d");
  if (!ctx) return true;

  const sample = "श्री राहुल";
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = `28px "${fontFamily}", monospace`;
  ctx.fillText(sample, 4, 34);
  const withFont = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = `28px monospace`;
  ctx.fillText(sample, 4, 34);
  const withMono = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

  let diff = 0;
  for (let i = 3; i < withFont.length; i += 4) {
    if (Math.abs(withFont[i] - withMono[i]) > 15) {
      diff++;
      if (diff > 20) return true;
    }
  }
  return false;
}
