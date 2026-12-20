import { jsPDF } from "jspdf";
import JSZip from "jszip";
import { triggerBlobDownload } from "@/lib/bulk/parsers";
import { renderCardToDataUrl } from "@/lib/canvas/fabricHelpers";
import { slugifyForFilename } from "@/lib/validation/names";
import { BulkGeneratedItem } from "@/types/bulk";
import { TextLayerConfig } from "@/types/canvas";
import { ExportSettings, PdfPageSize } from "@/types/export";
import { CardTemplate } from "@/types/template";

function getPdfDimensionsMm(
  imgWidth: number,
  imgHeight: number,
  pageSize: PdfPageSize
): { width: number; height: number; orientation: "portrait" | "landscape" } {
  const orientation = imgWidth > imgHeight ? "landscape" : "portrait";

  if (pageSize === "auto") {
    // Convert pixels at 150 DPI to mm so pages are crisp and exact aspect ratio
    const pxToMm = 25.4 / 150;
    return {
      width: Math.max(40, imgWidth * pxToMm),
      height: Math.max(40, imgHeight * pxToMm),
      orientation,
    };
  }

  const presets: Record<"a4" | "a5" | "letter", [number, number]> = {
    a4: [210, 297],
    a5: [148, 210],
    letter: [215.9, 279.4],
  };

  const [shortSide, longSide] = presets[pageSize];
  return orientation === "landscape"
    ? { width: longSide, height: shortSide, orientation }
    : { width: shortSide, height: longSide, orientation };
}

function addImageFitToPdfPage(
  doc: jsPDF,
  dataUrl: string,
  imgWidth: number,
  imgHeight: number,
  pageWidth: number,
  pageHeight: number,
  format: "PNG" | "JPEG"
) {
  const imgRatio = imgWidth / imgHeight;
  const pageRatio = pageWidth / pageHeight;

  let drawW = pageWidth;
  let drawH = pageHeight;
  let offsetX = 0;
  let offsetY = 0;

  if (imgRatio > pageRatio) {
    drawW = pageWidth;
    drawH = pageWidth / imgRatio;
    offsetY = (pageHeight - drawH) / 2;
  } else {
    drawH = pageHeight;
    drawW = pageHeight * imgRatio;
    offsetX = (pageWidth - drawW) / 2;
  }

  doc.addImage(dataUrl, format, offsetX, offsetY, drawW, drawH, undefined, "FAST");
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(",");
  const mimeMatch = header.match(/data:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : "image/png";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function exportSingleCard(
  template: CardTemplate,
  textLayers: TextLayerConfig[],
  settings: ExportSettings,
  primaryName = "guest"
): Promise<void> {
  const slug = slugifyForFilename(primaryName);
  const baseName =
    (settings.filenamePattern || "wedding-card-{name}")
      .replace(/\{name\}/gi, slug)
      .replace(/[^a-z0-9_-]+/gi, "-") || `wedding-card-${slug}`;

  if (settings.format === "png") {
    const dataUrl = await renderCardToDataUrl(template, textLayers, {
      format: "png",
      multiplier: settings.resolutionScale,
      transparentBackground: settings.transparentPng,
    });
    triggerBlobDownload(dataUrlToBlob(dataUrl), `${baseName}.png`);
    return;
  }

  if (settings.format === "jpg") {
    const dataUrl = await renderCardToDataUrl(template, textLayers, {
      format: "jpeg",
      quality: settings.jpgQuality,
      multiplier: settings.resolutionScale,
      transparentBackground: false,
      backgroundColor: settings.jpgBackground || "#FFFFFF",
    });
    triggerBlobDownload(dataUrlToBlob(dataUrl), `${baseName}.jpg`);
    return;
  }

  // PDF Export
  const dataUrl = await renderCardToDataUrl(template, textLayers, {
    format: "jpeg",
    quality: 0.95,
    multiplier: settings.resolutionScale,
    transparentBackground: false,
    backgroundColor: "#FFFFFF",
  });

  const dims = getPdfDimensionsMm(
    template.width,
    template.height,
    settings.pdfPageSize
  );

  const doc = new jsPDF({
    orientation: dims.orientation,
    unit: "mm",
    format: [dims.width, dims.height],
    compress: true,
  });

  addImageFitToPdfPage(
    doc,
    dataUrl,
    template.width,
    template.height,
    dims.width,
    dims.height,
    "JPEG"
  );

  doc.save(`${baseName}.pdf`);
}

export async function exportBulkZip(
  items: BulkGeneratedItem[],
  format: "png" | "jpg",
  onProgress?: (percent: number) => void
): Promise<void> {
  const zip = new JSZip();
  const validItems = items.filter(
    (item) =>
      item.status === "done" &&
      (format === "png" ? item.pngDataUrl : item.jpgDataUrl)
  );

  if (validItems.length === 0) {
    throw new Error("No generated cards available to package.");
  }

  for (const item of validItems) {
    const dataUrl = format === "png" ? item.pngDataUrl! : item.jpgDataUrl!;
    const base64 = dataUrl.split(",")[1];
    zip.file(`${item.filenameBase}.${format}`, base64, { base64: true });
  }

  const blob = await zip.generateAsync(
    { type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 } },
    (metadata) => {
      onProgress?.(Math.round(metadata.percent));
    }
  );

  triggerBlobDownload(blob, `wedding-cards-${format}-bundle.zip`);
}

export async function exportBulkCombinedPdf(
  items: BulkGeneratedItem[],
  pdfPageSize: PdfPageSize = "auto"
): Promise<void> {
  const validItems = items.filter(
    (item) => item.status === "done" && (item.jpgDataUrl || item.pngDataUrl)
  );

  if (validItems.length === 0) {
    throw new Error("No generated cards available for PDF export.");
  }

  const first = validItems[0];
  const firstDims = getPdfDimensionsMm(first.width, first.height, pdfPageSize);

  const doc = new jsPDF({
    orientation: firstDims.orientation,
    unit: "mm",
    format: [firstDims.width, firstDims.height],
    compress: true,
  });

  validItems.forEach((item, index) => {
    const dims = getPdfDimensionsMm(item.width, item.height, pdfPageSize);
    if (index > 0) {
      doc.addPage([dims.width, dims.height], dims.orientation);
    }
    const imgData = item.jpgDataUrl || item.pngDataUrl!;
    const imgFmt = item.jpgDataUrl ? "JPEG" : "PNG";
    addImageFitToPdfPage(
      doc,
      imgData,
      item.width,
      item.height,
      dims.width,
      dims.height,
      imgFmt
    );
  });

  doc.save("wedding-cards-combined.pdf");
}
