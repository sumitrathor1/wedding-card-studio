"use client";

import {
  AlignCenter,
  AlignHorizontalJustifyCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  Copy,
  Languages,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
  Unlock,
} from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { Button, Input } from "@/components/ui/primitives";
import { FONT_CATALOG } from "@/constants/fonts";
import { PEN_PRESETS, QUICK_INK_COLORS } from "@/constants/penPresets";
import { transliterateEnglishToHindi } from "@/lib/fonts/transliterate";
import { StudioPageMeta } from "@/lib/storage/studioCacheDb";
import { TextLayerConfig } from "@/types/canvas";

interface CanvaTextPropertiesPanelProps {
  page: StudioPageMeta | null;
  layers: TextLayerConfig[];
  selectedLayerId: string | null;
  snapToCenter: boolean;
  onToggleSnap: (v: boolean) => void;
  onSelectLayer: (id: string) => void;
  onAddLayer: () => void;
  onUpdateLayer: (
    id: string,
    patch: Partial<TextLayerConfig>,
    commitHistory?: boolean
  ) => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onResetPosition: (id: string) => void;
}

export function CanvaTextPropertiesPanel({
  page,
  layers,
  selectedLayerId,
  snapToCenter,
  onToggleSnap,
  onSelectLayer,
  onAddLayer,
  onUpdateLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onResetPosition,
}: CanvaTextPropertiesPanelProps) {
  const activeLayer =
    layers.find((l) => l.id === selectedLayerId) ?? layers[0] ?? null;

  const [inputMode, setInputMode] = useState<"direct" | "transliterate">(
    "direct"
  );
  const [romanText, setRomanText] = useState("Mr. Rahul Singh\nAnd Family");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Auto-resize multiline textarea smoothly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(72, Math.min(220, el.scrollHeight))}px`;
  }, [activeLayer?.text]);

  const handleTransliterateMultiline = (raw: string) => {
    setRomanText(raw);
    if (!activeLayer || activeLayer.locked) return;
    const converted = raw
      .split(/\r?\n/)
      .map((line) => transliterateEnglishToHindi(line))
      .join("\n");
    onUpdateLayer(activeLayer.id, { text: converted }, false);
  };

  const centerHorizontally = () => {
    if (!activeLayer || !page || activeLayer.locked) return;
    const boxW = activeLayer.width && activeLayer.width > 0 ? activeLayer.width : 500;
    onUpdateLayer(
      activeLayer.id,
      { left: Math.max(0, Math.round((page.width - boxW) / 2)) },
      true
    );
  };

  const centerVertically = () => {
    if (!activeLayer || !page || activeLayer.locked) return;
    const estH =
      activeLayer.height && activeLayer.height > 0
        ? activeLayer.height
        : Math.round(activeLayer.fontSize * (activeLayer.lineHeight || 1.2));
    onUpdateLayer(
      activeLayer.id,
      { top: Math.max(0, Math.round((page.height - estH) / 2)) },
      true
    );
  };

  return (
    <div className="space-y-4">
      {/* Layer Switcher */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Text Objects ({layers.length})
        </span>
        <Button size="sm" variant="primary" onClick={onAddLayer}>
          <Plus className="w-3.5 h-3.5" />
          Add Text
        </Button>
      </div>

      {layers.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {layers.map((l, idx) => (
            <button
              key={l.id}
              type="button"
              onClick={() => onSelectLayer(l.id)}
              className={`px-2.5 py-1 rounded-lg text-xs border shrink-0 cursor-pointer max-w-[140px] truncate ${
                activeLayer?.id === l.id
                  ? "border-[#641E32] bg-[#FFF9F0] text-[#641E32] font-semibold"
                  : "border-zinc-200 bg-white text-zinc-600"
              }`}
            >
              {idx + 1}. {l.text.split("\n")[0] || "Empty"}
            </button>
          ))}
        </div>
      )}

      {!activeLayer ? (
        <div className="p-4 rounded-xl border border-dashed border-zinc-300 text-center text-xs text-zinc-500">
          Tap &ldquo;Add Text&rdquo; to place a Hindi or English name on this
          page.
        </div>
      ) : (
        <>
          {/* Input Mode Toggle */}
          <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setInputMode("direct")}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                inputMode === "direct"
                  ? "bg-white text-[#641E32] shadow-2xs"
                  : "text-zinc-600"
              }`}
            >
              Direct Hindi / English
            </button>
            <button
              type="button"
              onClick={() => setInputMode("transliterate")}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md cursor-pointer inline-flex items-center justify-center gap-1 ${
                inputMode === "transliterate"
                  ? "bg-white text-[#641E32] shadow-2xs"
                  : "text-zinc-600"
              }`}
            >
              <Languages className="w-3.5 h-3.5" />
              English → हिंदी
            </button>
          </div>

          {inputMode === "transliterate" && (
            <div>
              <label className="text-[11px] font-medium text-zinc-500 block mb-1">
                Type in English (Enter for new line)
              </label>
              <textarea
                rows={2}
                value={romanText}
                disabled={activeLayer.locked}
                onChange={(e) => handleTransliterateMultiline(e.target.value)}
                onBlur={() => onUpdateLayer(activeLayer.id, {}, true)}
                placeholder="Mr. Rahul Singh&#10;And Family"
                className="w-full rounded-xl border border-zinc-200 p-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#641E32]/20"
              />
            </div>
          )}

          {/* Multiline Name Textarea */}
          <div>
            <label className="text-xs font-semibold text-zinc-700 block mb-1">
              Guest Name (Multiline — Press Enter for new line)
            </label>
            <textarea
              ref={textareaRef}
              value={activeLayer.text}
              disabled={activeLayer.locked}
              onChange={(e) =>
                onUpdateLayer(activeLayer.id, { text: e.target.value }, false)
              }
              onBlur={() => onUpdateLayer(activeLayer.id, {}, true)}
              placeholder={"श्रीमान\nराहुल सिंह\nसपरिवार"}
              style={{ fontFamily: `"${activeLayer.fontFamily}", sans-serif` }}
              className="w-full rounded-xl border border-zinc-200 p-3 text-base leading-snug bg-white resize-none focus:outline-none focus:ring-2 focus:ring-[#641E32]/25"
            />
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {[
                { label: "श्री राहुल सिंह", val: "श्री राहुल सिंह" },
                {
                  label: "श्रीमान / सपरिवार",
                  val: "श्रीमान\nराहुल सिंह\nसपरिवार",
                },
                {
                  label: "Mr. Rahul & Family",
                  val: "Mr. Rahul Singh\nAnd Family",
                },
              ].map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  disabled={activeLayer.locked}
                  onClick={() =>
                    onUpdateLayer(activeLayer.id, { text: chip.val }, true)
                  }
                  className="px-2 py-1 rounded-lg bg-[#F5EDE2] hover:bg-[#e9dccb] text-[11px] font-medium text-[#641E32] cursor-pointer"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {/* Layer Actions + Alignment */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <Button
              size="icon"
              variant="outline"
              title="Center Horizontally"
              onClick={centerHorizontally}
            >
              <AlignHorizontalJustifyCenter className="w-4 h-4" />
            </Button>
            <Button
              size="icon"
              variant="outline"
              title="Center Vertically"
              onClick={centerVertically}
            >
              <AlignVerticalJustifyCenter className="w-4 h-4" />
            </Button>
            <Button
              size="icon"
              variant="outline"
              title="Reset Position"
              onClick={() => onResetPosition(activeLayer.id)}
            >
              <RotateCcw className="w-4 h-4" />
            </Button>
            <Button
              size="icon"
              variant="outline"
              title="Duplicate"
              onClick={() => onDuplicateLayer(activeLayer.id)}
            >
              <Copy className="w-4 h-4" />
            </Button>
            <Button
              size="icon"
              variant="outline"
              title={activeLayer.locked ? "Unlock" : "Lock"}
              onClick={() =>
                onUpdateLayer(
                  activeLayer.id,
                  { locked: !activeLayer.locked },
                  true
                )
              }
            >
              {activeLayer.locked ? (
                <Lock className="w-4 h-4 text-amber-600" />
              ) : (
                <Unlock className="w-4 h-4" />
              )}
            </Button>
            <Button
              size="icon"
              variant="danger"
              title="Delete"
              onClick={() => onDeleteLayer(activeLayer.id)}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>

          {/* Font & Ink */}
          <div className="grid grid-cols-1 gap-2.5 pt-2 border-t border-zinc-200">
            <div>
              <label className="text-xs font-semibold text-zinc-700 block mb-1">
                Font Family
              </label>
              <select
                value={activeLayer.fontFamily}
                disabled={activeLayer.locked}
                onChange={(e) => {
                  const f = FONT_CATALOG.find(
                    (x) => x.family === e.target.value
                  );
                  onUpdateLayer(
                    activeLayer.id,
                    {
                      fontFamily: e.target.value,
                      fontWeight: f?.defaultWeight ?? 400,
                    },
                    true
                  );
                }}
                className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm bg-white"
              >
                {FONT_CATALOG.map((f) => (
                  <option key={f.id} value={f.family}>
                    {f.name} ({f.supports === "english" ? "EN" : "HI+EN"})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-2">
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
                    className={`w-6 h-6 rounded-full border cursor-pointer ${
                      activeLayer.fill.toLowerCase() === hex.toLowerCase()
                        ? "ring-2 ring-[#641E32] ring-offset-1 border-zinc-400"
                        : "border-zinc-300"
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              <input
                type="color"
                value={activeLayer.fill}
                disabled={activeLayer.locked}
                onChange={(e) =>
                  onUpdateLayer(
                    activeLayer.id,
                    { fill: e.target.value, penPreset: "custom" },
                    true
                  )
                }
                className="w-8 h-8 rounded-lg border border-zinc-200 cursor-pointer"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {PEN_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={activeLayer.locked}
                  onClick={() =>
                    onUpdateLayer(
                      activeLayer.id,
                      {
                        penPreset: p.id,
                        fill: p.fill,
                        opacity: p.opacity,
                        angle: p.angle,
                        charSpacing: p.charSpacing,
                        inkTexture: p.inkTexture,
                      },
                      true
                    )
                  }
                  className={`px-2 py-1 rounded-lg border text-[11px] cursor-pointer ${
                    activeLayer.penPreset === p.id
                      ? "border-[#641E32] bg-[#FFF9F0] font-semibold text-[#641E32]"
                      : "border-zinc-200 bg-white text-zinc-600"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Accurate Position & Size Controls (Original Page Pixels) */}
          <div className="space-y-2.5 pt-2 border-t border-zinc-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-700">
                Position &amp; Size (Original px)
              </span>
              <label className="flex items-center gap-1.5 text-[11px] text-zinc-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={snapToCenter}
                  onChange={(e) => onToggleSnap(e.target.checked)}
                />
                Snap Center
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] text-zinc-500 block">
                  Font Size
                </label>
                <Input
                  type="number"
                  min={8}
                  max={500}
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
                <label className="text-[10px] text-zinc-500 block">
                  X (px)
                </label>
                <Input
                  type="number"
                  min={0}
                  disabled={activeLayer.locked}
                  value={activeLayer.left}
                  onChange={(e) =>
                    onUpdateLayer(
                      activeLayer.id,
                      { left: Math.max(0, Number(e.target.value) || 0) },
                      true
                    )
                  }
                />
              </div>
              <div>
                <label className="text-[10px] text-zinc-500 block">
                  Y (px)
                </label>
                <Input
                  type="number"
                  min={0}
                  disabled={activeLayer.locked}
                  value={activeLayer.top}
                  onChange={(e) =>
                    onUpdateLayer(
                      activeLayer.id,
                      { top: Math.max(0, Number(e.target.value) || 0) },
                      true
                    )
                  }
                />
              </div>

              <div>
                <label className="text-[10px] text-zinc-500 block">
                  Width (0=Auto)
                </label>
                <Input
                  type="number"
                  min={0}
                  disabled={activeLayer.locked}
                  value={activeLayer.width || 0}
                  onChange={(e) =>
                    onUpdateLayer(
                      activeLayer.id,
                      { width: Math.max(0, Number(e.target.value) || 0) },
                      true
                    )
                  }
                />
              </div>
              <div>
                <label className="text-[10px] text-zinc-500 block">
                  Height (0=Auto)
                </label>
                <Input
                  type="number"
                  min={0}
                  disabled={activeLayer.locked}
                  value={activeLayer.height || 0}
                  onChange={(e) =>
                    onUpdateLayer(
                      activeLayer.id,
                      { height: Math.max(0, Number(e.target.value) || 0) },
                      true
                    )
                  }
                />
              </div>
              <div>
                <label className="text-[10px] text-zinc-500 block">
                  Angle (°)
                </label>
                <Input
                  type="number"
                  step={0.1}
                  min={-180}
                  max={180}
                  disabled={activeLayer.locked}
                  value={activeLayer.angle}
                  onChange={(e) =>
                    onUpdateLayer(
                      activeLayer.id,
                      { angle: Number(e.target.value) || 0 },
                      true
                    )
                  }
                />
              </div>

              <div>
                <label className="text-[10px] text-zinc-500 block">
                  Line Height
                </label>
                <Input
                  type="number"
                  step={0.05}
                  min={0.7}
                  max={3}
                  disabled={activeLayer.locked}
                  value={activeLayer.lineHeight}
                  onChange={(e) =>
                    onUpdateLayer(
                      activeLayer.id,
                      {
                        lineHeight: Math.max(
                          0.7,
                          Number(e.target.value) || 1.2
                        ),
                      },
                      true
                    )
                  }
                />
              </div>
              <div>
                <label className="text-[10px] text-zinc-500 block">
                  Letter Space
                </label>
                <Input
                  type="number"
                  step={5}
                  min={-100}
                  max={400}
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
                <label className="text-[10px] text-zinc-500 block">
                  Opacity ({Math.round(activeLayer.opacity * 100)}%)
                </label>
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.01}
                  disabled={activeLayer.locked}
                  value={activeLayer.opacity}
                  onChange={(e) =>
                    onUpdateLayer(
                      activeLayer.id,
                      { opacity: Number(e.target.value) },
                      false
                    )
                  }
                  onPointerUp={() => onUpdateLayer(activeLayer.id, {}, true)}
                  className="w-full accent-[#641E32] mt-2"
                />
              </div>
            </div>

            {/* Alignment */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-medium text-zinc-600">
                Text Alignment
              </span>
              <div className="flex gap-1">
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
                    variant={
                      activeLayer.textAlign === id ? "primary" : "outline"
                    }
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

            <p className="text-[10px] text-zinc-400">
              Tip: Use Arrow keys (1px) or Shift+Arrow (10px) to nudge text.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
