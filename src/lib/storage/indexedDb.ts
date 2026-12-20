import { DEFAULT_EXPORT_SETTINGS } from "@/constants/export";
import { WeddingProject } from "@/types/project";

const DB_NAME = "wedding-card-studio-db";
const DB_VERSION = 1;
const PROJECTS_STORE = "projects";
const META_STORE = "meta";
const LAST_PROJECT_KEY = "lastActiveProjectId";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PROJECTS_STORE)) {
        const store = db.createObjectStore(PROJECTS_STORE, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: "key" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function createEmptyProject(name = "Untitled Wedding Card"): WeddingProject {
  const now = Date.now();
  return {
    id: `proj-${now}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    createdAt: now,
    updatedAt: now,
    activeTemplateId: null,
    templates: [],
    textLayers: [],
    bulkNames: [],
    exportSettings: { ...DEFAULT_EXPORT_SETTINGS },
  };
}

export async function saveProject(project: WeddingProject): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([PROJECTS_STORE, META_STORE], "readwrite");
    const updated: WeddingProject = { ...project, updatedAt: Date.now() };
    tx.objectStore(PROJECTS_STORE).put(updated);
    tx.objectStore(META_STORE).put({ key: LAST_PROJECT_KEY, value: updated.id });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getProject(id: string): Promise<WeddingProject | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROJECTS_STORE, "readonly");
    const req = tx.objectStore(PROJECTS_STORE).get(id);
    req.onsuccess = () => resolve((req.result as WeddingProject) || null);
    req.onerror = () => reject(req.error);
  });
}

export async function listProjects(): Promise<WeddingProject[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROJECTS_STORE, "readonly");
    const req = tx.objectStore(PROJECTS_STORE).getAll();
    req.onsuccess = () => {
      const list = (req.result as WeddingProject[]) || [];
      list.sort((a, b) => b.updatedAt - a.updatedAt);
      resolve(list);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function deleteProject(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROJECTS_STORE, "readwrite");
    tx.objectStore(PROJECTS_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function duplicateProject(id: string): Promise<WeddingProject | null> {
  const source = await getProject(id);
  if (!source) return null;
  const now = Date.now();
  const copy: WeddingProject = {
    ...source,
    id: `proj-${now}-${Math.random().toString(36).slice(2, 7)}`,
    name: `${source.name} (Copy)`,
    createdAt: now,
    updatedAt: now,
  };
  await saveProject(copy);
  return copy;
}

export async function getLastActiveProjectId(): Promise<string | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(META_STORE, "readonly");
    const req = tx.objectStore(META_STORE).get(LAST_PROJECT_KEY);
    req.onsuccess = () =>
      resolve((req.result as { key: string; value: string } | undefined)?.value || null);
    req.onerror = () => reject(req.error);
  });
}

export async function setLastActiveProjectId(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(META_STORE, "readwrite");
    tx.objectStore(META_STORE).put({ key: LAST_PROJECT_KEY, value: id });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllLocalData(): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([PROJECTS_STORE, META_STORE], "readwrite");
    tx.objectStore(PROJECTS_STORE).clear();
    tx.objectStore(META_STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function downloadProjectAsJson(project: WeddingProject): void {
  const json = JSON.stringify(project, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/gi, "-") || "wedding-project"}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function parseProjectFromJsonFile(file: File): Promise<WeddingProject> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<WeddingProject>;
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.templates)) {
    throw new Error("Invalid Wedding Card Studio project JSON file.");
  }
  const now = Date.now();
  return {
    id: `proj-${now}-${Math.random().toString(36).slice(2, 7)}`,
    name: parsed.name || "Imported Project",
    createdAt: now,
    updatedAt: now,
    activeTemplateId: parsed.activeTemplateId ?? parsed.templates[0]?.id ?? null,
    templates: parsed.templates,
    textLayers: Array.isArray(parsed.textLayers) ? parsed.textLayers : [],
    bulkNames: Array.isArray(parsed.bulkNames) ? parsed.bulkNames : [],
    exportSettings: parsed.exportSettings || { ...DEFAULT_EXPORT_SETTINGS },
  };
}
