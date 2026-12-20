const DEVANAGARI_REGEX = /[\u0900-\u097F]/;
const LATIN_REGEX = /[A-Za-z]/;

export function containsDevanagari(text: string): boolean {
  return DEVANAGARI_REGEX.test(text);
}

export function detectScript(text: string): "hindi" | "english" | "mixed" {
  const hasDeva = DEVANAGARI_REGEX.test(text);
  const hasLatin = LATIN_REGEX.test(text);
  if (hasDeva && hasLatin) return "mixed";
  if (hasDeva) return "hindi";
  return "english";
}

// Lightweight Devanagari-to-Latin transliteration for readable OS-safe filenames
const DEVA_MAP: Record<string, string> = {
  अ: "a", आ: "aa", इ: "i", ई: "ee", उ: "u", ऊ: "oo", ऋ: "ri",
  ए: "e", ऐ: "ai", ओ: "o", औ: "au",
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "n",
  च: "ch", छ: "chh", ज: "j", झ: "jh", ञ: "n",
  ट: "t", ठ: "th", ड: "d", ढ: "dh", ण: "n",
  त: "t", थ: "th", द: "d", ध: "dh", न: "n",
  प: "p", फ: "ph", ब: "b", भ: "bh", म: "m",
  य: "y", र: "r", ल: "l", व: "v", श: "sh", ष: "sh", स: "s", ह: "h",
  "ा": "a", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo", "ृ": "ri",
  "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ं": "n", "ः": "h", "ँ": "n",
  "्": "", "़": "", "।": "",
  "०": "0", "१": "1", "२": "2", "३": "3", "४": "4",
  "५": "5", "६": "6", "७": "7", "८": "8", "९": "9",
};

export function transliterateDevanagari(input: string): string {
  let out = "";
  for (const ch of input) {
    if (DEVA_MAP[ch] !== undefined) {
      out += DEVA_MAP[ch];
    } else {
      out += ch;
    }
  }
  return out;
}

export function slugifyForFilename(name: string): string {
  const transliterated = transliterateDevanagari(name.trim());
  const slug = transliterated
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || "guest";
}

export function buildUniqueFilenameBase(
  pattern: string,
  name: string,
  usedCounts: Map<string, number>
): string {
  const slug = slugifyForFilename(name);
  const base = (pattern || "wedding-card-{name}")
    .replace(/\{name\}/gi, slug)
    .replace(/[^a-z0-9_-]+/gi, "-")
    .replace(/^-+|-+$/g, "");

  const safeBase = base || `wedding-card-${slug}`;
  const count = usedCounts.get(safeBase) ?? 0;
  usedCounts.set(safeBase, count + 1);
  if (count === 0) return safeBase;
  return `${safeBase}-${count + 1}`;
}
