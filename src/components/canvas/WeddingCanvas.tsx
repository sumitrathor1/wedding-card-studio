"use client";

import * as fabric from "fabric";
import { Maximize2, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/primitives";
import { buildFabricTextOptions } from "@/lib/canvas/fabricHelpers";
import { ensureFontsForLayers } from "@/lib/fonts/fontLoader";
import { TextLayerConfig } from "@/types/canvas";
import { CardTemplate } from "@/types/template";

interface WeddingCanvasProps {
  template: CardTemplate | null;
  layers: TextLayerConfig[];
  selectedLayerId: string | null;
  isPreviewMode: boolean;
  zoom: number; // e.g., 1 = 100%, 0 = auto-fit
  onZoomChange: (zoom: number) => void;
  onSelectLayer: (id: string | null) => void;
  onLayersChange: (layers: TextLayerConfig[], commitHistory?: boolean) => void;
}

type FabricTextWithId = fabric.IText & { dataLayerId?: string };

export function WeddingCanvas({
  template,
  layers,
  selectedLayerId,
  isPreviewMode,
  zoom,
  onZoomChange,
  onSelectLayer,
  onLayersChange,
}: WeddingCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const fabricRef = useRef<fabric.Canvas | null>(null);
  const isSyncingRef = useRef(false);
  const [fitScale, setFitScale] = useState(0.5);

  const layersRef = useRef(layers);
  const onLayersChangeRef = useRef(onLayersChange);
  const onSelectLayerRef = useRef(onSelectLayer);

  useEffect(() => {
    layersRef.current = layers;
    onLayersChangeRef.current = onLayersChange;
    onSelectLayerRef.current = onSelectLayer;
  }, [layers, onLayersChange, onSelectLayer]);

  // Compute auto-fit scale based on container size & template dimensions
  const computeFitScale = useCallback(() => {
    if (!containerRef.current || !template) return 0.5;
    const rect = containerRef.current.getBoundingClientRect();
    const padX = 48;
    const padY = 48;
    const availW = Math.max(200, rect.width - padX);
    const availH = Math.max(200, rect.height - padY);
    const scale = Math.min(availW / template.width, availH / template.height, 1);
    return Math.max(0.12, Number(scale.toFixed(3)));
  }, [template]);

  useEffect(() => {
    const updateFit = () => setFitScale(computeFitScale());
    updateFit();
    const observer = new ResizeObserver(updateFit);
    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [computeFitScale]);

  const effectiveScale = zoom <= 0 ? fitScale : zoom;

  // Initialize Fabric.js Canvas once
  useEffect(() => {
    if (!canvasElRef.current) return;

    const canvas = new fabric.Canvas(canvasElRef.current, {
      preserveObjectStacking: true,
      selection: true,
      controlsAboveOverlay: true,
      backgroundColor: "#ffffff",
    });

    fabricRef.current = canvas;

    const extractLayersFromCanvas = (): TextLayerConfig[] => {
      const current = layersRef.current;
      const mapById = new Map(current.map((l) => [l.id, l]));
      const objs = canvas.getObjects() as FabricTextWithId[];
      const next: TextLayerConfig[] = [];

      for (const obj of objs) {
        const id = obj.dataLayerId;
        if (!id) continue;
        const base = mapById.get(id);
        if (!base) continue;

        next.push({
          ...base,
          text: obj.text ?? base.text,
          left: Math.round(obj.left ?? base.left),
          top: Math.round(obj.top ?? base.top),
          scaleX: Number((obj.scaleX ?? 1).toFixed(3)),
          scaleY: Number((obj.scaleY ?? 1).toFixed(3)),
          angle: Number((obj.angle ?? 0).toFixed(1)),
        });
      }
      return next;
    };

    const handleSelection = () => {
      if (isSyncingRef.current) return;
      const active = canvas.getActiveObject() as FabricTextWithId | undefined;
      onSelectLayerRef.current(active?.dataLayerId ?? null);
    };

    const handleCleared = () => {
      if (isSyncingRef.current) return;
      onSelectLayerRef.current(null);
    };

    const handleModified = () => {
      if (isSyncingRef.current) return;
      const next = extractLayersFromCanvas();
      if (next.length > 0) {
        onLayersChangeRef.current(next, true);
      }
    };

    const handleTextChanged = () => {
      if (isSyncingRef.current) return;
      const next = extractLayersFromCanvas();
      if (next.length > 0) {
        onLayersChangeRef.current(next, false);
      }
    };

    canvas.on("selection:created", handleSelection);
    canvas.on("selection:updated", handleSelection);
    canvas.on("selection:cleared", handleCleared);
    canvas.on("object:modified", handleModified);
    canvas.on("text:changed", handleTextChanged);

    return () => {
      canvas.dispose();
      fabricRef.current = null;
    };
  }, []);

  // Load template background when template changes
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas || !template) return;

    let cancelled = false;
    isSyncingRef.current = true;

    canvas.setDimensions({ width: template.width, height: template.height });

    fabric.FabricImage.fromURL(template.dataUrl, {
      crossOrigin: "anonymous",
    }).then((img) => {
      if (cancelled || !fabricRef.current) return;
      img.set({
        left: 0,
        top: 0,
        originX: "left",
        originY: "top",
        scaleX: template.width / (img.width || template.width),
        scaleY: template.height / (img.height || template.height),
        selectable: false,
        evented: false,
      });
      canvas.backgroundImage = img;
      canvas.requestRenderAll();
      isSyncingRef.current = false;
    });

    return () => {
      cancelled = true;
    };
  }, [template]);

  // Apply CSS display scaling without mutating internal coordinate space
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas || !template) return;
    canvas.setDimensions(
      {
        width: Math.round(template.width * effectiveScale),
        height: Math.round(template.height * effectiveScale),
      },
      { cssOnly: true }
    );
    canvas.requestRenderAll();
  }, [template, effectiveScale]);

  // Sync text layers & preview mode to Fabric canvas
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas || !template) return;

    const tpl = template;
    let cancelled = false;

    async function syncLayers() {
      await ensureFontsForLayers(layers);
      if (cancelled || !fabricRef.current) return;

      isSyncingRef.current = true;
      const c = fabricRef.current;
      c.selection = !isPreviewMode;

      const existingObjs = c.getObjects() as FabricTextWithId[];
      const existingMap = new Map<string, FabricTextWithId>();
      for (const obj of existingObjs) {
        if (obj.dataLayerId) existingMap.set(obj.dataLayerId, obj);
      }

      const desiredIds = new Set(layers.map((l) => l.id));

      // Remove deleted layers
      for (const obj of existingObjs) {
        if (!obj.dataLayerId || !desiredIds.has(obj.dataLayerId)) {
          c.remove(obj);
        }
      }

      // Add or update layers in order
      layers.forEach((layer, idx) => {
        const opts = buildFabricTextOptions(layer);
        const interactive = !isPreviewMode && !layer.locked;

        let obj = existingMap.get(layer.id);
        if (!obj) {
          obj = new fabric.IText(layer.text, {
            ...opts,
            selectable: interactive,
            evented: interactive,
            hasControls: interactive,
            lockMovementX: !interactive,
            lockMovementY: !interactive,
            editable: interactive,
            cornerColor: "#be123c",
            cornerStrokeColor: "#ffffff",
            borderColor: "#be123c",
            cornerSize: Math.max(10, Math.round(tpl.width * 0.012)),
            transparentCorners: false,
            padding: 6,
          }) as FabricTextWithId;
          obj.dataLayerId = layer.id;
          c.add(obj);
        } else {
          // Only update text if not currently being inline-edited
          if (!obj.isEditing && obj.text !== layer.text) {
            obj.set("text", layer.text);
          }
          obj.set({
            ...opts,
            selectable: interactive,
            evented: interactive,
            hasControls: interactive,
            lockMovementX: !interactive,
            lockMovementY: !interactive,
            editable: interactive,
          });
          obj.setCoords();
        }

        // Maintain z-order
        const currentIndex = c.getObjects().indexOf(obj);
        if (currentIndex !== idx && currentIndex !== -1) {
          c.moveObjectTo(obj, idx);
        }
      });

      if (isPreviewMode) {
        c.discardActiveObject();
      } else if (selectedLayerId) {
        const target = (c.getObjects() as FabricTextWithId[]).find(
          (o) => o.dataLayerId === selectedLayerId && o.selectable
        );
        if (target && c.getActiveObject() !== target) {
          c.setActiveObject(target);
        }
      } else {
        c.discardActiveObject();
      }

      c.requestRenderAll();
      isSyncingRef.current = false;
    }

    syncLayers();
    return () => {
      cancelled = true;
    };
  }, [layers, selectedLayerId, isPreviewMode, template]);

  return (
    <div className="relative flex-1 flex flex-col h-full overflow-hidden bg-[#f1efec]">
      {/* Canvas Viewport */}
      <div
        ref={containerRef}
        className="flex-1 overflow-auto flex items-center justify-center p-6"
      >
        {!template && (
          <div className="max-w-md text-center p-8 rounded-2xl bg-white border border-zinc-200 shadow-sm">
            <p className="text-base font-semibold text-zinc-800">
              No Card Template Selected
            </p>
            <p className="text-sm text-zinc-500 mt-1.5">
              Upload a wedding card image (PNG, JPG, WEBP) or choose a sample
              card from the Templates panel on the left.
            </p>
          </div>
        )}
        <div
          className={`relative shadow-xl ring-1 ring-black/10 rounded-xs bg-white transition-shadow ${
            !template ? "hidden" : ""
          }`}
          style={{
            width: template ? Math.round(template.width * effectiveScale) : 0,
            height: template ? Math.round(template.height * effectiveScale) : 0,
          }}
        >
          <canvas ref={canvasElRef} />
          {isPreviewMode && template && (
            <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-zinc-900/80 text-white text-xs font-medium backdrop-blur-xs pointer-events-none">
              Live Preview Mode
            </div>
          )}
        </div>
      </div>

      {/* Bottom Floating Zoom Controls */}
      {template && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-md border border-zinc-200 shadow-md z-10">
          <Button
            variant="ghost"
            size="icon"
            title="Zoom out"
            onClick={() =>
              onZoomChange(Math.max(0.15, Number((effectiveScale - 0.1).toFixed(2))))
            }
          >
            <ZoomOut className="w-4 h-4" />
          </Button>
          <span className="text-xs font-medium text-zinc-700 w-12 text-center tabular-nums">
            {Math.round(effectiveScale * 100)}%
          </span>
          <Button
            variant="ghost"
            size="icon"
            title="Zoom in"
            onClick={() =>
              onZoomChange(Math.min(2.5, Number((effectiveScale + 0.1).toFixed(2))))
            }
          >
            <ZoomIn className="w-4 h-4" />
          </Button>
          <div className="w-px h-4 bg-zinc-200 mx-0.5" />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onZoomChange(0)}
            title="Fit to screen"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Fit
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onZoomChange(1)}
            title="Reset zoom to 100%"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            100%
          </Button>
        </div>
      )}
    </div>
  );
}
