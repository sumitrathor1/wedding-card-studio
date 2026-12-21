import * as fabric from "fabric";
import { ensureFontsForLayers } from "@/lib/fonts/fontLoader";
import { TextLayerConfig } from "@/types/canvas";
import { CardTemplate } from "@/types/template";

export interface OffscreenRenderOptions {
  format: "png" | "jpeg";
  quality?: number;
  multiplier?: number;
  transparentBackground?: boolean;
  backgroundColor?: string;
}

export function buildFabricTextOptions(layer: TextLayerConfig) {
  const shadow = layer.inkTexture
    ? new fabric.Shadow({
        color: layer.fill,
        blur: 0.7,
        offsetX: 0.2,
        offsetY: 0.2,
      })
    : undefined;

  return {
    left: layer.left,
    top: layer.top,
    fontFamily: layer.fontFamily,
    fontSize: layer.fontSize,
    fontWeight: String(layer.fontWeight || 400),
    fontStyle: layer.fontStyle || "normal",
    fill: layer.fill,
    opacity: layer.opacity,
    angle: layer.angle,
    charSpacing: layer.charSpacing,
    lineHeight: layer.lineHeight,
    textAlign: layer.textAlign,
    scaleX: layer.scaleX,
    scaleY: layer.scaleY,
    shadow,
    originX: "left" as const,
    originY: "top" as const,
    objectCaching: false,
  };
}

export async function renderCardToDataUrl(
  template: CardTemplate,
  textLayers: TextLayerConfig[],
  options: OffscreenRenderOptions
): Promise<string> {
  await ensureFontsForLayers(textLayers);

  const canvasEl = document.createElement("canvas");
  canvasEl.width = template.width;
  canvasEl.height = template.height;

  const staticCanvas = new fabric.StaticCanvas(canvasEl, {
    width: template.width,
    height: template.height,
    backgroundColor: options.transparentBackground
      ? ""
      : options.backgroundColor || "#FFFFFF",
    renderOnAddRemove: false,
  });

  try {
    if (!options.transparentBackground) {
      const bgImg = await fabric.FabricImage.fromURL(template.dataUrl, {
        crossOrigin: "anonymous",
      });
      bgImg.set({
        left: 0,
        top: 0,
        originX: "left",
        originY: "top",
        scaleX: template.width / (bgImg.width || template.width),
        scaleY: template.height / (bgImg.height || template.height),
        selectable: false,
        evented: false,
      });
      staticCanvas.add(bgImg);
    }

    for (const layer of textLayers) {
      const textObj = new fabric.IText(layer.text, buildFabricTextOptions(layer));
      staticCanvas.add(textObj);
    }

    staticCanvas.renderAll();

    return staticCanvas.toDataURL({
      format: options.format,
      quality: options.quality ?? 0.94,
      multiplier: options.multiplier ?? 1,
    });
  } finally {
    staticCanvas.dispose();
  }
}

export function createDefaultTextLayer(
  template: CardTemplate | null,
  overrides: Partial<TextLayerConfig> = {}
): TextLayerConfig {
  const width = template?.width ?? 3353;
  const height = template?.height ?? 2871;
  const defaultFontSize =
    width === 3353 ? 95 : Math.max(24, Math.round(width * (95 / 3353)));
  const defaultLeft =
    width === 3353 ? 1714 : Math.round(width * (1714 / 3353));
  const defaultTop =
    height === 2871 ? 1473 : Math.round(height * (1473 / 2871));

  return {
    id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    text: "श्री राहुल सिंह",
    fontFamily: "Kalam",
    fontSize: defaultFontSize,
    fontWeight: 400,
    fontStyle: "normal",
    fill: "#173DA6",
    opacity: 0.92,
    angle: -0.7,
    charSpacing: 15,
    lineHeight: 1.2,
    textAlign: "left",
    left: defaultLeft,
    top: defaultTop,
    scaleX: 1,
    scaleY: 1,
    locked: false,
    penPreset: "blue-ballpoint",
    inkTexture: true,
    subtleIrregularity: true,
    ...overrides,
  };
}
