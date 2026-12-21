"use client";

import React from "react";
import { ServiceModuleManager } from "@/components/dashboard/ServiceModuleManager";

export default function DecorLightingPage() {
  return (
    <div className="space-y-10">
      <ServiceModuleManager
        moduleKey="DECORATION"
        heading="Decoration Management"
        subtitle="Stage, Floral, Entrance, Mandap, Welcome Gate & Photo Booth"
        presets={[
          "Stage Decoration",
          "Floral Decoration",
          "Entrance Decoration",
          "Mandap Decoration",
          "Table & Seating Arrangement",
          "Welcome Gate",
          "Photo Booth",
        ]}
      />
      <ServiceModuleManager
        moduleKey="LIGHTING"
        heading="Lighting & Generator"
        subtitle="LED Lights, Moving Heads, Par Lights, Decorative & Entrance Lighting"
        presets={[
          "LED & Decorative Lights",
          "Moving Heads & Truss",
          "Par Lights",
          "Entrance & Pathway Lighting",
          "Stage Lighting",
          "Generator & Wiring",
        ]}
      />
    </div>
  );
}
