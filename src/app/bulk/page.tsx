"use client";

import { ArrowLeft, Loader2, PenTool } from "lucide-react";
import Link from "next/link";
import React from "react";
import { BulkGeneratorPanel } from "@/components/bulk/BulkGeneratorPanel";
import { Button } from "@/components/ui/primitives";
import { useProjectStorage } from "@/hooks/useProjectStorage";

export default function BulkPage() {
  const { project, isLoading, updateProject } = useProjectStorage();

  if (isLoading || !project) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#faf9f7]">
        <Loader2 className="w-5 h-5 animate-spin text-rose-700" />
      </div>
    );
  }

  const activeTemplate =
    project.templates.find((t) => t.id === project.activeTemplateId) ??
    project.templates[0] ??
    null;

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
              Bulk Card Personalization — {project.name}
            </h1>
          </div>
        </div>
        <Link href={`/editor?projectId=${project.id}`}>
          <Button variant="outline" size="sm">
            Adjust Card Layout
          </Button>
        </Link>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-3">
          <div className="rounded-2xl bg-white border border-zinc-200 p-4 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Active Card Template
            </h2>
            {activeTemplate ? (
              <div className="rounded-xl overflow-hidden border border-zinc-200 bg-zinc-100">
                <img
                  src={activeTemplate.dataUrl}
                  alt={activeTemplate.name}
                  className="w-full h-auto object-contain"
                />
              </div>
            ) : (
              <p className="text-xs text-zinc-500">
                No template selected. Open the Card Editor to upload one.
              </p>
            )}
            <div className="text-xs text-zinc-600 space-y-1">
              <p>
                <strong>Font:</strong>{" "}
                {project.textLayers[0]?.fontFamily ?? "Kalam"}
              </p>
              <p>
                <strong>Text Color:</strong>{" "}
                {project.textLayers[0]?.fill ?? "#1D4ED8"}
              </p>
              <p>
                <strong>Position:</strong> X={project.textLayers[0]?.left ?? 0}, Y=
                {project.textLayers[0]?.top ?? 0}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 rounded-2xl bg-white border border-zinc-200 p-5">
          <BulkGeneratorPanel
            template={activeTemplate}
            layers={project.textLayers}
            rows={project.bulkNames}
            exportSettings={project.exportSettings}
            onChangeRows={(bulkNames) =>
              updateProject((prev) => ({ ...prev, bulkNames }))
            }
          />
        </div>
      </main>
    </div>
  );
}
