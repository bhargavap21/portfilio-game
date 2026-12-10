"use client";
import { Suspense, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { mulberry32 } from "@/lib/rng";
import Character, { lookFor, type CharacterHandle, type Look } from "./Character";
import Human, { HUMANS, type HumanHandle } from "./Human";
import { BLOCK, CHUNK, live } from "./shared";

const SPAN = 8 * CHUNK; // they walk the same central 8 x 8 blocks as the traffic
const INSET = BLOCK / 2 - 0.8; // on the paving, inside the lamps and street trees

type Walker = { axis: "x" | "z"; line: number; dir: 1 | -1; speed: number; phase: number; look: Look; human?: string };

function Person({ w }: { w: Walker }) {
  const group = useRef<THREE.Group>(null);
  const rig = useRef<CharacterHandle>(null);
  const human = useRef<HumanHandle>(null);
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const t = live.t;
    const s = ((((t * w.speed + w.phase) % SPAN) + SPAN) % SPAN) - SPAN / 2;
    const along = s * w.dir;
    if (w.axis === "z") g.position.set(w.line, 0.11, along);
    else g.position.set(along, 0.11, w.line);
    // Skip animating people far from the player; they are specks there anyway.
    const near = Math.abs(g.position.x - live.pos.x) + Math.abs(g.position.z - live.pos.z) < 90;
    g.visible = near;
    if (near) {
      rig.current?.pose(t * w.speed * 1.9 + w.phase, 0.7, t);
      human.current?.update(Math.min(dt, 0.05), w.speed);
    }
  });
  const rot = w.axis === "z" ? (w.dir > 0 ? 0 : Math.PI) : w.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  return (
    <group ref={group} rotation-y={rot}>
      {w.human ? (
        <Suspense fallback={null}>
          <Human ref={human} id={w.human} />
        </Suspense>
      ) : (
        <Character ref={rig} look={w.look} />
      )}
    </group>
  );
}

/** People strolling the sidewalks. Decoration only: they walk through you, like ghosts with good posture. */
export default function Pedestrians({ count = 28 }: { count?: number }) {
  const walkers = useMemo(() => {
    const r = mulberry32(2024);
    return Array.from({ length: count }, (): Walker => {
      const block = Math.floor(r() * 8) - 4; // which block's edge
      const side = r() < 0.5 ? -1 : 1;
      return {
        axis: r() < 0.5 ? "x" : "z",
        line: block * CHUNK + side * INSET,
        dir: r() < 0.5 ? 1 : -1,
        speed: 1.1 + r() * 0.6,
        phase: r() * SPAN,
        look: lookFor(r),
        // The player wears the first body; the crowd shares the rest (or all, if there is only one).
        human: HUMANS.length ? HUMANS[HUMANS.length > 1 ? 1 + Math.floor(r() * (HUMANS.length - 1)) : 0] : undefined,
      };
    });
  }, [count]);
  return (
    <>
      {walkers.map((w, i) => (
        <Person key={i} w={w} />
      ))}
    </>
  );
}
