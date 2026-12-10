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
  return dashes;
}
