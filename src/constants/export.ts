import { assetUrl } from "@/lib/utils";
import { ExportSettings } from "@/types/export";

export const DEFAULT_EXPORT_SETTINGS: ExportSettings = {
  format: "png",
  resolutionScale: 1,
  transparentPng: false,
  jpgQuality: 0.94,
  jpgBackground: "#FFFFFF",
  pdfPageSize: "auto",
  filenamePattern: "wedding-card-{name}",
};

export interface BuiltInSampleInfo {
  id: string;
  name: string;
  url: string;
}

export const BUILT_IN_SAMPLES: BuiltInSampleInfo[] = [
  { id: "sample-page-1", name: "Wedding Card — Page 1", url: assetUrl("/samples/page-1.jpeg") },
  { id: "sample-page-2", name: "Wedding Card — Page 2", url: assetUrl("/samples/page-2.jpeg") },
  { id: "sample-page-3", name: "Wedding Card — Page 3", url: assetUrl("/samples/page-3.jpeg") },
  { id: "sample-page-4", name: "Wedding Card — Page 4", url: assetUrl("/samples/page-4.jpeg") },
];
