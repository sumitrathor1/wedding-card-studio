"use client";

import { Loader2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import React, { Suspense } from "react";
import { StudioWorkspace } from "@/components/editor/StudioWorkspace";

function EditorContent() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get("projectId");
  const tabParam = searchParams.get("tab") as
    | "templates"
    | "text"
    | "fonts"
    | "bulk"
    | "export"
    | null;

  return (
    <StudioWorkspace
      initialProjectId={projectId}
      initialTab={tabParam || "templates"}
    />
  );
}

export default function EditorPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#faf9f7]">
          <Loader2 className="w-5 h-5 animate-spin text-rose-700" />
        </div>
      }
    >
      <EditorContent />
    </Suspense>
  );
}
