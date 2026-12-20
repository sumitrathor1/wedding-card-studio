"use client";

import { Download, FileImage, FileText, Loader2 } from "lucide-react";
import React, { useState } from "react";
import { Button, Input } from "@/components/ui/primitives";
import { exportSingleCard } from "@/lib/export/exportUtils";
import { TextLayerConfig } from "@/types/canvas";
import { ExportFormat, ExportSettings, PdfPageSize } from "@/types/export";
import { CardTemplate } from "@/types/template";

interface ExportPanelProps {
  template: CardTemplate | null;
  layers: TextLayerConfig[];
  settings: ExportSettings;
  onChangeSettings: (patch: Partial<ExportSettings>) => void;
}

export function ExportPanel({
  template,
  layers,
  settings,
  onChangeSettings,
}: ExportPanelProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const primaryName = layers[0]?.text || "guest";

  const handleExport = async () => {
    if (!template) return;
    setIsExporting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await exportSingleCard(template, layers, settings, primaryName);
      setSuccessMsg(`Exported ${settings.format.toUpperCase()} successfully.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2">
          Export Format
        </h3>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: "png", label: "PNG", icon: FileImage },
              { id: "jpg", label: "JPG", icon: FileImage },
              { id: "pdf", label: "PDF", icon: FileText },
            ] as Array<{ id: ExportFormat; label: string; icon: typeof FileImage }>
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onChangeSettings({ format: id })}
              className={`flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl border text-xs font-medium cursor-pointer transition-all ${
                settings.format === id
                  ? "border-rose-600 bg-rose-50 text-rose-800"
                  : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Resolution */}
      <div>
        <label className="text-xs font-semibold text-zinc-700 block mb-1.5">
          Resolution Multiplier
        </label>
        <div className="grid grid-cols-3 gap-1.5">
          {([1, 2, 3] as const).map((scale) => (
            <button
              key={scale}
              type="button"
              onClick={() => onChangeSettings({ resolutionScale: scale })}
              className={`py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                settings.resolutionScale === scale
                  ? "border-rose-600 bg-rose-50 text-rose-800"
                  : "border-zinc-200 bg-white text-zinc-600"
              }`}
            >
              {scale}x {scale === 1 ? "(Original)" : ""}
            </button>
          ))}
        </div>
        {template && (
          <p className="text-[11px] text-zinc-500 mt-1">
            Output size: {template.width * settings.resolutionScale} ×{" "}
            {template.height * settings.resolutionScale} px
          </p>
        )}
      </div>

      {settings.format === "png" && (
        <label className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.transparentPng}
            onChange={(e) =>
              onChangeSettings({ transparentPng: e.target.checked })
            }
            className="rounded border-zinc-300 text-rose-700"
          />
          Export text only on transparent background
        </label>
      )}

      {settings.format === "jpg" && (
        <div className="space-y-2">
          <div className="flex justify-between text-xs text-zinc-700">
            <span>JPG Quality</span>
            <span className="font-medium">
              {Math.round(settings.jpgQuality * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.6}
            max={1}
            step={0.02}
            value={settings.jpgQuality}
            onChange={(e) =>
              onChangeSettings({ jpgQuality: Number(e.target.value) })
            }
            className="w-full accent-rose-700"
          />
        </div>
      )}

      {settings.format === "pdf" && (
        <div>
          <label className="text-xs font-semibold text-zinc-700 block mb-1">
            PDF Page Sizing
          </label>
          <select
            value={settings.pdfPageSize}
            onChange={(e) =>
              onChangeSettings({ pdfPageSize: e.target.value as PdfPageSize })
            }
            className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-sm text-zinc-900"
          >
            <option value="auto">Auto (Exact Card Aspect Ratio)</option>
            <option value="a4">A4 (Fit without stretching)</option>
            <option value="a5">A5 (Fit without stretching)</option>
            <option value="letter">US Letter (Fit without stretching)</option>
          </select>
        </div>
      )}

      <div>
        <label className="text-xs font-semibold text-zinc-700 block mb-1">
          Filename Pattern
        </label>
        <Input
          value={settings.filenamePattern}
          onChange={(e) =>
            onChangeSettings({ filenamePattern: e.target.value })
          }
          placeholder="wedding-card-{name}"
        />
        <p className="text-[11px] text-zinc-400 mt-1">
          Use <code className="text-zinc-600">{"{name}"}</code> as guest name
          placeholder.
        </p>
      </div>

      {error && (
        <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
          {successMsg}
        </div>
      )}

      <Button
        variant="primary"
        size="lg"
        className="w-full"
        disabled={!template || isExporting}
        onClick={handleExport}
      >
        {isExporting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Rendering High-Res...
          </>
        ) : (
          <>
            <Download className="w-4 h-4" />
            Download {settings.format.toUpperCase()}
          </>
        )}
      </Button>
    </div>
  );
}
