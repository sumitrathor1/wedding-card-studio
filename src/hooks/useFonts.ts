"use client";

import { useEffect, useMemo, useState } from "react";
import { FONT_CATALOG } from "@/constants/fonts";
import { preloadCatalogFonts } from "@/lib/fonts/fontLoader";
import { FontCategory, FontDefinition } from "@/types/font";

export type LanguageFilter = "all" | "hindi" | "english";

export function useFonts() {
  const [fontsReady, setFontsReady] = useState(false);
  const [languageFilter, setLanguageFilter] = useState<LanguageFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<FontCategory | "All">("All");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    let mounted = true;
    preloadCatalogFonts().then(() => {
      if (mounted) setFontsReady(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const filteredFonts = useMemo<FontDefinition[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    return FONT_CATALOG.filter((font) => {
      if (languageFilter === "hindi" && font.supports === "english") {
        return false;
      }
      if (languageFilter === "english" && font.supports === "hindi") {
        return false;
      }
      if (categoryFilter !== "All" && font.category !== categoryFilter) {
        return false;
      }
      if (q) {
        return (
          font.name.toLowerCase().includes(q) ||
          font.category.toLowerCase().includes(q) ||
          font.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [languageFilter, categoryFilter, searchQuery]);

  return {
    fonts: FONT_CATALOG,
    filteredFonts,
    fontsReady,
    languageFilter,
    setLanguageFilter,
    categoryFilter,
    setCategoryFilter,
    searchQuery,
    setSearchQuery,
  };
}
