"use client";

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Copy,
  Lock,
  PenTool,
  Plus,
  Trash2,
  Unlock,
} from "lucide-react";
import React from "react";
import { Button, Input, Textarea } from "@/components/ui/primitives";
import { FONT_CATALOG } from "@/constants/fonts";
import { PEN_PRESETS, QUICK_INK_COLORS } from "@/constants/penPresets";
import { transliterateEnglishToHindi } from "@/lib/fonts/transliterate";
import { containsDevanagari } from "@/lib/validation/names";
import { PenPresetId, TextLayerConfig } from "@/types/canvas";

interface TextPropertiesPanelProps {
  layers: TextLayerConfig[];
  selectedLayerId: string | null;
  onSelectLayer: (id: string) => void;
  onAddLayer: () => void;
  onUpdateLayer: (
    id: string,
    patch: Partial<TextLayerConfig>,
    commitHistory?: boolean
  ) => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onMoveLayer: (id: string, direction: "forward" | "backward") => void;
}

const SAMPLE_NAMES = [
  "श्री राहुल सिंह",
  "श्रीमती पूजा शर्मा",
  "श्री अमित कुमार",
  "Mr. Rahul Singh",
  "Mrs. Priya Sharma",
];

export function TextPropertiesPanel({
  layers,
  selectedLayerId,
  onSelectLayer,
  onAddLayer,
  onUpdateLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onMoveLayer,
}: TextPropertiesPanelProps) {
  const activeLayer =
    layers.find((l) => l.id === selectedLayerId) ?? layers[0] ?? null;

  const selectedFontMeta = activeLayer
    ? FONT_CATALOG.find((f) => f.family === activeLayer.fontFamily)
    : null;
  const hasHindiText = activeLayer ? containsDevanagari(activeLayer.text) : false;
  const fontMismatch =
    Boolean(hasHindiText) && selectedFontMeta?.supports === "english";

  const applyPenPreset = (presetId: PenPresetId) => {
    if (!activeLayer) return;
    const preset = PEN_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    onUpdateLayer(
      activeLayer.id,
      {
        penPreset: preset.id,
        fill: preset.fill,
        opacity: preset.opacity,
        angle: preset.angle,
        charSpacing: preset.charSpacing,
        inkTexture: preset.inkTexture,
        subtleIrregularity: preset.subtleIrregularity,
      },
      true
    );
  };

  return (
    <div className="space-y-4">
      {/* Text Layers List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Text Layers ({layers.length})
          </h3>
          <Button variant="primary" size="sm" onClick={onAddLayer}>
            <Plus className="w-3.5 h-3.5" />
            Add Name
          </Button>
        </div>

        <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
          {layers.map((layer, index) => {
            const isSelected = activeLayer?.id === layer.id;
            return (
              <div
                key={layer.id}
                onClick={() => onSelectLayer(layer.id)}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                  isSelected
                    ? "border-rose-600 bg-rose-50/70 text-zinc-900 font-medium"
                    : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                <span className="truncate">
                  {index + 1}. {layer.text || "(Empty text)"}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {layer.locked && <Lock className="w-3 h-3 text-amber-600" />}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {!activeLayer ? (
        <div className="p-4 rounded-xl border border-dashed border-zinc-300 text-center text-xs text-zinc-500">
          Click &ldquo;Add Name&rdquo; to place a Hindi or English name on the card.
        </div>
      ) : (
        <>
          {/* Text Input */}
          <div className="space-y-2 pt-2 border-t border-zinc-200">
            <label className="text-xs font-semibold text-zinc-700 block">
              Guest Name (Hindi or English)
            </label>
            <Textarea
              rows={2}
              value={activeLayer.text}
              disabled={activeLayer.locked}
              onChange={(e) =>
                onUpdateLayer(activeLayer.id, { text: e.target.value }, false)
              }
              onBlur={() => onUpdateLayer(activeLayer.id, {}, true)}
              placeholder="Enter name e.g. श्री राहुल सिंह or Mr. Rahul Singh"
              style={{
                fontFamily: `"${activeLayer.fontFamily}", sans-serif`,
              }}
              className="text-base"
            />
            <div className="flex flex-wrap gap-1">
              {SAMPLE_NAMES.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  disabled={activeLayer.locked}
                  onClick={() =>
                    onUpdateLayer(activeLayer.id, { text: sample }, true)
                  }
                  className="px-2 py-0.5 text-[11px] rounded-md bg-zinc-100 hover:bg-zinc-200 text-zinc-700 transition-colors cursor-pointer"
                >
                  {sample}
                </button>
              ))}
              <button
                type="button"
                disabled={activeLayer.locked}
                onClick={() =>
                  onUpdateLayer(
                    activeLayer.id,
                    { text: transliterateEnglishToHindi(activeLayer.text) },
                    true
                  )
                }
                className="px-2 py-0.5 text-[11px] rounded-md bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-medium transition-colors cursor-pointer"
              >
                Convert English → हिंदी
              </button>
            </div>
          </div>

          {fontMismatch && (
            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1.5">
              <p>
                <strong>{activeLayer.fontFamily}</strong> only supports English
                letters. Switch to a Devanagari handwritten font for Hindi text.
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  onUpdateLayer(
                    activeLayer.id,
                    { fontFamily: "Kalam", fontWeight: 400 },
                    true
                  )
                }
              >
                Switch to Kalam (Hindi)
              </Button>
            </div>
          )}

          {/* Layer Quick Actions */}
          <div className="flex items-center gap-1 pt-1">
            <Button
              size="icon"
              variant="outline"
              title="Duplicate (Ctrl+D)"
              onClick={() => onDuplicateLayer(activeLayer.id)}
            >
              <Copy className="w-3.5 h-3.5" />
            </Button>
            <Button
              size="icon"
              variant="outline"
              title={activeLayer.locked ? "Unlock layer" : "Lock layer"}
              onClick={() =>
                onUpdateLayer(
                  activeLayer.id,
                  { locked: !activeLayer.locked },
                  true
                )
              }
            >
              {activeLayer.locked ? (
                <Lock className="w-3.5 h-3.5 text-amber-600" />
              ) : (
                <Unlock className="w-3.5 h-3.5" />
              )}
            </Button>
            <Button
              size="icon"
              variant="outline"
              title="Bring Forward"
              onClick={() => onMoveLayer(activeLayer.id, "forward")}
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </Button>
            <Button
              size="icon"
              variant="outline"
              title="Send Backward"
              onClick={() => onMoveLayer(activeLayer.id, "backward")}
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </Button>
            <div className="flex-1" />
            <Button
              size="icon"
              variant="danger"
              title="Delete layer (Del)"
              onClick={() => onDeleteLayer(activeLayer.id)}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>

          {/* Realistic Pen Presets */}
          <div className="space-y-2 pt-2 border-t border-zinc-200">
            <div className="flex items-center gap-1.5">
              <PenTool className="w-3.5 h-3.5 text-blue-700" />
              <span className="text-xs font-semibold text-zinc-700">
                Realistic Pen Ink Presets
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {PEN_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={activeLayer.locked}
                  onClick={() => applyPenPreset(preset.id)}
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs text-left transition-all cursor-pointer ${
                    activeLayer.penPreset === preset.id
                      ? "border-rose-600 bg-rose-50/50 font-medium"
                      : "border-zinc-200 bg-white hover:bg-zinc-50"
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                    style={{ backgroundColor: preset.fill }}
                  />
                  <span className="truncate">{preset.label}</span>
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs text-zinc-600 cursor-pointer pt-0.5">
              <input
                type="checkbox"
                checked={activeLayer.inkTexture}
                disabled={activeLayer.locked}
                onChange={(e) =>
                  onUpdateLayer(
                    activeLayer.id,
                    { inkTexture: e.target.checked, penPreset: "custom" },
                    true
                  )
                }
                className="rounded border-zinc-300 text-rose-700 focus:ring-rose-500"
              />
              Subtle paper-ink absorption effect
            </label>
          </div>

          {/* Font & Size */}
          <div className="space-y-2.5 pt-2 border-t border-zinc-200">
            <div>
              <label className="text-xs font-semibold text-zinc-700 block mb-1">
                Font Family
              </label>
              <select
                value={activeLayer.fontFamily}
                disabled={activeLayer.locked}
                onChange={(e) => {
                  const chosen = FONT_CATALOG.find(
                    (f) => f.family === e.target.value
                  );
                  onUpdateLayer(
                    activeLayer.id,
                    {
                      fontFamily: e.target.value,
                      fontWeight: chosen?.defaultWeight ?? 400,
                    },
                    true
                  );
                }}
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
              >
                {FONT_CATALOG.map((font) => (
                  <option key={font.id} value={font.family}>
                    {font.name} ({font.supports === "english" ? "EN" : "HI+EN"} •{" "}
                    {font.category})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-zinc-600 block mb-1">
                  Font Size (px)
                </label>
                <Input
                  type="number"
                  min={10}
                  max={400}
                  disabled={activeLayer.locked}
                  value={activeLayer.fontSize}
                  onChange={(e) =>
                    onUpdateLayer(
                      activeLayer.id,
                      { fontSize: Math.max(8, Number(e.target.value) || 12) },
                      true
                    )
                  }
                />
              </div>
              <div>
                <label className="text-xs text-zinc-600 block mb-1">
                  Rotation (°)
                </label>
                <Input
                  type="number"
                  min={-180}
                  max={180}
                  step={0.5}
                  disabled={activeLayer.locked}
                  value={activeLayer.angle}
                  onChange={(e) =>
                    onUpdateLayer(
                      activeLayer.id,
                      {
                        angle: Number(e.target.value) || 0,
                        penPreset: "custom",
                      },
                      true
                    )
                  }
                />
              </div>
            </div>
          </div>

          {/* Color & Alignment */}
          <div className="space-y-2.5 pt-2 border-t border-zinc-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-700">
                Ink Color
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  disabled={activeLayer.locked}
                  value={activeLayer.fill}
                  onChange={(e) =>
                    onUpdateLayer(
                      activeLayer.id,
                      { fill: e.target.value, penPreset: "custom" },
                      true
                    )
                  }
                  className="w-7 h-7 rounded cursor-pointer border border-zinc-200 p-0.5 bg-white"
                />
                <span className="text-xs font-mono text-zinc-500 uppercase">
                  {activeLayer.fill}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_INK_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  disabled={activeLayer.locked}
                  onClick={() =>
                    onUpdateLayer(
                      activeLayer.id,
                      { fill: hex, penPreset: "custom" },
                      true
                    )
                  }
                  className={`w-6 h-6 rounded-full border cursor-pointer transition-transform hover:scale-110 ${
                    activeLayer.fill.toLowerCase() === hex.toLowerCase()
                      ? "ring-2 ring-rose-600 ring-offset-1 border-zinc-400"
                      : "border-zinc-300"
                  }`}
                  style={{ backgroundColor: hex }}
                  title={hex}
                />
              ))}
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-semibold text-zinc-700">
                Alignment
              </span>
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: "left", icon: AlignLeft },
                    { id: "center", icon: AlignCenter },
                    { id: "right", icon: AlignRight },
                  ] as const
                ).map(({ id, icon: Icon }) => (
                  <Button
                    key={id}
                    size="icon"
                    variant={activeLayer.textAlign === id ? "primary" : "outline"}
                    disabled={activeLayer.locked}
                    onClick={() =>
                      onUpdateLayer(activeLayer.id, { textAlign: id }, true)
                    }
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </Button>
                ))}
              </div>
            </div>
          </div>

          {/* Position & Fine-tuning */}
          <div className="space-y-2.5 pt-2 border-t border-zinc-200">
            <span className="text-xs font-semibold text-zinc-700 block">
              Position & Typography
            </span>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-zinc-500 block mb-0.5">
                  X (px)
                </label>
                <Input
                  type="number"
                  disabled={activeLayer.locked}
                  value={activeLayer.left}
                  onChange={(e) =>
                    onUpdateLayer(
                      activeLayer.id,
                      { left: Number(e.target.value) || 0 },
                      true
                    )
                  }
                />
              </div>
              <div>
                <label className="text-[11px] text-zinc-500 block mb-0.5">
                  Y (px)
                </label>
                <Input
                  type="number"
                  disabled={activeLayer.locked}
                  value={activeLayer.top}
                  onChange={(e) =>
                    onUpdateLayer(
                      activeLayer.id,
                      { top: Number(e.target.value) || 0 },
                      true
                    )
                  }
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-zinc-600 mb-1">
                <span>Ink Opacity</span>
                <span>{Math.round(activeLayer.opacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={1}
                step={0.01}
                disabled={activeLayer.locked}
                value={activeLayer.opacity}
                onChange={(e) =>
                  onUpdateLayer(
                    activeLayer.id,
                    { opacity: Number(e.target.value), penPreset: "custom" },
                    false
                  )
                }
                onMouseUp={() => onUpdateLayer(activeLayer.id, {}, true)}
                className="w-full accent-rose-700"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-zinc-500 block mb-0.5">
                  Letter Spacing
                </label>
                <Input
                  type="number"
                  min={-100}
                  max={500}
                  step={5}
                  disabled={activeLayer.locked}
                  value={activeLayer.charSpacing}
                  onChange={(e) =>
                    onUpdateLayer(
                      activeLayer.id,
                      { charSpacing: Number(e.target.value) || 0 },
                      true
                    )
                  }
                />
              </div>
              <div>
                <label className="text-[11px] text-zinc-500 block mb-0.5">
                  Line Height
                </label>
                <Input
                  type="number"
                  min={0.8}
                  max={3}
                  step={0.05}
                  disabled={activeLayer.locked}
                  value={activeLayer.lineHeight}
                  onChange={(e) =>
                    onUpdateLayer(
                      activeLayer.id,
                      { lineHeight: Math.max(0.8, Number(e.target.value) || 1.2) },
                      true
                    )
                  }
                />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
