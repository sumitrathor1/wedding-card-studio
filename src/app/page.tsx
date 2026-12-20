"use client";

import {
  ArrowRight,
  Copy,
  Download,
  FileJson,
  FolderOpen,
  ImagePlus,
  PenTool,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useRef, useState } from "react";
import { Badge, Button } from "@/components/ui/primitives";
import { BUILT_IN_SAMPLES } from "@/constants/export";
import { useProjectStorage } from "@/hooks/useProjectStorage";
import { loadBuiltInSampleAsTemplate } from "@/lib/image/templateUtils";
import {
  downloadProjectAsJson,
  parseProjectFromJsonFile,
} from "@/lib/storage/indexedDb";

export default function DashboardPage() {
  const router = useRouter();
  const {
    project,
    recentProjects,
    isLoading,
    createNewProject,
    duplicateExistingProject,
    deleteExistingProject,
    importProject,
    wipeAllData,
    updateProject,
  } = useProjectStorage();

  const [busyAction, setBusyAction] = useState(false);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const handleCreateNew = async () => {
    setBusyAction(true);
    try {
      const fresh = await createNewProject("New Wedding Card");
      router.push(`/editor?projectId=${fresh.id}`);
    } finally {
      setBusyAction(false);
    }
  };

  const handleQuickSample = async (sampleId: string, name: string, url: string) => {
    setBusyAction(true);
    try {
      const tpl = await loadBuiltInSampleAsTemplate(sampleId, name, url);
      if (project) {
        const exists = project.templates.some((t) => t.id === sampleId);
        updateProject((prev) => ({
          ...prev,
          templates: exists ? prev.templates : [...prev.templates, tpl],
          activeTemplateId: tpl.id,
        }));
        router.push(`/editor?projectId=${project.id}`);
      }
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#faf9f7] flex flex-col">
      {/* Top Navbar */}
      <header className="bg-white border-b border-zinc-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-700 text-white flex items-center justify-center shadow-xs">
              <PenTool className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-base font-semibold text-zinc-900 leading-none">
                Wedding Card Studio
              </h1>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                Hindi & English Handwritten Personalization
              </p>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-1">
            <Link
              href="/editor"
              className="px-3 py-1.5 rounded-lg text-sm font-medium text-zinc-700 hover:bg-zinc-100"
            >
              Card Editor
            </Link>
            <Link
              href="/bulk"
              className="px-3 py-1.5 rounded-lg text-sm font-medium text-zinc-700 hover:bg-zinc-100"
            >
              Bulk Generator
            </Link>
            <Link
              href="/fonts"
              className="px-3 py-1.5 rounded-lg text-sm font-medium text-zinc-700 hover:bg-zinc-100"
            >
              Font Library
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <input
              ref={jsonInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  const imported = await parseProjectFromJsonFile(file);
                  await importProject(imported);
                  router.push(`/editor?projectId=${imported.id}`);
                } catch {
                  // Ignore invalid file
                }
                e.target.value = "";
              }}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => jsonInputRef.current?.click()}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Import JSON</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={busyAction}
              onClick={handleCreateNew}
            >
              <Plus className="w-4 h-4" />
              New Project
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-10">
        {/* Hero / Quick Actions */}
        <section className="rounded-2xl bg-gradient-to-br from-rose-900 via-rose-800 to-amber-900 text-white p-6 sm:p-8 shadow-md">
          <div className="max-w-3xl space-y-3">
            <Badge className="bg-white/15 text-white border-white/25">
              100% Browser-Side • Private • Zero Paid APIs
            </Badge>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
              Write Hindi & English guest names on wedding cards like real pen ink
            </h2>
            <p className="text-sm sm:text-base text-rose-100/90 leading-relaxed">
              Upload your invitation image, pick a Devanagari or English
              handwritten font, position the name naturally, and export
              print-ready PNG, JPG, PDF, or 100+ personalized cards in one ZIP.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-2">
              <Link href="/editor">
                <Button
                  size="lg"
                  className="bg-white text-rose-900 hover:bg-rose-50 border-0"
                >
                  <ImagePlus className="w-4 h-4" />
                  Open Card Editor
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link href="/bulk">
                <Button
                  size="lg"
                  variant="outline"
                  className="bg-white/10 text-white border-white/25 hover:bg-white/20 hover:text-white"
                >
                  <Users className="w-4 h-4" />
                  Bulk Generator (CSV / Excel)
                </Button>
              </Link>
              <Link href="/fonts">
                <Button
                  size="lg"
                  variant="outline"
                  className="bg-white/10 text-white border-white/25 hover:bg-white/20 hover:text-white"
                >
                  <Sparkles className="w-4 h-4" />
                  Explore Fonts
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* First-time Onboarding Guide */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              step: "Step 1",
              title: "Upload Card Template",
              desc: "Drop your PNG, JPG, or WEBP wedding card. Original resolution and aspect ratio stay untouched.",
              icon: Upload,
            },
            {
              step: "Step 2",
              title: "Add Hindi / English Name",
              desc: "Type names like श्री राहुल सिंह or Mr. Rahul Singh, choose Kalam or Playpen Sans Deva, and apply Blue Ballpoint ink.",
              icon: PenTool,
            },
            {
              step: "Step 3",
              title: "Single or Bulk Export",
              desc: "Download high-res PNG/JPG/PDF or import an Excel/CSV guest list to generate hundreds of cards as a ZIP or combined PDF.",
              icon: Download,
            },
          ].map(({ step, title, desc, icon: Icon }) => (
            <div
              key={step}
              className="rounded-2xl bg-white border border-zinc-200 p-5 shadow-2xs space-y-2"
            >
              <div className="flex items-center justify-between">
                <Badge variant="rose">{step}</Badge>
                <Icon className="w-4 h-4 text-rose-700" />
              </div>
              <h3 className="text-sm font-semibold text-zinc-900">{title}</h3>
              <p className="text-xs text-zinc-500 leading-relaxed">{desc}</p>
            </div>
          ))}
        </section>

        {/* Sample Wedding Card Pages */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-zinc-900">
                Sample Wedding Card Pages
              </h3>
              <p className="text-xs text-zinc-500">
                Click any card below to open it directly in the editor
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {BUILT_IN_SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                disabled={busyAction}
                onClick={() =>
                  handleQuickSample(sample.id, sample.name, sample.url)
                }
                className="group text-left rounded-2xl bg-white border border-zinc-200 overflow-hidden hover:border-rose-500 hover:shadow-md transition-all cursor-pointer"
              >
                <div className="aspect-[3/4] bg-zinc-100 overflow-hidden">
                  <img
                    src={sample.url}
                    alt={sample.name}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                  />
                </div>
                <div className="p-3 flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-800 truncate">
                    {sample.name}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-rose-700 shrink-0" />
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Recent Saved Projects (IndexedDB) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="text-lg font-semibold text-zinc-900">
                Recent Browser Projects
              </h3>
              <p className="text-xs text-zinc-500">
                Autosaved locally in IndexedDB — never leaves your device
              </p>
            </div>
            {recentProjects.length > 0 && (
              <Button
                variant="danger"
                size="sm"
                onClick={async () => {
                  if (
                    window.confirm(
                      "Clear all locally saved projects and templates from this browser?"
                    )
                  ) {
                    await wipeAllData();
                  }
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Local Data
              </Button>
            )}
          </div>

          {isLoading ? (
            <p className="text-sm text-zinc-500">Loading saved projects...</p>
          ) : recentProjects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center">
              <p className="text-sm text-zinc-600">No saved projects yet.</p>
              <Button
                variant="primary"
                size="sm"
                className="mt-3"
                onClick={handleCreateNew}
              >
                Create Your First Project
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {recentProjects.map((proj) => {
                const thumb =
                  proj.templates.find((t) => t.id === proj.activeTemplateId) ??
                  proj.templates[0];
                return (
                  <div
                    key={proj.id}
                    className="rounded-2xl bg-white border border-zinc-200 p-4 flex gap-3.5 hover:shadow-sm transition-shadow"
                  >
                    <div className="w-20 h-26 rounded-xl bg-zinc-100 overflow-hidden shrink-0 border border-zinc-200">
                      {thumb ? (
                        <img
                          src={thumb.dataUrl}
                          alt={proj.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-zinc-400">
                          <ImagePlus className="w-5 h-5" />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <h4 className="text-sm font-semibold text-zinc-900 truncate">
                          {proj.name}
                        </h4>
                        <p className="text-[11px] text-zinc-500 mt-0.5">
                          {proj.templates.length} template(s) •{" "}
                          {proj.textLayers.length} text layer(s) •{" "}
                          {proj.bulkNames.length} bulk names
                        </p>
                        <p className="text-[10px] text-zinc-400 mt-0.5">
                          Updated {new Date(proj.updatedAt).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 pt-2">
                        <Link href={`/editor?projectId=${proj.id}`}>
                          <Button size="sm" variant="primary">
                            Open
                          </Button>
                        </Link>
                        <Button
                          size="icon"
                          variant="outline"
                          title="Duplicate project"
                          onClick={() => duplicateExistingProject(proj.id)}
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="outline"
                          title="Export project JSON"
                          onClick={() => downloadProjectAsJson(proj)}
                        >
                          <FileJson className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="danger"
                          title="Delete project"
                          onClick={() => deleteExistingProject(proj.id)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
