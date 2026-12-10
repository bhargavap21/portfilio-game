"use client";
import dynamic from "next/dynamic";

const Game = dynamic(() => import("./game/Game"), {
  ssr: false,
  loading: () => <div className="loading">Loading the city…</div>,
});

export default function GameClient() {
  return <Game />;
}
