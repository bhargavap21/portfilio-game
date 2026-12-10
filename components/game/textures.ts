import * as THREE from "three";
import { mulberry32 } from "@/lib/rng";

let windows: THREE.CanvasTexture | null = null;
let dashes: THREE.CanvasTexture | null = null;

/** Facade with lit and dark windows, drawn once and shared by every building. */
export function windowTexture() {
  if (windows) return windows;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, c.width, c.height);
  const r = mulberry32(7);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 8; x++) {
      const lit = r() < 0.35;
      g.fillStyle = lit ? "#ffd89a" : "#2a3140";
      g.fillRect(x * 16 + 3, y * 16 + 3, 10, 10);
    }
  }
  windows = new THREE.CanvasTexture(c);
  windows.wrapS = windows.wrapT = THREE.RepeatWrapping;
  windows.colorSpace = THREE.SRGBColorSpace;
  windows.anisotropy = 4;
  return windows;
}

/** Same layout as the facade, black except lit windows, for an emissive map. */
let glow: THREE.CanvasTexture | null = null;
export function windowGlowTexture() {
  if (glow) return glow;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, c.width, c.height);
  const r = mulberry32(7);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 8; x++) {
      if (r() < 0.35) {
        g.fillStyle = "#ffcc77";
        g.fillRect(x * 16 + 3, y * 16 + 3, 10, 10);
      }
    }
  }
  glow = new THREE.CanvasTexture(c);
  glow.wrapS = glow.wrapT = THREE.RepeatWrapping;
  glow.colorSpace = THREE.SRGBColorSpace;
  return glow;
}

export function dashTexture() {
  if (dashes) return dashes;
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#e8c547";
  g.fillRect(0, 0, 4, 34);
  dashes = new THREE.CanvasTexture(c);
  dashes.wrapS = dashes.wrapT = THREE.RepeatWrapping;
  dashes.colorSpace = THREE.SRGBColorSpace;
  dashes.repeat.set(1, 12);
  return dashes;
}

const surfaces = new Map<string, THREE.CanvasTexture>();

/** Speckled asphalt and paving slabs, drawn once; repeat is set per use. */
export function surfaceTexture(kind: "asphalt" | "paving" | "grass") {
  const hit = surfaces.get(kind);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const r = mulberry32(kind.length * 31);
  const base = { asphalt: [58, 60, 65], paving: [160, 156, 148], grass: [86, 128, 62] }[kind];
  g.fillStyle = `rgb(${base.join(",")})`;
  g.fillRect(0, 0, 256, 256);
  const dots = kind === "grass" ? 9000 : 6000;
  for (let i = 0; i < dots; i++) {
    const v = (r() - 0.5) * (kind === "asphalt" ? 40 : 28);
    g.fillStyle = `rgb(${base.map((b) => Math.max(0, Math.min(255, b + v))).join(",")})`;
    const s = kind === "grass" ? 2 : 1 + Math.floor(r() * 2);
    g.fillRect(r() * 256, r() * 256, s, kind === "grass" ? 3 : s);
  }
  if (kind === "paving") {
    g.strokeStyle = "rgba(60,58,54,0.55)";
    g.lineWidth = 2;
    for (let i = 0; i <= 256; i += 64) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  surfaces.set(kind, t);
  return t;
}
