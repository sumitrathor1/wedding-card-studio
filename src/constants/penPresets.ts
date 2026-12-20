import { PenPresetId } from "@/types/canvas";

export interface PenPreset {
  id: PenPresetId;
  label: string;
  description: string;
  fill: string;
  opacity: number;
  angle: number;
  charSpacing: number;
  inkTexture: boolean;
  subtleIrregularity: boolean;
}

export const PEN_PRESETS: PenPreset[] = [
  {
    id: "blue-ballpoint",
    label: "Blue Ballpoint",
    description: "Classic Reynolds-style blue ballpoint pen ink",
    fill: "#1D4ED8",
    opacity: 0.91,
    angle: -0.7,
    charSpacing: 15,
    inkTexture: true,
    subtleIrregularity: true,
  },
  {
    id: "dark-blue-ink",
    label: "Dark Blue Ink",
    description: "Deep fountain-pen royal blue ink",
    fill: "#1E3A5F",
    opacity: 0.94,
    angle: -0.4,
    charSpacing: 10,
    inkTexture: true,
    subtleIrregularity: false,
  },
  {
    id: "black-ink",
    label: "Black Ink",
    description: "Crisp dark gel-pen black ink",
    fill: "#18181B",
    opacity: 0.95,
    angle: 0,
    charSpacing: 5,
    inkTexture: false,
    subtleIrregularity: false,
  },
  {
    id: "maroon-ink",
    label: "Royal Maroon",
    description: "Traditional wedding card vermilion-maroon ink",
    fill: "#7F1D1D",
    opacity: 0.93,
    angle: -0.3,
    charSpacing: 10,
    inkTexture: true,
    subtleIrregularity: false,
  },
  {
    id: "sepia-ink",
    label: "Warm Gold / Sepia",
    description: "Muted antique brown-gold ink",
    fill: "#78350F",
    opacity: 0.9,
    angle: 0,
    charSpacing: 12,
    inkTexture: true,
    subtleIrregularity: false,
  },
];

export const QUICK_INK_COLORS = [
  "#1D4ED8", // Blue ballpoint
  "#1E3A5F", // Dark blue
  "#18181B", // Black ink
  "#7F1D1D", // Maroon
  "#78350F", // Sepia / Gold
  "#14532D", // Forest green
  "#4C1D95", // Royal purple
  "#FFFFFF", // White (for dark cards)
];
