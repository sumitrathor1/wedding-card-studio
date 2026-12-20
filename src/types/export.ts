export type ExportFormat = "png" | "jpg" | "pdf";

export type PdfPageSize = "auto" | "a4" | "a5" | "letter";

export interface ExportSettings {
  format: ExportFormat;
  resolutionScale: 1 | 2 | 3;
  transparentPng: boolean;
  jpgQuality: number; // 0.5 to 1.0
  jpgBackground: string;
  pdfPageSize: PdfPageSize;
  filenamePattern: string; // e.g. "wedding-card-{name}"
}
