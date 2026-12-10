import Link from "next/link";
import type { Metadata } from "next";
import Resume from "@/components/Resume";
import { profile } from "@/lib/content";

export const metadata: Metadata = {
  title: `${profile.identity.name} · Resume`,
  description: profile.identity.tagline,
};

export default function ResumePage() {
  return (
    <main className="resume-page">
      <nav className="resume-nav">
        <Link href="/">← Play the city</Link>
      </nav>
      <Resume />
    </main>
  );
}
