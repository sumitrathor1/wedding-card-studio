"use client";

import { RotateCw } from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ensureFontsForLayers } from "@/lib/fonts/fontLoader";
import { getOrRenderPagePreview } from "@/lib/pdf/pdfEngine";
import { StudioPageMeta } from "@/lib/storage/studioCacheDb";
import { TextLayerConfig } from "@/types/canvas";

interface FastInteractiveCanvasProps {
  page: StudioPageMeta | null;
  layers: TextLayerConfig[];
  selectedLayerId: string | null;
  isPreviewMode: boolean;
  zoom: number; // 0 = fit-to-screen, -1 = fit-to-width, >0 = explicit scale
  snapToCenter: boolean;
  showGuides: boolean;
  onZoomChange: (nextZoom: number) => void;
  onSelectLayer: (id: string | null) => void;
  onChangeLayers: (layers: TextLayerConfig[], commitHistory?: boolean) => void;
}

export function FastInteractiveCanvas({
  page,
  layers,
  selectedLayerId,
  isPreviewMode,
  zoom,
  snapToCenter,
  showGuides,
  onZoomChange,
  onSelectLayer,
  onChangeLayers,
}: FastInteractiveCanvasProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [loadedPreview, setLoadedPreview] = useState<{
    pageId: string;
    url: string;
  } | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [fitScale, setFitScale] = useState(0.35);
  const [fitWidthScale, setFitWidthScale] = useState(0.35);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [activeGuide, setActiveGuide] = useState<{
    cx: boolean;
    cy: boolean;
  }>({ cx: false, cy: false });

  const previewUrl =
    page && loadedPreview?.pageId === page.id ? loadedPreview.url : null;

  // Refs for smooth 60fps pointer gestures without stale closures
  const layersRef = useRef(layers);
  useEffect(() => {
    layersRef.current = layers;
  }, [layers]);

  const effectiveScale =
    zoom === 0 ? fitScale : zoom === -1 ? fitWidthScale : zoom;

  // Measure viewport for fit-to-screen / fit-to-width
  const updateFitScales = useCallback(() => {
    if (!viewportRef.current || !page) return;
    const rect = viewportRef.current.getBoundingClientRect();
    const availW = Math.max(180, rect.width - 32);
    const availH = Math.max(180, rect.height - 32);
    setFitScale(
      Math.max(0.08, Math.min(availW / page.width, availH / page.height, 1.5))
    );
    setFitWidthScale(Math.max(0.08, Math.min(availW / page.width, 1.5)));
  }, [page]);

  useEffect(() => {
    updateFitScales();
    const obs = new ResizeObserver(updateFitScales);
    if (viewportRef.current) obs.observe(viewportRef.current);
    return () => obs.disconnect();
  }, [updateFitScales]);

  // Load cached page preview (only when page or HD threshold changes — NEVER on text edits!)
  const needsHd = effectiveScale > 1.35;
  useEffect(() => {
    if (!page) return;
    let active = true;
    getOrRenderPagePreview(page, needsHd ? "hd" : "preview")
      .then((entry) => {
        if (active) setLoadedPreview({ pageId: page.id, url: entry.objectUrl });
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingPreview(false);
      });
    return () => {
      active = false;
    };
  }, [page, needsHd]);

  // Preload fonts for current layers
  useEffect(() => {
    ensureFontsForLayers(layers);
  }, [layers]);

  // Pointer drag / resize / rotate / pinch-zoom state
  const dragStateRef = useRef<{
    mode: "move" | "resize" | "rotate" | "pan" | null;
    layerId?: string;
    startX: number;
    startY: number;
    origLeft: number;
    origTop: number;
    origWidth: number;
    origFontSize: number;
    origAngle: number;
    centerX?: number;
    centerY?: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{
    dist: number;
    scale: number;
    midX: number;
    midY: number;
    panX: number;
    panY: number;
  } | null>(null);

  const startLayerGesture = (
    e: React.PointerEvent,
    layer: TextLayerConfig,
    mode: "move" | "resize" | "rotate"
  ) => {
    if (isPreviewMode || layer.locked) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    onSelectLayer(layer.id);

    const rect = (
      e.currentTarget.closest("[data-stage]") as HTMLElement | null
    )?.getBoundingClientRect();

    dragStateRef.current = {
      mode,
      layerId: layer.id,
      startX: e.clientX,
      startY: e.clientY,
      origLeft: layer.left,
      origTop: layer.top,
      origWidth: layer.width || 600,
      origFontSize: layer.fontSize,
      origAngle: layer.angle,
      centerX: rect
        ? rect.left + (layer.left + (layer.width || 300) / 2) * effectiveScale
        : e.clientX,
      centerY: rect
        ? rect.top + (layer.top + layer.fontSize / 2) * effectiveScale
        : e.clientY,
      origPanX: pan.x,
      origPanY: pan.y,
    };
  };

  const handleViewportPointerDown = (e: React.PointerEvent) => {
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      // Begin two-finger pinch-to-zoom + pan
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = {
        dist: Math.max(1, dist),
        scale: effectiveScale,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
        panX: pan.x,
        panY: pan.y,
      };
      dragStateRef.current = null;
      return;
    }

    if (e.target === viewportRef.current || (e.target as HTMLElement).dataset.bg) {
      onSelectLayer(null);
      dragStateRef.current = {
        mode: "pan",
        startX: e.clientX,
        startY: e.clientY,
        origLeft: 0,
        origTop: 0,
        origWidth: 0,
        origFontSize: 0,
        origAngle: 0,
        origPanX: pan.x,
        origPanY: pan.y,
      };
    }
  };

  const handleViewportPointerMove = (e: React.PointerEvent) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Pinch-to-zoom + 2-finger pan
    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const nextScale = Math.max(
        0.1,
        Math.min(3, pinchStartRef.current.scale * (dist / pinchStartRef.current.dist))
      );
      onZoomChange(Number(nextScale.toFixed(3)));
      setPan({
        x: pinchStartRef.current.panX + (midX - pinchStartRef.current.midX),
        y: pinchStartRef.current.panY + (midY - pinchStartRef.current.midY),
      });
      return;
    }

    const ds = dragStateRef.current;
    if (!ds || !page) return;

    if (ds.mode === "pan") {
      setPan({
        x: ds.origPanX + (e.clientX - ds.startX),
        y: ds.origPanY + (e.clientY - ds.startY),
      });
      return;
    }

    if (!ds.layerId) return;
    const dx = (e.clientX - ds.startX) / effectiveScale;
    const dy = (e.clientY - ds.startY) / effectiveScale;

    if (ds.mode === "move") {
      let nextLeft = Math.round(ds.origLeft + dx);
      let nextTop = Math.round(ds.origTop + dy);
      let cxGuide = false;
      let cyGuide = false;

      if (snapToCenter) {
        const layer = layersRef.current.find((l) => l.id === ds.layerId);
        const estW = layer?.width || 400;
        const estH = layer?.height || (layer?.fontSize || 95) * 1.3;
        const layerCenterX = nextLeft + estW / 2;
        const layerCenterY = nextTop + estH / 2;
        const pageCenterX = page.width / 2;
        const pageCenterY = page.height / 2;

        if (Math.abs(layerCenterX - pageCenterX) < 22) {
          nextLeft = Math.round(pageCenterX - estW / 2);
          cxGuide = true;
        }
        if (Math.abs(layerCenterY - pageCenterY) < 22) {
          nextTop = Math.round(pageCenterY - estH / 2);
          cyGuide = true;
        }
      }

      setActiveGuide({ cx: cxGuide, cy: cyGuide });
      onChangeLayers(
        layersRef.current.map((l) =>
          l.id === ds.layerId ? { ...l, left: nextLeft, top: nextTop } : l
        ),
        false
      );
    } else if (ds.mode === "resize") {
      const nextWidth = Math.max(80, Math.round(ds.origWidth + dx));
      onChangeLayers(
        layersRef.current.map((l) =>
          l.id === ds.layerId ? { ...l, width: nextWidth } : l
        ),
        false
      );
    } else if (ds.mode === "rotate" && ds.centerX && ds.centerY) {
      const rad = Math.atan2(e.clientY - ds.centerY, e.clientX - ds.centerX);
      const deg = Number(((rad * 180) / Math.PI + 90).toFixed(1));
      onChangeLayers(
        layersRef.current.map((l) =>
          l.id === ds.layerId ? { ...l, angle: deg } : l
        ),
        false
      );
    }
  };

  const handleViewportPointerUp = (e: React.PointerEvent) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (dragStateRef.current && dragStateRef.current.mode !== "pan") {
      onChangeLayers(layersRef.current, true);
    }
    dragStateRef.current = null;
    setActiveGuide({ cx: false, cy: false });
  };

  // Keyboard arrow-key fine positioning
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!selectedLayerId || isPreviewMode) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const step = e.shiftKey ? 10 : 1;
      let dx = 0;
      let dy = 0;
      if (e.key === "ArrowLeft") dx = -step;
      else if (e.key === "ArrowRight") dx = step;
      else if (e.key === "ArrowUp") dy = -step;
      else if (e.key === "ArrowDown") dy = step;
      else return;

      e.preventDefault();
      onChangeLayers(
        layersRef.current.map((l) =>
          l.id === selectedLayerId && !l.locked
            ? { ...l, left: l.left + dx, top: l.top + dy }
            : l
        ),
        true
      );
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedLayerId, isPreviewMode, onChangeLayers]);

  if (!page) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#efeae3] p-6 text-center">
        <div className="max-w-sm rounded-2xl bg-white p-6 border border-[#D6B879]/40 shadow-sm">
          <p className="text-sm font-semibold text-[#641E32]">
            Upload a Wedding Card PDF or Image
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            Add a multi-page PDF or PNG/JPG/WEBP template from the Uploads or
            Templates tab.
          </p>
        </div>
      </div>
    );
  }

  const displayW = Math.round(page.width * effectiveScale);
  const displayH = Math.round(page.height * effectiveScale);

  return (
    <div
      ref={viewportRef}
      onPointerDown={handleViewportPointerDown}
      onPointerMove={handleViewportPointerMove}
      onPointerUp={handleViewportPointerUp}
      onPointerCancel={handleViewportPointerUp}
      className="relative flex-1 overflow-hidden bg-[#eae4dc] flex items-center justify-center select-none touch-none"
    >
      {/* Scaled Wrapper */}
      <div
        style={{
          width: displayW,
          height: displayH,
          transform: `translate(${pan.x}px, ${pan.y}px)`,
        }}
        className="relative shadow-2xl ring-1 ring-black/15 bg-white shrink-0"
      >
        {/* Inner Coordinate Stage in True Original Page Pixels */}
        <div
          data-stage="true"
          style={{
            width: page.width,
            height: page.height,
            transform: `scale(${effectiveScale})`,
            transformOrigin: "top left",
          }}
          className="relative overflow-hidden"
        >
          {/* Cached Base Preview Image */}
          {previewUrl ? (
            <img
              data-bg="true"
              src={previewUrl}
              alt={page.title}
              draggable={false}
              style={{ width: page.width, height: page.height }}
              className="block select-none pointer-events-auto"
            />
          ) : (
            <div
              data-bg="true"
              style={{ width: page.width, height: page.height }}
              className="bg-zinc-100 flex items-center justify-center text-zinc-400 text-3xl"
            >
              {loadingPreview ? "Rendering preview..." : ""}
            </div>
          )}

          {/* Snap-to-Center Guides */}
          {showGuides && activeGuide.cx && (
            <div
              style={{ left: page.width / 2 }}
              className="absolute top-0 bottom-0 w-[3px] bg-rose-500/80 pointer-events-none z-20"
            />
          )}
          {showGuides && activeGuide.cy && (
            <div
              style={{ top: page.height / 2 }}
              className="absolute left-0 right-0 h-[3px] bg-rose-500/80 pointer-events-none z-20"
            />
          )}

          {/* Live Multiline Text Overlays */}
          {layers.map((layer) => {
            const isSelected = !isPreviewMode && layer.id === selectedLayerId;
            const handleSize = Math.max(22, Math.round(18 / effectiveScale));

            return (
              <div
                key={layer.id}
                onPointerDown={(e) => startLayerGesture(e, layer, "move")}
                style={{
                  position: "absolute",
                  left: layer.left,
                  top: layer.top,
                  width: layer.width && layer.width > 0 ? layer.width : "auto",
                  minWidth: 60,
                  height:
                    layer.height && layer.height > 0 ? layer.height : "auto",
                  transform: `rotate(${layer.angle || 0}deg)`,
                  transformOrigin: "top left",
                  fontFamily: `"${layer.fontFamily}", sans-serif`,
                  fontSize: layer.fontSize,
                  fontWeight: layer.fontWeight || 400,
                  fontStyle: layer.fontStyle || "normal",
                  color: layer.fill,
                  opacity: layer.opacity,
                  lineHeight: layer.lineHeight || 1.2,
                  letterSpacing: `${(layer.charSpacing || 0) * 0.05}px`,
                  textAlign: layer.textAlign,
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                  textShadow: layer.inkTexture
                    ? `0 0 1px ${layer.fill}`
                    : undefined,
                  cursor: layer.locked ? "not-allowed" : "move",
                  outline: isSelected
                    ? `${Math.max(2, Math.round(2 / effectiveScale))}px solid #be123c`
                    : "none",
                  outlineOffset: Math.round(6 / effectiveScale),
                  zIndex: 10,
                }}
              >
                {layer.text || " "}

                {isSelected && !layer.locked && (
                  <>
                    {/* Touch-friendly Resize Width Handle */}
                    <div
                      onPointerDown={(e) =>
                        startLayerGesture(e, layer, "resize")
                      }
                      title="Drag to resize width"
                      style={{
                        width: handleSize,
                        height: handleSize,
                        right: -handleSize / 2,
                        bottom: -handleSize / 2,
                      }}
                      className="absolute rounded-full bg-white border-2 border-rose-700 shadow-md cursor-ew-resize"
                    />

                    {/* Touch-friendly Rotate Handle */}
                    <div
                      onPointerDown={(e) =>
                        startLayerGesture(e, layer, "rotate")
                      }
                      title="Drag to rotate"
                      style={{
                        width: handleSize * 1.25,
                        height: handleSize * 1.25,
                        left: "50%",
                        top: -handleSize * 2.2,
                        transform: "translateX(-50%)",
                      }}
                      className="absolute rounded-full bg-white border-2 border-rose-700 text-rose-700 shadow-md flex items-center justify-center cursor-grab"
                    >
                      <RotateCw className="w-3/5 h-3/5" />
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
