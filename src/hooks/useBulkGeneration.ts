"use client";

import { useCallback, useRef, useState } from "react";
import { renderCardToDataUrl } from "@/lib/canvas/fabricHelpers";
import { ensureFontsForLayers } from "@/lib/fonts/fontLoader";
import { buildUniqueFilenameBase } from "@/lib/validation/names";
import { BulkGeneratedItem, BulkNameRow, BulkProgress } from "@/types/bulk";
import { TextLayerConfig } from "@/types/canvas";
import { ExportSettings } from "@/types/export";
import { CardTemplate } from "@/types/template";

export function useBulkGeneration() {
  const [items, setItems] = useState<BulkGeneratedItem[]>([]);
  const [progress, setProgress] = useState<BulkProgress>({
    total: 0,
    completed: 0,
    failed: 0,
    percentage: 0,
    isRunning: false,
    isCancelled: false,
    currentName: "",
  });

  const cancelRef = useRef(false);

  const cancel = useCallback(() => {
    cancelRef.current = true;
    setProgress((prev) => ({ ...prev, isCancelled: true }));
  }, []);

  const clearResults = useCallback(() => {
    setItems([]);
    setProgress({
      total: 0,
      completed: 0,
      failed: 0,
      percentage: 0,
      isRunning: false,
      isCancelled: false,
      currentName: "",
    });
  }, []);

  const generateBatch = useCallback(
    async (
      template: CardTemplate,
      baseLayers: TextLayerConfig[],
      rows: BulkNameRow[],
      exportSettings: ExportSettings,
      targetLayerId?: string
    ) => {
      const selectedRows = rows.filter((r) => r.selected && !r.isEmpty);
      if (selectedRows.length === 0) {
        throw new Error("Please select at least one valid guest name.");
      }

      cancelRef.current = false;
      const usedFilenames = new Map<string, number>();

      const initialItems: BulkGeneratedItem[] = selectedRows.map((row) => ({
        id: row.id,
        name: row.name.trim(),
        filenameBase: buildUniqueFilenameBase(
          exportSettings.filenamePattern,
          row.name.trim(),
          usedFilenames
        ),
        width: template.width,
        height: template.height,
        status: "pending",
      }));

      setItems(initialItems);
      setProgress({
        total: initialItems.length,
        completed: 0,
        failed: 0,
        percentage: 0,
        isRunning: true,
        isCancelled: false,
        currentName: initialItems[0]?.name ?? "",
      });

      // Ensure all required fonts are fully loaded before starting
      await ensureFontsForLayers(baseLayers);

      // Determine which text layer receives the guest name
      const targetIndex = (() => {
        if (targetLayerId) {
          const idx = baseLayers.findIndex((l) => l.id === targetLayerId);
          if (idx >= 0) return idx;
        }
        const unlockedIdx = baseLayers.findIndex((l) => !l.locked);
        return unlockedIdx >= 0 ? unlockedIdx : 0;
      })();

      let completed = 0;
      let failed = 0;

      // Process sequentially in controlled chunks with UI yield to prevent browser freeze/crash
      for (let i = 0; i < initialItems.length; i++) {
        if (cancelRef.current) {
          break;
        }

        const current = initialItems[i];
        setProgress({
          total: initialItems.length,
          completed,
          failed,
          percentage: Math.round(((completed + failed) / initialItems.length) * 100),
          isRunning: true,
          isCancelled: false,
          currentName: current.name,
        });

        try {
          // Deep clone layers so each card is completely independent
          const clonedLayers = baseLayers.map((layer, idx) =>
            idx === targetIndex
              ? { ...layer, text: current.name }
              : { ...layer }
          );

          const pngDataUrl = await renderCardToDataUrl(template, clonedLayers, {
            format: "png",
            multiplier: exportSettings.resolutionScale,
            transparentBackground: exportSettings.transparentPng,
          });

          const jpgDataUrl = await renderCardToDataUrl(template, clonedLayers, {
            format: "jpeg",
            quality: exportSettings.jpgQuality,
            multiplier: exportSettings.resolutionScale,
            transparentBackground: false,
            backgroundColor: exportSettings.jpgBackground || "#FFFFFF",
          });

          completed++;
          setItems((prev) =>
            prev.map((item) =>
              item.id === current.id
                ? { ...item, pngDataUrl, jpgDataUrl, status: "done" }
                : item
            )
          );
        } catch (err) {
          failed++;
          const msg =
            err instanceof Error ? err.message : "Failed to render card";
          setItems((prev) =>
            prev.map((item) =>
              item.id === current.id
                ? { ...item, status: "error", error: msg }
                : item
            )
          );
        }

        setProgress({
          total: initialItems.length,
          completed,
          failed,
          percentage: Math.round(((completed + failed) / initialItems.length) * 100),
          isRunning: true,
          isCancelled: cancelRef.current,
          currentName: current.name,
        });

        // Yield to main thread so progress UI updates smoothly and GC can run
        await new Promise((r) => setTimeout(r, 15));
      }

      setProgress((prev) => ({
        ...prev,
        isRunning: false,
        percentage: cancelRef.current
          ? Math.round(((completed + failed) / initialItems.length) * 100)
          : 100,
      }));
    },
    []
  );

  return {
    items,
    progress,
    generateBatch,
    cancel,
    clearResults,
  };
}
