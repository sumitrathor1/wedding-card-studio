"use client";

import {
  Check,
  Download,
  Eye,
  EyeOff,
  FileJson,
  FolderOpen,
  Home,
  Image as ImageIcon,
  Layers,
  Loader2,
  PenTool,
  Redo2,
  Sliders,
  Sparkles,
  Type,
  Undo2,
  Users,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BulkGeneratorPanel } from "@/components/bulk/BulkGeneratorPanel";
import { WeddingCanvas } from "@/components/canvas/WeddingCanvas";
import { TextPropertiesPanel } from "@/components/editor/TextPropertiesPanel";
import { ExportPanel } from "@/components/export/ExportPanel";
import { FontGallery } from "@/components/fonts/FontGallery";
import { TemplateManagerPanel } from "@/components/templates/TemplateManagerPanel";
import { Button, Input } from "@/components/ui/primitives";
import { useHistory } from "@/hooks/useHistory";
import { useProjectStorage } from "@/hooks/useProjectStorage";
import { createDefaultTextLayer } from "@/lib/canvas/fabricHelpers";
import { exportSingleCard } from "@/lib/export/exportUtils";
import {
  downloadProjectAsJson,
  parseProjectFromJsonFile,
} from "@/lib/storage/indexedDb";
import { TextLayerConfig } from "@/types/canvas";
import { CardTemplate } from "@/types/template";

type LeftTab = "templates" | "text" | "fonts" | "bulk" | "export";

interface StudioWorkspaceProps {
  initialProjectId?: string | null;
  initialTab?: LeftTab;
}

export function StudioWorkspace({
  initialProjectId,
  initialTab = "templates",
}: StudioWorkspaceProps) {
  const {
    project,
    isLoading,
    saveStatus,
    updateProject,
    importProject,
  } = useProjectStorage(initialProjectId);

  const [leftTab, setLeftTab] = useState<LeftTab>(initialTab);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [zoom, setZoom] = useState(0); // 0 = auto fit
  const [mobilePanel, setMobilePanel] = useState<"canvas" | "tools" | "style">(
    "canvas"
  );
  const [isQuickExporting, setIsQuickExporting] = useState(false);

  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const { canUndo, canRedo, commit, reset, undo, redo } = useHistory({
    textLayers: [],
    activeTemplateId: null,
  });

  // Sync history baseline when project loads
  const initializedProjectIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (project && initializedProjectIdRef.current !== project.id) {
      initializedProjectIdRef.current = project.id;
      reset({
        textLayers: project.textLayers,
        activeTemplateId: project.activeTemplateId,
      });
      setSelectedLayerId(project.textLayers[0]?.id ?? null);
    }
  }, [project, reset]);

  const activeTemplate = useMemo<CardTemplate | null>(() => {
    if (!project) return null;
    return (
      project.templates.find((t) => t.id === project.activeTemplateId) ??
      project.templates[0] ??
      null
    );
  }, [project]);

  const activeLayer = useMemo(() => {
    if (!project) return null;
    return (
      project.textLayers.find((l) => l.id === selectedLayerId) ??
      project.textLayers[0] ??
      null
    );
  }, [project, selectedLayerId]);

  const applySnapshot = useCallback(
    (
      textLayers: TextLayerConfig[],
      activeTemplateId: string | null,
      commitHistory = true
    ) => {
      updateProject((prev) => ({
        ...prev,
        textLayers,
        activeTemplateId,
      }));
      if (commitHistory) {
        commit({ textLayers, activeTemplateId });
      }
    },
    [updateProject, commit]
  );

  const handleLayersChange = useCallback(
    (nextLayers: TextLayerConfig[], commitHistory = true) => {
      if (!project) return;
      applySnapshot(nextLayers, project.activeTemplateId, commitHistory);
    },
    [project, applySnapshot]
  );

  const handleAddLayer = useCallback(() => {
    if (!project) return;
    const newLayer = createDefaultTextLayer(activeTemplate, {
      top: Math.round(
        (activeTemplate?.height ?? 1400) *
          (0.38 + (project.textLayers.length % 4) * 0.08)
      ),
    });
    const next = [...project.textLayers, newLayer];
    applySnapshot(next, project.activeTemplateId, true);
    setSelectedLayerId(newLayer.id);
  }, [project, activeTemplate, applySnapshot]);

  const handleUpdateLayer = useCallback(
    (id: string, patch: Partial<TextLayerConfig>, commitHistory = true) => {
      if (!project) return;
      const next = project.textLayers.map((l) =>
        l.id === id ? { ...l, ...patch } : l
      );
      applySnapshot(next, project.activeTemplateId, commitHistory);
    },
    [project, applySnapshot]
  );

  const handleDuplicateLayer = useCallback(
    (id: string) => {
      if (!project) return;
      const source = project.textLayers.find((l) => l.id === id);
      if (!source) return;
      const copy: TextLayerConfig = {
        ...source,
        id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        left: source.left + 24,
        top: source.top + 36,
        locked: false,
      };
      const next = [...project.textLayers, copy];
      applySnapshot(next, project.activeTemplateId, true);
      setSelectedLayerId(copy.id);
    },
    [project, applySnapshot]
  );

  const handleDeleteLayer = useCallback(
    (id: string) => {
      if (!project) return;
      const next = project.textLayers.filter((l) => l.id !== id);
      applySnapshot(next, project.activeTemplateId, true);
      if (selectedLayerId === id) {
        setSelectedLayerId(next[0]?.id ?? null);
      }
    },
    [project, selectedLayerId, applySnapshot]
  );

  const handleMoveLayer = useCallback(
    (id: string, direction: "forward" | "backward") => {
      if (!project) return;
      const idx = project.textLayers.findIndex((l) => l.id === id);
      if (idx === -1) return;
      const targetIdx = direction === "forward" ? idx + 1 : idx - 1;
      if (targetIdx < 0 || targetIdx >= project.textLayers.length) return;
      const next = [...project.textLayers];
      const [item] = next.splice(idx, 1);
      next.splice(targetIdx, 0, item);
      applySnapshot(next, project.activeTemplateId, true);
    },
    [project, applySnapshot]
  );

  const handleUndo = useCallback(() => {
    const prev = undo();
    if (prev) {
      updateProject((curr) => ({
        ...curr,
        textLayers: prev.textLayers,
        activeTemplateId: prev.activeTemplateId,
      }));
    }
  }, [undo, updateProject]);

  const handleRedo = useCallback(() => {
    const next = redo();
    if (next) {
      updateProject((curr) => ({
        ...curr,
        textLayers: next.textLayers,
        activeTemplateId: next.activeTemplateId,
      }));
    }
  }, [redo, updateProject]);

  // Keyboard shortcuts: Ctrl+Z, Ctrl+Shift+Z, Ctrl+D, Delete
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isInput =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        (e.target as HTMLElement | null)?.isContentEditable;
      if (isInput) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        if (selectedLayerId) handleDuplicateLayer(selectedLayerId);
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedLayerId) {
          e.preventDefault();
          handleDeleteLayer(selectedLayerId);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    handleUndo,
    handleRedo,
    handleDuplicateLayer,
    handleDeleteLayer,
    selectedLayerId,
  ]);

  if (isLoading || !project) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#faf9f7]">
        <div className="flex items-center gap-2.5 text-sm text-zinc-600">
          <Loader2 className="w-5 h-5 animate-spin text-rose-700" />
          Loading Wedding Card Studio...
        </div>
      </div>
    );
  }

  const railItems: Array<{
    id: LeftTab;
    label: string;
    icon: typeof ImageIcon;
  }> = [
    { id: "templates", label: "Templates", icon: ImageIcon },
    { id: "text", label: "Text", icon: Type },
    { id: "fonts", label: "Fonts", icon: Sparkles },
    { id: "bulk", label: "Bulk", icon: Users },
    { id: "export", label: "Export", icon: Download },
  ];

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[#faf9f7]">
      {/* TOP BAR */}
      <header className="h-14 shrink-0 bg-white border-b border-zinc-200 px-3 lg:px-4 flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/"
            className="flex items-center gap-2 text-zinc-900 hover:opacity-80 shrink-0"
            title="Back to Dashboard"
          >
            <div className="w-8 h-8 rounded-lg bg-rose-700 text-white flex items-center justify-center shadow-xs">
              <PenTool className="w-4 h-4" />
            </div>
            <span className="font-semibold text-sm hidden sm:inline">
              Wedding Card Studio
            </span>
          </Link>

          <span className="text-zinc-300 hidden sm:inline">/</span>

          <Input
            value={project.name}
            onChange={(e) =>
              updateProject((prev) => ({ ...prev, name: e.target.value }))
            }
            className="h-8 max-w-[160px] sm:max-w-[220px] text-xs font-medium border-transparent hover:border-zinc-200 focus:border-rose-500 bg-transparent"
          />

          <span className="text-[11px] text-zinc-400 hidden md:inline-flex items-center gap-1 shrink-0">
            {saveStatus === "saving" ? (
              "Saving..."
            ) : (
              <>
                <Check className="w-3 h-3 text-emerald-600" />
                Saved locally
              </>
            )}
          </span>
        </div>

        {/* Center/Right Top Controls */}
        <div className="flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            disabled={!canUndo}
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            disabled={!canRedo}
            onClick={handleRedo}
            title="Redo (Ctrl+Shift+Z)"
          >
            <Redo2 className="w-4 h-4" />
          </Button>

          <div className="w-px h-5 bg-zinc-200 mx-1 hidden sm:block" />

          <Button
            variant={isPreviewMode ? "secondary" : "outline"}
            size="sm"
            onClick={() => setIsPreviewMode((p) => !p)}
          >
            {isPreviewMode ? (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Exit Preview</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Preview</span>
              </>
            )}
          </Button>

          <input
            ref={jsonInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                const imported = await parseProjectFromJsonFile(file);
                await importProject(imported);
              } catch {
                // Ignore invalid file silently or handle
              }
              e.target.value = "";
            }}
          />

          <Button
            variant="outline"
            size="icon"
            title="Export Project JSON"
            className="hidden md:inline-flex"
            onClick={() => downloadProjectAsJson(project)}
          >
            <FileJson className="w-4 h-4" />
          </Button>

          <Button
            variant="outline"
            size="icon"
            title="Import Project JSON"
            className="hidden md:inline-flex"
            onClick={() => jsonInputRef.current?.click()}
          >
            <FolderOpen className="w-4 h-4" />
          </Button>

          <Button
            variant="primary"
            size="sm"
            disabled={!activeTemplate || isQuickExporting}
            onClick={async () => {
              if (!activeTemplate) return;
              setIsQuickExporting(true);
              try {
                await exportSingleCard(
                  activeTemplate,
                  project.textLayers,
                  project.exportSettings,
                  project.textLayers[0]?.text || "guest"
                );
              } finally {
                setIsQuickExporting(false);
              }
            }}
          >
            {isQuickExporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">Download</span>
          </Button>
        </div>
      </header>

      {/* MAIN WORKSPACE */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* LEFT ICON RAIL (Desktop) */}
        <nav className="hidden lg:flex w-16 shrink-0 bg-white border-r border-zinc-200 flex-col items-center py-3 gap-1.5">
          {railItems.map(({ id, label, icon: Icon }) => {
            const active = leftTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setLeftTab(id)}
                className={`w-12 py-2 rounded-xl flex flex-col items-center gap-1 text-[10px] font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-rose-50 text-rose-700"
                    : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            );
          })}
          <div className="flex-1" />
          <Link
            href="/"
            className="w-12 py-2 rounded-xl flex flex-col items-center gap-1 text-[10px] font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
          >
            <Home className="w-4 h-4" />
            <span>Home</span>
          </Link>
        </nav>

        {/* LEFT PANEL DRAWER */}
        <aside
          className={`${
            mobilePanel === "tools"
              ? "fixed inset-0 top-14 bottom-14 z-30 flex w-full bg-white"
              : "hidden lg:flex lg:w-80 xl:w-84 shrink-0 bg-white border-r border-zinc-200"
          } flex-col overflow-hidden`}
        >
          {/* Mobile Sub-tabs inside Tools */}
          <div className="flex lg:hidden border-b border-zinc-200 bg-zinc-50 p-1.5 gap-1 overflow-x-auto">
            {railItems.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setLeftTab(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 ${
                  leftTab === id
                    ? "bg-white text-rose-700 shadow-2xs"
                    : "text-zinc-600"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="px-4 py-3 border-b border-zinc-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-900 capitalize">
              {leftTab === "bulk" ? "Bulk Name Generator" : leftTab}
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {leftTab === "templates" && (
              <TemplateManagerPanel
                templates={project.templates}
                activeTemplateId={activeTemplate?.id ?? null}
                onAddTemplates={(newTemplates) => {
                  const firstNew = newTemplates[0];
                  updateProject((prev) => ({
                    ...prev,
                    templates: [...prev.templates, ...newTemplates],
                    activeTemplateId: firstNew?.id ?? prev.activeTemplateId,
                  }));
                }}
                onSelectTemplate={(id) =>
                  updateProject((prev) => ({ ...prev, activeTemplateId: id }))
                }
                onDeleteTemplate={(id) =>
                  updateProject((prev) => {
                    const remaining = prev.templates.filter((t) => t.id !== id);
                    return {
                      ...prev,
                      templates: remaining,
                      activeTemplateId:
                        prev.activeTemplateId === id
                          ? remaining[0]?.id ?? null
                          : prev.activeTemplateId,
                    };
                  })
                }
              />
            )}

            {leftTab === "text" && (
              <div className="space-y-4">
                <p className="text-xs text-zinc-500">
                  Add one or more Hindi or English name layers, then drag them
                  directly onto the wedding card.
                </p>
                <Button
                  variant="primary"
                  className="w-full"
                  onClick={handleAddLayer}
                >
                  <Type className="w-4 h-4" />
                  Add New Guest Name Layer
                </Button>
                <div className="pt-2 border-t border-zinc-200">
                  <TextPropertiesPanel
                    layers={project.textLayers}
                    selectedLayerId={selectedLayerId}
                    onSelectLayer={setSelectedLayerId}
                    onAddLayer={handleAddLayer}
                    onUpdateLayer={handleUpdateLayer}
                    onDuplicateLayer={handleDuplicateLayer}
                    onDeleteLayer={handleDeleteLayer}
                    onMoveLayer={handleMoveLayer}
                  />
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

            {leftTab === "bulk" && (
              <BulkGeneratorPanel
                compact
                template={activeTemplate}
                layers={project.textLayers}
                rows={project.bulkNames}
                exportSettings={project.exportSettings}
                onChangeRows={(bulkNames) =>
                  updateProject((prev) => ({ ...prev, bulkNames }))
                }
              />
            )}

            {leftTab === "export" && (
              <ExportPanel
                template={activeTemplate}
                layers={project.textLayers}
                settings={project.exportSettings}
                onChangeSettings={(patch) =>
                  updateProject((prev) => ({
                    ...prev,
                    exportSettings: { ...prev.exportSettings, ...patch },
                  }))
                }
              />
            )}
          </div>
        </aside>

        {/* CENTER CANVAS */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <WeddingCanvas
            template={activeTemplate}
            layers={project.textLayers}
            selectedLayerId={selectedLayerId}
            isPreviewMode={isPreviewMode}
            zoom={zoom}
            onZoomChange={setZoom}
            onSelectLayer={setSelectedLayerId}
            onLayersChange={handleLayersChange}
          />
        </main>

        {/* RIGHT SIDEBAR (Text & Pen Settings) */}
        <aside
          className={`${
            mobilePanel === "style"
              ? "fixed inset-0 top-14 bottom-14 z-30 flex w-full bg-white"
              : "hidden lg:flex lg:w-80 shrink-0 bg-white border-l border-zinc-200"
          } flex-col overflow-hidden`}
        >
          <div className="px-4 py-3 border-b border-zinc-100 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-rose-700" />
            <h2 className="text-sm font-semibold text-zinc-900">
              Text & Ink Properties
            </h2>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            <TextPropertiesPanel
              layers={project.textLayers}
              selectedLayerId={selectedLayerId}
              onSelectLayer={setSelectedLayerId}
              onAddLayer={handleAddLayer}
              onUpdateLayer={handleUpdateLayer}
              onDuplicateLayer={handleDuplicateLayer}
              onDeleteLayer={handleDeleteLayer}
              onMoveLayer={handleMoveLayer}
            />
          </div>
        </aside>
      </div>

      {/* MOBILE BOTTOM BAR */}
      <div className="lg:hidden h-14 shrink-0 bg-white border-t border-zinc-200 flex items-center justify-around px-2 z-40">
        <button
          type="button"
          onClick={() => setMobilePanel("canvas")}
          className={`flex flex-col items-center gap-0.5 text-[11px] font-medium px-4 py-1 rounded-lg ${
            mobilePanel === "canvas" ? "text-rose-700" : "text-zinc-500"
          }`}
        >
          <Layers className="w-4 h-4" />
          Canvas
        </button>
        <button
          type="button"
          onClick={() => setMobilePanel("tools")}
          className={`flex flex-col items-center gap-0.5 text-[11px] font-medium px-4 py-1 rounded-lg ${
            mobilePanel === "tools" ? "text-rose-700" : "text-zinc-500"
          }`}
        >
          <ImageIcon className="w-4 h-4" />
          Tools & Bulk
        </button>
        <button
          type="button"
          onClick={() => setMobilePanel("style")}
          className={`flex flex-col items-center gap-0.5 text-[11px] font-medium px-4 py-1 rounded-lg ${
            mobilePanel === "style" ? "text-rose-700" : "text-zinc-500"
          }`}
        >
          <Sliders className="w-4 h-4" />
          Text & Ink
        </button>
      </div>
    </div>
  );
}
