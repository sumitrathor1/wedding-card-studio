"use client";

import JSZip from "jszip";
import {
  Archive,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  FileText,
  FolderUp,
  Image as ImageIcon,
  Layers,
  Loader2,
  Maximize2,
  Redo2,
  Save,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  UploadCloud,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { FontGallery } from "@/components/fonts/FontGallery";
import { CanvaTextPropertiesPanel } from "@/components/studio/CanvaTextPropertiesPanel";
import { FastInteractiveCanvas } from "@/components/studio/FastInteractiveCanvas";
import { LazyPageThumbnail } from "@/components/studio/LazyPageThumbnail";
import { Badge, Button, Input, Textarea } from "@/components/ui/primitives";
import { BUILT_IN_SAMPLES } from "@/constants/export";
import { parseManualNames, triggerBlobDownload } from "@/lib/bulk/parsers";
import { clearAllMemoryPreviewCaches } from "@/lib/cache/lruPreviewCache";
import { createDefaultTextLayer } from "@/lib/canvas/fabricHelpers";
import { transliterateEnglishToHindi } from "@/lib/fonts/transliterate";
import { measureImageDimensions } from "@/lib/image/templateUtils";
import {
  disposeOpenPdfDocs,
  parseAndCachePdfFile,
} from "@/lib/pdf/pdfEngine";
import { exportCompletePdfWithPdfLib } from "@/lib/pdf/pdfExporter";
import {
  clearAllStudioCaches,
  clearPageBlobCache,
  getStudioProject,
  saveStudioProject,
  StudioAutosaveProject,
  StudioPageMeta,
} from "@/lib/storage/studioCacheDb";
import {
  loadStudioUiPrefs,
  saveStudioUiPrefs,
  StudioUiPrefs,
} from "@/lib/storage/studioPrefs";
import { buildUniqueFilenameBase } from "@/lib/validation/names";
import { TextLayerConfig } from "@/types/canvas";

type LeftTab = StudioUiPrefs["selectedTab"];
type MobileSheetTab =
  | null
  | "pages"
  | "properties"
  | "fonts"
  | "uploads"
  | "export";

const DEFAULT_PROJECT_ID = "mohit-divya-studio-main";

export function CanvaInvitationStudio() {
  const [project, setProject] = useState<StudioAutosaveProject | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<
    "saved" | "saving" | "failed" | "idle"
  >("idle");

  // UI preferences from localStorage (lazy initialized)
  const [leftTab, setLeftTab] = useState<LeftTab>(
    () => loadStudioUiPrefs().selectedTab
  );
  const [zoom, setZoom] = useState<number>(
    () => loadStudioUiPrefs().zoomPreference
  );
  const [snapToCenter, setSnapToCenter] = useState(
    () => loadStudioUiPrefs().snapToCenter
  );
  const [showGuides, setShowGuides] = useState(
    () => loadStudioUiPrefs().showGuides
  );
  const [isPreviewMode, setIsPreviewMode] = useState(false);

  // Mobile UI state
  const [mobileSheet, setMobileSheet] = useState<MobileSheetTab>(null);
  const [mobileStripOpen, setMobileStripOpen] = useState(true);

  // Selection & Undo/Redo history
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const projectRef = useRef<StudioAutosaveProject | null>(null);
  useEffect(() => {
    projectRef.current = project;
  }, [project]);
  const pastRef = useRef<Record<number, TextLayerConfig[]>[]>([]);
  const futureRef = useRef<Record<number, TextLayerConfig[]>[]>([]);
  const [historyState, setHistoryState] = useState({
    canUndo: false,
    canRedo: false,
  });

  // Export & Upload state
  const [uploading, setUploading] = useState(false);
  const [exportProgress, setExportProgress] = useState<{
    running: boolean;
    done: number;
    total: number;
    label: string;
  }>({ running: false, done: 0, total: 0, label: "" });
  const exportCancelRef = useRef(false);
  const [bulkNamesText, setBulkNamesText] = useState(
    "श्रीमान\nराहुल सिंह\nसपरिवार\n---\nश्रीमती पूजा शर्मा\n---\nMr. Mohit Rathor"
  );
  const [bulkTransliterate, setBulkTransliterate] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Restore project on mount
  useEffect(() => {
    const prefs = loadStudioUiPrefs();

    let active = true;
    async function bootstrap() {
      try {
        const targetId = prefs.lastProjectId || DEFAULT_PROJECT_ID;
        const saved = await getStudioProject(targetId);
        if (saved && saved.pages.length > 0 && active) {
          setProject(saved);
          const activeLayers =
            saved.layersByPage[saved.activePageIndex] || [];
          setSelectedLayerId(activeLayers[0]?.id ?? null);
          setSaveStatus("saved");
          return;
        }

        // Bootstrap with the 4 wedding card sample pages without converting all to giant Base64
        const pages: StudioPageMeta[] = await Promise.all(
          BUILT_IN_SAMPLES.map(async (s, idx) => {
            try {
              const dims = await measureImageDimensions(s.url);
              return {
                id: s.id,
                pageNumber: idx + 1,
                title: s.name,
                width: dims.width,
                height: dims.height,
                sourceType: "image" as const,
                imageUrl: s.url,
              };
            } catch {
              return {
                id: s.id,
                pageNumber: idx + 1,
                title: s.name,
                width: 3353,
                height: 2871,
                sourceType: "image" as const,
                imageUrl: s.url,
              };
            }
          })
        );

        const firstLayer = createDefaultTextLayer(
          {
            id: pages[0].id,
            name: pages[0].title,
            dataUrl: "",
            width: pages[0].width,
            height: pages[0].height,
            mimeType: "image/jpeg",
            createdAt: Date.now(),
          },
          { text: "श्री राहुल सिंह" }
        );

        const initialProject: StudioAutosaveProject = {
          id: DEFAULT_PROJECT_ID,
          name: "Mohit & Divya Wedding Card",
          activeDocId: null,
          targetPageIndex: 0,
          activePageIndex: 0,
          pages,
          layersByPage: { 0: [firstLayer] },
          updatedAt: Date.now(),
        };

        if (active) {
          setProject(initialProject);
          setSelectedLayerId(firstLayer.id);
          await saveStudioProject(initialProject);
          saveStudioUiPrefs({ lastProjectId: initialProject.id });
          setSaveStatus("saved");
        }
      } catch {
        if (active) setSaveStatus("failed");
      } finally {
        if (active) setLoading(false);
      }
    }

    bootstrap();
    return () => {
      active = false;
      disposeOpenPdfDocs();
      clearAllMemoryPreviewCaches();
    };
  }, []);

  // Debounced independent autosave to IndexedDB
  const scheduleAutosave = useCallback((nextProj: StudioAutosaveProject) => {
    setSaveStatus("saving");
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(async () => {
      try {
        await saveStudioProject(nextProj);
        setSaveStatus("saved");
      } catch {
        setSaveStatus("failed");
      }
    }, 450);
  }, []);

  const updateProject = useCallback(
    (
      updater: (prev: StudioAutosaveProject) => StudioAutosaveProject,
      commitHistory = false
    ) => {
      const current = projectRef.current;
      if (current) {
        if (commitHistory) {
          pastRef.current = [
            ...pastRef.current.slice(-34),
            current.layersByPage,
          ];
          futureRef.current = [];
          setHistoryState({
            canUndo: pastRef.current.length > 0,
            canRedo: false,
          });
        }
        const next = updater(current);
        projectRef.current = next;
        setProject(next);
        scheduleAutosave(next);
        return;
      }
      setProject((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        scheduleAutosave(next);
        return next;
      });
    },
    [scheduleAutosave]
  );

  const handleManualSave = async () => {
    if (!project) return;
    setSaveStatus("saving");
    try {
      await saveStudioProject(project);
      setSaveStatus("saved");
    } catch {
      setSaveStatus("failed");
    }
  };

  const handleUndo = useCallback(() => {
    if (pastRef.current.length === 0 || !project) return;
    const prevLayers = pastRef.current[pastRef.current.length - 1];
    pastRef.current = pastRef.current.slice(0, -1);
    futureRef.current = [project.layersByPage, ...futureRef.current];
    setHistoryState({
      canUndo: pastRef.current.length > 0,
      canRedo: futureRef.current.length > 0,
    });
    updateProject((curr) => ({ ...curr, layersByPage: prevLayers }), false);
  }, [project, updateProject]);

  const handleRedo = useCallback(() => {
    if (futureRef.current.length === 0 || !project) return;
    const nextLayers = futureRef.current[0];
    futureRef.current = futureRef.current.slice(1);
    pastRef.current = [...pastRef.current, project.layersByPage];
    setHistoryState({
      canUndo: pastRef.current.length > 0,
      canRedo: futureRef.current.length > 0,
    });
    updateProject((curr) => ({ ...curr, layersByPage: nextLayers }), false);
  }, [project, updateProject]);

  // Global keyboard shortcuts (Ctrl+Z, Ctrl+Shift+Z, Ctrl+S)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleManualSave();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Upload PDF or Image(s)
  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || !project) return;
    setUploading(true);
    try {
      const first = files[0];
      if (first.type === "application/pdf" || first.name.toLowerCase().endsWith(".pdf")) {
        const { docId, pages } = await parseAndCachePdfFile(first);
        if (pages.length > 0) {
          const defaultLayer = createDefaultTextLayer(
            {
              id: pages[0].id,
              name: pages[0].title,
              dataUrl: "",
              width: pages[0].width,
              height: pages[0].height,
              mimeType: "application/pdf",
              createdAt: Date.now(),
            },
            { text: "श्रीमान\nराहुल सिंह\nसपरिवार" }
          );
          updateProject(
            (prev) => ({
              ...prev,
              name: first.name.replace(/\.pdf$/i, ""),
              activeDocId: docId,
              pages,
              activePageIndex: 0,
              targetPageIndex: 0,
              layersByPage: { 0: [defaultLayer] },
            }),
            true
          );
          setSelectedLayerId(defaultLayer.id);
        }
        return;
      }

      // Image upload(s)
      const addedPages: StudioPageMeta[] = [];
      for (const f of Array.from(files)) {
        if (!f.type.startsWith("image/")) continue;
        const url = URL.createObjectURL(f);
        const dims = await measureImageDimensions(url);
        // Persist uploaded image to server /api/upload if available, else keep data URL
        let storedUrl = url;
        try {
          const fd = new FormData();
          fd.append("file", f);
          const r = await fetch("/api/upload", { method: "POST", body: fd });
          const d = await r.json();
          if (r.ok && d.url) {
            storedUrl = d.url;
            URL.revokeObjectURL(url);
          }
        } catch {
          // Keep local objectUrl
        }
        addedPages.push({
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          pageNumber: (project.pages.length || 0) + addedPages.length + 1,
          title: f.name.replace(/\.[^/.]+$/, ""),
          width: dims.width,
          height: dims.height,
          sourceType: "image",
          imageUrl: storedUrl,
        });
      }

      if (addedPages.length > 0) {
        updateProject(
          (prev) => ({
            ...prev,
            pages: [...prev.pages, ...addedPages].map((p, idx) => ({
              ...p,
              pageNumber: idx + 1,
            })),
            activePageIndex: prev.pages.length,
          }),
          true
        );
      }
    } finally {
      setUploading(false);
    }
  };

  // Single PDF Export via pdf-lib (lossless original pages + overlay ONLY on targetPageIndex)
  const buildPdfFilename = (proj: StudioAutosaveProject) => {
    const guestText =
      proj.layersByPage[proj.targetPageIndex]?.[0]?.text || "";
    const firstLine = guestText.split(/\r?\n/)[0]?.trim() || "";
    const safeGuest = firstLine
      .replace(/[\\/:*?"<>|]+/g, "")
      .replace(/\s+/g, "-")
      .slice(0, 40);
    const base =
      proj.name.toLowerCase().replace(/[^a-z0-9]+/gi, "-") || "wedding-card";
    return safeGuest ? `${base}-${safeGuest}.pdf` : `${base}.pdf`;
  };

  const handleDownloadPdf = async (shareDirect = false) => {
    if (!project || project.pages.length === 0) return;
    exportCancelRef.current = false;
    setExportProgress({
      running: true,
      done: 0,
      total: project.pages.length,
      label: "Building PDF...",
    });

    try {
      const pdfBytes = await exportCompletePdfWithPdfLib({
        pages: project.pages,
        layersByPage: project.layersByPage,
        targetPageIndex: project.targetPageIndex,
        onProgress: (done, total) =>
          setExportProgress({
            running: true,
            done,
            total,
            label: `Applying page ${done}/${total}...`,
          }),
        isCancelled: () => exportCancelRef.current,
      });

      const filename = buildPdfFilename(project);
      const blob = new Blob([pdfBytes as BlobPart], {
        type: "application/pdf",
      });

      if (shareDirect && typeof navigator !== "undefined" && "share" in navigator) {
        const file = new File([blob], filename, { type: "application/pdf" });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: project.name,
          });
          return;
        }
      }

      triggerBlobDownload(blob, filename);
    } finally {
      setExportProgress({ running: false, done: 0, total: 0, label: "" });
    }
  };

  // Bulk PDF ZIP Export (separated by "---" for multiline blocks, or one line per guest)
  const handleBulkExportZip = async () => {
    if (!project || project.pages.length === 0) return;
    const blocks = bulkNamesText.includes("---")
      ? bulkNamesText
        .split("---")
        .map((b) => b.trim())
        .filter(Boolean)
      : parseManualNames(bulkNamesText)
        .filter((r) => !r.isEmpty)
        .map((r) => r.name);

    if (blocks.length === 0) return;

    exportCancelRef.current = false;
    setExportProgress({
      running: true,
      done: 0,
      total: blocks.length,
      label: "Generating bulk PDFs...",
    });

    const zip = new JSZip();
    const used = new Map<string, number>();

    try {
      for (let i = 0; i < blocks.length; i++) {
        if (exportCancelRef.current) break;
        const raw = blocks[i];
        const finalName = bulkTransliterate
          ? raw
            .split(/\r?\n/)
            .map((l) => transliterateEnglishToHindi(l))
            .join("\n")
          : raw;

        const bytes = await exportCompletePdfWithPdfLib({
          pages: project.pages,
          layersByPage: project.layersByPage,
          targetPageIndex: project.targetPageIndex,
          overrideTargetName: finalName,
        });

        const filename = buildUniqueFilenameBase(
          "invitation-{name}",
          finalName.split("\n")[0] || "guest",
          used
        );
        zip.file(`${filename}.pdf`, bytes);

        setExportProgress({
          running: true,
          done: i + 1,
          total: blocks.length,
          label: `Generated ${i + 1}/${blocks.length}`,
        });
        await new Promise((r) => setTimeout(r, 15));
      }

      if (!exportCancelRef.current) {
        const zipBlob = await zip.generateAsync({ type: "blob" });
        triggerBlobDownload(zipBlob, "Mohit-Divya-Invitations-ZIP.zip");
      }
    } finally {
      setExportProgress({ running: false, done: 0, total: 0, label: "" });
    }
  };

  if (loading || !project) {
    return (
      <div className="h-[calc(100vh-3.5rem)] flex items-center justify-center bg-[#eae4dc]">
        <div className="flex items-center gap-2 text-sm text-[#641E32]">
          <Loader2 className="w-5 h-5 animate-spin" />
          Loading Canva Invitation Studio...
        </div>
      </div>
    );
  }

  const activePage = project.pages[project.activePageIndex] ?? null;
  const activePageLayers = project.layersByPage[project.activePageIndex] ?? [];
  const activeLayer =
    activePageLayers.find((l) => l.id === selectedLayerId) ??
    activePageLayers[0] ??
    null;

  const setLayersForActivePage = (
    nextLayers: TextLayerConfig[],
    commitHistory = true
  ) => {
    updateProject(
      (prev) => ({
        ...prev,
        layersByPage: {
          ...prev.layersByPage,
          [prev.activePageIndex]: nextLayers,
        },
      }),
      commitHistory
    );
  };

  const handleAddLayer = () => {
    if (!activePage) return;
    const created = createDefaultTextLayer(
      {
        id: activePage.id,
        name: activePage.title,
        dataUrl: "",
        width: activePage.width,
        height: activePage.height,
        mimeType: "image/jpeg",
        createdAt: Date.now(),
      },
      {
        text: "श्रीमान\nराहुल सिंह\nसपरिवार",
      }
    );
    setLayersForActivePage([...activePageLayers, created], true);
    setSelectedLayerId(created.id);
  };

  const handleUpdateLayer = (
    id: string,
    patch: Partial<TextLayerConfig>,
    commitHistory = true
  ) => {
    setLayersForActivePage(
      activePageLayers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
      commitHistory
    );
  };

  const handleDuplicateLayer = (id: string) => {
    const src = activePageLayers.find((l) => l.id === id);
    if (!src) return;
    const copy: TextLayerConfig = {
      ...src,
      id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      left: src.left + 30,
      top: src.top + 40,
      locked: false,
    };
    setLayersForActivePage([...activePageLayers, copy], true);
    setSelectedLayerId(copy.id);
  };

  const handleDeleteLayer = (id: string) => {
    const next = activePageLayers.filter((l) => l.id !== id);
    setLayersForActivePage(next, true);
    if (selectedLayerId === id) setSelectedLayerId(next[0]?.id ?? null);
  };

  const handleResetPosition = (id: string) => {
    if (!activePage) return;
    const def = createDefaultTextLayer({
      id: activePage.id,
      name: activePage.title,
      dataUrl: "",
      width: activePage.width,
      height: activePage.height,
      mimeType: "image/jpeg",
      createdAt: Date.now(),
    });
    handleUpdateLayer(
      id,
      {
        left: def.left,
        top: def.top,
        angle: def.angle,
        fontSize: def.fontSize,
        width: 0,
        height: 0,
      },
      true
    );
  };

  const handleSelectPage = (idx: number) => {
    updateProject(
      (prev) => ({ ...prev, activePageIndex: idx }),
      false
    );
    const pageLayers = project.layersByPage[idx] ?? [];
    setSelectedLayerId(pageLayers[0]?.id ?? null);
  };

  const handleClearCache = async () => {
    clearAllMemoryPreviewCaches();
    await clearPageBlobCache();
    alert("Preview cache cleared! Your saved text & project remain intact.");
  };

  const zoomDisplayLabel =
    zoom === 0
      ? "Fit"
      : zoom === -1
        ? "Width"
        : `${Math.round(zoom * 100)}%`;

  const leftTabs: Array<{ id: LeftTab; label: string; icon: typeof Layers }> = [
    { id: "pages", label: "Pages", icon: FileText },
    { id: "templates", label: "Templates", icon: ImageIcon },
    { id: "text", label: "Text", icon: Type },
    { id: "fonts", label: "Fonts", icon: Sparkles },
    { id: "uploads", label: "Uploads", icon: FolderUp },
    { id: "layers", label: "Layers", icon: Layers },
  ];

  return (
    <div className="h-[calc(100dvh-3.5rem)] flex flex-col overflow-hidden bg-[#eae4dc] -m-4 sm:-m-6">
      {/* Hidden File Input for PDF / Image Upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,image/png,image/jpeg,image/webp"
        multiple
        className="hidden"
        onChange={(e) => {
          handleUploadFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {/* TOP TOOLBAR */}
      <header className="h-13 shrink-0 bg-white border-b border-[#D6B879]/35 px-2.5 sm:px-4 flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-[#641E32] hover:bg-[#F5EDE2] shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden md:inline">Dashboard</span>
          </Link>

          <Input
            value={project.name}
            onChange={(e) =>
              updateProject((p) => ({ ...p, name: e.target.value }), false)
            }
            className="h-8 max-w-[130px] sm:max-w-[210px] text-xs font-semibold border-transparent hover:border-zinc-200 bg-transparent"
          />

          <span className="hidden xl:inline-flex items-center gap-1 text-[11px] text-zinc-500 shrink-0">
            {saveStatus === "saving" && "Saving..."}
            {saveStatus === "saved" && (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Saved
              </>
            )}
            {saveStatus === "failed" && (
              <span className="text-red-600">Save Failed</span>
            )}
          </span>
        </div>

        {/* Center Undo/Redo & Zoom */}
        <div className="flex items-center gap-1">
          <Button
            size="icon"
            variant="ghost"
            disabled={!historyState.canUndo}
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-4 h-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            disabled={!historyState.canRedo}
            onClick={handleRedo}
            title="Redo (Ctrl+Shift+Z)"
          >
            <Redo2 className="w-4 h-4" />
          </Button>

          <div className="hidden sm:flex items-center gap-0.5 border-l border-zinc-200 pl-1.5 ml-1">
            <Button
              size="icon"
              variant="ghost"
              title="Zoom Out"
              onClick={() =>
                setZoom((z) => {
                  const base = z <= 0 ? 0.35 : z;
                  const next = Math.max(0.1, Number((base - 0.1).toFixed(2)));
                  saveStudioUiPrefs({ zoomPreference: next });
                  return next;
                })
              }
            >
              <ZoomOut className="w-4 h-4" />
            </Button>
            <span className="text-xs font-medium w-12 text-center tabular-nums">
              {zoomDisplayLabel}
            </span>
            <Button
              size="icon"
              variant="ghost"
              title="Zoom In"
              onClick={() =>
                setZoom((z) => {
                  const base = z <= 0 ? 0.35 : z;
                  const next = Math.min(2.5, Number((base + 0.1).toFixed(2)));
                  saveStudioUiPrefs({ zoomPreference: next });
                  return next;
                })
              }
            >
              <ZoomIn className="w-4 h-4" />
            </Button>
            <Button
              size="sm"
              variant={zoom === 0 ? "secondary" : "ghost"}
              onClick={() => {
                setZoom(0);
                saveStudioUiPrefs({ zoomPreference: 0 });
              }}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Fit</span>
            </Button>
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant={isPreviewMode ? "secondary" : "outline"}
            onClick={() => setIsPreviewMode((p) => !p)}
          >
            {isPreviewMode ? (
              <EyeOff className="w-3.5 h-3.5" />
            ) : (
              <Eye className="w-3.5 h-3.5" />
            )}
            <span className="hidden md:inline">
              {isPreviewMode ? "Edit" : "Preview"}
            </span>
          </Button>

          <Button
            size="icon"
            variant="outline"
            onClick={handleManualSave}
            title="Save Project (Ctrl+S)"
            className="hidden sm:inline-flex"
          >
            <Save className="w-4 h-4" />
          </Button>

          <Button
            size="sm"
            variant="primary"
            disabled={exportProgress.running || project.pages.length === 0}
            onClick={() => void handleDownloadPdf(false)}
          >
            {exportProgress.running ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">Download PDF</span>
          </Button>
        </div>
      </header>

      {/* Export Progress Bar (when running) */}
      {exportProgress.running && (
        <div className="bg-[#451526] text-white px-4 py-1.5 flex items-center justify-between text-xs z-20">
          <span>
            {exportProgress.label} ({exportProgress.done}/{exportProgress.total})
          </span>
          <button
            type="button"
            onClick={() => {
              exportCancelRef.current = true;
            }}
            className="underline text-[#D6B879] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {/* DESKTOP & MOBILE WORKSPACE */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* DESKTOP LEFT ICON RAIL */}
        <nav className="hidden lg:flex w-16 shrink-0 bg-white border-r border-zinc-200 flex-col items-center py-2.5 gap-1">
          {leftTabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setLeftTab(id);
                saveStudioUiPrefs({ selectedTab: id });
              }}
              className={`w-13 py-2 rounded-xl flex flex-col items-center gap-1 text-[10px] font-medium cursor-pointer transition-colors ${leftTab === id
                ? "bg-[#FFF9F0] text-[#641E32] font-semibold"
                : "text-zinc-500 hover:bg-zinc-100"
                }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        {/* DESKTOP LEFT DRAWER */}
        <aside className="hidden lg:flex w-76 shrink-0 bg-white border-r border-zinc-200 flex-col overflow-hidden">
          <div className="px-4 py-2.5 border-b border-zinc-100 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#641E32]">
              {leftTab}
            </span>
            <button
              type="button"
              onClick={handleClearCache}
              className="text-[11px] text-zinc-400 hover:text-zinc-700 cursor-pointer"
            >
              Clear Cache
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
            {leftTab === "pages" && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-zinc-500">
                    {project.pages.length} Page(s) • Name on P
                    {project.targetPageIndex + 1}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    Upload PDF/Img
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {project.pages.map((p, idx) => (
                    <LazyPageThumbnail
                      key={p.id}
                      page={p}
                      isActive={idx === project.activePageIndex}
                      isTarget={idx === project.targetPageIndex}
                      onSelect={() => handleSelectPage(idx)}
                      onSetTarget={() => {
                        updateProject(
                          (prev) => ({
                            ...prev,
                            targetPageIndex: idx,
                            activePageIndex: idx,
                          }),
                          false
                        );
                      }}
                    />
                  ))}
                </div>
              </>
            )}

            {leftTab === "templates" && (
              <div className="space-y-3">
                <p className="text-xs text-zinc-500">
                  Built-in Mohit &amp; Divya card templates. Click to switch or
                  reset.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={async () => {
                    await clearAllStudioCaches();
                    window.location.reload();
                  }}
                >
                  Restore Default 4 Sample Pages
                </Button>
              </div>
            )}

            {leftTab === "text" && (
              <div className="space-y-3">
                <Button
                  variant="primary"
                  className="w-full"
                  onClick={handleAddLayer}
                >
                  <Type className="w-4 h-4" />
                  Add Multiline Guest Name
                </Button>
                <div className="pt-2 border-t border-zinc-200 space-y-2">
                  <p className="text-xs font-semibold text-[#641E32]">
                    Bulk Multi-Page PDF ZIP
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Separate multiline guest names with <code>---</code> or one
                    name per line.
                  </p>
                  <Textarea
                    rows={5}
                    value={bulkNamesText}
                    onChange={(e) => setBulkNamesText(e.target.value)}
                  />
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bulkTransliterate}
                      onChange={(e) => setBulkTransliterate(e.target.checked)}
                    />
                    Auto-transliterate English → हिंदी
                  </label>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-full"
                    disabled={exportProgress.running}
                    onClick={handleBulkExportZip}
                  >
                    <Archive className="w-3.5 h-3.5" />
                    Export Bulk PDF ZIP
                  </Button>
                </div>
              </div>
            )}

            {leftTab === "fonts" && (
              <FontGallery
                compact
                selectedFontFamily={activeLayer?.fontFamily ?? "Kalam"}
                previewText={activeLayer?.text ?? "श्री राहुल सिंह"}
                onSelectFont={(fontFamily, defaultWeight) => {
                  if (activeLayer) {
                    handleUpdateLayer(
                      activeLayer.id,
                      { fontFamily, fontWeight: defaultWeight },
                      true
                    );
                  }
                }}
              />
            )}

            {leftTab === "uploads" && (
              <div className="space-y-3">
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-xl border-2 border-dashed border-[#D6B879] bg-[#FFF9F0] p-6 text-center cursor-pointer hover:bg-[#F5EDE2]"
                >
                  {uploading ? (
                    <Loader2 className="w-7 h-7 animate-spin text-[#641E32] mx-auto mb-2" />
                  ) : (
                    <UploadCloud className="w-7 h-7 text-[#641E32] mx-auto mb-2" />
                  )}
                  <p className="text-xs font-semibold text-[#641E32]">
                    Upload Multi-Page PDF or Card Images
                  </p>
                  <p className="text-[11px] text-zinc-500 mt-1">
                    Original PDF bytes are preserved untouched in IndexedDB.
                  </p>
                </div>
              </div>
            )}

            {leftTab === "layers" && (
              <div className="space-y-2">
                {activePageLayers.length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    No text layers on Page {project.activePageIndex + 1}.
                  </p>
                ) : (
                  activePageLayers.map((l, i) => (
                    <div
                      key={l.id}
                      onClick={() => setSelectedLayerId(l.id)}
                      className={`p-2.5 rounded-xl border text-xs flex items-center justify-between cursor-pointer ${selectedLayerId === l.id
                        ? "border-[#641E32] bg-[#FFF9F0]"
                        : "border-zinc-200 bg-white"
                        }`}
                    >
                      <span className="truncate font-medium">
                        {i + 1}. {l.text.split("\n")[0] || "(Empty)"}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteLayer(l.id);
                        }}
                        className="text-zinc-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </aside>

        {/* CENTER INTERACTIVE CANVAS */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
          {/* Mobile Collapsible Page Thumbnails */}
          <div className="lg:hidden bg-white border-b border-zinc-200">
            <button
              type="button"
              onClick={() => setMobileStripOpen((s) => !s)}
              className="w-full px-3 py-1.5 flex items-center justify-between text-xs font-medium text-[#641E32]"
            >
              <span>
                Page {project.activePageIndex + 1} of {project.pages.length} •{" "}
                {project.activePageIndex === project.targetPageIndex
                  ? "Name Printed Here"
                  : "Original Page"}
              </span>
              {mobileStripOpen ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
            {mobileStripOpen && (
              <div className="flex gap-2 overflow-x-auto px-3 pb-2">
                {project.pages.map((p, idx) => (
                  <div key={p.id} className="w-24 shrink-0">
                    <LazyPageThumbnail
                      page={p}
                      isActive={idx === project.activePageIndex}
                      isTarget={idx === project.targetPageIndex}
                      onSelect={() => handleSelectPage(idx)}
                      onSetTarget={() => {
                        updateProject(
                          (prev) => ({
                            ...prev,
                            targetPageIndex: idx,
                            activePageIndex: idx,
                          }),
                          false
                        );
                      }}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <FastInteractiveCanvas
            page={activePage}
            layers={
              project.activePageIndex === project.targetPageIndex
                ? activePageLayers
                : []
            }
            selectedLayerId={selectedLayerId}
            isPreviewMode={isPreviewMode}
            zoom={zoom}
            snapToCenter={snapToCenter}
            showGuides={showGuides}
            onZoomChange={(next) => {
              setZoom(next);
              saveStudioUiPrefs({ zoomPreference: next });
            }}
            onSelectLayer={setSelectedLayerId}
            onChangeLayers={setLayersForActivePage}
          />

          {/* Non-target page banner */}
          {activePage &&
            project.activePageIndex !== project.targetPageIndex && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-zinc-900/85 text-white text-xs flex items-center gap-2 shadow-lg z-20">
                <span>Original page (unchanged)</span>
                <button
                  type="button"
                  onClick={() =>
                    updateProject(
                      (prev) => ({
                        ...prev,
                        targetPageIndex: prev.activePageIndex,
                      }),
                      false
                    )
                  }
                  className="underline text-[#D6B879] cursor-pointer"
                >
                  Print Name Here Instead
                </button>
              </div>
            )}
        </main>

        {/* DESKTOP RIGHT SIDEBAR (Text Properties) */}
        <aside className="hidden lg:flex w-84 shrink-0 bg-white border-l border-zinc-200 flex-col overflow-hidden">
          <div className="px-4 py-2.5 border-b border-zinc-100 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#641E32] flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5" />
              Text Properties
            </span>
            <Badge variant="rose">
              Page {project.targetPageIndex + 1}
            </Badge>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            <CanvaTextPropertiesPanel
              page={activePage}
              layers={activePageLayers}
              selectedLayerId={selectedLayerId}
              snapToCenter={snapToCenter}
              onToggleSnap={(v) => {
                setSnapToCenter(v);
                setShowGuides(v);
                saveStudioUiPrefs({ snapToCenter: v, showGuides: v });
              }}
              onSelectLayer={setSelectedLayerId}
              onAddLayer={handleAddLayer}
              onUpdateLayer={handleUpdateLayer}
              onDuplicateLayer={handleDuplicateLayer}
              onDeleteLayer={handleDeleteLayer}
              onResetPosition={handleResetPosition}
            />
          </div>
        </aside>
      </div>

      {/* MOBILE BOTTOM EDITING TOOLBAR */}
      <footer className="lg:hidden shrink-0 bg-white border-t border-zinc-200 px-1 pt-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] flex items-center justify-around gap-0.5 z-30 shadow-[0_-2px_10px_rgba(0,0,0,0.05)]">
        {(
          [
            { id: "properties", label: "Text & Pos", icon: Sliders },
            { id: "pages", label: "Pages", icon: FileText },
            { id: "fonts", label: "Fonts", icon: Sparkles },
            { id: "uploads", label: "Upload", icon: UploadCloud },
            { id: "export", label: "Export", icon: Download },
          ] as Array<{ id: Exclude<MobileSheetTab, null>; label: string; icon: typeof Sliders }>
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() =>
              setMobileSheet((curr) => (curr === id ? null : id))
            }
            className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[11px] font-medium min-w-0 transition-colors ${mobileSheet === id
              ? "text-[#641E32] bg-[#FFF9F0] font-semibold"
              : "text-zinc-600 hover:bg-zinc-50"
              }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="truncate max-w-full">{label}</span>
          </button>
        ))}
      </footer>

      {/* MOBILE BOTTOM SHEET */}
      {mobileSheet && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/40"
          onClick={() => setMobileSheet(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-3xl shadow-2xl max-h-[82dvh] flex flex-col overflow-hidden border-t border-[#D6B879]/40 pb-[env(safe-area-inset-bottom)]"
          >
            <div className="px-4 py-3 border-b border-zinc-100 flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#641E32] capitalize">
                {mobileSheet === "properties"
                  ? "Text & Position"
                  : mobileSheet}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!historyState.canUndo}
                  onClick={handleUndo}
                  title="Undo"
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs font-medium text-zinc-700 disabled:opacity-35"
                >
                  <Undo2 className="w-3.5 h-3.5" /> Undo
                </button>
                <button
                  type="button"
                  disabled={!historyState.canRedo}
                  onClick={handleRedo}
                  title="Redo"
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs font-medium text-zinc-700 disabled:opacity-35"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setMobileSheet(null)}
                  className="p-1.5 rounded-full bg-zinc-100 text-zinc-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {mobileSheet === "properties" && (
                <CanvaTextPropertiesPanel
                  page={activePage}
                  layers={activePageLayers}
                  selectedLayerId={selectedLayerId}
                  snapToCenter={snapToCenter}
                  onToggleSnap={(v) => {
                    setSnapToCenter(v);
                    setShowGuides(v);
                    saveStudioUiPrefs({ snapToCenter: v, showGuides: v });
                  }}
                  onSelectLayer={setSelectedLayerId}
                  onAddLayer={handleAddLayer}
                  onUpdateLayer={handleUpdateLayer}
                  onDuplicateLayer={handleDuplicateLayer}
                  onDeleteLayer={handleDeleteLayer}
                  onResetPosition={handleResetPosition}
                />
              )}

              {mobileSheet === "pages" && (
                <div className="grid grid-cols-2 gap-3">
                  {project.pages.map((p, idx) => (
                    <LazyPageThumbnail
                      key={p.id}
                      page={p}
                      isActive={idx === project.activePageIndex}
                      isTarget={idx === project.targetPageIndex}
                      onSelect={() => {
                        handleSelectPage(idx);
                        setMobileSheet(null);
                      }}
                      onSetTarget={() => {
                        updateProject(
                          (prev) => ({
                            ...prev,
                            targetPageIndex: idx,
                            activePageIndex: idx,
                          }),
                          false
                        );
                        setMobileSheet(null);
                      }}
                    />
                  ))}
                </div>
              )}

              {mobileSheet === "fonts" && (
                <FontGallery
                  compact
                  selectedFontFamily={activeLayer?.fontFamily ?? "Kalam"}
                  previewText={activeLayer?.text ?? "श्री राहुल सिंह"}
                  onSelectFont={(fontFamily, defaultWeight) => {
                    if (activeLayer) {
                      handleUpdateLayer(
                        activeLayer.id,
                        { fontFamily, fontWeight: defaultWeight },
                        true
                      );
                    }
                    setMobileSheet(null);
                  }}
                />
              )}

              {mobileSheet === "uploads" && (
                <div className="space-y-3">
                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full"
                    onClick={() => {
                      fileInputRef.current?.click();
                      setMobileSheet(null);
                    }}
                  >
                    <UploadCloud className="w-4 h-4" />
                    Choose PDF or Image File
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={handleClearCache}
                  >
                    Clear Preview Cache
                  </Button>
                </div>
              )}

              {mobileSheet === "export" && (
                <div className="space-y-3">
                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full"
                    onClick={() => {
                      setMobileSheet(null);
                      void handleDownloadPdf(false);
                    }}
                  >
                    <Download className="w-4 h-4" />
                    Download Complete PDF
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    className="w-full"
                    onClick={() => {
                      setMobileSheet(null);
                      void handleDownloadPdf(true);
                    }}
                  >
                    Share PDF (WhatsApp)
                  </Button>
                  <Textarea
                    rows={4}
                    value={bulkNamesText}
                    onChange={(e) => setBulkNamesText(e.target.value)}
                  />
                  <Button
                    variant="secondary"
                    className="w-full"
                    onClick={() => {
                      setMobileSheet(null);
                      handleBulkExportZip();
                    }}
                  >
                    <Archive className="w-4 h-4" />
                    Export Bulk PDF ZIP
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
