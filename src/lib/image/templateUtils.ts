import { CardTemplate } from "@/types/template";

const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    return `Unsupported file type (${file.type || "unknown"}). Please upload PNG, JPG, JPEG, or WEBP.`;
  }
  if (file.size === 0) {
    return "The selected file is empty.";
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return `Image is too large (${mb} MB). Maximum supported size is 25 MB.`;
  }
  return null;
}

export function measureImageDimensions(
  dataUrl: string
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
        reject(new Error("Invalid image dimensions."));
        return;
      }
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => reject(new Error("Failed to decode image."));
    img.src = dataUrl;
  });
}

export async function readFileAsTemplate(file: File): Promise<CardTemplate> {
  const err = validateImageFile(file);
  if (err) {
    throw new Error(err);
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });

  const { width, height } = await measureImageDimensions(dataUrl);
  const cleanName = file.name.replace(/\.[^/.]+$/, "");

  return {
    id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: cleanName || "Wedding Card",
    dataUrl,
    width,
    height,
    mimeType: file.type,
    isBuiltIn: false,
    createdAt: Date.now(),
  };
}

export async function loadBuiltInSampleAsTemplate(
  id: string,
  name: string,
  url: string
): Promise<CardTemplate> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not load sample template (${response.status})`);
  }
  const blob = await response.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to convert sample image."));
    reader.readAsDataURL(blob);
  });

  const { width, height } = await measureImageDimensions(dataUrl);
  return {
    id,
    name,
    dataUrl,
    width,
    height,
    mimeType: blob.type || "image/jpeg",
    isBuiltIn: true,
    createdAt: Date.now(),
  };
}
