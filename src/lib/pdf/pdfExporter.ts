"use client";

import { PDFDocument } from "pdf-lib";
import { ensureFontsForLayers } from "@/lib/fonts/fontLoader";
import { getPdfBytesFromDb, StudioPageMeta } from "@/lib/storage/studioCacheDb";
import { TextLayerConfig } from "@/types/canvas";

function splitGraphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const seg = new Intl.Segmenter("hi", { granularity: "grapheme" });
    return Array.from(seg.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

/**
 * Wraps multiline text to match CSS `white-space: pre-wrap; word-break: break-word`.
 */
function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const result: string[] = [];

  for (const para of paragraphs) {
    if (para === "") {
      result.push("");
      continue;
    }
    const words = para.split(/(\s+)/);
    let currentLine = "";

    for (const token of words) {
      if (!token) continue;
      const candidate = currentLine + token;
      if (ctx.measureText(candidate).width <= maxWidth || currentLine === "") {
        if (ctx.measureText(candidate).width <= maxWidth) {
          currentLine = candidate;
        } else {
          // Single token wider than maxWidth: break by grapheme clusters
          const graphemes = splitGraphemes(token);
          for (const g of graphemes) {
            if (ctx.measureText(currentLine + g).width <= maxWidth || currentLine === "") {
              currentLine += g;
            } else {
              result.push(currentLine.trimEnd());
              currentLine = g;
            }
          }
        }
      } else {
        result.push(currentLine.trimEnd());
        currentLine = token.trimStart();
      }
    }
    result.push(currentLine.trimEnd());
  }

  return result;
}

/**
 * Renders multiline Hindi/English text layers onto a transparent PNG buffer
 * using browser HarfBuzz/Canvas shaping so Devanagari matras & conjuncts
 * render identically to the live preview.
 */
export async function renderTextOverlayPng(
  pageWidth: number,
  pageHeight: number,
  layers: TextLayerConfig[],
  resolutionMultiplier = 1
): Promise<Uint8Array> {
  await ensureFontsForLayers(layers);

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(pageWidth * resolutionMultiplier);
  canvas.height = Math.round(pageHeight * resolutionMultiplier);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  ctx.scale(resolutionMultiplier, resolutionMultiplier);
  ctx.clearRect(0, 0, pageWidth, pageHeight);

  for (const layer of layers) {
    if (!layer.text) continue;

    ctx.save();
    ctx.globalAlpha = layer.opacity;
    ctx.fillStyle = layer.fill;
    ctx.font = `${layer.fontStyle || "normal"} ${layer.fontWeight || 400} ${layer.fontSize}px "${layer.fontFamily}", sans-serif`;
    // Match HTML/CSS line-box layout using fontBoundingBoxAscent/Descent
    ctx.textBaseline = "alphabetic";

    if (layer.inkTexture) {
      ctx.shadowColor = layer.fill;
      ctx.shadowBlur = 0.7;
      ctx.shadowOffsetX = 0.2;
      ctx.shadowOffsetY = 0.2;
    }

    // Apply letter spacing if supported by browser Canvas2D
    const ctxWithSpacing = ctx as CanvasRenderingContext2D & {
      letterSpacing?: string;
    };
    if ("letterSpacing" in ctxWithSpacing) {
      ctxWithSpacing.letterSpacing = `${(layer.charSpacing || 0) * 0.05}px`;
    }

    const availableWidth =
      layer.width && layer.width > 0
        ? layer.width
        : Math.max(120, pageWidth - layer.left - 24);
    const lines = wrapTextLines(ctx, layer.text, availableWidth);
    const lineAdvance = layer.fontSize * (layer.lineHeight || 1.2);
    const sampleMetrics = ctx.measureText("Hgक");
    const fontAscent =
      typeof sampleMetrics.fontBoundingBoxAscent === "number" &&
      sampleMetrics.fontBoundingBoxAscent > 0
        ? sampleMetrics.fontBoundingBoxAscent
        : layer.fontSize * 0.82;
    const fontDescent =
      typeof sampleMetrics.fontBoundingBoxDescent === "number" &&
      sampleMetrics.fontBoundingBoxDescent >= 0
        ? sampleMetrics.fontBoundingBoxDescent
        : layer.fontSize * 0.24;
    const halfLeading = (lineAdvance - (fontAscent + fontDescent)) / 2;
    const boxWidth =
      layer.width && layer.width > 0
        ? layer.width
        : Math.max(...lines.map((ln) => ctx.measureText(ln).width), 60);

    ctx.translate(layer.left, layer.top);
    ctx.rotate(((layer.angle || 0) * Math.PI) / 180);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      let xOffset = 0;
      if (layer.textAlign === "center") {
        ctx.textAlign = "center";
        xOffset = boxWidth / 2;
      } else if (layer.textAlign === "right") {
        ctx.textAlign = "right";
        xOffset = boxWidth;
      } else {
        ctx.textAlign = "left";
        xOffset = 0;
      }
      ctx.fillText(line, xOffset, i * lineAdvance + halfLeading + fontAscent);
    }

    ctx.restore();
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Failed to encode overlay PNG."))),
      "image/png"
    );
  });

  canvas.width = 0;
  canvas.height = 0;

  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Lossless PDF exporter using pdf-lib:
 * - Preserves original PDF pages untouched when sourceType === "pdf"
 * - Embeds high-res transparent text overlay ONLY on targetPageIndex
 * - Supports mixed or image-only pages at uniform print dimensions
 */
export async function exportCompletePdfWithPdfLib(options: {
  pages: StudioPageMeta[];
  layersByPage: Record<number, TextLayerConfig[]>;
  targetPageIndex: number;
  overrideTargetName?: string;
  onProgress?: (done: number, total: number) => void;
  isCancelled?: () => boolean;
}): Promise<Uint8Array> {
  const {
    pages,
    layersByPage,
    targetPageIndex,
    overrideTargetName,
    onProgress,
    isCancelled,
  } = options;

  if (pages.length === 0) {
    throw new Error("No invitation pages to export.");
  }

  const outPdf = await PDFDocument.create();
  const loadedSourcePdfs = new Map<string, PDFDocument>();

  // Uniform reference page size in PDF points (72 DPI) based on Page 1
  const first = pages[0];
  const uniformPtW = (first.width / 2);
  const uniformPtH = (first.height / 2);

  for (let i = 0; i < pages.length; i++) {
    if (isCancelled?.()) {
      throw new Error("Export cancelled.");
    }

    const pageMeta = pages[i];
    const isTarget = i === targetPageIndex;

    // Determine text layers for this page (only targetPageIndex gets personalized!)
    let pageLayers = layersByPage[i] || [];
    if (isTarget && overrideTargetName !== undefined) {
      pageLayers = pageLayers.map((l, idx) =>
        idx === 0 ? { ...l, text: overrideTargetName } : l
      );
    }
    if (!isTarget) {
      pageLayers = [];
    }

    if (pageMeta.sourceType === "pdf" && pageMeta.docId) {
      let srcDoc = loadedSourcePdfs.get(pageMeta.docId);
      if (!srcDoc) {
        const stored = await getPdfBytesFromDb(pageMeta.docId);
        if (!stored) throw new Error("Original PDF bytes missing from cache.");
        srcDoc = await PDFDocument.load(stored.bytes);
        loadedSourcePdfs.set(pageMeta.docId, srcDoc);
      }

      const [copiedPage] = await outPdf.copyPages(srcDoc, [
        pageMeta.pageNumber - 1,
      ]);
      outPdf.addPage(copiedPage);

      if (pageLayers.length > 0) {
        const { width: ptW, height: ptH } = copiedPage.getSize();
        const overlayPng = await renderTextOverlayPng(
          pageMeta.width,
          pageMeta.height,
          pageLayers,
          1
        );
        const embeddedOverlay = await outPdf.embedPng(overlayPng);
        copiedPage.drawImage(embeddedOverlay, {
          x: 0,
          y: 0,
          width: ptW,
          height: ptH,
        });
      }
    } else if (pageMeta.imageUrl) {
      // Image-backed page: embed into uniform PDF page without cropping/stretching
      const page = outPdf.addPage([uniformPtW, uniformPtH]);

      const imgEl = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = "anonymous";
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error(`Failed to load ${pageMeta.title}`));
        el.src = pageMeta.imageUrl!;
      });

      const MAX_IMG_W = 2000;
      const scale = Math.min(1, MAX_IMG_W / imgEl.naturalWidth);
      const c = document.createElement("canvas");
      c.width = Math.round(imgEl.naturalWidth * scale);
      c.height = Math.round(imgEl.naturalHeight * scale);
      const ctx = c.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable.");
      ctx.drawImage(imgEl, 0, 0, c.width, c.height);

      const jpgBlob = await new Promise<Blob>((resolve, reject) => {
        c.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Image encode failed"))),
          "image/jpeg",
          0.84
        );
      });
      c.width = 0;
      c.height = 0;

      const embeddedImg = await outPdf.embedJpg(await jpgBlob.arrayBuffer());
      const imgRatio = imgEl.naturalWidth / imgEl.naturalHeight;
      const pageRatio = uniformPtW / uniformPtH;

      let drawW = uniformPtW;
      let drawH = uniformPtH;
      let offsetX = 0;
      let offsetY = 0;
      if (imgRatio > pageRatio) {
        drawH = uniformPtW / imgRatio;
        offsetY = (uniformPtH - drawH) / 2;
      } else {
        drawW = uniformPtH * imgRatio;
        offsetX = (uniformPtW - drawW) / 2;
      }

      page.drawImage(embeddedImg, {
        x: offsetX,
        y: offsetY,
        width: drawW,
        height: drawH,
      });

      if (pageLayers.length > 0) {
        const overlayPng = await renderTextOverlayPng(
          pageMeta.width,
          pageMeta.height,
          pageLayers,
          1
        );
        const embeddedOverlay = await outPdf.embedPng(overlayPng);
        page.drawImage(embeddedOverlay, {
          x: offsetX,
          y: offsetY,
          width: drawW,
          height: drawH,
        });
      }
    }

    onProgress?.(i + 1, pages.length);
  }

  return outPdf.save();
}
