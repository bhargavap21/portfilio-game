import type { Metadata, Viewport } from "next";
import "./globals.css";
import { profile } from "@/lib/content";

export const metadata: Metadata = {
  title: profile.identity.name,
  description: `${profile.identity.tagline} Explore a small open city, or read the plain resume.`,
};

export const viewport: Viewport = { themeColor: "#0d0f14" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
