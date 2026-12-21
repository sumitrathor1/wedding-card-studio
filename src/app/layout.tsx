import type { Metadata } from "next";
import { BasePathFetchProvider } from "@/components/BasePathFetchProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mohit Rathor ❤️ Divya Rathor — Wedding Celebration & Management Platform",
  description:
    "Two Souls, One Beautiful Journey. Official wedding celebration website, RSVP, multi-page invitation studio, and wedding management platform for Mohit Rathor & Divya Rathor.",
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
