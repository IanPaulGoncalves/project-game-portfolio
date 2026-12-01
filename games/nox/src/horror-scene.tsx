import { memo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TILE } from './levels';
import type { Hazard } from './hazards';
import type { Survival } from './survival';

export const HorrorScene = memo(function HorrorScene({ world }: { world: Survival }) {
  return <>
    {world.hazards.traps.map(trap => <Trap key={trap.id} trap={trap} />)}
    <Phantom world={world} />
    {world.level.rooms.filter(room => room.kind === 'refuge').map(room =>
      <group key={room.id} position={[room.center.x * TILE, 0.025, room.center.z * TILE]}>
        <mesh rotation-x={-Math.PI / 2}><ringGeometry args={[2.65, 2.69, 48]} /><meshBasicMaterial color="#c8b98a" transparent opacity={0.58} /></mesh>
        <mesh rotation-x={-Math.PI / 2}><ringGeometry args={[2.9, 2.92, 48]} /><meshBasicMaterial color="#d5c99e" transparent opacity={0.36} /></mesh>
        <mesh rotation={[-Math.PI / 2, 0, Math.PI / 4]}><ringGeometry args={[0.65, 0.69, 4]} /><meshBasicMaterial color="#d8caa5" /></mesh>
      </group>)}
  </>;
});

function Trap({ trap }: { trap: Hazard }) {
  const root = useRef<THREE.Group>(null);
  const moving = useRef<THREE.Group>(null);
  useFrame(({ camera }, delta) => {
    if (!root.current) return;
    root.current.visible = camera.position.distanceToSquared(root.current.position) < 32 * 32;
    if (!root.current.visible || !moving.current) return;
    if (trap.kind === 'plate') moving.current.position.y = THREE.MathUtils.damp(moving.current.position.y, trap.timer > 0 ? 0 : 4.4, 15, delta);
    if (trap.kind === 'wire') moving.current.rotation.z = trap.triggered ? Math.sin(trap.timer * 20) * 0.2 : 0;
    if (trap.kind === 'snare') moving.current.children.forEach((jaw, i) => {
      jaw.rotation.x = THREE.MathUtils.damp(jaw.rotation.x, trap.triggered ? (i ? -1 : 1) * 1.25 : 0, 16, delta);
    });
    if (trap.kind === 'fragile') moving.current.children.forEach((board, i) => {
      board.rotation.z = THREE.MathUtils.damp(board.rotation.z, trap.triggered ? (i % 2 ? 0.6 : -0.5) : 0, 12, delta);
      board.position.y = THREE.MathUtils.damp(board.position.y, trap.triggered ? -0.15 : 0.065, 12, delta);
    });
  });
  const metal = <meshStandardMaterial color="#77756b" metalness={0.65} roughness={0.36} />;
  return <group ref={root} position={[trap.x, 0, trap.z]} rotation-y={trap.angle}>
    {trap.kind === 'wire' && <>
      {[-1, 1].map(side => <mesh key={side} position={[side * 1.86, 0.21, 0]}>
        <boxGeometry args={[0.07, 0.42, 0.09]} />{metal}
      </mesh>)}
      <mesh position-y={0.23} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.008, 0.008, 3.7, 4]} /><meshStandardMaterial color="#b0b4b0" metalness={0.95} roughness={0.16} />
      </mesh>
      <group ref={moving} position={[-1.5, 0.42, 0]}>
        {[-1, 0, 1].map(i => <mesh key={i} position={[i * 0.15, i % 2 * 0.06, 0]}>
          <cylinderGeometry args={[0.036, 0.095, 0.16, 8]} /><meshStandardMaterial color="#8b7044" metalness={0.8} roughness={0.37} />
        </mesh>)}
      </group>
    </>}
    {trap.kind === 'plate' && <>
      <mesh position-y={0.04}><boxGeometry args={[1.45, 0.08, 1.45]} /><meshStandardMaterial color="#555451" metalness={0.5} roughness={0.65} /></mesh>
      <mesh position-y={0.087} rotation-x={-Math.PI / 2}><ringGeometry args={[0.51, 0.53, 4]} /><meshBasicMaterial color="#95866d" /></mesh>
      <group ref={moving} position={[0, 4.4, TILE * 0.43]}>
        {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[(i - 4) * 0.44, 1.96, 0]}>
          <boxGeometry args={[0.055, 3.92, 0.09]} /><meshStandardMaterial color="#454a4d" metalness={0.8} roughness={0.45} />
        </mesh>)}
        {[0.13, 2.9, 3.94].map(y => <mesh key={y} position-y={y}><boxGeometry args={[3.93, 0.09, 0.13]} />{metal}</mesh>)}
      </group>
    </>}
    {trap.kind === 'fragile' && <>
      <mesh position-y={0.026} rotation-x={-Math.PI / 2}><planeGeometry args={[2.35, 2.1]} /><meshBasicMaterial color="#020407" /></mesh>
      <group ref={moving}>
        {Array.from({ length: 8 }, (_, i) => <mesh key={i} position={[(i - 3.5) * 0.28, 0.065, 0]}>
          <boxGeometry args={[0.25, 0.07, 2.05]} /><meshStandardMaterial color={i % 3 ? '#4c4134' : '#302a24'} roughness={0.95} />
        </mesh>)}
      </group>
      {[-1, 1].map(side => <mesh key={side} position={[0, 0.07, side * 1.04]}><boxGeometry args={[2.5, 0.11, 0.1]} /><meshStandardMaterial color="#625442" roughness={0.85} /></mesh>)}
    </>}
    {trap.kind === 'snare' && <>
      <mesh rotation-x={Math.PI / 2} position-y={0.055}><torusGeometry args={[0.47, 0.03, 5, 24]} />{metal}</mesh>
      <mesh position-y={0.07}><boxGeometry args={[0.18, 0.08, 0.3]} /><meshStandardMaterial color="#625b4f" metalness={0.6} /></mesh>
      <group ref={moving} position-y={0.08}>
        {[0, Math.PI].map((rotation, side) => <group key={side}>
          <group rotation-y={rotation}>
            <mesh rotation-x={Math.PI / 2}><torusGeometry args={[0.46, 0.045, 5, 16, Math.PI]} />{metal}</mesh>
            {Array.from({ length: 6 }, (_, i) => {
              const angle = (i + 0.5) * Math.PI / 6;
              return <mesh key={i} position={[Math.cos(angle) * 0.43, 0.06, Math.sin(angle) * 0.43]}><coneGeometry args={[0.04, 0.16, 4]} />{metal}</mesh>;
            })}
          </group>
        </group>)}
      </group>
    </>}
  </group>;
}

function Phantom({ world }: { world: Survival }) {
  const root = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Group>(null);
  const door = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!root.current || !shadow.current || !door.current) return;
    const phantom = world.phantom;
    root.current.visible = Boolean(phantom && phantom.kind !== 'footsteps');
    if (!phantom) return;
    const progress = 1 - phantom.life / phantom.duration;
    root.current.position.set(phantom.x, 0, phantom.z);
    root.current.rotation.y = phantom.angle;
    shadow.current.visible = phantom.kind === 'shadow';
    shadow.current.position.x = (progress - 0.5) * 3;
    shadow.current.scale.setScalar(Math.sin(Math.PI * progress));
    door.current.visible = phantom.kind === 'door';
    door.current.rotation.y = -1.5 + Math.min(1, progress * 5) * 1.5;
  });
  return <group ref={root} visible={false}>
    <group ref={shadow}>
      <mesh position-y={1.05}><coneGeometry args={[0.4, 1.75, 6]} /><meshBasicMaterial color="#04070c" /></mesh>
      <mesh position-y={2.02}><sphereGeometry args={[0.17, 7, 5]} /><meshBasicMaterial color="#080b10" /></mesh>
    </group>
    <group ref={door} position-x={-0.85}>
      <mesh position={[0.85, 1.5, 0]}><boxGeometry args={[1.7, 3, 0.12]} /><meshStandardMaterial color="#352e28" roughness={0.9} /></mesh>
      {[0.65, 2.45].map(y => <mesh key={y} position={[0.85, y, 0.08]}><boxGeometry args={[1.65, 0.09, 0.035]} /><meshStandardMaterial color="#626665" metalness={0.6} /></mesh>)}
    </group>
  </group>;
}
