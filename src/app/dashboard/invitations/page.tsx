"use client";

import { jsPDF } from "jspdf";
import JSZip from "jszip";
import {
  Archive,
  Check,
  Download,
  FileText,
  Languages,
  Loader2,
  Play,
  Plus,
  Save,
  Trash2,
  UploadCloud,
} from "lucide-react";
import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { WeddingCanvas } from "@/components/canvas/WeddingCanvas";
import { Badge, Button, Input, Textarea } from "@/components/ui/primitives";
import { BUILT_IN_SAMPLES } from "@/constants/export";
import { FONT_CATALOG } from "@/constants/fonts";
import { PEN_PRESETS } from "@/constants/penPresets";
import { parseManualNames, triggerBlobDownload } from "@/lib/bulk/parsers";
import {
  createDefaultTextLayer,
  renderCardToDataUrl,
} from "@/lib/canvas/fabricHelpers";
import { ensureFontsForLayers } from "@/lib/fonts/fontLoader";
import { transliterateEnglishToHindi } from "@/lib/fonts/transliterate";
import {
  loadBuiltInSampleAsTemplate,
  readFileAsTemplate,
} from "@/lib/image/templateUtils";
import { buildUniqueFilenameBase } from "@/lib/validation/names";
import { TextLayerConfig } from "@/types/canvas";
import { CardTemplate } from "@/types/template";

export default function DashboardInvitationStudioPage() {
  const [pages, setPages] = useState<CardTemplate[]>([]);
  const [targetPageIndex, setTargetPageIndex] = useState(0);
  const [viewingPageIndex, setViewingPageIndex] = useState(0);
  const [textLayer, setTextLayer] = useState<TextLayerConfig>(() =>
    createDefaultTextLayer(null, { text: "श्री राहुल सिंह" })
  );

  // Transliteration state
  const [inputMode, setInputMode] = useState<"transliterate" | "direct">(
    "transliterate"
  );
  const [romanInput, setRomanInput] = useState("Shri Rahul Singh");

  // Canvas & UI state
  const [zoom, setZoom] = useState(0);
  const [isPreview, setIsPreview] = useState(false);
  const [savingPreset, setSavingPreset] = useState(false);
  const [presetSaved, setPresetSaved] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  // Bulk PDF ZIP generation
  const [bulkRaw, setBulkRaw] = useState(
    "Rahul Singh\nMohit Rathor\nDivya Rathor\nAmit Sharma\nPooja Verma"
  );
  const [bulkTransliterate, setBulkTransliterate] = useState(true);
  const [bulkProgress, setBulkProgress] = useState<{
    running: boolean;
    done: number;
    total: number;
  }>({ running: false, done: 0, total: 0 });

  const fileRef = useRef<HTMLInputElement | null>(null);

  // Load saved template from DB or bootstrap 4 sample pages
  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const res = await fetch("/api/invitations");
        const data = await res.json();
        const saved = data.templates?.[0];
        if (saved && saved.pages?.length > 0 && active) {
          const loadedPages: CardTemplate[] = saved.pages.map(
            (p: {
              id: string;
              title: string;
              imageUrl: string;
              width: number;
              height: number;
            }) => ({
              id: p.id,
              name: p.title,
              dataUrl: p.imageUrl,
              width: p.width,
              height: p.height,
              mimeType: "image/jpeg",
              createdAt: Date.now(),
            })
          );
          setPages(loadedPages);
          setTargetPageIndex(saved.targetPageIndex || 0);
          setViewingPageIndex(saved.targetPageIndex || 0);
          try {
            const preset = JSON.parse(saved.presetConfig || "{}");
            if (preset.textLayer) setTextLayer(preset.textLayer);
          } catch {
            // Ignore malformed preset
          }
          return;
        }
      } catch {
        // Fallback to samples
      }

      const samples = await Promise.all(
        BUILT_IN_SAMPLES.map((s) =>
          loadBuiltInSampleAsTemplate(s.id, s.name, s.url)
        )
      );
      if (active) {
        setPages(samples);
        setTextLayer(
          createDefaultTextLayer(samples[0], { text: "श्री राहुल सिंह" })
        );
      }
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  const currentViewingPage = pages[viewingPageIndex] ?? null;
  const isViewingTargetPage = viewingPageIndex === targetPageIndex;

  // Apply transliteration when Roman input changes
  const handleRomanChange = (val: string) => {
    setRomanInput(val);
    if (inputMode === "transliterate") {
      setTextLayer((prev) => ({
        ...prev,
        text: transliterateEnglishToHindi(val),
      }));
    }
  };

  const handleAddPages = async (files: FileList | null) => {
    if (!files) return;
    const added: CardTemplate[] = [];
    for (const file of Array.from(files)) {
      try {
        const tpl = await readFileAsTemplate(file);
        added.push(tpl);
      } catch {
        // Skip invalid
      }
    }
    if (added.length > 0) {
      setPages((prev) => [...prev, ...added]);
    }
  };

  // Build complete multi-page PDF for a single guest name (uniform page size, ~2-3 MB)
  const buildMultiPagePdfForGuest = async (
    guestName: string
  ): Promise<Uint8Array> => {
    if (pages.length === 0) throw new Error("No invitation pages.");
    await ensureFontsForLayers([textLayer]);

    const firstPage = pages[0];
    const pxToMm = 25.4 / 150;
    const uniformW = Math.max(50, firstPage.width * pxToMm);
    const uniformH = Math.max(50, firstPage.height * pxToMm);
    const uniformOrientation = uniformW > uniformH ? "landscape" : "portrait";

    const doc = new jsPDF({
      orientation: uniformOrientation,
      unit: "mm",
      format: [uniformW, uniformH],
      compress: true,
    });

    const MAX_PDF_IMG_WIDTH = 2000;

    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      if (i > 0) {
        doc.addPage([uniformW, uniformH], uniformOrientation);
      }

      // CRITICAL: Only render guest name on targetPageIndex; other pages stay 100% original!
      const layersForThisPage =
        i === targetPageIndex ? [{ ...textLayer, text: guestName }] : [];

      const scaleFactor = Math.min(1, MAX_PDF_IMG_WIDTH / page.width);
      const imgDataUrl = await renderCardToDataUrl(page, layersForThisPage, {
        format: "jpeg",
        quality: 0.82,
        multiplier: scaleFactor,
      });

      // Fit page image inside uniform PDF dimensions without cropping or stretching
      const imgRatio = page.width / page.height;
      const pageRatio = uniformW / uniformH;
      let drawW = uniformW;
      let drawH = uniformH;
      let offsetX = 0;
      let offsetY = 0;
      if (imgRatio > pageRatio) {
        drawH = uniformW / imgRatio;
        offsetY = (uniformH - drawH) / 2;
      } else {
        drawW = uniformH * imgRatio;
        offsetX = (uniformW - drawW) / 2;
      }

      doc.addImage(imgDataUrl, "JPEG", offsetX, offsetY, drawW, drawH, undefined, "FAST");
    }

    const arrayBuffer = doc.output("arraybuffer");
    return new Uint8Array(arrayBuffer);
  };

  const handleDownloadSinglePdf = async () => {
    if (pages.length === 0) return;
    setExportingPdf(true);
    try {
      const bytes = await buildMultiPagePdfForGuest(textLayer.text);
      const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
      triggerBlobDownload(blob, "Mohit-Divya-Personalized-Invitation.pdf");
    } finally {
      setExportingPdf(false);
    }
  };

  const handleBulkPdfZip = async () => {
    const rows = parseManualNames(bulkRaw).filter((r) => !r.isEmpty);
    if (rows.length === 0 || pages.length === 0) return;

    setBulkProgress({ running: true, done: 0, total: rows.length });
    const zip = new JSZip();
    const used = new Map<string, number>();

    try {
      for (let i = 0; i < rows.length; i++) {
        const rawName = rows[i].name;
        const finalName = bulkTransliterate
          ? transliterateEnglishToHindi(rawName)
          : rawName;
        const pdfBytes = await buildMultiPagePdfForGuest(finalName);
        const filename = buildUniqueFilenameBase(
          "invitation-{name}",
          finalName,
          used
        );
        zip.file(`${filename}.pdf`, pdfBytes);
        setBulkProgress({ running: true, done: i + 1, total: rows.length });
        await new Promise((r) => setTimeout(r, 15));
      }

      const zipBlob = await zip.generateAsync({ type: "blob" });
      triggerBlobDownload(zipBlob, "Mohit-Divya-Bulk-PDF-Invitations.zip");
    } finally {
      setBulkProgress({ running: false, done: 0, total: 0 });
    }
  };

  const handleSavePresetToDb = async () => {
    if (pages.length === 0) return;
    setSavingPreset(true);
    setPresetSaved(false);
    try {
      // Upload any data:image pages or keep URLs
      const uploadedPages = [];
      for (let i = 0; i < pages.length; i++) {
        const p = pages[i];
        let imageUrl = p.dataUrl;
        if (imageUrl.startsWith("data:")) {
          const blob = await (await fetch(imageUrl)).blob();
          const fd = new FormData();
          fd.append("file", new File([blob], `page-${i + 1}.jpg`, { type: blob.type || "image/jpeg" }));
          const upRes = await fetch("/api/upload", { method: "POST", body: fd });
          const upData = await upRes.json();
          if (upRes.ok && upData.url) imageUrl = upData.url;
        }
        uploadedPages.push({
          title: p.name,
          imageUrl,
          width: p.width,
          height: p.height,
        });
      }

      await fetch("/api/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Mohit & Divya Official Invitation",
          targetPageIndex,
          presetConfig: { textLayer },
          pages: uploadedPages,
          isActive: true,
        }),
      });
      setPresetSaved(true);
    } finally {
      setSavingPreset(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-luxury text-2xl font-semibold text-[#641E32]">
            Multi-Page Wedding Invitation Studio
          </h1>
          <p className="text-xs text-[#292020]/70">
            Names are rendered <strong>only on Page {targetPageIndex + 1}</strong>
            . All other pages remain 100% original in the exported PDF.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/editor">
            <Button variant="outline" size="sm">
              Classic Single-Card Editor
            </Button>
          </Link>
          <Button
            variant="outline"
            size="sm"
            onClick={handleSavePresetToDb}
            disabled={savingPreset}
          >
            {presetSaved ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Saved &amp; Published
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                {savingPreset ? "Saving..." : "Save Preset & Publish"}
              </>
            )}
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={exportingPdf || pages.length === 0}
            onClick={handleDownloadSinglePdf}
          >
            <FileText className="w-3.5 h-3.5" />
            {exportingPdf
              ? "Building PDF..."
              : `Download ${pages.length}-Page PDF`}
          </Button>
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Pages + Hindi Transliteration */}
        <div className="lg:col-span-4 space-y-4">
          {/* Page Manager */}
          <div className="rounded-2xl bg-white border border-[#D6B879]/35 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#641E32]">
                Invitation Pages ({pages.length})
              </h2>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleAddPages(e.target.files);
                  e.target.value = "";
                }}
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() => fileRef.current?.click()}
              >
                <UploadCloud className="w-3.5 h-3.5" />
                Add Page
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {pages.map((p, idx) => {
                const isTarget = idx === targetPageIndex;
                const isViewing = idx === viewingPageIndex;
                return (
                  <div
                    key={p.id}
                    onClick={() => setViewingPageIndex(idx)}
                    className={`rounded-xl border p-1.5 cursor-pointer transition-all ${
                      isViewing
                        ? "border-[#641E32] bg-[#FFF9F0] ring-2 ring-[#641E32]/15"
                        : "border-zinc-200 bg-white"
                    }`}
                  >
                    <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#F5EDE2] mb-1.5 relative">
                      <img
                        src={p.dataUrl}
                        alt={p.name}
                        className="w-full h-full object-contain"
                      />
                      {isTarget && (
                        <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#641E32] text-white text-[9px] font-semibold">
                          Name Page
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setTargetPageIndex(idx);
                          setViewingPageIndex(idx);
                        }}
                        className="text-[10px] font-medium text-[#641E32] hover:underline cursor-pointer"
                      >
                        {isTarget ? "Active Name Page" : `Set Name on P${idx + 1}`}
                      </button>
                      {pages.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPages((prev) => prev.filter((_, i) => i !== idx));
                            if (targetPageIndex >= idx && targetPageIndex > 0) {
                              setTargetPageIndex((t) => t - 1);
                            }
                            setViewingPageIndex(0);
                          }}
                          className="text-zinc-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Hindi Transliteration & Pen Controls */}
          <div className="rounded-2xl bg-white border border-[#D6B879]/35 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#641E32] flex items-center gap-1.5">
                <Languages className="w-3.5 h-3.5" />
                Guest Name &amp; Transliteration
              </h2>
            </div>

            <div className="flex gap-1 bg-zinc-100 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => setInputMode("transliterate")}
                className={`flex-1 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                  inputMode === "transliterate"
                    ? "bg-white text-[#641E32] shadow-2xs"
                    : "text-zinc-600"
                }`}
              >
                English → Hindi
              </button>
              <button
                type="button"
                onClick={() => setInputMode("direct")}
                className={`flex-1 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                  inputMode === "direct"
                    ? "bg-white text-[#641E32] shadow-2xs"
                    : "text-zinc-600"
                }`}
              >
                Direct Hindi / English
              </button>
            </div>

            {inputMode === "transliterate" && (
              <div>
                <label className="text-[11px] text-zinc-500 block mb-1">
                  Type in English (e.g. Rahul Singh, Mohit Rathor)
                </label>
                <Input
                  value={romanInput}
                  onChange={(e) => handleRomanChange(e.target.value)}
                  placeholder="Type Roman English name..."
                />
              </div>
            )}

            <div>
              <label className="text-[11px] text-zinc-500 block mb-1">
                Final Name on Card (Editable)
              </label>
              <Input
                value={textLayer.text}
                onChange={(e) =>
                  setTextLayer((prev) => ({ ...prev, text: e.target.value }))
                }
                style={{ fontFamily: `"${textLayer.fontFamily}", sans-serif` }}
                className="text-base"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-zinc-500 block mb-1">
                  Handwritten Font
                </label>
                <select
                  value={textLayer.fontFamily}
                  onChange={(e) =>
                    setTextLayer((prev) => ({
                      ...prev,
                      fontFamily: e.target.value,
                    }))
                  }
                  className="h-9 w-full rounded-lg border border-zinc-200 px-2 text-xs bg-white"
                >
                  {FONT_CATALOG.map((f) => (
                    <option key={f.id} value={f.family}>
                      {f.name} ({f.supports})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] text-zinc-500 block mb-1">
                  Pen Ink Preset
                </label>
                <select
                  value={textLayer.penPreset}
                  onChange={(e) => {
                    const p = PEN_PRESETS.find((x) => x.id === e.target.value);
                    if (p) {
                      setTextLayer((prev) => ({
                        ...prev,
                        penPreset: p.id,
                        fill: p.fill,
                        opacity: p.opacity,
                        angle: p.angle,
                      }));
                    }
                  }}
                  className="h-9 w-full rounded-lg border border-zinc-200 px-2 text-xs bg-white"
                >
                  {PEN_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="text-[10px] text-zinc-500 block">Size</label>
                <Input
                  type="number"
                  value={textLayer.fontSize}
                  onChange={(e) =>
                    setTextLayer((prev) => ({
                      ...prev,
                      fontSize: Math.max(12, Number(e.target.value) || 36),
                    }))
                  }
                />
              </div>
              <div>
                <label className="text-[10px] text-zinc-500 block">X</label>
                <Input
                  type="number"
                  value={textLayer.left}
                  onChange={(e) =>
                    setTextLayer((prev) => ({
                      ...prev,
                      left: Number(e.target.value) || 0,
                    }))
                  }
                />
              </div>
              <div>
                <label className="text-[10px] text-zinc-500 block">Y</label>
                <Input
                  type="number"
                  value={textLayer.top}
                  onChange={(e) =>
                    setTextLayer((prev) => ({
                      ...prev,
                      top: Number(e.target.value) || 0,
                    }))
                  }
                />
              </div>
              <div>
                <label className="text-[10px] text-zinc-500 block">Angle</label>
                <Input
                  type="number"
                  step={0.5}
                  value={textLayer.angle}
                  onChange={(e) =>
                    setTextLayer((prev) => ({
                      ...prev,
                      angle: Number(e.target.value) || 0,
                    }))
                  }
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right: Interactive Canvas */}
        <div className="lg:col-span-8 rounded-2xl bg-white border border-[#D6B879]/35 overflow-hidden flex flex-col min-h-[540px]">
          <div className="px-4 py-2.5 border-b border-zinc-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#641E32]">
                Viewing Page {viewingPageIndex + 1} of {pages.length}
              </span>
              {isViewingTargetPage ? (
                <Badge variant="emerald">Name Printed Here</Badge>
              ) : (
                <Badge variant="neutral">Original Page (Untouched)</Badge>
              )}
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsPreview((p) => !p)}
            >
              {isPreview ? "Edit Position" : "Live Preview"}
            </Button>
          </div>
          <div className="flex-1 flex flex-col relative h-[560px]">
            <WeddingCanvas
              template={currentViewingPage}
              layers={isViewingTargetPage ? [textLayer] : []}
              selectedLayerId={isViewingTargetPage ? textLayer.id : null}
              isPreviewMode={isPreview}
              zoom={zoom}
              onZoomChange={setZoom}
              onSelectLayer={() => {}}
              onLayersChange={(next) => {
                if (isViewingTargetPage && next[0]) {
                  setTextLayer(next[0]);
                }
              }}
            />
          </div>
        </div>
      </div>

      {/* Bulk Multi-Page PDF ZIP Generator */}
      <div className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#641E32]">
              Bulk Multi-Page PDF Generator (One Complete {pages.length}-Page
              PDF Per Guest)
            </h2>
            <p className="text-xs text-zinc-500">
              Paste guest names (one per line). Each guest receives a complete{" "}
              {pages.length}-page PDF with their name on Page{" "}
              {targetPageIndex + 1} only.
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={bulkTransliterate}
              onChange={(e) => setBulkTransliterate(e.target.checked)}
            />
            Auto-transliterate English names to Hindi
          </label>
        </div>

        <Textarea
          rows={4}
          value={bulkRaw}
          onChange={(e) => setBulkRaw(e.target.value)}
          placeholder="Rahul Singh&#10;Amit Sharma&#10;Pooja Verma"
        />

        <Button
          variant="primary"
          disabled={bulkProgress.running || pages.length === 0}
          onClick={handleBulkPdfZip}
        >
          {bulkProgress.running ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Generating PDF {bulkProgress.done}/{bulkProgress.total}...
            </>
          ) : (
            <>
              <Archive className="w-4 h-4" />
              Generate &amp; Download ZIP of Multi-Page PDFs
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
