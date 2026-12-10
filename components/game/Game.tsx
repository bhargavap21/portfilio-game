"use client";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, KeyboardControls, Lightformer, Sky, type KeyboardControlsEntry } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import { useGame, type Overlay } from "@/lib/store";
import City from "./City";
import Home from "./Home";
import Pois from "./Pois";
import Player from "./Player";
import Traffic from "./Traffic";
import Pedestrians from "./Pedestrians";
import Hud from "./Hud";
import { live } from "./shared";
import Effects from "./Effects";

/** `?q=low` skips post-processing for slow machines. */
const LOW = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("q") === "low";

const SUN = new THREE.Vector3(-0.6, 0.22, -0.75).normalize();

/** The shadow-casting sun follows the player, so shadows stay sharp wherever you walk. */
function Sun() {
  const light = useRef<THREE.DirectionalLight>(null);
  useFrame(() => {
    const l = light.current;
    if (!l) return;
    l.position.copy(live.pos).addScaledVector(SUN, 80);
    l.target.position.copy(live.pos);
    l.target.updateMatrixWorld();
  });
  return (
    <directionalLight
      ref={light}
      color="#ffd2a1"
      intensity={2.6}
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-camera-left={-60}
      shadow-camera-right={60}
      shadow-camera-top={60}
      shadow-camera-bottom={-60}
      shadow-camera-far={220}
      shadow-bias={-0.0004}
    />
  );
}

export default function Game() {
  const keyMap = useMemo<KeyboardControlsEntry[]>(
    () => [
      { name: "forward", keys: ["KeyW", "ArrowUp"] },
      { name: "back", keys: ["KeyS", "ArrowDown"] },
      { name: "left", keys: ["KeyA"] },
      { name: "right", keys: ["KeyD"] },
      { name: "turnLeft", keys: ["ArrowLeft"] },
      { name: "turnRight", keys: ["ArrowRight"] },
      { name: "jump", keys: ["Space"] },
      { name: "sprint", keys: ["ShiftLeft", "ShiftRight"] },
    ],
    [],
  );

  // Shortcuts. Each overlay key toggles its overlay; Esc closes whatever is open, else pauses.
  useEffect(() => {
    const toggle = (o: Overlay) => {
      const s = useGame.getState();
      s.setOverlay(s.overlay === o ? null : o);
      if (o) document.exitPointerLock?.();
    };
    const onKey = (e: KeyboardEvent) => {
      const s = useGame.getState();
      if (!s.started || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      switch (e.code) {
        case "KeyE":
          if (s.openRef) s.open(null);
          else if (s.nearby && !s.overlay) {
            s.visit(s.nearby.id);
            s.open(s.nearby.ref);
            document.exitPointerLock?.();
          }
          break;
        case "KeyR":
          if (s.openRef === "resume") s.open(null);
          else {
            s.open("resume");
            document.exitPointerLock?.();
          }
          break;
        case "KeyM":
          toggle("map");
          break;
        case "KeyJ":
          toggle("journal");
          break;
        case "KeyH":
        case "Slash":
          toggle("help");
          break;
        case "KeyC":
          s.toggleCam();
          break;
        case "Escape":
          if (s.openRef) s.open(null);
          else if (s.overlay) s.setOverlay(null);
          else toggle("pause");
          break;
      }
    };
    // Switching tabs or windows pauses the game.
    const onAway = () => {
      const s = useGame.getState();
      if (s.started && !s.overlay && !s.openRef) s.setOverlay("pause");
    };
    const onVis = () => document.hidden && onAway();
    window.addEventListener("keydown", onKey);
    window.addEventListener("blur", onAway);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", onAway);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  // The world stands still while the game is paused or you're reading.
  const frozen = useGame((s) => s.overlay !== null || s.openRef !== null);

  return (
    <div className="game">
      <KeyboardControls map={keyMap}>
        <Canvas
          frameloop={frozen ? "never" : "always"}
          shadows
          dpr={[1, 1.75]}
          camera={{ fov: 60, near: 0.1, far: 420, position: [0, 6, 22] }}
          gl={{ antialias: LOW, powerPreference: "high-performance", stencil: false }}
          onCreated={({ gl, scene }) => {
            // With post-processing on, tone mapping happens in the last effect instead.
            gl.toneMapping = LOW ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
            gl.toneMappingExposure = 0.95;
            scene.fog = new THREE.Fog("#e9c2a0", 70, 175);
          }}
        >
          <Sky sunPosition={SUN.clone().multiplyScalar(100)} turbidity={6} rayleigh={2.2} mieCoefficient={0.006} mieDirectionalG={0.85} />
          <hemisphereLight args={["#ffe2c4", "#56657a", 1.6]} />
          <ambientLight intensity={0.35} />
          <Sun />
          {/* A sunset studio for reflections: no HDR download, glass towers still catch the light. */}
          <Environment resolution={128} frames={1}>
            <Lightformer form="rect" intensity={2.5} color="#ffb877" position={[-30, 8, -40]} scale={[60, 12, 1]} />
            <Lightformer form="rect" intensity={1.2} color="#8fb4ff" position={[0, 40, 0]} rotation-x={Math.PI / 2} scale={[80, 80, 1]} />
            <Lightformer form="rect" intensity={0.6} color="#ffe0c0" position={[40, 5, 30]} scale={[40, 8, 1]} />
          </Environment>
          <Suspense fallback={null}>
            <Physics gravity={[0, -20, 0]} timeStep="vary" paused={frozen}>
              <City />
              <Home />
              <Pois />
              <Traffic />
              <Pedestrians />
              <Player />
            </Physics>
          </Suspense>
          {!LOW && <Effects />}
        </Canvas>
      </KeyboardControls>
      <Hud />
    </div>
  );
}
