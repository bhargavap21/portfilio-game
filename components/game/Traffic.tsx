"use client";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import { mulberry32 } from "@/lib/rng";
import { CHUNK } from "./shared";

const SPAN = 8 * CHUNK; // cars loop over the central 8x8 blocks
const COLORS = ["#d64545", "#2f6fd6", "#f2c94c", "#eeeeee", "#222222", "#27ae60", "#f2994a", "#7b61ff"];

type Car = { axis: "x" | "z"; road: number; dir: 1 | -1; speed: number; phase: number; color: string };

function CarBody({ color }: { color: string }) {
  return (
    <group>
      <mesh position-y={0.55} castShadow>
        <boxGeometry args={[1.9, 0.7, 4.2]} />
        <meshStandardMaterial color={color} metalness={0.4} roughness={0.35} />
      </mesh>
      <mesh position={[0, 1.15, -0.2]} castShadow>
        <boxGeometry args={[1.7, 0.6, 2.2]} />
        <meshStandardMaterial color="#1b2330" metalness={0.6} roughness={0.1} />
      </mesh>
      {[-1, 1].flatMap((sx) =>
        [-1.35, 1.35].map((z) => (
          <mesh key={`${sx}${z}`} position={[sx * 0.95, 0.35, z]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.35, 0.35, 0.3, 12]} />
            <meshStandardMaterial color="#111" />
          </mesh>
        )),
      )}
      <mesh position={[0, 0.6, 2.11]}>
        <boxGeometry args={[1.5, 0.15, 0.02]} />
        <meshBasicMaterial color="#fff6d0" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.6, -2.11]}>
        <boxGeometry args={[1.5, 0.15, 0.02]} />
        <meshBasicMaterial color="#ff3030" toneMapped={false} />
      </mesh>
    </group>
  );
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
