import { memo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Survival, type Creature, type Hideout, type Supply, type RoomStation } from './survival';

export const SurvivalScene = memo(function SurvivalScene({ world }: { world: Survival }) {
  return <>
    {world.hideouts.map(hideout => <Shelter key={hideout.id} hideout={hideout} world={world} />)}
    {world.supplies.map(supply => <Pickup key={supply.id} supply={supply} world={world} />)}
    {world.creatures.map(creature => <Beast key={creature.id} creature={creature} world={world} />)}
    {world.stations.map(station => <Station key={station.id} station={station} />)}
    <HeldWeapon world={world} />
    <FlashlightModel world={world} />
  </>;
});

function Wood({ position, scale, dark = false }: { position: [number, number, number]; scale: [number, number, number]; dark?: boolean }) {
  return <mesh position={position} scale={scale}>
    <boxGeometry />
    <meshStandardMaterial color={dark ? '#201b1a' : '#514031'} roughness={0.84} />
  </mesh>;
}

function Iron({ position, scale }: { position: [number, number, number]; scale: [number, number, number] }) {
  return <mesh position={position} scale={scale}>
    <boxGeometry />
    <meshStandardMaterial color="#737471" metalness={0.74} roughness={0.43} />
  </mesh>;
}

function Shelter({ hideout, world }: { hideout: Hideout; world: Survival }) {
  const doors = useRef<THREE.Group>(null);
  const wardrobe = hideout.kind === 'wardrobe';
  const root = useRef<THREE.Group>(null);
  useFrame(({ camera }, delta) => {
    if (root.current) {
      root.current.visible = camera.position.distanceToSquared(root.current.position) < 34 * 34;
      if (!root.current.visible) return;
    }
    doors.current?.children.forEach((door, i) => {
      const target = world.hidden?.id === hideout.id ? 0 : wardrobe ? (i ? 0.22 : -0.22) : -0.65;
      if (wardrobe) door.rotation.y = THREE.MathUtils.damp(door.rotation.y, target, 9, delta);
      else door.rotation.x = THREE.MathUtils.damp(door.rotation.x, target, 9, delta);
    });
  });
  return <group ref={root} position={[hideout.x, 0, hideout.z]} rotation-y={hideout.angle}>
    <Wood position={[0, 0.08, 0]} scale={[1.4, 0.16, 1]} dark />
    <Wood position={[-0.65, wardrobe ? 1.18 : 0.43, 0]} scale={[0.12, wardrobe ? 2.2 : 0.7, 0.85]} />
    <Wood position={[0.65, wardrobe ? 1.18 : 0.43, 0]} scale={[0.12, wardrobe ? 2.2 : 0.7, 0.85]} />
    <Wood position={[0, wardrobe ? 1.18 : 0.43, -0.42]} scale={[1.3, wardrobe ? 2.2 : 0.7, 0.08]} dark />
    {wardrobe ? <>
      <Wood position={[0, 2.32, 0]} scale={[1.5, 0.16, 1.02]} />
      <Wood position={[0, 2.4, 0]} scale={[1.36, 0.07, 0.91]} dark />
      <group ref={doors}>
        {[-1, 1].map((side, i) => <group key={side} position={[side * 0.62, 0, 0.43]}>
          <group position-x={-side * 0.30}>
            {[-0.22, 0, 0.22].map(x => <Wood key={x} position={[x * 0.88, 0.72, 0]} scale={[0.19, 1.26, 0.07]} />)}
            <Wood position={[0, 2.08, 0]} scale={[0.59, 0.29, 0.07]} />
            {Array.from({ length: 4 }, (_, j) => <Wood key={j} position={[0, 1.43 + j * 0.13, 0]} scale={[0.58, 0.061, 0.08]} dark />)}
            <Iron position={[0, 0.31, 0.047]} scale={[0.59, 0.065, 0.025]} />
            <Iron position={[0, 1.23, 0.047]} scale={[0.59, 0.065, 0.025]} />
            <Iron position={[-side * 0.21, 1.01, 0.06]} scale={[0.028, 0.16, 0.065]} />
          </group>
          {i === 0 && <mesh position={[0.29, 1.93, 0.055]} rotation-z={Math.PI / 4}>
            <torusGeometry args={[0.045, 0.006, 4, 4]} /><meshBasicMaterial color="#8fb9c9" />
          </mesh>}
        </group>)}
      </group>
    </> : <>
      <Wood position={[0, 0.41, 0.41]} scale={[1.3, 0.65, 0.08]} />
      <Iron position={[0, 0.42, 0.47]} scale={[0.14, 0.22, 0.035]} />
      <group ref={doors}>
        <group position={[0, 0.8, -0.42]}>
          <Wood position={[0, 0, 0.43]} scale={[1.4, 0.12, 0.95]} />
          {[-0.43, 0.43].map(x => <Iron key={x} position={[x, 0.075, 0.43]} scale={[0.07, 0.03, 0.93]} />)}
        </group>
      </group>
    </>}
  </group>;
}

function Crossbow() {
  return <group>
    <Wood position={[0, 0, -0.03]} scale={[0.095, 0.115, 0.82]} dark />
    <Iron position={[0, 0.08, -0.1]} scale={[0.042, 0.023, 0.84]} />
    <Wood position={[0, -0.13, 0.16]} scale={[0.075, 0.24, 0.1]} />
    {[-1, 1].map(side => <group key={side} position={[0, 0, -0.36]} rotation-y={side * 0.15}>
      <mesh position={[side * 0.26, 0, 0]}>
        <boxGeometry args={[0.52, 0.055, 0.075]} />
        <meshStandardMaterial color="#827f70" metalness={0.77} roughness={0.29} />
      </mesh>
      <mesh position={[side * 0.5, 0, 0.04]} rotation-y={-side * 0.45}>
        <boxGeometry args={[0.17, 0.044, 0.065]} />
        <meshStandardMaterial color="#534a3a" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[side * 0.27, 0.035, 0.17]} rotation-z={Math.PI / 2} rotation-y={side * 0.49}>
        <cylinderGeometry args={[0.003, 0.003, 0.61, 4]} /><meshBasicMaterial color="#bedee5" />
      </mesh>
    </group>)}
    <mesh position={[0, 0.12, -0.1]} scale={[0.04, 0.04, 0.17]}>
      <octahedronGeometry /><meshStandardMaterial color="#d1f5ff" emissive="#4ac7ff" emissiveIntensity={2} />
    </mesh>
    <mesh position={[0, 0.09, -0.53]} rotation-x={-Math.PI / 2}>
      <coneGeometry args={[0.025, 0.15, 4]} /><meshBasicMaterial color="#d1f5ff" />
    </mesh>
  </group>;
}

function Pickup({ supply, world }: { supply: Supply; world: Survival }) {
  const group = useRef<THREE.Group>(null);
  const floating = useRef<THREE.Group>(null);
  useFrame(({ camera }) => {
    if (group.current) group.current.visible = !supply.taken &&
      camera.position.distanceToSquared(group.current.position) < 32 * 32;
    if (floating.current) floating.current.position.y = (supply.kind === 'battery' ? 0.73 : 0.85) + Math.sin(world.time * 1.8) * 0.025;
  });
  return <group ref={group} position={[supply.x, 0, supply.z]}>
    <mesh position-y={0.27}>
      <cylinderGeometry args={[0.44, 0.53, 0.54, 8]} /><meshStandardMaterial color="#484c53" roughness={0.7} />
    </mesh>
    <mesh position-y={0.56} rotation-x={Math.PI / 2}>
      <torusGeometry args={[0.37, 0.009, 5, 32]} /><meshBasicMaterial color="#79d9ff" />
    </mesh>
    <group ref={floating} position-y={0.85} rotation-y={0.45}>
      {supply.kind === 'weapon' ? <Crossbow /> : supply.kind === 'battery' ? [-1, 1].map(side => <group key={side} position-x={side * 0.09}>
        <mesh><cylinderGeometry args={[0.055, 0.055, 0.26, 8]} /><meshStandardMaterial color="#b6a463" metalness={0.55} roughness={0.4} /></mesh>
        <mesh position-y={0.09}><cylinderGeometry args={[0.056, 0.056, 0.085, 8]} /><meshStandardMaterial color="#161e24" /></mesh>
        <mesh position-y={0.143}><cylinderGeometry args={[0.022, 0.022, 0.018, 6]} /><meshStandardMaterial color="#b7c1c5" metalness={0.8} /></mesh>
      </group>) : [-1, 0, 1].map(i => <mesh key={i} position={[i * 0.09, 0.02, 0]} rotation-x={-0.45}>
        <cylinderGeometry args={[0.026, 0.026, 0.5, 5]} /><meshStandardMaterial color="#c4e7ee" emissive="#4299b7" emissiveIntensity={0.8} />
      </mesh>)}
    </group>

  </group>;
}

function Beast({ creature, world }: { creature: Creature; world: Survival }) {
  const root = useRef<THREE.Group>(null);
  const limbs = useRef<THREE.Group>(null);
  const crawler = creature.kind === 'crawler';
  useFrame((_, delta) => {
    const group = root.current;
    if (!group) return;
    if (creature.mode === 'dormant') { group.visible = false; return; }
    group.position.set(creature.x, 0.06 + Math.sin(world.time * 4) * 0.025, creature.z);
    group.rotation.y = THREE.MathUtils.damp(group.rotation.y, creature.yaw, 12, delta);
    const death = creature.mode === 'dead';
    const scale = death ? THREE.MathUtils.damp(group.scale.y, 0, 3, delta) : 1;
    group.scale.setScalar(scale);
    group.visible = scale > 0.015;
    const pace = world.time * (creature.mode === 'patrol' ? 4 : 13);
    limbs.current?.children.forEach((limb, i) => {
      limb.rotation.x = Math.sin(pace + i * Math.PI * 0.65) * (crawler ? 0.32 : 0.43);
    });
  });
  const bodyMaterial = <meshStandardMaterial color={crawler ? '#24272d' : '#33343a'} roughness={0.91} metalness={0.14} />;
  return <group ref={root}>
    <group position-y={crawler ? 0.6 : 1.67}>
      <mesh scale={crawler ? [0.42, 0.33, 0.61] : [0.32, 0.61, 0.24]}>
        <icosahedronGeometry args={[1, 1]} />{bodyMaterial}
      </mesh>
      {[-1, 1].map(side => <mesh key={side} position={[side * 0.23, crawler ? 0.13 : 0.08, 0.24]} rotation-z={side * 0.3}>
        <capsuleGeometry args={[0.052, crawler ? 0.34 : 0.67, 3, 5]} />
        <meshStandardMaterial color="#6e6b62" roughness={0.8} />
      </mesh>)}
      <group position={[0, crawler ? 0.05 : 0.75, crawler ? 0.56 : 0.12]} rotation-x={crawler ? 0 : 0.13}>
        <mesh scale={crawler ? [0.31, 0.21, 0.28] : [0.17, 0.3, 0.2]}>
          <icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#79776f" roughness={0.87} />
        </mesh>
        <mesh position={[0, -0.07, 0.19]} scale={[0.13, crawler ? 0.08 : 0.18, 0.075]}>
          <sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#07090e" roughness={1} />
        </mesh>
        {[-1, 1].map(side => <group key={side}>
          <mesh position={[side * (crawler ? 0.15 : 0.105), 0.04, 0.21]} scale={[0.06, 0.026, 0.027]}>
            <sphereGeometry args={[1, 8, 5]} /><meshBasicMaterial color="#ff493c" />
          </mesh>
          <mesh position={[side * 0.18, crawler ? -0.09 : 0.24, crawler ? 0.21 : -0.02]} rotation-z={side * -0.58} rotation-x={crawler ? Math.PI : -0.18}>
            <coneGeometry args={[0.055, crawler ? 0.28 : 0.55, 5]} /><meshStandardMaterial color="#a29b88" roughness={0.7} />
          </mesh>
        </group>)}

      </group>
    </group>
    <group ref={limbs}>
      {Array.from({ length: crawler ? 6 : 4 }, (_, i) => {
        const side = i % 2 ? 1 : -1;
        const arm = !crawler && i >= 2;
        return <group key={i} position={[side * (crawler ? 0.32 : arm ? 0.35 : 0.18), crawler ? 0.64 : arm ? 2.0 : 1.2, crawler ? (Math.floor(i / 2) - 1) * 0.39 : 0]}
          rotation-z={crawler ? side * 0.95 : arm ? side * 0.16 : side * 0.07}>
          <mesh position-y={-0.33}>
            <capsuleGeometry args={[crawler ? 0.045 : arm ? 0.055 : 0.072, 0.6, 3, 5]} />{bodyMaterial}
          </mesh>
          <group position-y={-0.68} rotation-x={crawler ? -0.8 : arm ? -0.1 : 0.26}>
            <mesh position-y={crawler ? -0.24 : arm ? -0.43 : -0.27}>
              <capsuleGeometry args={[0.034, crawler ? 0.45 : arm ? 0.82 : 0.52, 3, 5]} />{bodyMaterial}
            </mesh>
            <mesh position={[0, crawler ? -0.48 : arm ? -0.86 : -0.55, 0.045]} rotation-x={Math.PI}>
              <coneGeometry args={[0.065, 0.21, 5]} /><meshStandardMaterial color="#8e887c" roughness={0.8} />
            </mesh>
          </group>
        </group>;
      })}
    </group>
  </group>;
}

function HeldWeapon({ world }: { world: Survival }) {
  const root = useRef<THREE.Group>(null);
  const weapon = useRef<THREE.Group>(null);
  const flash = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => {
    if (!root.current || !weapon.current) return;
    root.current.visible = world.armed && !world.hidden;
    root.current.position.copy(camera.position);
    root.current.quaternion.copy(camera.quaternion);
    weapon.current.position.y = -0.32 + Math.sin(world.time * (world.running ? 17 : 2)) * (world.running ? 0.025 : 0.006);
    weapon.current.position.z = -0.65 + world.muzzle * 0.3;
    if (flash.current) flash.current.visible = world.muzzle > 0;
  });
  return <group ref={root}>
    <group ref={weapon} position={[0.26, -0.32, -0.65]} scale={0.44}>
      <Crossbow />
    </group>
    <mesh ref={flash} visible={false} position={[0.015, -0.02, -9]} rotation-x={Math.PI / 2}>
      <cylinderGeometry args={[0.007, 0.016, 18, 5]} />
      <meshBasicMaterial color="#aeeeff" transparent opacity={0.74} depthWrite={false} />
    </mesh>

  </group>;
}

function Station({ station }: { station: RoomStation }) {
  const root = useRef<THREE.Group>(null);
  const moving = useRef<THREE.Group>(null);
  const indicator = useRef<THREE.MeshBasicMaterial>(null);
  const fuse = useRef<THREE.Group>(null);
  useFrame(({ camera }, delta) => {
    if (root.current) {
      root.current.visible = camera.position.distanceToSquared(root.current.position) < 35 * 35;
      if (!root.current.visible) return;
    }
    if (moving.current) {
      if (station.kind === 'cache') moving.current.position.z = THREE.MathUtils.damp(moving.current.position.z, station.used ? 0.48 : 0, 7, delta);
      else if (station.kind === 'locker') moving.current.rotation.y = THREE.MathUtils.damp(moving.current.rotation.y, station.used ? -1.5 : 0, 7, delta);
      else moving.current.rotation.x = THREE.MathUtils.damp(moving.current.rotation.x, station.used ? -0.65 : 0.55, 7, delta);
    }
    if (indicator.current) indicator.current.color.set(station.used ? '#b3dca9' : '#c39150');
    if (fuse.current) fuse.current.visible = !station.used;
  });
  return <group ref={root} position={[station.x, 0, station.z]} rotation-y={station.angle}>
    {station.kind === 'locker' ? <>
      <Iron position={[0, 1.05, -0.22]} scale={[1.24, 2.1, 0.12]} />
      {[-1, 1].map(side => <Iron key={side} position={[side * 0.59, 1.05, 0]} scale={[0.1, 2.1, 0.5]} />)}
      {[0.08, 1.05, 2.05].map(y => <Iron key={y} position={[0, y, 0]} scale={[1.2, 0.09, 0.5]} />)}
      <group ref={moving} position={[-0.6, 0, 0.29]}>
        <Iron position={[0.6, 1.05, 0]} scale={[1.16, 2, 0.075]} />
        <mesh position={[0.89, 1.2, 0.05]}><boxGeometry args={[0.3, 0.3, 0.05]} /><meshStandardMaterial color="#161b1c" /></mesh>
        {[0,1,2,3].map(i => <mesh key={i} position={[0.81 + i * 0.055, 1.2, 0.084]}><boxGeometry args={[0.025, 0.09, 0.01]} /><meshBasicMaterial color="#bcac7f" /></mesh>)}
        <Iron position={[1.01, 0.9, 0.07]} scale={[0.045, 0.21, 0.07]} />
      </group>
    </> : station.kind === 'generator' ? <>
      <Iron position={[0, 0.17, 0]} scale={[1.2, 0.34, 0.9]} />
      <mesh position={[0, 0.8, -0.12]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.37, 0.37, 0.9, 10]} /><meshStandardMaterial color="#3e4c47" metalness={0.65} roughness={0.6} />
      </mesh>
      <Iron position={[0, 1.3, -0.2]} scale={[0.9, 0.55, 0.23]} />
      <group ref={moving} position={[0.23, 1.39, -0.02]}>
        <Iron position={[0, -0.16, 0]} scale={[0.045, 0.38, 0.045]} />
        <Wood position={[0, -0.35, 0]} scale={[0.22, 0.075, 0.075]} />
      </group>
      <mesh position={[-0.22, 1.39, -0.068]}><circleGeometry args={[0.056, 10]} /><meshBasicMaterial ref={indicator} color="#c39150" /></mesh>
      <Iron position={[-0.4, 0.6, 0.35]} scale={[0.06, 0.55, 0.1]} />
    </> : <>
      <Wood position={[0, 0.7, 0]} scale={[1.35, 0.13, 0.82]} />
      {[-1, 1].map(side => <Wood key={side} position={[side * 0.55, 0.36, -0.1]} scale={[0.13, 0.7, 0.6]} dark />)}
      {station.kind === 'rest' ? <>
        <mesh position={[0, 0.98, 0]}><boxGeometry args={[0.75, 0.42, 0.32]} /><meshStandardMaterial color="#343e3c" metalness={0.5} roughness={0.6} /></mesh>
        {[-0.2, 0.2].map(x => <mesh key={x} position={[x, 1, 0.167]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.11, 0.11, 0.02, 12]} /><meshStandardMaterial color="#111a1b" /></mesh>)}
        <mesh position={[0, 1.08, 0.168]}><planeGeometry args={[0.08, 0.04]} /><meshBasicMaterial color="#bcddab" /></mesh>
        <Iron position={[0, 0.83, 0.19]} scale={[0.25, 0.05, 0.05]} />
      </> : station.kind === 'cache' ? <>
        <Wood position={[0, 0.47, -0.22]} scale={[1.1, 0.36, 0.08]} dark />
        <group ref={moving}>
          <Wood position={[0, 0.47, 0.36]} scale={[1.14, 0.28, 0.09]} />
          <Wood position={[0, 0.34, 0]} scale={[1.1, 0.07, 0.68]} dark />
          <Iron position={[0, 0.47, 0.42]} scale={[0.19, 0.035, 0.04]} />
        </group>
        <mesh position={[0.34, 0.8, 0]}><cylinderGeometry args={[0.09, 0.11, 0.12, 8]} /><meshStandardMaterial color="#7c8078" /></mesh>
      </> : <>
        <mesh position={[0, 0.79, 0.03]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.57, 0.43]} /><meshStandardMaterial color="#d2c5a4" side={THREE.DoubleSide} /></mesh>
        {[0, 1, 2, 3].map(i => <mesh key={i} position={[-0.025, 0.794, -0.08 + i * 0.061]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[0.36 - i % 2 * 0.07, 0.008]} /><meshBasicMaterial color="#534c3f" />
        </mesh>)}
        <Wood position={[-0.39, 0.84, -0.18]} scale={[0.13, 0.18, 0.33]} />
      </>}
    </>}
  {(station.kind === 'cache' || station.kind === 'journal') && <group ref={fuse} position={[0.37, 0.84, 0.14]} rotation-z={Math.PI / 2}>
    <mesh><cylinderGeometry args={[0.045, 0.045, 0.27, 8]} /><meshStandardMaterial color="#c6b785" emissive="#79642c" emissiveIntensity={0.25} /></mesh>
    {[-1, 1].map(side => <mesh key={side} position-y={side * 0.14}><cylinderGeometry args={[0.057, 0.057, 0.07, 8]} /><meshStandardMaterial color="#999e98" metalness={0.7} roughness={0.3} /></mesh>)}
  </group>}
  </group>;
}

function FlashlightModel({ world }: { world: Survival }) {
  const root = useRef<THREE.Group>(null);
  const lens = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ camera }) => {
    if (!root.current) return;
    root.current.visible = !world.hidden;
    root.current.position.copy(camera.position);
    root.current.quaternion.copy(camera.quaternion);
    if (lens.current) lens.current.color.set(world.flashlight ? '#f1e5cb' : '#303b40');
  });
  return <group ref={root}>
    <group position={[-0.3, -0.3, -0.6]} rotation-x={-Math.PI / 2} scale={0.65}>
      <mesh><cylinderGeometry args={[0.067, 0.065, 0.33, 10]} /><meshStandardMaterial color="#28312f" metalness={0.72} roughness={0.4} /></mesh>
      <mesh position-y={0.2}><cylinderGeometry args={[0.12, 0.07, 0.13, 12]} /><meshStandardMaterial color="#484c47" metalness={0.8} roughness={0.3} /></mesh>
      <mesh position-y={0.269} rotation-x={-Math.PI / 2}><circleGeometry args={[0.10, 12]} /><meshBasicMaterial ref={lens} color="#f1e5cb" /></mesh>
    </group>
  </group>;
}
