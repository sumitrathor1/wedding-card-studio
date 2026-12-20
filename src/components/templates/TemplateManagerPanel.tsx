"use client";

import { Check, ImagePlus, Sparkles, Trash2, UploadCloud } from "lucide-react";
import React, { useRef, useState } from "react";
import { Badge, Button } from "@/components/ui/primitives";
import { BUILT_IN_SAMPLES } from "@/constants/export";
import {
  loadBuiltInSampleAsTemplate,
  readFileAsTemplate,
} from "@/lib/image/templateUtils";
import { CardTemplate } from "@/types/template";

interface TemplateManagerPanelProps {
  templates: CardTemplate[];
  activeTemplateId: string | null;
  onAddTemplates: (newTemplates: CardTemplate[]) => void;
  onSelectTemplate: (id: string) => void;
  onDeleteTemplate: (id: string) => void;
}

export function TemplateManagerPanel({
  templates,
  activeTemplateId,
  onAddTemplates,
  onSelectTemplate,
  onDeleteTemplate,
}: TemplateManagerPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingSampleId, setLoadingSampleId] = useState<string | null>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    const added: CardTemplate[] = [];
    const errors: string[] = [];

    for (const file of Array.from(files)) {
      try {
        const tpl = await readFileAsTemplate(file);
        added.push(tpl);
      } catch (err) {
        errors.push(
          `${file.name}: ${err instanceof Error ? err.message : "Invalid file"}`
        );
      }
    }

    if (added.length > 0) {
      onAddTemplates(added);
    }
    if (errors.length > 0) {
      setError(errors.join(" "));
    }
  };

  const handleLoadSample = async (sampleId: string, name: string, url: string) => {
    const existing = templates.find((t) => t.id === sampleId);
    if (existing) {
      onSelectTemplate(existing.id);
      return;
    }
    setLoadingSampleId(sampleId);
    setError(null);
    try {
      const tpl = await loadBuiltInSampleAsTemplate(sampleId, name, url);
      onAddTemplates([tpl]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load sample.");
    } finally {
      setLoadingSampleId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Drag & Drop Upload Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={`rounded-xl border-2 border-dashed p-5 text-center cursor-pointer transition-colors ${
          isDragging
            ? "border-rose-500 bg-rose-50/70"
            : "border-zinc-300 bg-zinc-50/60 hover:border-rose-400 hover:bg-rose-50/30"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/jpg,image/webp"
          multiple
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <UploadCloud className="w-7 h-7 text-rose-600 mx-auto mb-2" />
        <p className="text-sm font-medium text-zinc-800">
          Upload Wedding Card Image
        </p>
        <p className="text-xs text-zinc-500 mt-1">
          Drag & drop or click • PNG, JPG, JPEG, WEBP (max 25 MB)
        </p>
      </div>

      {error && (
        <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Uploaded Templates */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Your Card Templates ({templates.length})
          </h3>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => inputRef.current?.click()}
          >
            <ImagePlus className="w-3.5 h-3.5" />
            Add
          </Button>
        </div>

        {templates.length === 0 ? (
          <p className="text-xs text-zinc-500 py-3">
            No templates uploaded yet. Upload your card or pick a sample below.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {templates.map((tpl) => {
              const isActive = tpl.id === activeTemplateId;
              return (
                <div
                  key={tpl.id}
                  onClick={() => onSelectTemplate(tpl.id)}
                  className={`group relative rounded-xl border overflow-hidden cursor-pointer transition-all bg-white ${
                    isActive
                      ? "border-rose-600 ring-2 ring-rose-500/20"
                      : "border-zinc-200 hover:border-zinc-300"
                  }`}
                >
                  <div className="aspect-[3/4] bg-zinc-100 overflow-hidden">
                    <img
                      src={tpl.dataUrl}
                      alt={tpl.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-2">
                    <p className="text-xs font-medium text-zinc-800 truncate">
                      {tpl.name}
                    </p>
                    <p className="text-[10px] text-zinc-400">
                      {tpl.width} × {tpl.height} px
                    </p>
                  </div>
                  {isActive && (
                    <div className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-sm">
                      <Check className="w-3 h-3" />
                    </div>
                  )}
                  <button
                    type="button"
                    title="Delete template"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteTemplate(tpl.id);
                    }}
                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-white/90 text-zinc-600 hover:text-red-600 hover:bg-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Built-in Sample Cards */}
      <div className="pt-2 border-t border-zinc-200">
        <div className="flex items-center gap-1.5 mb-2">
          <Sparkles className="w-3.5 h-3.5 text-amber-600" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Sample Wedding Pages
          </h3>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {BUILT_IN_SAMPLES.map((sample) => {
            const isLoaded = templates.some((t) => t.id === sample.id);
            const isActive = activeTemplateId === sample.id;
            return (
              <button
                key={sample.id}
                type="button"
                disabled={loadingSampleId === sample.id}
                onClick={() =>
                  handleLoadSample(sample.id, sample.name, sample.url)
                }
                className={`text-left rounded-lg border p-2 transition-colors cursor-pointer ${
                  isActive
                    ? "border-rose-600 bg-rose-50/50"
                    : "border-zinc-200 bg-white hover:border-zinc-300"
                }`}
              >
                <div className="aspect-[3/4] rounded-md overflow-hidden bg-zinc-100 mb-1.5">
                  <img
                    src={sample.url}
                    alt={sample.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium text-zinc-700 truncate">
                    {sample.name.replace("Wedding Card — ", "")}
                  </span>
                  {isLoaded && <Badge variant="emerald">Added</Badge>}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
