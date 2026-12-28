import { TextLayerConfig } from "@/types/canvas";

const DB_NAME = "wedding-studio-cache-v1";
const DB_VERSION = 1;
const STORE_PDFS = "pdfFiles";
const STORE_PAGE_BLOBS = "pageCache";
const STORE_PROJECTS = "studioProjects";

export interface StudioPageMeta {
  id: string;
  pageNumber: number;
  title: string;
  width: number;
  height: number;
  sourceType: "pdf" | "image";
  docId?: string; // PDF docId in pdfFiles store
  imageUrl?: string; // Static URL for sample images or uploaded URL
}

export interface StudioAutosaveProject {
  id: string;
  name: string;
  activeDocId: string | null;
  targetPageIndex: number;
  activePageIndex: number;
  pages: StudioPageMeta[];
  layersByPage: Record<number, TextLayerConfig[]>;
  updatedAt: number;
}

function openCacheDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PDFS)) {
        db.createObjectStore(STORE_PDFS, { keyPath: "docId" });
      }
      if (!db.objectStoreNames.contains(STORE_PAGE_BLOBS)) {
        const s = db.createObjectStore(STORE_PAGE_BLOBS, { keyPath: "cacheKey" });
        s.createIndex("updatedAt", "updatedAt", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function savePdfBytesToDb(
  docId: string,
  fileName: string,
  bytes: ArrayBuffer,
  pageCount: number
): Promise<void> {
  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PDFS, "readwrite");
      tx.objectStore(STORE_PDFS).put({
        docId,
        fileName,
        bytes,
        pageCount,
        updatedAt: Date.now(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Handle quota errors gracefully without crashing editor
  }
}

export async function getPdfBytesFromDb(
  docId: string
): Promise<{ fileName: string; bytes: ArrayBuffer; pageCount: number } | null> {
  try {
    const db = await openCacheDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PDFS, "readonly");
      const req = tx.objectStore(STORE_PDFS).get(docId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function savePageBlobToDb(
  cacheKey: string,
  blob: Blob,
  width: number,
  height: number
): Promise<void> {
  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PAGE_BLOBS, "readwrite");
      tx.objectStore(STORE_PAGE_BLOBS).put({
        cacheKey,
        blob,
        width,
        height,
        updatedAt: Date.now(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // If quota exceeded, clear stale page blobs and continue
    await clearPageBlobCache();
  }
}

export async function getPageBlobFromDb(
  cacheKey: string
): Promise<{ blob: Blob; width: number; height: number } | null> {
  try {
    const db = await openCacheDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PAGE_BLOBS, "readonly");
      const req = tx.objectStore(STORE_PAGE_BLOBS).get(cacheKey);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function clearPageBlobCache(): Promise<void> {
  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_PAGE_BLOBS, "readwrite");
      tx.objectStore(STORE_PAGE_BLOBS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore
  }
}

export async function saveStudioProject(
  project: StudioAutosaveProject
): Promise<void> {
  const db = await openCacheDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, "readwrite");
    tx.objectStore(STORE_PROJECTS).put({
      ...project,
      updatedAt: Date.now(),
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getStudioProject(
  id: string
): Promise<StudioAutosaveProject | null> {
  try {
    const db = await openCacheDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, "readonly");
      const req = tx.objectStore(STORE_PROJECTS).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function clearAllStudioCaches(): Promise<void> {
  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(
        [STORE_PDFS, STORE_PAGE_BLOBS, STORE_PROJECTS],
        "readwrite"
      );
      tx.objectStore(STORE_PDFS).clear();
      tx.objectStore(STORE_PAGE_BLOBS).clear();
      tx.objectStore(STORE_PROJECTS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore
  }
}
