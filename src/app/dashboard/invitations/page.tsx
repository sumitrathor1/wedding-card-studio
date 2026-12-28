"use client";

import { Loader2 } from "lucide-react";
import dynamic from "next/dynamic";
import React from "react";

const CanvaInvitationStudio = dynamic(
  () =>
    import("@/components/studio/CanvaInvitationStudio").then(
      (m) => m.CanvaInvitationStudio
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-[calc(100vh-4rem)] flex items-center justify-center bg-[#eae4dc]">
        <div className="flex items-center gap-2 text-sm text-[#641E32]">
          <Loader2 className="w-5 h-5 animate-spin" />
          Loading Canva Invitation Studio...
        </div>
      </div>
    ),
  }
);

export default function DashboardInvitationStudioPage() {
  return <CanvaInvitationStudio />;
}
