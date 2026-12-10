"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useKeyboardControls } from "@react-three/drei";
import { CapsuleCollider, RigidBody, useRapier, type RapierRigidBody } from "@react-three/rapier";
import { world } from "@/lib/content";
import { useGame } from "@/lib/store";
import { POI_DOOR_OFFSET, interactables, live } from "./shared";

const WALK = 5.5;
const RUN = 11;
const JUMP = 6.5;
const CAM_DIST = 7;
const INTERACT_RADIUS = 3.2;

/** `/?at=<site id>` drops you at that site's entrance: handy for sharing a link to one project. */
function spawnPoint(): [number, number, number] {
  if (typeof window !== "undefined") {
    const at = new URLSearchParams(window.location.search).get("at");
    const poi = world.pois.find((p) => p.id === at);
    if (poi) return [poi.position[0], 2, poi.position[2] + POI_DOOR_OFFSET + 4];
  }
  return world.spawn as [number, number, number];
}
const spawn = spawnPoint();

export default function Player() {
  const body = useRef<RapierRigidBody>(null);
  const model = useRef<THREE.Group>(null);
  const legs = useRef<THREE.Group[]>([]);
  const [, getKeys] = useKeyboardControls();
  const { rapier, world: physics } = useRapier();
  const { camera, gl } = useThree();
  const yaw = useRef(0);
  const pitch = useRef(0.35);
  const facing = useRef(Math.PI);
  const camDist = useRef(CAM_DIST);
  const lastHud = useRef(0);
  const jumpHeld = useRef(false);

  // Mouse look: pointer lock while playing, drag as a fallback.
  useEffect(() => {
    const el = gl.domElement;
    let dragging = false;
    const onMove = (e: MouseEvent) => {
      if (document.pointerLockElement !== el && !dragging) return;
      yaw.current -= e.movementX * 0.0028;
      pitch.current = THREE.MathUtils.clamp(pitch.current + e.movementY * 0.0022, -0.15, 1.2);
    };
    const onDown = () => {
      const s = useGame.getState();
      if (!s.started || s.openRef) return;
      dragging = true;
      el.requestPointerLock?.()?.catch?.(() => {});
    };
    const onUp = () => (dragging = false);
    el.addEventListener("mousedown", onDown);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("mousemove", onMove);
    return () => {
      el.removeEventListener("mousedown", onDown);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("mousemove", onMove);
    };
  }, [gl]);

  const head = new THREE.Vector3();
  const want = new THREE.Vector3();
  const dir = new THREE.Vector3();

  useFrame((state, dt) => {
    const b = body.current;
    if (!b) return;
    dt = Math.min(dt, 0.05);
    const keys = getKeys();
    const { started, openRef } = useGame.getState();
    const canMove = started && !openRef;

    // Arrow keys also turn the camera, for trackpads.
    if (canMove) {
      if (keys.turnLeft) yaw.current += 2.2 * dt;
      if (keys.turnRight) yaw.current -= 2.2 * dt;
    }

    let ix = 0;
    let iz = 0;
    if (canMove) {
      ix = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      iz = (keys.back ? 1 : 0) - (keys.forward ? 1 : 0);
    }
    const len = Math.hypot(ix, iz);
    const v = b.linvel();
    const speed = keys.sprint ? RUN : WALK;
    let vx = 0;
    let vz = 0;
    if (len > 0) {
      ix /= len;
      iz /= len;
      const c = Math.cos(yaw.current);
      const s = Math.sin(yaw.current);
      vx = (ix * c + iz * s) * speed;
      vz = (-ix * s + iz * c) * speed;
      facing.current = Math.atan2(vx, vz);
    }

    // Grounded if a short ray from the capsule centre hits something under the feet.
    const p = b.translation();
    const ray = new rapier.Ray({ x: p.x, y: p.y, z: p.z }, { x: 0, y: -1, z: 0 });
    const hit = physics.castRay(ray, 1.15, true, undefined, undefined, undefined, b);
    const grounded = !!hit;

    let vy = v.y;
    if (canMove && keys.jump && grounded && !jumpHeld.current) vy = JUMP;
    jumpHeld.current = !!keys.jump;
    b.setLinvel({ x: vx, y: vy, z: vz }, true);

    if (p.y < -25) {
      b.setTranslation({ x: spawn[0], y: spawn[1], z: spawn[2] }, true);
      b.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }

    // Character: turn toward travel, swing legs while moving.
    if (model.current) {
      const cur = model.current.rotation.y;
      let d = facing.current - cur;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      model.current.rotation.y = cur + d * Math.min(1, dt * 12);
      const moving = len > 0 && grounded;
      const t = state.clock.elapsedTime * (keys.sprint ? 14 : 9);
      legs.current.forEach((leg, i) => {
        const target = moving ? Math.sin(t + i * Math.PI) * 0.7 : 0;
        leg.rotation.x += (target - leg.rotation.x) * Math.min(1, dt * 15);
      });
    }

    live.pos.set(p.x, p.y, p.z);
    live.yaw = yaw.current;

    // Third-person camera, pulled in when a wall is between it and the player.
    head.set(p.x, p.y + 1.1, p.z);
    dir.set(Math.sin(yaw.current) * Math.cos(pitch.current), Math.sin(pitch.current), Math.cos(yaw.current) * Math.cos(pitch.current));
    let dist = CAM_DIST;
    const camRay = new rapier.Ray({ x: head.x, y: head.y, z: head.z }, { x: dir.x, y: dir.y, z: dir.z });
    const camHit = physics.castRay(camRay, CAM_DIST, true, undefined, undefined, undefined, b);
    if (camHit) {
      const toi = (camHit as unknown as { timeOfImpact?: number; toi?: number }).timeOfImpact ?? (camHit as unknown as { toi: number }).toi;
      dist = Math.max(1.2, toi - 0.3);
    }
    camDist.current += (dist - camDist.current) * Math.min(1, dt * (dist < camDist.current ? 20 : 4));
    want.copy(head).addScaledVector(dir, camDist.current);
    if (want.y < 0.4) want.y = 0.4;
    camera.position.lerp(want, Math.min(1, dt * 14));
    camera.lookAt(head);

    // Nearest thing to interact with.
    let best = null as (typeof interactables)[number] | null;
    let bestD = INTERACT_RADIUS;
    for (const it of interactables) {
      const d = Math.hypot(it.x - p.x, it.z - p.z);
      if (d < bestD) {
        bestD = d;
        best = it;
      }
    }
    const g = useGame.getState();
    if (g.nearby?.id !== best?.id) g.setNearby(best);

    // HUD position at ~12 Hz.
    if (state.clock.elapsedTime - lastHud.current > 0.08) {
      lastHud.current = state.clock.elapsedTime;
      g.setPlayer({ x: p.x, z: p.z, yaw: yaw.current, heading: model.current?.rotation.y ?? 0 });
    }
  });

  return (
    <RigidBody
      ref={body}
      colliders={false}
      position={spawn}
      enabledRotations={[false, false, false]}
      linearDamping={0.5}
      friction={0}
      ccd
    >
      <CapsuleCollider args={[0.5, 0.4]} />
      <group ref={model} position-y={-0.9} rotation-y={Math.PI}>
        {/* Torso */}
        <mesh position-y={1.25} castShadow>
          <capsuleGeometry args={[0.32, 0.55, 4, 10]} />
          <meshStandardMaterial color="#ff4f8b" />
        </mesh>
        {/* Head */}
        <mesh position-y={1.95} castShadow>
          <sphereGeometry args={[0.24, 16, 12]} />
          <meshStandardMaterial color="#c68b59" />
        </mesh>
        <mesh position={[0, 2.08, -0.02]} castShadow>
          <sphereGeometry args={[0.25, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#1d1a18" />
        </mesh>
        {/* Shades */}
        <mesh position={[0, 1.98, 0.2]}>
          <boxGeometry args={[0.34, 0.07, 0.06]} />
          <meshStandardMaterial color="#111" metalness={0.6} roughness={0.2} />
        </mesh>
        {/* Legs */}
        {[-0.14, 0.14].map((x, i) => (
          <group key={x} position={[x, 0.85, 0]} ref={(g) => void (g && (legs.current[i] = g))}>
            <mesh position-y={-0.42} castShadow>
              <boxGeometry args={[0.18, 0.85, 0.2]} />
              <meshStandardMaterial color="#26324a" />
            </mesh>
          </group>
        ))}
      </group>
    </RigidBody>
  );
}
