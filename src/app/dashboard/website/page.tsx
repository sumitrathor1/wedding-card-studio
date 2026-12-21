"use client";

import { ArrowDown, ArrowUp, Check, Plus, Save, Trash2, Upload } from "lucide-react";
import React, { useEffect, useState } from "react";
import { Badge, Button, Input, Textarea } from "@/components/ui/primitives";

interface StoryItem {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  storyDate: string;
  location: string;
  sortOrder: number;
}

interface GalleryItem {
  id: string;
  title: string;
  caption: string;
  category: string;
  imageUrl: string;
}

const GALLERY_CATS = [
  "Couple Memories",
  "Family",
  "Pre-Wedding",
  "Engagement",
  "Wedding Preparation",
  "Special Moments",
];

export default function WebsiteContentPage() {
  const [heroImageUrl, setHeroImageUrl] = useState("");
  const [heroHeading, setHeroHeading] = useState("");
  const [heroSubheading, setHeroSubheading] = useState("");
  const [footerNote, setFooterNote] = useState("");
  const [savedProfile, setSavedProfile] = useState(false);

  const [stories, setStories] = useState<StoryItem[]>([]);
  const [newStory, setNewStory] = useState({
    title: "",
    description: "",
    storyDate: "",
    location: "",
    imageUrl: "",
  });

  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [galForm, setGalForm] = useState({
    title: "",
    caption: "",
    category: "Couple Memories",
    imageUrl: "",
  });

  const loadAll = async () => {
    const [pRes, sRes, gRes] = await Promise.all([
      fetch("/api/wedding-profile"),
      fetch("/api/stories"),
      fetch("/api/gallery"),
    ]);
    const pData = await pRes.json();
    const sData = await sRes.json();
    const gData = await gRes.json();
    if (pData.profile) {
      setHeroImageUrl(pData.profile.heroImageUrl || "");
      setHeroHeading(pData.profile.heroHeading || "");
      setHeroSubheading(pData.profile.heroSubheading || "");
      setFooterNote(pData.profile.footerNote || "");
    }
    setStories(sData.stories || []);
    setGallery(gData.images || []);
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/wedding-profile").then((r) => r.json()),
      fetch("/api/stories").then((r) => r.json()),
      fetch("/api/gallery").then((r) => r.json()),
    ]).then(([pData, sData, gData]) => {
      if (!active) return;
      if (pData.profile) {
        setHeroImageUrl(pData.profile.heroImageUrl || "");
        setHeroHeading(pData.profile.heroHeading || "");
        setHeroSubheading(pData.profile.heroSubheading || "");
        setFooterNote(pData.profile.footerNote || "");
      }
      setStories(sData.stories || []);
      setGallery(gData.images || []);
    });
    return () => {
      active = false;
    };
  }, []);

  const uploadImage = async (file: File): Promise<string | null> => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    const d = await res.json();
    return res.ok ? d.url : null;
  };

  const reorderStory = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= stories.length) return;
    const copy = [...stories];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setStories(copy);
    await fetch("/api/stories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reorderIds: copy.map((s) => s.id) }),
    });
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-luxury text-2xl font-semibold text-[#641E32]">
          Public Website Content CMS
        </h1>
        <p className="text-xs text-[#292020]/70">
          Upload authentic couple photographs, manage the love story timeline,
          and curate the public gallery
        </p>
      </div>

      {/* Hero Section */}
      <section className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#641E32]">
          Hero Portrait &amp; Messaging
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            placeholder="Hero Heading"
            value={heroHeading}
            onChange={(e) => setHeroHeading(e.target.value)}
          />
          <Input
            placeholder="Hero Subheading"
            value={heroSubheading}
            onChange={(e) => setHeroSubheading(e.target.value)}
          />
          <Input
            placeholder="Footer Note"
            value={footerNote}
            onChange={(e) => setFooterNote(e.target.value)}
          />
          <label className="inline-flex items-center justify-center gap-2 h-9 rounded-lg border border-zinc-200 text-xs cursor-pointer hover:bg-zinc-50">
            <Upload className="w-3.5 h-3.5" />
            {heroImageUrl ? "Replace Hero Photo" : "Upload Couple Hero Photo"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const url = await uploadImage(f);
                if (url) setHeroImageUrl(url);
              }}
            />
          </label>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="primary"
            size="sm"
            onClick={async () => {
              await fetch("/api/wedding-profile", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  heroImageUrl,
                  heroHeading,
                  heroSubheading,
                  footerNote,
                }),
              });
              setSavedProfile(true);
            }}
          >
            <Save className="w-3.5 h-3.5" />
            Save Hero Settings
          </Button>
          {savedProfile && (
            <span className="text-xs text-emerald-700 inline-flex items-center gap-1">
              <Check className="w-3.5 h-3.5" /> Saved
            </span>
          )}
        </div>
      </section>

      {/* Story Timeline CMS */}
      <section className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#641E32]">
          Love Story Timeline Sections
        </h2>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await fetch("/api/stories", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(newStory),
            });
            setNewStory({
              title: "",
              description: "",
              storyDate: "",
              location: "",
              imageUrl: "",
            });
            loadAll();
          }}
          className="p-4 rounded-xl bg-[#FFF9F0] border border-[#D6B879]/25 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <Input
              required
              placeholder="Story Title *"
              value={newStory.title}
              onChange={(e) =>
                setNewStory({ ...newStory, title: e.target.value })
              }
            />
            <Input
              placeholder="Date / Milestone"
              value={newStory.storyDate}
              onChange={(e) =>
                setNewStory({ ...newStory, storyDate: e.target.value })
              }
            />
            <Input
              placeholder="Location (Optional)"
              value={newStory.location}
              onChange={(e) =>
                setNewStory({ ...newStory, location: e.target.value })
              }
            />
          </div>
          <Textarea
            rows={2}
            placeholder="Story description..."
            value={newStory.description}
            onChange={(e) =>
              setNewStory({ ...newStory, description: e.target.value })
            }
          />
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {newStory.imageUrl ? "Photo Attached" : "Upload Story Photo"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const url = await uploadImage(f);
                  if (url) setNewStory((s) => ({ ...s, imageUrl: url }));
                }}
              />
            </label>
            <Button type="submit" size="sm" variant="primary">
              <Plus className="w-3.5 h-3.5" />
              Add Story Section
            </Button>
          </div>
        </form>

        <div className="space-y-2">
          {stories.map((st, idx) => (
            <div
              key={st.id}
              className="p-3 rounded-xl border border-zinc-200 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-[#292020]">{st.title}</p>
                <p className="text-zinc-500 truncate">{st.description}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <label className="px-2 py-1 rounded border border-zinc-200 text-[11px] cursor-pointer hover:bg-zinc-50">
                  {st.imageUrl ? "Change Photo" : "Add Photo"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const url = await uploadImage(f);
                      if (url) {
                        await fetch("/api/stories", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ id: st.id, imageUrl: url }),
                        });
                        loadAll();
                      }
                    }}
                  />
                </label>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => reorderStory(idx, -1)}
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => reorderStory(idx, 1)}
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={async () => {
                    await fetch(`/api/stories?id=${st.id}`, {
                      method: "DELETE",
                    });
                    loadAll();
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-600" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Couple Gallery CMS */}
      <section className="rounded-2xl bg-white border border-[#D6B879]/35 p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#641E32]">
          Couple Gallery Uploads
        </h2>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!galForm.imageUrl) return;
            await fetch("/api/gallery", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(galForm),
            });
            setGalForm({
              title: "",
              caption: "",
              category: "Couple Memories",
              imageUrl: "",
            });
            loadAll();
          }}
          className="grid grid-cols-1 sm:grid-cols-5 gap-2.5"
        >
          <Input
            placeholder="Title (Optional)"
            value={galForm.title}
            onChange={(e) => setGalForm({ ...galForm, title: e.target.value })}
          />
          <Input
            placeholder="Caption (Optional)"
            value={galForm.caption}
            onChange={(e) =>
              setGalForm({ ...galForm, caption: e.target.value })
            }
          />
          <select
            value={galForm.category}
            onChange={(e) =>
              setGalForm({ ...galForm, category: e.target.value })
            }
            className="h-9 rounded-lg border border-zinc-200 px-2.5 text-sm bg-white"
          >
            {GALLERY_CATS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <label className="inline-flex items-center justify-center gap-1.5 h-9 rounded-lg border border-zinc-200 text-xs cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            {galForm.imageUrl ? "Photo Ready" : "Select Photo *"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const url = await uploadImage(f);
                if (url) setGalForm((g) => ({ ...g, imageUrl: url }));
              }}
            />
          </label>
          <Button type="submit" variant="primary" disabled={!galForm.imageUrl}>
            Add to Gallery
          </Button>
        </form>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {gallery.map((img) => (
            <div
              key={img.id}
              className="rounded-xl border border-zinc-200 overflow-hidden bg-white"
            >
              <div className="aspect-square bg-zinc-100">
                <img
                  src={img.imageUrl}
                  alt={img.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-2 flex items-center justify-between gap-1">
                <Badge variant="neutral">{img.category}</Badge>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/gallery?id=${img.id}`, {
                      method: "DELETE",
                    });
                    loadAll();
                  }}
                  className="text-zinc-400 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
