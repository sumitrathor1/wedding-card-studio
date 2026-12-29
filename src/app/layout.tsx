import type { Metadata, Viewport } from "next";
import { BasePathFetchProvider } from "@/components/BasePathFetchProvider";
import { BASE_PATH } from "@/lib/utils";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mohit Rathor ❤️ Divya Rathor — Wedding Celebration & Management Platform",
  description:
    "Two Souls, One Beautiful Journey. Official wedding celebration website, RSVP, multi-page invitation studio, and wedding management platform for Mohit Rathor & Divya Rathor.",
  manifest: `${BASE_PATH}/manifest.json`,
  icons: {
    icon: [
      { url: `${BASE_PATH}/icons/icon-192.png`, sizes: "192x192", type: "image/png" },
      { url: `${BASE_PATH}/icons/icon-512.png`, sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: `${BASE_PATH}/icons/apple-touch-icon.png`, sizes: "180x180", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Mohit ❤️ Divya",
  },
};

export const viewport: Viewport = {
  themeColor: "#641E32",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased scroll-smooth">
      <body className="min-h-full flex flex-col bg-[#FFF9F0] text-[#292020]">
        <BasePathFetchProvider />
        {children}
      </body>
    </html>
  );
}
