"use client";

import { Check, Search } from "lucide-react";
import React from "react";
import { Badge, Input } from "@/components/ui/primitives";
import { LanguageFilter, useFonts } from "@/hooks/useFonts";
import { containsDevanagari } from "@/lib/validation/names";
import { FontCategory } from "@/types/font";

interface FontGalleryProps {
  selectedFontFamily: string;
  previewText: string;
  onSelectFont: (fontFamily: string, defaultWeight: number) => void;
  compact?: boolean;
}

const CATEGORIES: Array<FontCategory | "All"> = [
  "All",
  "Handwritten",
  "Casual",
  "Traditional",
  "Elegant",
  "Standard",
];

export function FontGallery({
  selectedFontFamily,
  previewText,
  onSelectFont,
  compact = false,
}: FontGalleryProps) {
  const {
    filteredFonts,
    languageFilter,
    setLanguageFilter,
    categoryFilter,
    setCategoryFilter,
    searchQuery,
    setSearchQuery,
  } = useFonts();

  const textHasHindi = containsDevanagari(previewText);

  return (
    <div className="space-y-3">
      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <Input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search handwritten fonts..."
          className="pl-9"
        />
      </div>

      {/* Language Filter */}
      <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-lg">
        {(
          [
            { id: "all", label: "All" },
            { id: "hindi", label: "Hindi / देवनागरी" },
            { id: "english", label: "English" },
          ] as Array<{ id: LanguageFilter; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setLanguageFilter(tab.id)}
            className={`flex-1 py-1.5 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              languageFilter === tab.id
                ? "bg-white text-zinc-900 shadow-2xs"
                : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Category Pills */}
      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
              categoryFilter === cat
                ? "bg-rose-700 text-white border-rose-700"
                : "bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Font Cards */}
      <div className={compact ? "space-y-2" : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3"}>
        {filteredFonts.map((font) => {
          const isSelected = font.family === selectedFontFamily;
          const supportsCurrentText =
            !textHasHindi || font.supports === "hindi" || font.supports === "both";

          const sampleToShow =
            previewText.trim().length > 0
              ? supportsCurrentText
                ? previewText
                : font.sampleEnglish
              : font.sampleHindi || font.sampleEnglish;

          return (
            <button
              key={font.id}
              type="button"
              onClick={() => onSelectFont(font.family, font.defaultWeight)}
              className={`w-full text-left rounded-xl border p-3 transition-all cursor-pointer ${
                isSelected
                  ? "border-rose-600 bg-rose-50/50 ring-2 ring-rose-500/15"
                  : "border-zinc-200 bg-white hover:border-zinc-300"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-semibold text-zinc-900 truncate">
                    {font.name}
                  </span>
                  <Badge variant="neutral">{font.category}</Badge>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Badge variant={font.supports === "english" ? "amber" : "emerald"}>
                    {font.supports === "both"
                      ? "HI + EN"
                      : font.supports === "hindi"
                      ? "Hindi"
                      : "English"}
                  </Badge>
                  {isSelected && <Check className="w-4 h-4 text-rose-600" />}
                </div>
              </div>

              <div
                className="py-1.5 text-xl text-zinc-900 truncate leading-snug"
                style={{
                  fontFamily: `"${font.family}", sans-serif`,
                  fontWeight: font.defaultWeight,
                }}
              >
                {sampleToShow}
              </div>

              {!supportsCurrentText && (
                <p className="text-[10px] text-amber-700 mt-1">
                  English-only font (showing English sample)
                </p>
              )}
              {!compact && (
                <p className="text-xs text-zinc-500 mt-1">{font.description}</p>
              )}
            </button>
          );
        })}

        {filteredFonts.length === 0 && (
          <p className="text-xs text-zinc-500 py-4 text-center col-span-full">
            No fonts match your filter.
          </p>
        )}
      </div>
    </div>
  );
}
