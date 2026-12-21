"use client";

import React from "react";
import { ServiceModuleManager } from "@/components/dashboard/ServiceModuleManager";

export default function PhotographyPage() {
  return (
    <ServiceModuleManager
      moduleKey="PHOTOGRAPHY"
      heading="Photography & Videography"
      subtitle="Pre-Wedding Shoot, Candid Photography, Cinematography, Drone, Albums & Highlights"
      presets={[
        "Pre-Wedding Shoot",
        "Wedding Candid Photography",
        "Cinematography & Teaser",
        "Drone Coverage",
        "Printed Wedding Album",
        "Wedding Highlights & Delivery",
      ]}
    />
  );
}
