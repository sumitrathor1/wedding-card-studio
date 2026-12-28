"use client";

import {
  CachedPreviewEntry,
  previewMemoryCache,
  thumbnailMemoryCache,
} from "@/lib/cache/lruPreviewCache";
import {
  getPageBlobFromDb,
  getPdfBytesFromDb,
  savePageBlobToDb,
  savePdfBytesToDb,
  StudioPageMeta,
} from "@/lib/storage/studioCacheDb";
import { assetUrl } from "@/lib/utils";

type PdfJsModule = typeof import("pdfjs-dist");
type PdfDocumentProxy = import("pdfjs-dist").PDFDocumentProxy;

let pdfjsPromise: Promise<PdfJsModule> | null = null;
const activePdfDocs = new Map<string, PdfDocumentProxy>();

async function getPdfJs(): Promise<PdfJsModule> {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist").then((mod) => {
      mod.GlobalWorkerOptions.workerSrc = assetUrl("/pdf.worker.min.mjs");
      return mod;
    });
  }
  return pdfjsPromise;
}

async function getOpenPdfDoc(docId: string): Promise<PdfDocumentProxy | null> {
  const cached = activePdfDocs.get(docId);
  if (cached) return cached;

  const stored = await getPdfBytesFromDb(docId);
  if (!stored) return null;

  const pdfjs = await getPdfJs();
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(stored.bytes.slice(0)),
  });
  const doc = await loadingTask.promise;
  activePdfDocs.set(docId, doc);
  return doc;
}

/**
 * Parses an uploaded PDF once, caches its original bytes in IndexedDB,
 * and returns lightweight page metadata without rendering all pages upfront.
 */
export async function parseAndCachePdfFile(
  file: File
): Promise<{ docId: string; pages: StudioPageMeta[] }> {
  const docId = `pdf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const arrayBuffer = await file.arrayBuffer();

  const pdfjs = await getPdfJs();
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(arrayBuffer.slice(0)),
  });
  const pdfDoc = await loadingTask.promise;

  // Store original untouched PDF bytes in IndexedDB
  await savePdfBytesToDb(docId, file.name, arrayBuffer, pdfDoc.numPages);
  activePdfDocs.set(docId, pdfDoc);

  // Reference coordinate space at 2x PDF points (144 DPI) for crisp text placement
  const REF_SCALE = 2;
  const pages: StudioPageMeta[] = [];

  for (let i = 1; i <= pdfDoc.numPages; i++) {
    const page = await pdfDoc.getPage(i);
    const vp = page.getViewport({ scale: REF_SCALE });
    pages.push({
      id: `${docId}-p${i}`,
      pageNumber: i,
      title: `${file.name.replace(/\.pdf$/i, "")} — Page ${i}`,
      width: Math.round(vp.width),
      height: Math.round(vp.height),
      sourceType: "pdf",
      docId,
    });
  }

  return { docId, pages };
}

export type PreviewTier = "thumb" | "preview" | "hd";

function getTargetMaxWidth(tier: PreviewTier): number {
  if (tier === "thumb") return 260;
  if (tier === "hd") return 2400;
  // On mobile/limited RAM devices, keep editing preview lightweight
  const isSmallScreen =
    typeof window !== "undefined" && window.innerWidth < 768;
  return isSmallScreen ? 1200 : 1800;
}

/**
 * Renders (or retrieves from LRU / IndexedDB cache) a single page preview.
 * Never re-renders if already cached!
 */
export async function getOrRenderPagePreview(
  pageMeta: StudioPageMeta,
  tier: PreviewTier
): Promise<CachedPreviewEntry> {
  const cacheKey = `${pageMeta.id}:${tier}`;
  const memCache = tier === "thumb" ? thumbnailMemoryCache : previewMemoryCache;

  const fromMem = memCache.get(cacheKey);
  if (fromMem) return fromMem;

  const fromDb = await getPageBlobFromDb(cacheKey);
  if (fromDb) {
    const entry: CachedPreviewEntry = {
      objectUrl: URL.createObjectURL(fromDb.blob),
      width: fromDb.width,
      height: fromDb.height,
      scale: fromDb.width / pageMeta.width,
    };
    memCache.set(cacheKey, entry);
    return entry;
  }

  const maxW = getTargetMaxWidth(tier);

  if (pageMeta.sourceType === "pdf" && pageMeta.docId) {
    const pdfDoc = await getOpenPdfDoc(pageMeta.docId);
    if (!pdfDoc) {
      throw new Error("Original PDF not found in local cache.");
    }
    const page = await pdfDoc.getPage(pageMeta.pageNumber);
    const baseVp = page.getViewport({ scale: 1 });
    const targetScale = Math.min(3, maxW / baseVp.width);
    const vp = page.getViewport({ scale: targetScale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable.");

    await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Failed to encode preview."))),
        "image/jpeg",
        tier === "thumb" ? 0.72 : 0.86
      );
    });

    canvas.width = 0;
    canvas.height = 0;

    await savePageBlobToDb(cacheKey, blob, Math.round(vp.width), Math.round(vp.height));
    const entry: CachedPreviewEntry = {
      objectUrl: URL.createObjectURL(blob),
      width: Math.round(vp.width),
      height: Math.round(vp.height),
      scale: Math.round(vp.width) / pageMeta.width,
    };
    memCache.set(cacheKey, entry);
    return entry;
  }

  // Image-backed page (PNG, JPG, WEBP, or built-in sample)
  if (!pageMeta.imageUrl) {
    throw new Error("Page image URL missing.");
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = "anonymous";
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Failed to load image."));
    el.src = pageMeta.imageUrl!;
  });

  const scale = Math.min(1, maxW / img.naturalWidth);
  const outW = Math.max(1, Math.round(img.naturalWidth * scale));
  const outH = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  ctx.drawImage(img, 0, 0, outW, outH);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Failed to encode preview."))),
      "image/jpeg",
      tier === "thumb" ? 0.72 : 0.86
    );
  });

  canvas.width = 0;
  canvas.height = 0;

  await savePageBlobToDb(cacheKey, blob, outW, outH);
  const entry: CachedPreviewEntry = {
    objectUrl: URL.createObjectURL(blob),
    width: outW,
    height: outH,
    scale: outW / pageMeta.width,
  };
  memCache.set(cacheKey, entry);
  return entry;
}

export function disposeOpenPdfDocs(): void {
  for (const doc of activePdfDocs.values()) {
    try {
      doc.cleanup();
    } catch {
      // Ignore cleanup errors
    }
  }
  activePdfDocs.clear();
}
