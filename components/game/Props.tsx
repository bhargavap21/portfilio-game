"use client";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";

/** Where one prop stands: position, yaw and uniform scale. */
export type Placement = { x: number; z: number; rot: number; s?: number };
export type PropName = "StreetLamp" | "Bench" | "Hydrant" | "TrashCan" | "Tree" | "TrafficLight";

type Part = { geometry: THREE.BufferGeometry; material: THREE.Material; local: THREE.Matrix4; shadow: boolean };

/** Flatten a prop's node into its meshes, each with its transform relative to the prop's root. */
function partsOf(root: THREE.Object3D): Part[] {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const out: Part[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const glow = /Glow|light_/.test(o.name) || (m.material as THREE.MeshStandardMaterial).emissiveIntensity > 0;
    const material = (m.material as THREE.Material).clone();
    if (glow) (material as THREE.MeshStandardMaterial).toneMapped = false;
    out.push({ geometry: m.geometry, material, local: inv.clone().multiply(m.matrixWorld), shadow: !glow });
  });
  return out;
}

function PartInstances({ part, placements }: { part: Part; placements: Placement[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    placements.forEach((p, i) => {
      const s = p.s ?? 1;
      m.compose(new THREE.Vector3(p.x, 0.11, p.z), q.setFromAxisAngle(up, p.rot), new THREE.Vector3(s, s, s));
      mesh.setMatrixAt(i, m.multiply(part.local));
    });
    mesh.count = placements.length;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [placements, part]);
  return (
    <instancedMesh
      ref={ref}
      args={[part.geometry, part.material, Math.max(1, placements.length)]}
      castShadow={part.shadow}
      receiveShadow
      frustumCulled={false}
    />
  );
}

/** Every placement of every prop in a handful of instanced draw calls. Models from blender/props.py. */
export default function Props({ placements }: { placements: Record<PropName, Placement[]> }) {
  const { scene } = useGLTF("/models/props.glb");
  const parts = useMemo(() => {
    const out = {} as Record<PropName, Part[]>;
    (Object.keys(placements) as PropName[]).forEach((name) => {
      const node = scene.getObjectByName(name);
      out[name] = node ? partsOf(node) : [];
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);
  return (
    <>
      {(Object.keys(placements) as PropName[]).flatMap((name) =>
        parts[name].map((part, i) => <PartInstances key={`${name}${i}-${placements[name].length}`} part={part} placements={placements[name]} />),
      )}
    </>
  );
}
useGLTF.preload("/models/props.glb");
