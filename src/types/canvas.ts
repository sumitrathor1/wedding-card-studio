export type PenPresetId =
  | "blue-ballpoint"
  | "dark-blue-ink"
  | "black-ink"
  | "maroon-ink"
  | "sepia-ink"
  | "custom";

export interface TextLayerConfig {
  id: string;
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  fontStyle: "normal" | "italic";
  fill: string;
  opacity: number;
  angle: number;
  charSpacing: number;
  lineHeight: number;
  textAlign: "left" | "center" | "right";
  left: number;
  top: number;
  width?: number;
  height?: number;
  scaleX: number;
  scaleY: number;
  locked: boolean;
  penPreset: PenPresetId;
  inkTexture: boolean;
  subtleIrregularity: boolean;
}

export interface CanvasHistorySnapshot {
  textLayers: TextLayerConfig[];
  activeTemplateId: string | null;
}
