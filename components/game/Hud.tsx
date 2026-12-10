"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { profile, resolveRef, world } from "@/lib/content";
import { useGame } from "@/lib/store";
import Resume from "@/components/Resume";
import { CHUNK } from "./shared";

function Intro() {
  const start = useGame((s) => s.start);
  const [touch, setTouch] = useState(false);
  useEffect(() => setTouch(window.matchMedia("(pointer: coarse)").matches), []);
  return (
    <div className="intro">
      <div>
        <h1>{profile.identity.name}</h1>
        <p>{profile.identity.tagline}</p>
        <p>Every building in this city is something I built or am building. Walk up to one and read it.</p>
        {touch && <p className="touch-note">This city needs a keyboard for now. The plain resume works on any phone.</p>}
        <button className="play" onClick={start}>
          Enter the city
        </button>
        <p className="controls">
          <span className="key">W</span>
          <span className="key">A</span>
          <span className="key">S</span>
          <span className="key">D</span> move · <span className="key">Shift</span> run · <span className="key">Space</span> jump · mouse
          to look · <span className="key">E</span> read
          <br />
          <Link href="/resume">Or skip the game and read the plain resume →</Link>
        </p>
      </div>
    </div>
  );
}

function Panel({ refId }: { refId: string }) {
  const close = () => useGame.getState().open(null);
  const entry = refId === "resume" ? null : resolveRef(refId);
  return (
    <div className="panel-backdrop" onClick={close}>
      <div className="panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="panel-head">
          <span className="panel-kicker">{refId === "resume" ? "Your desk" : refId.split(":")[0]}</span>
          <button className="chip" onClick={close}>
            Close <span className="key">E</span>
          </button>
        </div>
        {entry ? (
          <>
            <h2>{entry.heading}</h2>
            <p className="meta">{[entry.subheading, entry.dates, entry.meta].filter(Boolean).join(" · ")}</p>
            <ul>
              {entry.bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </>
        ) : (
          <Resume />
        )}
      </div>
    </div>
  );
}

const MAP_R = 95; // px radius
const SCALE = 0.42; // px per metre

function Minimap() {
  const p = useGame((s) => s.player);
  const visited = useGame((s) => s.visited);
  const toMap = (x: number, z: number) => {
    let dx = (x - p.x) * SCALE;
    let dz = (z - p.z) * SCALE;
    const d = Math.hypot(dx, dz);
    const edge = MAP_R - 9;
    const clamped = d > edge;
    if (clamped) {
      dx = (dx / d) * edge;
      dz = (dz / d) * edge;
    }
    return { x: MAP_R + dx, y: MAP_R + dz, clamped };
  };
  // Road lines within view.
  const roads: number[] = [];
  const span = MAP_R / SCALE;
  for (let k = Math.floor((p.x - span) / CHUNK); k <= Math.ceil((p.x + span) / CHUNK); k++) roads.push((k + 0.5) * CHUNK);
  const roadsZ: number[] = [];
  for (let k = Math.floor((p.z - span) / CHUNK); k <= Math.ceil((p.z + span) / CHUNK); k++) roadsZ.push((k + 0.5) * CHUNK);
  const home = toMap(0, 0);
  return (
    <svg className="minimap" viewBox={`0 0 ${MAP_R * 2} ${MAP_R * 2}`} aria-label="Map">
      {roads.map((x) => {
        const sx = MAP_R + (x - p.x) * SCALE;
        return <line key={`x${x}`} x1={sx} x2={sx} y1={0} y2={MAP_R * 2} stroke="#3a3d44" strokeWidth={10 * SCALE} />;
      })}
      {roadsZ.map((z) => {
        const sy = MAP_R + (z - p.z) * SCALE;
        return <line key={`z${z}`} y1={sy} y2={sy} x1={0} x2={MAP_R * 2} stroke="#3a3d44" strokeWidth={10 * SCALE} />;
      })}
      {world.pois.map((poi) => {
        const m = toMap(poi.position[0], poi.position[2]);
        const done = visited.includes(poi.id);
        return (
          <g key={poi.id}>
            <circle cx={m.x} cy={m.y} r={m.clamped ? 4 : 6} fill={poi.color} stroke="#000" strokeWidth={1.5} opacity={done ? 0.55 : 1} />
            {done && !m.clamped && <path d={`M${m.x - 3} ${m.y} l2 2.5 l4 -5`} stroke="#fff" strokeWidth={1.6} fill="none" />}
          </g>
        );
      })}
      <rect x={home.x - 5} y={home.y - 5} width={10} height={10} fill="#ffb347" stroke="#000" strokeWidth={1.5} />
      {/* Player arrow, pointing where the character faces (map north is -z). */}
      <g transform={`translate(${MAP_R} ${MAP_R}) rotate(${180 - (p.heading * 180) / Math.PI})`}>
        <path d="M0 -8 L6 6 L0 3 L-6 6 Z" fill="#fff" stroke="#000" strokeWidth={1.5} />
      </g>
    </svg>
  );
}

export default function Hud() {
  const started = useGame((s) => s.started);
  const nearby = useGame((s) => s.nearby);
  const openRef = useGame((s) => s.openRef);
  const visited = useGame((s) => s.visited);
  const total = world.pois.length;

  if (!started) return <Intro />;
  return (
    <div className="hud">
      <div className="hud-brand">
        {profile.identity.name}
        <small>{profile.identity.location}</small>
      </div>
      <div className="hud-visited">
        Sites visited: {visited.filter((v) => v !== "home").length} / {total}
      </div>
      <div className="hud-links">
        {profile.identity.links.map((l) => (
          <a key={l.url} className="chip" href={l.url} target="_blank" rel="noreferrer">
            {l.label}
          </a>
        ))}
        <Link className="chip" href="/resume">
          Plain resume
        </Link>
      </div>
      {nearby && !openRef && (
        <div className="hud-prompt">
          Press <span className="key">E</span> to read {nearby.title}
        </div>
      )}
      <div className="hud-help">
        WASD move · Shift run · Space jump · Mouse look · E read
        <br />
        Follow the light beams to each site
      </div>
      <Minimap />
      {openRef && <Panel refId={openRef} />}
    </div>
  );
}
