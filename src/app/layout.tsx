import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Wedding Card Studio — Hindi & English Invitation Personalizer",
  description:
    "Upload wedding invitation cards, personalize guest names in Hindi and English with realistic handwritten fonts, and export high-resolution PNG, JPG, PDF, and bulk ZIPs.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#faf9f7] text-zinc-900">
        {children}
      </body>
    </html>
  );
}
