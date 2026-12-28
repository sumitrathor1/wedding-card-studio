"use client";

import React, { useEffect, useRef, useState } from "react";
import { getOrRenderPagePreview } from "@/lib/pdf/pdfEngine";
import { StudioPageMeta } from "@/lib/storage/studioCacheDb";

export function LazyPageThumbnail({
  page,
  isTarget,
  isActive,
  onSelect,
  onSetTarget,
}: {
  page: StudioPageMeta;
  isTarget: boolean;
  isActive: boolean;
  onSelect: () => void;
  onSetTarget: () => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { rootMargin: "160px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    getOrRenderPagePreview(page, "thumb")
      .then((entry) => {
        if (active) setThumbUrl(entry.objectUrl);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [visible, page]);

  return (
    <div
      ref={ref}
      onClick={onSelect}
      className={`rounded-xl border p-1.5 cursor-pointer transition-all shrink-0 ${
        isActive
          ? "border-[#641E32] bg-[#FFF9F0] ring-2 ring-[#641E32]/20"
          : "border-zinc-200 bg-white hover:border-zinc-300"
      }`}
    >
      <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#F5EDE2] relative flex items-center justify-center">
        {thumbUrl ? (
          <img
            src={thumbUrl}
            alt={page.title}
            className="w-full h-full object-contain"
          />
        ) : (
          <span className="text-[10px] text-zinc-400">
            P{page.pageNumber}
          </span>
        )}
        {isTarget && (
          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#641E32] text-white text-[9px] font-semibold">
            Name Page
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-1 mt-1 px-0.5">
        <span className="text-[10px] font-medium text-zinc-700">
          Page {page.pageNumber}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSetTarget();
          }}
          className="text-[10px] font-medium text-[#641E32] hover:underline cursor-pointer"
        >
          {isTarget ? "Active" : "Set Name"}
        </button>
      </div>
    </div>
  );
}
