"use client";

import { ArrowLeft, PenTool } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { FontGallery } from "@/components/fonts/FontGallery";
import { Button, Input } from "@/components/ui/primitives";
import { useProjectStorage } from "@/hooks/useProjectStorage";

export default function FontsPage() {
  const router = useRouter();
  const { project, updateProject } = useProjectStorage();
  const [previewText, setPreviewText] = useState("श्री राहुल सिंह एवं परिवार");
  const [selectedFont, setSelectedFont] = useState("Kalam");

  const applyToProjectAndOpenEditor = (
    fontFamily: string,
    defaultWeight: number
  ) => {
    setSelectedFont(fontFamily);
    if (project && project.textLayers.length > 0) {
      updateProject((prev) => ({
        ...prev,
        textLayers: prev.textLayers.map((l, idx) =>
          idx === 0 ? { ...l, fontFamily, fontWeight: defaultWeight } : l
        ),
      }));
    }
  };

  return (
    <div className="min-h-screen bg-[#faf9f7] flex flex-col">
      <header className="bg-white border-b border-zinc-200 h-14 px-4 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="w-4 h-4" />
              Dashboard
            </Button>
          </Link>
          <div className="flex items-center gap-2">
            <PenTool className="w-4 h-4 text-rose-700" />
            <h1 className="text-sm font-semibold text-zinc-900">
              Handwritten Font Library (Hindi & English)
            </h1>
          </div>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={() =>
            router.push(
              project ? `/editor?projectId=${project.id}&tab=fonts` : "/editor"
            )
          }
        >
          Use in Editor
        </Button>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 space-y-6">
        <div className="rounded-2xl bg-white border border-zinc-200 p-5 space-y-3">
          <label className="text-xs font-semibold uppercase tracking-wider text-zinc-500 block">
            Live Preview Text (Test Hindi Matras, Conjuncts & English Names)
          </label>
          <Input
            value={previewText}
            onChange={(e) => setPreviewText(e.target.value)}
            placeholder="Type any Hindi or English name..."
            className="text-base h-11"
          />
          <div className="flex flex-wrap gap-1.5">
            {[
              "श्री राहुल सिंह",
              "श्रीमती पूजा शर्मा",
              "श्री अमित कुमार",
              "सुश्री नेहा गुप्ता",
              "Mr. Rahul Singh",
              "Mrs. Priya Sharma",
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setPreviewText(sample)}
                className="px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-xs text-zinc-700 cursor-pointer"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        <FontGallery
          selectedFontFamily={selectedFont}
          previewText={previewText}
          onSelectFont={applyToProjectAndOpenEditor}
        />
      </main>
    </div>
  );
}
