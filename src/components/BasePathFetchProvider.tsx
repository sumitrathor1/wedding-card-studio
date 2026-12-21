"use client";

import { useEffect } from "react";
import { BASE_PATH } from "@/lib/utils";

export function BasePathFetchProvider() {
  useEffect(() => {
    if (!BASE_PATH || typeof window === "undefined") return;
    const originalFetch = window.fetch.bind(window);

    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      if (
        typeof input === "string" &&
        input.startsWith("/api/") &&
        !input.startsWith(`${BASE_PATH}/`)
      ) {
        return originalFetch(`${BASE_PATH}${input}`, init);
      }
      return originalFetch(input, init);
    };

    return () => {
      window.fetch = originalFetch;
    };
  }, []);

  return null;
}
