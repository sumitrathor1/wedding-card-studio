"use client";

import React from "react";
import { ServiceModuleManager } from "@/components/dashboard/ServiceModuleManager";

export default function ShoppingPage() {
  return (
    <ServiceModuleManager
      moduleKey="SHOPPING"
      heading="Shopping & Purchases"
      subtitle="Bridal & Groom Attire, Jewelry, Gifts, Ritual Items & Trousseau"
      presets={[
        "Groom Sherwani & Accessories",
        "Bridal Lehenga & Trousseau",
        "Jewelry & Rings",
        "Family Outfits",
        "Return Gifts & Sweets",
        "Puja & Ritual Items",
      ]}
    />
  );
}
