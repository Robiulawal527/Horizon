"use client"; // Visual feedback belongs to the renderer, never to Python pathfinding.
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "@/lib/store";
type Burst = { x: number; z: number; age: number; seed: number };
export default function CombatEffects() {
  const mesh = useRef<THREE.InstancedMesh>(null); // One small draw call renders every live elimination particle.
  const bursts = useRef<Burst[]>([]); // Bound visual history instead of retaining every defeated enemy.
  const previous = useRef(new Map<number, { x: number; z: number }>());
  const run = useRef(-1); // A restarted mission clears effects rather than treating old agents as new kills.
  const transform = useMemo(() => new THREE.Object3D(), []); // Reuse the matrix-building helper each frame.
  const [reduced, setReduced] = useState(false); // Browser APIs are never read during prerender.
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches); // Honor the preference after hydration, like PlayHUD does.
  }, []);
  useFrame((_, delta) => {
    const state = useGame.getState();
    if (!mesh.current) return;
    if (run.current !== state.runId) {
      run.current = state.runId;
      previous.current.clear();
      bursts.current = [];
    }
    const current = new Map(
      state.zombies.map((z) => [z.id, { x: z.x, z: z.z }]),
    );
    for (const [id, position] of previous.current)
      if (!current.has(id) && !reduced)
        bursts.current.push({ ...position, age: 0, seed: id }); // An eliminated agent produces a short non-graphic dissolving burst.
    previous.current = current;
    if (state.playing)
      bursts.current.forEach((burst) => {
        burst.age += Math.min(0.05, delta);
      });
    bursts.current = bursts.current
      .filter((burst) => burst.age < 0.5)
      .slice(-8); // At most eight six-particle bursts exist at once.
    let index = 0;
    for (const burst of bursts.current) {
      for (let particle = 0; particle < 6; particle++) {
        const angle = (particle / 6) * Math.PI * 2 + burst.seed;
        const spread = burst.age * 2.3;
        transform.position.set(
          burst.x + Math.cos(angle) * spread,
          0.9 +
            Math.sin(particle + 1) * spread +
            burst.age * 2 -
            burst.age ** 2 * 4,
          burst.z + Math.sin(angle) * spread,
        );
        transform.rotation.set(burst.age * 4, angle, burst.age * 3);
        transform.scale.setScalar(Math.max(0, 1 - burst.age / 0.5) * 0.15);
        transform.updateMatrix();
        mesh.current.setMatrixAt(index++, transform.matrix);
      }
    }
    mesh.current.count = index;
    mesh.current.visible = index > 0;
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, 48]}
      frustumCulled={false}
      visible={false}
    >
      <boxGeometry />
      <meshBasicMaterial color="#c5fbb1" transparent opacity={0.75} />
    </instancedMesh>
  );
}
