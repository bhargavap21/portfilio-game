import GameClient from "@/components/GameClient";
import Resume from "@/components/Resume";

export default function Home() {
  return (
    <>
      <GameClient />
      {/* The resume is in the HTML too, for search engines and screen readers. */}
      <div className="sr-only">
        <Resume />
      </div>
    </>
  );
}
