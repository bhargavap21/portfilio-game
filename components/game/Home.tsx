"use client";
import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { DESK, live } from "./shared";
import Marker from "./Marker";

const W = 12; // x
const D = 10; // z
const H = 3.6;
const T = 0.3;
const DOOR = 2.2;

function Wall({ pos, size, color = "#efe6d6" }: { pos: [number, number, number]; size: [number, number, number]; color?: string }) {
  return (
    <>
      <mesh position={pos} castShadow receiveShadow>
        <boxGeometry args={size} />
        <meshStandardMaterial color={color} roughness={0.9} />
      </mesh>
      <CuboidCollider args={[size[0] / 2, size[1] / 2, size[2] / 2]} position={pos} />
    </>
  );
}

/** The player's house: walk in, sit at the desk, read the resume. */
export default function Home() {
  const roof = useRef<THREE.Group>(null);

  // Cut the roof away while the player is inside, so the camera can see in.
  useFrame(() => {
    if (!roof.current) return;
    const inside = Math.abs(live.pos.x) < W / 2 + 0.5 && Math.abs(live.pos.z) < D / 2 + 0.5;
    roof.current.visible = !inside;
  });

  const side = (W - DOOR) / 2;
  return (
    <group>
      {/* Lawn and path */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.115, 2]} receiveShadow>
        <planeGeometry args={[30, 26]} />
        <meshStandardMaterial color="#5c8a3f" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.12, 12]} receiveShadow>
        <planeGeometry args={[DOOR, 14]} />
        <meshStandardMaterial color="#b9b1a2" />
      </mesh>

      <RigidBody type="fixed" colliders={false}>
        {/* Floor */}
        <mesh position={[0, 0.15, 0]} receiveShadow>
          <boxGeometry args={[W, 0.1, D]} />
          <meshStandardMaterial color="#8a6a4b" />
        </mesh>
        <Wall pos={[0, H / 2, -D / 2]} size={[W, H, T]} />
        <Wall pos={[-W / 2, H / 2, 0]} size={[T, H, D]} />
        <Wall pos={[W / 2, H / 2, 0]} size={[T, H, D]} />
        <Wall pos={[-(DOOR / 2 + side / 2), H / 2, D / 2]} size={[side, H, T]} />
        <Wall pos={[DOOR / 2 + side / 2, H / 2, D / 2]} size={[side, H, T]} />
        <Wall pos={[0, H - 0.4, D / 2]} size={[DOOR, 0.8, T]} />

        {/* Desk */}
        <group position={[DESK.x, 0, DESK.z - 1.4]}>
          <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.2, 0.08, 1]} />
            <meshStandardMaterial color="#6b4a2f" />
          </mesh>
          {[-1, 1].map((sx) =>
            [-1, 1].map((sz) => (
              <mesh key={`${sx}${sz}`} position={[sx * 1, 0.39, sz * 0.42]} castShadow>
                <boxGeometry args={[0.08, 0.78, 0.08]} />
                <meshStandardMaterial color="#3d2a1b" />
              </mesh>
            )),
          )}
          {/* Laptop with the resume on screen */}
          <mesh position={[0.1, 0.84, 0.05]}>
            <boxGeometry args={[0.7, 0.03, 0.45]} />
            <meshStandardMaterial color="#333" metalness={0.5} />
          </mesh>
          <mesh position={[0.1, 1.06, -0.17]} rotation-x={-0.25}>
            <boxGeometry args={[0.7, 0.45, 0.02]} />
            <meshStandardMaterial color="#f3f1ea" emissive="#ffe8b0" emissiveIntensity={1.2} />
          </mesh>
          {/* Paper stack */}
          <mesh position={[-0.65, 0.84, 0.1]} rotation-y={0.2}>
            <boxGeometry args={[0.3, 0.04, 0.4]} />
            <meshStandardMaterial color="#fff" />
          </mesh>
          <pointLight position={[0, 2, 0.5]} intensity={6} distance={6} color="#ffd9a0" />
          <CuboidCollider args={[1.1, 0.45, 0.5]} position={[0, 0.45, 0]} />
        </group>

        {/* Couch and rug */}
        <mesh position={[3, 0.45, -3.6]} castShadow>
          <boxGeometry args={[3, 0.7, 1]} />
          <meshStandardMaterial color="#2f4f6f" />
        </mesh>
        <CuboidCollider args={[1.5, 0.35, 0.5]} position={[3, 0.45, -3.6]} />
        <mesh rotation-x={-Math.PI / 2} position={[2.5, 0.21, -1]}>
          <circleGeometry args={[1.8, 32]} />
          <meshStandardMaterial color="#3f6f8f" />
        </mesh>
      </RigidBody>

      <group ref={roof}>
        <mesh position={[0, H + 1.3, 0]} rotation-y={Math.PI / 4} castShadow>
          <coneGeometry args={[Math.hypot(W, D) / 2 + 0.6, 2.6, 4]} />
          <meshStandardMaterial color="#7a2f2f" flatShading />
        </mesh>
      </group>

      <Marker x={DESK.x} z={DESK.z} color="#ffb347" small />
    </group>
  );
}
