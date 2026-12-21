"use client";

import React from "react";
import { ServiceModuleManager } from "@/components/dashboard/ServiceModuleManager";

export default function DjPage() {
  return (
    <ServiceModuleManager
      moduleKey="DJ_ENTERTAINMENT"
      heading="DJ & Entertainment"
      subtitle="Sound System, Speakers, Subwoofers, Microphones, Stage & Music Requirements"
      presets={[
        "Main DJ & Console",
        "Speakers & Subwoofers",
        "Wireless Microphones",
        "Sangeet Sound & Stage Setup",
        "Barat DJ Van / Sound",
        "Live Singer / Anchor",
      ]}
    />
  );
}
