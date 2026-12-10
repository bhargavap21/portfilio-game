"use client";
import { memo, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { hash2, mulberry32 } from "@/lib/rng";
import { world } from "@/lib/content";
import { useGame } from "@/lib/store";
import { BLOCK, CHUNK, ROAD, chunkOf, live, reservedChunks } from "./shared";
import { dashTexture, surfaceTexture, windowGlowTexture, windowTexture } from "./textures";

/* ---------- Deterministic chunk layout ---------- */

type Building = { x: number; z: number; w: number; d: number; h: number; tone: number };
type Tree = { x: number; z: number; s: number };
type ChunkData = { buildings: Building[]; trees: Tree[]; park: boolean };

const cache = new Map<string, ChunkData>();

function chunkData(cx: number, cz: number): ChunkData {
  const key = `${cx},${cz}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const r = mulberry32(hash2(cx, cz, world.seed));
  const reserved = reservedChunks.has(key);
  const park = reserved || r() < 0.12;
  const buildings: Building[] = [];
  const trees: Tree[] = [];
  const ox = cx * CHUNK;
  const oz = cz * CHUNK;
  // Downtown rises toward the north-east, the suburbs stay low.
  const dist = Math.hypot(cx - 2, cz + 2);
  const heightScale = Math.max(0.35, 1.6 - dist * 0.18);

  if (!park) {
    const lot = BLOCK / 2;
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        if (r() < 0.12) {
          trees.push({ x: ox + (i - 0.5) * lot, z: oz + (j - 0.5) * lot, s: 0.8 + r() * 0.6 });
          continue;
        }
        const w = 9 + r() * (lot - 12);
        const d = 9 + r() * (lot - 12);
        const h = (6 + r() * r() * 60) * heightScale + 4;
        buildings.push({ x: ox + (i - 0.5) * lot, z: oz + (j - 0.5) * lot, w, d, h, tone: Math.floor(r() * TONES.length) });
      }
    }
  } else if (!reserved) {
    const n = 6 + Math.floor(r() * 8);
    for (let k = 0; k < n; k++) {
      trees.push({ x: ox + (r() - 0.5) * (BLOCK - 6), z: oz + (r() - 0.5) * (BLOCK - 6), s: 0.7 + r() * 0.8 });
    }
  }
  const data = { buildings, trees, park };
  cache.set(key, data);
  return data;
}

/* ---------- Shared geometry and materials ---------- */

const TONES = ["#c9c3b6", "#a9b4c2", "#d7b899", "#8f9aa8", "#b7a6a0", "#e0d8c8", "#7d8794"];

function useMaterials() {
  return useMemo(() => {
    const map = windowTexture();
    const emissiveMap = windowGlowTexture();
    const facades = TONES.map(
      (c) =>
        new THREE.MeshStandardMaterial({ color: c, map, emissiveMap, emissive: "#ffb066", emissiveIntensity: 0.18, roughness: 0.85 }),
    );
    const roof = new THREE.MeshStandardMaterial({ color: "#3b3f47", roughness: 1 });
    // One texture tile per chunk; ground uses world-scale UVs via the repeat.
    const tile = (kind: "asphalt" | "paving" | "grass", rep: number) => {
      const t = surfaceTexture(kind).clone();
      t.repeat.set(rep, rep);
      t.needsUpdate = true;
      return t;
    };
    const asphalt = new THREE.MeshStandardMaterial({ map: tile("asphalt", 6), roughness: 0.95 });
    const sidewalk = new THREE.MeshStandardMaterial({ map: tile("paving", 12), roughness: 1 });
    const grass = new THREE.MeshStandardMaterial({ map: tile("grass", 8), roughness: 1 });
    const dash = new THREE.MeshStandardMaterial({ map: dashTexture(), transparent: true, roughness: 1, depthWrite: false });
    const trunk = new THREE.MeshStandardMaterial({ color: "#5a3d2b" });
    const leaves = new THREE.MeshStandardMaterial({ color: "#3e6b35", flatShading: true });
    return { facades, roof, asphalt, sidewalk, grass, dash, trunk, leaves };
  }, []);
}
type Mats = ReturnType<typeof useMaterials>;

/** A box whose facade UVs repeat one window per ~3 m, so tall towers keep the same window size. */
const geoCache = new Map<string, THREE.BoxGeometry>();
function buildingGeometry(w: number, h: number, d: number) {
  const key = `${w.toFixed(1)}|${h.toFixed(1)}|${d.toFixed(1)}`;
  const hit = geoCache.get(key);
  if (hit) return hit;
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  // Box faces: +x, -x, +y, -y, +z, -z; four vertices each.
  const span = [d, d, 0, 0, w, w];
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      if (span[f] === 0) {
        uv.setXY(i, 0, 0);
      } else {
        uv.setXY(i, (uv.getX(i) * span[f]) / 14, (uv.getY(i) * h) / 28);
      }
    }
  }
  uv.needsUpdate = true;
  geoCache.set(key, g);
  return g;
}

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const plane = new THREE.PlaneGeometry(1, 1);
const trunkGeo = new THREE.CylinderGeometry(0.25, 0.35, 3, 6);
const crownGeo = new THREE.IcosahedronGeometry(2, 0);

/* ---------- One chunk ---------- */

const Chunk = memo(function Chunk({ cx, cz, near, mats }: { cx: number; cz: number; near: boolean; mats: Mats }) {
  const data = chunkData(cx, cz);
  const ox = cx * CHUNK;
  const oz = cz * CHUNK;

  const ground = (
    <>
      {/* Road surface under the whole chunk; the block sits on top, leaving roads at the edges. */}
      <mesh geometry={plane} material={mats.asphalt} rotation-x={-Math.PI / 2} position={[ox, 0, oz]} scale={[CHUNK, CHUNK, 1]} receiveShadow />
      <mesh geometry={unitBox} material={mats.sidewalk} position={[ox, 0.04, oz]} scale={[BLOCK + 3, 0.08, BLOCK + 3]} receiveShadow />
      <mesh
        geometry={unitBox}
        material={data.park ? mats.grass : mats.sidewalk}
        position={[ox, 0.09, oz]}
        scale={[BLOCK - (data.park ? 1 : 0), 0.04, BLOCK - (data.park ? 1 : 0)]}
        receiveShadow
      />
      {/* Lane dashes on this chunk's +x and +z roads. */}
      <mesh geometry={plane} material={mats.dash} rotation-x={-Math.PI / 2} position={[ox + CHUNK / 2, 0.02, oz]} scale={[0.25, CHUNK, 1]} />
      <mesh
        geometry={plane}
        material={mats.dash}
        rotation={[-Math.PI / 2, 0, Math.PI / 2]}
        position={[ox, 0.02, oz + CHUNK / 2]}
        scale={[0.25, CHUNK, 1]}
      />
    </>
  );

  const buildings = data.buildings.map((b, i) => {
    const m = mats.facades[b.tone];
    const material = [m, m, mats.roof, mats.roof, m, m];
    return (
      <mesh key={i} geometry={buildingGeometry(b.w, b.h, b.d)} material={material} position={[b.x, b.h / 2, b.z]} castShadow={near} receiveShadow />
    );
  });

  const trees =
    near || Math.abs(cx) + Math.abs(cz) < 6
      ? data.trees.map((t, i) => (
          <group key={i} position={[t.x, 0, t.z]} scale={t.s}>
            <mesh geometry={trunkGeo} material={mats.trunk} position-y={1.5} castShadow={near} />
            <mesh geometry={crownGeo} material={mats.leaves} position-y={4} castShadow={near} />
          </group>
        ))
      : null;

  return (
    <group>
      {ground}
      {buildings}
      {trees}
      {/* Only chunks around the player carry physics: the rest of the city is scenery until you get close. */}
      {near && (
        <RigidBody type="fixed" colliders={false}>
          {data.buildings.map((b, i) => (
            <CuboidCollider key={i} args={[b.w / 2, b.h / 2, b.d / 2]} position={[b.x, b.h / 2, b.z]} />
          ))}
          {data.trees.map((t, i) => (
            <CuboidCollider key={`t${i}`} args={[0.35 * t.s, 1.5 * t.s, 0.35 * t.s]} position={[t.x, 1.5 * t.s, t.z]} />
          ))}
        </RigidBody>
      )}
    </group>
  );
});

/* ---------- Streaming ---------- */

export default function City() {
  const mats = useMaterials();
  const chunk = useGame((s) => s.chunk);
  const setChunk = useGame((s) => s.setChunk);

  useFrame(() => {
    const [cx, cz] = chunkOf(live.pos.x, live.pos.z);
    const cur = useGame.getState().chunk;
    if (cx !== cur[0] || cz !== cur[1]) setChunk([cx, cz]);
  });

  const R = world.viewRadius;
  const list: { cx: number; cz: number; near: boolean }[] = [];
  for (let dx = -R; dx <= R; dx++) {
    for (let dz = -R; dz <= R; dz++) {
      if (dx * dx + dz * dz > R * R + 1) continue;
      list.push({ cx: chunk[0] + dx, cz: chunk[1] + dz, near: Math.max(Math.abs(dx), Math.abs(dz)) <= 1 });
    }
  }

  return (
    <>
      {list.map((c) => (
        <Chunk key={`${c.cx},${c.cz}`} cx={c.cx} cz={c.cz} near={c.near} mats={mats} />
      ))}
      {/* Distant ground, so the edge of the streamed city fades into fog instead of sky. */}
      <mesh rotation-x={-Math.PI / 2} position={[chunk[0] * CHUNK, -0.03, chunk[1] * CHUNK]}>
        <planeGeometry args={[1200, 1200]} />
        <meshStandardMaterial color="#5a5048" />
      </mesh>
      {/* One endless floor for physics. */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[5000, 0.5, 5000]} position={[0, -0.5, 0]} />
      </RigidBody>
    </>
  );
}

export { ROAD };
