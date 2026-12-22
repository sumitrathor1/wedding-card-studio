"use client";

import { AnimatePresence, motion } from "framer-motion";
import { jsPDF } from "jspdf";
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Heart,
  Image as ImageIcon,
  Lock,
  MapPin,
  Music,
  Send,
  Sparkles,
  VolumeX,
  X,
} from "lucide-react";
import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { BUILT_IN_SAMPLES } from "@/constants/export";

interface PublicProfile {
  groomName: string;
  brideName: string;
  weddingDate: string;
  heroHeading: string;
  heroSubheading: string;
  heroQuote: string;
  heroImageUrl: string;
  venueSummary: string;
  footerNote: string;
  musicUrl: string;
  rsvpEnabled: boolean;
}

interface PublicStory {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  storyDate: string;
  location: string;
}

interface PublicGalleryImage {
  id: string;
  title: string;
  caption: string;
  category: string;
  imageUrl: string;
}

interface PublicEvent {
  id: string;
  name: string;
  category: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  venue: string;
  address: string;
  mapUrl: string;
  dressCode: string;
  description: string;
  imageUrl: string;
}

interface PublicInvitation {
  id: string;
  name: string;
  pages: Array<{
    id: string;
    pageNumber: number;
    title: string;
    imageUrl: string;
    width: number;
    height: number;
  }>;
}

interface PublicWeddingData {
  profile: PublicProfile | null;
  stories: PublicStory[];
  gallery: PublicGalleryImage[];
  events: PublicEvent[];
  activeInvitation: PublicInvitation | null;
}

const GALLERY_CATEGORIES = [
  "All",
  "Couple Memories",
  "Family",
  "Pre-Wedding",
  "Engagement",
  "Wedding Preparation",
  "Special Moments",
];

export function PublicWeddingSite({
  initialData,
}: {
  initialData: PublicWeddingData;
}) {
  const { profile, stories, gallery, events, activeInvitation } = initialData;
  const groom = profile?.groomName || "Mohit Rathor";
  const bride = profile?.brideName || "Divya Rathor";
  const targetDateStr = profile?.weddingDate || "2026-12-12T19:00:00";

  // Countdown state
  const [countdown, setCountdown] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  useEffect(() => {
    const update = () => {
      const target = new Date(targetDateStr).getTime();
      const diff = Math.max(0, target - Date.now());
      setCountdown({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diff / (1000 * 60)) % 60),
        seconds: Math.floor((diff / 1000) % 60),
      });
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [targetDateStr]);

  // Music toggle (disabled by default)
  const [musicPlaying, setMusicPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const toggleMusic = () => {
    if (!profile?.musicUrl) {
      setMusicPlaying((prev) => !prev);
      return;
    }
    if (!audioRef.current) {
      audioRef.current = new Audio(profile.musicUrl);
      audioRef.current.loop = true;
    }
    if (musicPlaying) {
      audioRef.current.pause();
      setMusicPlaying(false);
    } else {
      audioRef.current.play().catch(() => {});
      setMusicPlaying(true);
    }
  };

  // Gallery filter & lightbox
  const [galleryCat, setGalleryCat] = useState("All");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const filteredGallery = useMemo(() => {
    if (galleryCat === "All") return gallery;
    return gallery.filter((g) => g.category === galleryCat);
  }, [gallery, galleryCat]);

  // Invitation pages (uploaded or sample fallback)
  const invitationPages = useMemo(() => {
    if (activeInvitation && activeInvitation.pages.length > 0) {
      return activeInvitation.pages;
    }
    return BUILT_IN_SAMPLES.map((s, idx) => ({
      id: s.id,
      pageNumber: idx + 1,
      title: s.name,
      imageUrl: s.url,
      width: 1000,
      height: 1400,
    }));
  }, [activeInvitation]);

  const [showAllPagesModal, setShowAllPagesModal] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const handleDownloadInvitationPdf = async () => {
    if (invitationPages.length === 0) return;
    setDownloadingPdf(true);
    try {
      const loadImg = (src: string) =>
        new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = src;
        });

      const loaded = await Promise.all(
        invitationPages.map((p) => loadImg(p.imageUrl))
      );

      const first = loaded[0];
      const pxToMm = 25.4 / 150;
      const uniformW = Math.max(60, first.naturalWidth * pxToMm);
      const uniformH = Math.max(60, first.naturalHeight * pxToMm);
      const uniformOrientation = uniformW > uniformH ? "landscape" : "portrait";
      const doc = new jsPDF({
        orientation: uniformOrientation,
        unit: "mm",
        format: [uniformW, uniformH],
        compress: true,
      });

      const MAX_W = 2000;
      loaded.forEach((img, i) => {
        if (i > 0) {
          doc.addPage([uniformW, uniformH], uniformOrientation);
        }
        const scale = Math.min(1, MAX_W / img.naturalWidth);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.82);

          const imgRatio = img.naturalWidth / img.naturalHeight;
          const pageRatio = uniformW / uniformH;
          let drawW = uniformW;
          let drawH = uniformH;
          let offsetX = 0;
          let offsetY = 0;
          if (imgRatio > pageRatio) {
            drawH = uniformW / imgRatio;
            offsetY = (uniformH - drawH) / 2;
          } else {
            drawW = uniformH * imgRatio;
            offsetX = (uniformW - drawW) / 2;
          }
          doc.addImage(dataUrl, "JPEG", offsetX, offsetY, drawW, drawH, undefined, "FAST");
        }
      });

      doc.save("Mohit-Divya-Wedding-Invitation.pdf");
    } finally {
      setDownloadingPdf(false);
    }
  };

  // RSVP form state
  const [rsvpForm, setRsvpForm] = useState({
    guestName: "",
    phone: "",
    attendeeCount: 1,
    attending: "Attending",
    selectedEvents: [] as string[],
    message: "",
  });
  const [rsvpStatus, setRsvpStatus] = useState<{
    type: "idle" | "submitting" | "success" | "error";
    message?: string;
  }>({ type: "idle" });

  const handleRsvpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRsvpStatus({ type: "submitting" });
    try {
      const res = await fetch("/api/public/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(rsvpForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setRsvpStatus({
          type: "error",
          message: data.error || "Could not submit RSVP.",
        });
        return;
      }
      setRsvpStatus({
        type: "success",
        message: data.message || "Thank you! Your RSVP has been saved.",
      });
    } catch {
      setRsvpStatus({
        type: "error",
        message: "Network error. Please try again.",
      });
    }
  };

  const toggleRsvpEvent = (name: string) => {
    setRsvpForm((prev) => ({
      ...prev,
      selectedEvents: prev.selectedEvents.includes(name)
        ? prev.selectedEvents.filter((e) => e !== name)
        : [...prev.selectedEvents, name],
    }));
  };

  return (
    <div className="min-h-screen bg-[#FFF9F0] text-[#292020]">
      {/* Luxury Sticky Navigation */}
      <header className="fixed top-0 inset-x-0 z-40 bg-[#FFF9F0]/85 backdrop-blur-md border-b border-[#D6B879]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <a
            href="#hero"
            className="font-luxury text-lg sm:text-xl font-semibold tracking-wide text-[#641E32]"
          >
            M <span className="text-[#D6B879]">&amp;</span> D
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#292020]/80">
            <a href="#story" className="hover:text-[#641E32] transition-colors">
              Our Story
            </a>
            <a href="#gallery" className="hover:text-[#641E32] transition-colors">
              Gallery
            </a>
            <a href="#events" className="hover:text-[#641E32] transition-colors">
              Events
            </a>
            <a
              href="#invitation"
              className="hover:text-[#641E32] transition-colors"
            >
              Invitation
            </a>
            <a href="#rsvp" className="hover:text-[#641E32] transition-colors">
              RSVP
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMusic}
              title={
                musicPlaying ? "Pause background music" : "Play wedding music"
              }
              className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                musicPlaying
                  ? "bg-[#641E32] text-[#FFF9F0] border-[#641E32]"
                  : "bg-white/80 text-[#641E32] border-[#D6B879]/40 hover:bg-[#F5EDE2]"
              }`}
            >
              {musicPlaying ? (
                <Music className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>

            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-[#641E32] text-[#FFF9F0] hover:bg-[#451526] transition-colors shadow-xs"
            >
              <Lock className="w-3.5 h-3.5" />
              Family Portal
            </Link>
          </div>
        </div>
      </header>

      {/* 2.1 CINEMATIC HERO SECTION */}
      <section
        id="hero"
        className="relative min-h-screen flex items-center justify-center overflow-hidden pt-16 bg-[#451526] text-[#FFF9F0]"
      >
        {profile?.heroImageUrl ? (
          <img
            src={profile.heroImageUrl}
            alt={`${groom} and ${bride}`}
            className="absolute inset-0 w-full h-full object-cover animate-slow-zoom opacity-45"
          />
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,#641E32_0%,#451526_65%,#290C16_100%)]" />
        )}

        {/* Cinematic vignette overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#290C16]/60 via-[#451526]/45 to-[#290C16]/85" />

        {/* Subtle decorative floating particles */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {[15, 32, 48, 66, 82].map((leftPct, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0.15, y: 20 }}
              animate={{ opacity: [0.15, 0.55, 0.15], y: [-10, -45, -10] }}
              transition={{
                duration: 6 + idx * 1.3,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="absolute w-1.5 h-1.5 rounded-full bg-[#D6B879]"
              style={{ left: `${leftPct}%`, top: `${22 + idx * 12}%` }}
            />
          ))}
        </div>

        <div className="relative z-10 max-w-4xl mx-auto px-4 text-center space-y-6 py-12">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="text-xs sm:text-sm uppercase tracking-[0.3em] text-[#D6B879]"
          >
            {profile?.heroHeading || "Two Souls, One Beautiful Journey"}
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.15 }}
            className="font-luxury text-4xl sm:text-6xl md:text-7xl font-semibold tracking-wide leading-tight"
          >
            <span className="block">{groom.toUpperCase()}</span>
            <span className="block text-2xl sm:text-4xl text-[#D6B879] my-2 font-normal italic">
              &amp;
            </span>
            <span className="block">{bride.toUpperCase()}</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="text-sm sm:text-base text-[#F5EDE2]/90 max-w-xl mx-auto leading-relaxed"
          >
            {profile?.heroQuote ||
              "With the blessings of our families, we invite you to celebrate the union of Mohit & Divya."}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[#D6B879]/40 bg-white/5 text-xs tracking-widest uppercase text-[#D6B879]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {profile?.heroSubheading || "Together Forever"}
          </motion.div>

          {/* Live Wedding Countdown */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.5 }}
            className="grid grid-cols-4 gap-2.5 sm:gap-4 max-w-md mx-auto pt-4"
          >
            {[
              { label: "Days", value: countdown.days },
              { label: "Hours", value: countdown.hours },
              { label: "Minutes", value: countdown.minutes },
              { label: "Seconds", value: countdown.seconds },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl bg-white/10 backdrop-blur-md border border-[#D6B879]/30 py-3 px-2"
              >
                <div className="font-luxury text-2xl sm:text-3xl font-semibold text-[#FFF9F0] tabular-nums">
                  {String(item.value).padStart(2, "0")}
                </div>
                <div className="text-[10px] uppercase tracking-widest text-[#D6B879] mt-1">
                  {item.label}
                </div>
              </div>
            ))}
          </motion.div>

          {!profile?.heroImageUrl && (
            <p className="text-[11px] text-[#E8A6A1]/75 pt-2">
              Couple hero portrait placeholder — upload an authentic photo from
              Website Content CMS
            </p>
          )}

          <motion.a
            href="#story"
            animate={{ y: [0, 8, 0] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="inline-flex flex-col items-center gap-1 pt-6 text-[#D6B879]/85 hover:text-[#D6B879]"
          >
            <span className="text-[10px] uppercase tracking-[0.25em]">
              Scroll
            </span>
            <ChevronDown className="w-4 h-4" />
          </motion.a>
        </div>
      </section>

      {/* 2.2 OUR STORY TIMELINE */}
      <section id="story" className="py-20 px-4 sm:px-6 max-w-6xl mx-auto">
        <div className="text-center max-w-2xl mx-auto space-y-2 mb-14">
          <p className="text-xs uppercase tracking-[0.25em] text-[#641E32] font-semibold">
            Our Story
          </p>
          <h2 className="font-luxury text-3xl sm:text-4xl font-semibold text-[#292020]">
            The Journey of Mohit &amp; Divya
          </h2>
          <p className="text-sm text-[#292020]/70">
            Every chapter leading to forever
          </p>
        </div>

        <div className="relative space-y-10 before:hidden md:before:block before:absolute before:left-1/2 before:top-0 before:bottom-0 before:w-px before:bg-[#D6B879]/50">
          {stories.map((story, idx) => {
            const isEven = idx % 2 === 0;
            return (
              <motion.div
                key={story.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.6 }}
                className={`relative grid grid-cols-1 md:grid-cols-2 gap-6 items-center ${
                  isEven ? "" : "md:[&>*:first-child]:order-2"
                }`}
              >
                <div className="rounded-2xl overflow-hidden border border-[#D6B879]/35 bg-[#F5EDE2] aspect-[4/3] flex items-center justify-center shadow-sm">
                  {story.imageUrl ? (
                    <img
                      src={story.imageUrl}
                      alt={story.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-center p-6 text-[#641E32]/60 space-y-1.5">
                      <ImageIcon className="w-8 h-8 mx-auto opacity-60" />
                      <p className="text-xs font-medium">
                        Photograph Placeholder
                      </p>
                      <p className="text-[11px] opacity-75">
                        Upload photo for &ldquo;{story.title}&rdquo; in CMS
                      </p>
                    </div>
                  )}
                </div>

                <div className="rounded-2xl bg-white border border-[#D6B879]/30 p-6 sm:p-7 shadow-xs space-y-2.5">
                  <div className="flex items-center gap-2 text-xs text-[#641E32] font-medium">
                    {story.storyDate && <span>{story.storyDate}</span>}
                    {story.location && (
                      <>
                        <span>•</span>
                        <span>{story.location}</span>
                      </>
                    )}
                  </div>
                  <h3 className="font-luxury text-xl sm:text-2xl font-semibold text-[#292020]">
                    {story.title}
                  </h3>
                  <p className="text-sm text-[#292020]/75 leading-relaxed">
                    {story.description}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* 2.3 COUPLE GALLERY */}
      <section id="gallery" className="py-20 px-4 sm:px-6 bg-[#F5EDE2]/70">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto space-y-2 mb-10">
            <p className="text-xs uppercase tracking-[0.25em] text-[#641E32] font-semibold">
              Moments &amp; Memories
            </p>
            <h2 className="font-luxury text-3xl sm:text-4xl font-semibold text-[#292020]">
              Couple Photo Gallery
            </h2>
          </div>

          <div className="flex flex-wrap justify-center gap-2 mb-8">
            {GALLERY_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setGalleryCat(cat)}
                className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer border ${
                  galleryCat === cat
                    ? "bg-[#641E32] text-[#FFF9F0] border-[#641E32]"
                    : "bg-white text-[#292020]/80 border-[#D6B879]/40 hover:bg-[#FFF9F0]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {filteredGallery.length === 0 ? (
            <div className="max-w-xl mx-auto rounded-2xl border border-dashed border-[#D6B879] bg-[#FFF9F0] p-10 text-center space-y-2">
              <ImageIcon className="w-8 h-8 text-[#641E32]/50 mx-auto" />
              <p className="text-sm font-medium text-[#292020]">
                Gallery Photographs Coming Soon
              </p>
              <p className="text-xs text-[#292020]/65">
                Super Admin can upload couple, family, engagement, and
                pre-wedding photographs from the Website Content dashboard.
              </p>
            </div>
          ) : (
            <div className="columns-1 sm:columns-2 lg:columns-3 gap-4 space-y-4">
              {filteredGallery.map((img, idx) => (
                <div
                  key={img.id}
                  onClick={() => setLightboxIndex(idx)}
                  className="break-inside-avoid rounded-2xl overflow-hidden bg-white border border-[#D6B879]/30 shadow-xs cursor-pointer group"
                >
                  <img
                    src={img.imageUrl}
                    alt={img.title || img.category}
                    className="w-full h-auto object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                  {(img.title || img.caption) && (
                    <div className="p-3">
                      {img.title && (
                        <p className="text-xs font-semibold text-[#292020]">
                          {img.title}
                        </p>
                      )}
                      {img.caption && (
                        <p className="text-[11px] text-[#292020]/65 mt-0.5">
                          {img.caption}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 2.5 WEDDING EVENTS */}
      <section id="events" className="py-20 px-4 sm:px-6 max-w-6xl mx-auto">
        <div className="text-center max-w-2xl mx-auto space-y-2 mb-12">
          <p className="text-xs uppercase tracking-[0.25em] text-[#641E32] font-semibold">
            Celebrations
          </p>
          <h2 className="font-luxury text-3xl sm:text-4xl font-semibold text-[#292020]">
            Wedding Functions &amp; Schedule
          </h2>
        </div>

        {events.length === 0 ? (
          <div className="max-w-xl mx-auto rounded-2xl border border-dashed border-[#D6B879] bg-white p-10 text-center space-y-2">
            <Calendar className="w-8 h-8 text-[#641E32]/50 mx-auto" />
            <p className="text-sm font-medium text-[#292020]">
              Event Schedule Will Be Published Soon
            </p>
            <p className="text-xs text-[#292020]/65">
              Events added in the Wedding Management Dashboard (Haldi, Mehendi,
              Sangeet, Barat, Wedding) will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="rounded-2xl bg-white border border-[#D6B879]/35 overflow-hidden shadow-xs flex flex-col"
              >
                {ev.imageUrl && (
                  <div className="aspect-[16/9] bg-[#F5EDE2] overflow-hidden">
                    <img
                      src={ev.imageUrl}
                      alt={ev.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#F5EDE2] text-[#641E32] text-[11px] font-semibold">
                      {ev.category}
                    </span>
                    <h3 className="font-luxury text-xl font-semibold text-[#292020]">
                      {ev.name}
                    </h3>
                    {ev.description && (
                      <p className="text-xs text-[#292020]/70 leading-relaxed">
                        {ev.description}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5 text-xs text-[#292020]/80 pt-3 border-t border-[#F5EDE2]">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-[#641E32]" />
                      <span>{ev.eventDate}</span>
                    </div>
                    {(ev.startTime || ev.endTime) && (
                      <div className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-[#641E32]" />
                        <span>
                          {ev.startTime}
                          {ev.endTime ? ` – ${ev.endTime}` : ""}
                        </span>
                      </div>
                    )}
                    {ev.venue && (
                      <div className="flex items-start gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#641E32] shrink-0 mt-0.5" />
                        <span>
                          {ev.venue}
                          {ev.address ? `, ${ev.address}` : ""}
                        </span>
                      </div>
                    )}
                    {ev.dressCode && (
                      <p className="text-[11px] text-[#641E32] font-medium pt-1">
                        Dress Code: {ev.dressCode}
                      </p>
                    )}
                    {ev.mapUrl && (
                      <a
                        href={ev.mapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block text-xs font-medium text-[#641E32] underline pt-1"
                      >
                        View Venue on Map
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2.6 WEDDING INVITATION SECTION */}
      <section
        id="invitation"
        className="py-20 px-4 sm:px-6 bg-[#451526] text-[#FFF9F0]"
      >
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto space-y-2 mb-12">
            <p className="text-xs uppercase tracking-[0.25em] text-[#D6B879] font-semibold">
              Official Invitation
            </p>
            <h2 className="font-luxury text-3xl sm:text-4xl font-semibold">
              Wedding Invitation Card
            </h2>
            <p className="text-sm text-[#F5EDE2]/80">
              {profile?.venueSummary ||
                "Warmly inviting you and your family to bless Mohit & Divya."}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
            {invitationPages.map((page) => (
              <div
                key={page.id}
                onClick={() => setShowAllPagesModal(true)}
                className="rounded-xl overflow-hidden border border-[#D6B879]/35 bg-white/5 cursor-pointer hover:scale-[1.02] transition-transform"
              >
                <div className="aspect-[4/3] overflow-hidden bg-black/20">
                  <img
                    src={page.imageUrl}
                    alt={page.title}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="p-2 text-center text-[11px] text-[#D6B879]">
                  Page {page.pageNumber}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setShowAllPagesModal(true)}
              className="px-5 py-2.5 rounded-full border border-[#D6B879] text-[#D6B879] hover:bg-[#D6B879]/10 text-sm font-medium cursor-pointer transition-colors"
            >
              View All {invitationPages.length} Pages
            </button>
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={handleDownloadInvitationPdf}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#D6B879] text-[#292020] hover:bg-[#e3c992] text-sm font-semibold cursor-pointer transition-colors disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              {downloadingPdf ? "Generating PDF..." : "Download Complete PDF"}
            </button>
          </div>
        </div>
      </section>

      {/* 2.7 PUBLIC RSVP */}
      {profile?.rsvpEnabled !== false && (
        <section id="rsvp" className="py-20 px-4 sm:px-6 max-w-2xl mx-auto">
          <div className="text-center space-y-2 mb-10">
            <p className="text-xs uppercase tracking-[0.25em] text-[#641E32] font-semibold">
              Kindly Respond
            </p>
            <h2 className="font-luxury text-3xl sm:text-4xl font-semibold text-[#292020]">
              Confirm Your Presence
            </h2>
            <p className="text-sm text-[#292020]/70">
              Let us know you&apos;re coming so we can welcome you warmly.
            </p>
          </div>

          <form
            onSubmit={handleRsvpSubmit}
            className="rounded-3xl bg-white border border-[#D6B879]/35 p-6 sm:p-8 shadow-sm space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-[#292020] block mb-1">
                  Your Full Name *
                </label>
                <input
                  required
                  value={rsvpForm.guestName}
                  onChange={(e) =>
                    setRsvpForm({ ...rsvpForm, guestName: e.target.value })
                  }
                  placeholder="e.g. Shri Rahul Singh"
                  className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#641E32]/25"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#292020] block mb-1">
                  Mobile Number *
                </label>
                <input
                  required
                  value={rsvpForm.phone}
                  onChange={(e) =>
                    setRsvpForm({ ...rsvpForm, phone: e.target.value })
                  }
                  placeholder="10-digit Indian mobile"
                  className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#641E32]/25"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-[#292020] block mb-1">
                  Attendance Confirmation
                </label>
                <select
                  value={rsvpForm.attending}
                  onChange={(e) =>
                    setRsvpForm({ ...rsvpForm, attending: e.target.value })
                  }
                  className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm bg-white"
                >
                  <option value="Attending">Joyfully Attending</option>
                  <option value="Maybe">May Attend</option>
                  <option value="Not Attending">Regretfully Unable</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-[#292020] block mb-1">
                  Number of Attendees
                </label>
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={rsvpForm.attendeeCount}
                  onChange={(e) =>
                    setRsvpForm({
                      ...rsvpForm,
                      attendeeCount: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm"
                />
              </div>
            </div>

            {events.length > 0 && (
              <div>
                <label className="text-xs font-semibold text-[#292020] block mb-1.5">
                  Events Attending
                </label>
                <div className="flex flex-wrap gap-2">
                  {events.map((ev) => {
                    const checked = rsvpForm.selectedEvents.includes(ev.name);
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => toggleRsvpEvent(ev.name)}
                        className={`px-3 py-1.5 rounded-full text-xs border cursor-pointer transition-colors ${
                          checked
                            ? "bg-[#641E32] text-white border-[#641E32]"
                            : "bg-[#FFF9F0] text-[#292020] border-[#D6B879]/40"
                        }`}
                      >
                        {ev.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-[#292020] block mb-1">
                Blessings or Message (Optional)
              </label>
              <textarea
                rows={3}
                value={rsvpForm.message}
                onChange={(e) =>
                  setRsvpForm({ ...rsvpForm, message: e.target.value })
                }
                placeholder="Write a warm wish for Mohit & Divya..."
                className="w-full rounded-xl border border-zinc-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#641E32]/25"
              />
            </div>

            {rsvpStatus.type === "error" && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {rsvpStatus.message}
              </div>
            )}
            {rsvpStatus.type === "success" && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {rsvpStatus.message}
              </div>
            )}

            <button
              type="submit"
              disabled={rsvpStatus.type === "submitting"}
              className="w-full h-11 rounded-xl bg-[#641E32] hover:bg-[#451526] text-[#FFF9F0] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              {rsvpStatus.type === "submitting"
                ? "Submitting RSVP..."
                : "Submit RSVP"}
            </button>
          </form>
        </section>
      )}

      {/* 2.8 FOOTER */}
      <footer className="bg-[#292020] text-[#FFF9F0] py-12 px-4 text-center space-y-4">
        <div className="font-luxury text-2xl sm:text-3xl font-semibold flex items-center justify-center gap-2">
          <span>{groom}</span>
          <Heart className="w-5 h-5 text-[#E8A6A1] fill-[#E8A6A1]" />
          <span>{bride}</span>
        </div>
        <p className="text-xs uppercase tracking-[0.25em] text-[#D6B879]">
          {profile?.footerNote || "Made with Love"}
        </p>
        <p className="text-xs text-[#F5EDE2]/60">
          Wedding Date: {new Date(targetDateStr).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </p>
        <div className="flex flex-wrap justify-center gap-5 text-xs text-[#F5EDE2]/75 pt-2">
          <a href="#story" className="hover:text-[#D6B879]">
            Our Story
          </a>
          <a href="#gallery" className="hover:text-[#D6B879]">
            Gallery
          </a>
          <a href="#events" className="hover:text-[#D6B879]">
            Events
          </a>
          <a href="#invitation" className="hover:text-[#D6B879]">
            Invitation
          </a>
          <a href="#rsvp" className="hover:text-[#D6B879]">
            RSVP
          </a>
          <Link href="/login" className="hover:text-[#D6B879]">
            Admin Portal
          </Link>
        </div>
      </footer>

      {/* Lightbox for Gallery */}
      <AnimatePresence>
        {lightboxIndex !== null && filteredGallery[lightboxIndex] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() =>
                setLightboxIndex((i) =>
                  i === null
                    ? null
                    : (i - 1 + filteredGallery.length) % filteredGallery.length
                )
              }
              className="absolute left-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <img
              src={filteredGallery[lightboxIndex].imageUrl}
              alt={filteredGallery[lightboxIndex].title}
              className="max-h-[85vh] max-w-[90vw] object-contain rounded-lg"
            />
            <button
              type="button"
              onClick={() =>
                setLightboxIndex((i) =>
                  i === null ? null : (i + 1) % filteredGallery.length
                )
              }
              className="absolute right-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal for All Invitation Pages */}
      <AnimatePresence>
        {showAllPagesModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/85 overflow-y-auto p-4 sm:p-8"
          >
            <div className="max-w-4xl mx-auto space-y-6">
              <div className="flex items-center justify-between text-white sticky top-0 bg-black/60 backdrop-blur-md p-3 rounded-xl">
                <h3 className="font-luxury text-lg">
                  Mohit &amp; Divya — Complete Wedding Invitation
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadInvitationPdf}
                    className="px-3.5 py-1.5 rounded-full bg-[#D6B879] text-[#292020] text-xs font-semibold cursor-pointer"
                  >
                    Download PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAllPagesModal(false)}
                    className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {invitationPages.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl overflow-hidden bg-white shadow-xl"
                  >
                    <img
                      src={p.imageUrl}
                      alt={p.title}
                      className="w-full h-auto"
                    />
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
