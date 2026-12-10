"use client";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import { mulberry32 } from "@/lib/rng";
import { CHUNK } from "./shared";

const SPAN = 8 * CHUNK; // cars loop over the central 8x8 blocks
const COLORS = ["#d64545", "#2f6fd6", "#f2c94c", "#eeeeee", "#222222", "#27ae60", "#f2994a", "#7b61ff"];

type Car = { axis: "x" | "z"; road: number; dir: 1 | -1; speed: number; phase: number; color: string };

/** The car from blender/props.py, with its own paint colour. */
function CarBody({ color }: { color: string }) {
  const { scene } = useGLTF("/models/props.glb");
  const car = useMemo(() => {
    const src = scene.getObjectByName("Car")!;
    const c = src.clone(true);
    c.position.set(0, 0, 0);
    const paint = new THREE.MeshStandardMaterial({ color, metalness: 0.5, roughness: 0.25 });
    c.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      if (o.name.startsWith("CarPaint")) m.material = paint;
      if (o.name.startsWith("Headlight") || o.name.startsWith("Taillight")) {
        const mat = (m.material as THREE.MeshStandardMaterial).clone();
        mat.toneMapped = false;
        m.material = mat;
        m.castShadow = false;
      }
    });
    return c;
  }, [scene, color]);
  return <primitive object={car} />;
}

function MovingCar({ car }: { car: Car }) {
  const body = useRef<RapierRigidBody>(null);
  useFrame(({ clock }) => {
    const b = body.current;
    if (!b) return;
    const s = (((clock.elapsedTime * car.speed + car.phase) % SPAN) + SPAN) % SPAN - SPAN / 2;
    const along = s * car.dir;
    const lane = car.road - 2.5 * car.dir; // drive on the right
    if (car.axis === "z") {
      b.setNextKinematicTranslation({ x: lane, y: 0, z: along });
      b.setNextKinematicRotation({ x: 0, y: car.dir > 0 ? 0 : 1, z: 0, w: car.dir > 0 ? 1 : 0 });
    } else {
      // Heading along +x is a quarter turn about y.
      const h = car.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      b.setNextKinematicTranslation({ x: along, y: 0, z: car.road + 2.5 * car.dir });
      b.setNextKinematicRotation({ x: 0, y: Math.sin(h / 2), z: 0, w: Math.cos(h / 2) });
    }
  });
  return (
    <RigidBody ref={body} type="kinematicPosition" colliders={false}>
      <CuboidCollider args={[0.95, 0.75, 2.1]} position={[0, 0.75, 0]} />
      <CarBody color={car.color} />
    </RigidBody>
  );
}

export default function Traffic({ count = 18 }: { count?: number }) {
  const cars = useMemo(() => {
    const r = mulberry32(99);
    return Array.from({ length: count }, (): Car => ({
      axis: r() < 0.5 ? "x" : "z",
      road: (Math.floor(r() * 8) - 4 + 0.5) * CHUNK,
      dir: r() < 0.5 ? 1 : -1,
      speed: 9 + r() * 7,
      phase: r() * SPAN,
      color: COLORS[Math.floor(r() * COLORS.length)],
    }));
  }, [count]);
  return (
    <>
      {cars.map((c, i) => (
        <MovingCar key={i} car={c} />
      ))}
    </>
  );
}
