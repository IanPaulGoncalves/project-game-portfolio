import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DIRECTIONS, TILE, cellKey, portalPose, tileAt, type Cell, type Level } from './levels';

type Block = { position: [number, number, number]; size: [number, number, number]; angle: number; shade: number };
type Lamp = { x: number; y: number; z: number; color: number; power: number };
const AMBER = 0xffa855;
const BLUE = 0x66c9ff;
const HEIGHT = 4.1;

export function randomFrom(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function stoneTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d')!;
  const pixels = context.createImageData(size, size);
  const random = randomFrom(8427);
  const layers = [4, 8, 16, 32, 64].map(scale => ({
    scale,
    values: Array.from({ length: scale * scale }, random),
  }));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let grain = 131 + (random() - 0.5) * 31;
      layers.forEach(({ scale, values }, layer) => {
        const u = x * scale / size;
        const v = y * scale / size;
        const a = Math.floor(u);
        const b = Math.floor(v);
        const s = u - a;
        const t = v - b;
        const top = THREE.MathUtils.lerp(values[b * scale + a], values[b * scale + (a + 1) % scale], s);
        const bottom = THREE.MathUtils.lerp(values[((b + 1) % scale) * scale + a], values[((b + 1) % scale) * scale + (a + 1) % scale], s);
        grain += (THREE.MathUtils.lerp(top, bottom, t) - 0.5) * (95 / (layer + 1));
      });
      const i = (y * size + x) * 4;
      pixels.data.set([grain, grain * 0.98, grain * 0.94, 255], i);
    }
  }
  context.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d')!;
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.22, 'rgba(255,255,255,.36)');
  gradient.addColorStop(0.56, 'rgba(255,255,255,.075)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

function makeWorld(level: Level) {
  const random = randomFrom(level.walkable.length * 161);
  const walls: Block[] = [];
  const floors: Block[] = [];
  const trim: Block[] = [];
  const lamps: Lamp[] = [];
  const crystals: Lamp[] = [];
  const arches: { x: number; z: number; angle: number }[] = [];
  const block = (list: Block[], position: Block['position'], size: Block['size'], angle = 0) => {
    list.push({ position, size, angle, shade: 0.58 + random() * 0.4 });
  };

  level.walkable.forEach((cell, index) => {
    const { x, z } = cell;
    const wx = x * TILE;
    const wz = z * TILE;
    const mark = tileAt(level, x, z);
    const open = DIRECTIONS.filter(d => tileAt(level, x + d.x, z + d.z) !== '#');
    block(walls, [wx, HEIGHT + 0.08, wz], [TILE + 0.02, 0.16, TILE + 0.02]);
    const slab = TILE / 3;
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        block(floors, [wx + i * slab, -0.082 + random() * 0.018, wz + j * slab],
          [slab - 0.026 - random() * 0.03, 0.15, slab - 0.032], (random() - 0.5) * 0.018);
      }
    }
    DIRECTIONS.forEach((d, side) => {
      if (tileAt(level, x + d.x, z + d.z) !== '#') return;
      const angle = side * Math.PI / 2;
      const px = wx + d.x * (TILE / 2 + 0.075);
      const pz = wz + d.z * (TILE / 2 + 0.075);
      for (let row = 0; row < 6; row++) {
        const count = row % 2 ? 4 : 3;
        const width = TILE / count;
        for (let stone = 0; stone < count; stone++) {
          const offset = (stone + 0.5) * width - TILE / 2;
          block(walls, [px - d.z * offset, (row + 0.5) * HEIGHT / 6, pz + d.x * offset],
            [width - 0.024, HEIGHT / 6 - 0.025, 0.22 + random() * 0.095], angle);
        }
      }
      block(trim, [px - d.x * 0.14, 0.13, pz - d.z * 0.14], [TILE, 0.25, 0.23], angle);
      block(trim, [px - d.x * 0.09, 3.79, pz - d.z * 0.09], [TILE, 0.13, 0.18], angle);
    });
    const straight = open.length === 2 && open[0].x === -open[1].x && open[0].z === -open[1].z;
    if (straight && index % 3 === 0 || mark === 'S') {
      const angle = open[0].x ? Math.PI / 2 : 0;
      arches.push({ x: wx, z: wz, angle });
      for (const side of [-1, 1]) {
        for (let row = 0; row < 5; row++) {
          const offset = side * 2.00;
          block(trim, [wx + Math.cos(angle) * offset, (row + 0.5) * 0.52, wz - Math.sin(angle) * offset],
            [0.37, 0.5, 0.55], angle);
        }
      }
    }
    const wall = DIRECTIONS.find(d => tileAt(level, x + d.x, z + d.z) === '#');
    if (mark === 'A' || mark === 'S' || false) {
      const color = mark === 'A' || mark === 'S' ? AMBER : BLUE;
      const lamp = {
        x: wx + (wall?.x ?? -0.65) * 1.65, y: 0.68,
        z: wz + (wall?.z ?? 0.65) * 1.65, color, power: color === AMBER ? 14 : 10,
      };
      crystals.push(lamp);
      lamps.push(lamp);
    }
    if (mark === 'E' || mark === 'K' || mark === 'X') {
      lamps.push({ x: wx, z: wz, y: 1.48, color: mark === 'E' ? BLUE : mark === 'K' ? AMBER : 0xff5159, power: 13 });
    }
  });
  for (const room of level.rooms.filter(room => room.kind === 'refuge')) {
    lamps.push({ x: room.center.x * TILE, y: 2.4, z: room.center.z * TILE, color: 0xffdc94, power: 34 });
  }
  return { walls, floors, trim, lamps, crystals, arches };
}

function MasonryChunk({ blocks, material, geometry }: { blocks: Block[]; material: THREE.Material; geometry?: THREE.BufferGeometry }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const target = mesh.current!;
    const transform = new THREE.Object3D();
    const color = new THREE.Color();
    blocks.forEach((block, index) => {
      transform.position.set(...block.position);
      transform.scale.set(...block.size);
      transform.rotation.y = block.angle;
      transform.updateMatrix();
      target.setMatrixAt(index, transform.matrix);
      target.setColorAt(index, color.setScalar(block.shade));
    });
    target.instanceMatrix.needsUpdate = true;
    if (target.instanceColor) target.instanceColor.needsUpdate = true;
    target.computeBoundingSphere();
  }, [blocks]);
  return (
    <instancedMesh ref={mesh} args={[geometry, material, blocks.length]}>
      {!geometry && <boxGeometry />}
    </instancedMesh>
  );
}

function Masonry({ blocks, material, geometry }: { blocks: Block[]; material: THREE.Material; geometry?: THREE.BufferGeometry }) {
  const chunks = useMemo(() => {
    const groups = new Map<string, Block[]>();
    for (const block of blocks) {
      const key = Math.floor(block.position[0] / (TILE * 4)) + ',' + Math.floor(block.position[2] / (TILE * 4));
      const group = groups.get(key) ?? [];
      group.push(block);
      groups.set(key, group);
    }
    return [...groups.entries()];
  }, [blocks]);
  return <>{chunks.map(([key, chunk]) => <MasonryChunk key={key} blocks={chunk} material={material} geometry={geometry} />)}</>;
}

function archGeometry() {
  const outer = 2.15;
  const inner = 1.72;
  const start = 2.48;
  const stones: THREE.ExtrudeGeometry[] = [];
  const point = (radius: number, height: number, angle: number) => {
    const x = Math.cos(angle);
    return [radius * x, start + height * Math.pow(1 - Math.abs(x), 0.66)];
  };
  for (let segment = 0; segment < 14; segment++) {
    const from = segment * Math.PI / 14 + 0.0027;
    const to = (segment + 1) * Math.PI / 14 - 0.0027;
    const shape = new THREE.Shape();
    const a = point(outer, 1.52, from);
    shape.moveTo(a[0], a[1]);
    for (let step = 1; step <= 4; step++) {
      const p = point(outer, 1.52, THREE.MathUtils.lerp(from, to, step / 4));
      shape.lineTo(p[0], p[1]);
    }
    for (let step = 4; step >= 0; step--) {
      const p = point(inner, 1.12, THREE.MathUtils.lerp(from, to, step / 4));
      shape.lineTo(p[0], p[1]);
    }
    shape.closePath();
    const stone = new THREE.ExtrudeGeometry(shape, {
      depth: 0.49, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.013, bevelSegments: 1, steps: 1,
    });
    stone.translate(0, 0, -0.245);
    stones.push(stone);
  }
  const geometry = mergeGeometries(stones);
  stones.forEach(stone => stone.dispose());
  return geometry;
}

function Crystal({ lamp, glow, index }: { lamp: Lamp; glow: THREE.Texture; index: number }) {
  const shards = useMemo(() => {
    const random = randomFrom(9 + index * 237);
    return Array.from({ length: 6 }, (_, i) => {
      const height = i === 0 ? 0.69 : 0.16 + random() * 0.49;
      const x = (random() - 0.5) * 0.75;
      const z = (random() - 0.5) * 0.52;
      return { x, z, height, radius: 0.045 + height * 0.19, turn: (random() - 0.5) * 0.75 };
    });
  }, [index]);
  return (
    <group position={[lamp.x, 0.02, lamp.z]}>
      {shards.map((shard, i) => (
        <group key={i} position={[shard.x, shard.height * 0.44, shard.z]} rotation={[shard.turn, i, -shard.turn]}>
          <mesh>
            <cylinderGeometry args={[shard.radius * 0.7, shard.radius, shard.height * 0.82, 5]} />
            <meshStandardMaterial color={lamp.color} emissive={lamp.color} emissiveIntensity={0.55 + i * 0.10} roughness={0.23} flatShading />
          </mesh>
          <mesh position-y={shard.height * 0.55}>
            <coneGeometry args={[shard.radius * 0.7, shard.height * 0.29, 5]} />
            <meshStandardMaterial color="#fff3de" emissive={lamp.color} emissiveIntensity={0.85} roughness={0.25} flatShading />
          </mesh>
        </group>
      ))}
      <sprite position-y={0.39} scale={[2.35, 2.35, 1]}>
        <spriteMaterial map={glow} color={lamp.color} opacity={0.62} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <mesh rotation-x={-Math.PI / 2} position-y={0.018}>
        <planeGeometry args={[3.5, 3.5]} />
        <meshBasicMaterial map={glow} color={lamp.color} transparent opacity={0.19} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  );
}

function Dust({ level }: { level: Level }) {
  const particles = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const random = randomFrom(119);
    return new Float32Array(level.walkable.flatMap(({ x, z }) => Array.from({ length: 3 }, () => [
      x * TILE + (random() - 0.5) * 3.7, 0.25 + random() * 3.1, z * TILE + (random() - 0.5) * 3.7,
    ]).flat()));
  }, [level]);
  useFrame(({ clock }) => {
    if (particles.current) particles.current.position.y = Math.sin(clock.elapsedTime * 0.4) * 0.17;
  });
  return (
    <points ref={particles}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#a5dfff" size={0.025} transparent opacity={0.37} depthWrite={false} />
    </points>
  );
}

export const Environment = memo(function Environment({ level, collected, brightness, powered }: {
  level: Level; collected: ReadonlySet<string>; brightness: number; powered: boolean;
}) {
  const world = useMemo(() => makeWorld(level), [level]);
  const resources = useMemo(() => {
    const stone = stoneTexture();
    const glow = glowTexture();
    return {
      stone, glow, arch: archGeometry(),
      wall: new THREE.MeshStandardMaterial({ map: stone, bumpMap: stone, bumpScale: 0.13, color: '#747b82', roughness: 0.81 }),
      trim: new THREE.MeshStandardMaterial({ map: stone, bumpMap: stone, bumpScale: 0.1, color: '#a0a2a0', roughness: 0.73 }),
      floor: new THREE.MeshStandardMaterial({ map: stone, bumpMap: stone, bumpScale: 0.09, color: '#7e8490', roughness: 0.31, metalness: 0.22 }),
    };
  }, []);
  const archBlocks = useMemo(() => world.arches.map(arch => ({
    position: [arch.x, 0, arch.z] as [number, number, number], size: [1, 1, 1] as [number, number, number],
    angle: arch.angle, shade: 0.8,
  })), [world]);
  const dynamicLights = useRef<THREE.Group>(null);
  const previousCell = useRef('');
  useEffect(() => () => Object.values(resources).forEach(resource => resource.dispose()), [resources]);
  useEffect(() => { previousCell.current = ''; }, [world, collected]);
  useFrame(({ camera, clock }) => {
    const group = dynamicLights.current;
    if (!group) return;
    const key = `${Math.round(camera.position.x / 2)},${Math.round(camera.position.z / 2)}`;
    if (previousCell.current === key) return;
    previousCell.current = key;
    const nearest = world.lamps
      .filter(lamp => !collected.has(cellKey({ x: Math.round(lamp.x / TILE), z: Math.round(lamp.z / TILE) })))
      .map(lamp => ({ lamp, distance: (lamp.x - camera.position.x) ** 2 + (lamp.z - camera.position.z) ** 2 }))
      .sort((a, b) => a.distance - b.distance);
    group.children.forEach((child, i) => {
      const light = child as THREE.PointLight;
      const source = nearest[i]?.lamp;
      light.intensity = source ? source.power * (0.96 + Math.sin(clock.elapsedTime + i) * 0.035) : 0;
      if (!source) return;
      light.position.set(source.x, source.y, source.z);
      light.color.setHex(source.color);
    });
  });
  return (
    <>
      <color attach="background" args={['#050a13']} />
      <fogExp2 attach="fog" args={['#0a1726', 0.054]} />
      <hemisphereLight args={['#9ac8fa', '#6d4633', 0.095 * brightness]} />
      <directionalLight position={[2, 6, 4]} color="#345b92" intensity={0.055 * brightness} />
      <group ref={dynamicLights}>
        {Array.from({ length: 3 }, (_, i) => <pointLight key={i} intensity={0} distance={12} decay={2} />)}
      </group>
      <Masonry blocks={world.walls} material={resources.wall} />
      <Masonry blocks={world.floors} material={resources.floor} />
      <Masonry blocks={world.trim} material={resources.trim} />
      <Masonry blocks={archBlocks} geometry={resources.arch} material={resources.trim} />
      {world.crystals.map((lamp, i) => <Crystal key={i} lamp={lamp} glow={resources.glow} index={i} />)}
      <Doorway level={level} cell={level.exit} glow={resources.glow} locked={collected.size < level.seals.length || !powered} />
      {level.traps.map(cell => <Doorway key={cellKey(cell)} level={level} cell={cell} glow={resources.glow} trap />)}
      {level.seals.filter(cell => !collected.has(cellKey(cell))).map(cell => (
        <Seal key={cellKey(cell)} cell={cell} glow={resources.glow} />
      ))}
      <Dust level={level} />
    </>
  );
});

function Seal({ cell, glow }: { cell: Cell; glow: THREE.Texture }) {
  const gem = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!gem.current) return;
    gem.current.rotation.y = clock.elapsedTime * 0.8;
    gem.current.position.y = 1.25 + Math.sin(clock.elapsedTime * 1.7) * 0.11;
  });
  return (
    <group position={[cell.x * TILE, 0, cell.z * TILE]}>
      <mesh position-y={0.18}>
        <cylinderGeometry args={[0.52, 0.65, 0.36, 8]} />
        <meshStandardMaterial color="#565348" metalness={0.4} roughness={0.46} />
      </mesh>
      <group ref={gem} position-y={1.25}>
        <mesh scale-y={1.5}>
          <octahedronGeometry args={[0.28]} />
          <meshStandardMaterial color="#ffbd65" emissive="#ff9129" emissiveIntensity={2} roughness={0.24} />
        </mesh>
        <mesh rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.49, 0.013, 6, 40]} />
          <meshBasicMaterial color="#ffca79" />
        </mesh>
      </group>
      <sprite position-y={1.25} scale={[2.6, 2.6, 1]}>
        <spriteMaterial map={glow} color="#ffac5d" opacity={0.8} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
    </group>
  );
}

function Doorway({ level, cell, glow, locked, trap }: {
  level: Level; cell: Cell; glow: THREE.Texture; locked?: boolean; trap?: boolean;
}) {
  const pose = useMemo(() => portalPose(level, cell), [level, cell]);
  const color = trap ? '#ff5669' : locked ? '#db9551' : '#83e0ff';
  const shader = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({
    uTime: { value: 0 }, uColor: { value: new THREE.Color(color) },
  }), [color]);
  const outline = useMemo(() => {
    const points = [
      [-0.92, 0.06], [-0.92, 1.89], [-0.66, 2.42], [0, 3.01],
      [0.66, 2.42], [0.92, 1.89], [0.92, 0.06], [-0.92, 0.06],
    ].map(([x, y]) => new THREE.Vector3(x, y, 0.03));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.14), 54, 0.026, 6, false);
  }, []);
  useEffect(() => () => outline.dispose(), [outline]);
  useFrame(({ clock }) => {
    if (shader.current) shader.current.uniforms.uTime.value = clock.elapsedTime;
  });
  return (
    <group position={[pose.x, 0, pose.z]} rotation-y={pose.angle}>
      <mesh geometry={outline}>
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh geometry={outline} scale={[1.16, 1.06, 1]} position-z={-0.014}>
        <meshBasicMaterial color={color} transparent opacity={0.32} />
      </mesh>
      <mesh position={[0, 1.53, 0.011]}>
        <planeGeometry args={[1.89, 3.04]} />
        <shaderMaterial ref={shader} uniforms={uniforms} transparent depthWrite={false} side={THREE.DoubleSide}
          vertexShader={`
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
            }
          `}
          fragmentShader={`
            varying vec2 vUv;
            uniform float uTime;
            uniform vec3 uColor;
            void main() {
              float halfWidth = min(.49, (1. - vUv.y) * 1.42);
              float edge = halfWidth - abs(vUv.x - .5);
              if (edge < 0.) discard;
              float ray = pow(.5 + .5*sin(vUv.x*44. + vUv.y*6. + sin(vUv.y*14. - uTime)*1.4 + uTime*.7), 4.);
              float ripple = .5 + .5*sin(vUv.y*41. - uTime*2.5);
              float rim = exp(-edge*33.);
              gl_FragColor = vec4(uColor, .15 + ray*.28 + ripple*.08 + rim*.26);
              #include <colorspace_fragment>
            }
          `}
        />
      </mesh>
      <mesh position={[0, 1.48, 0.055]} rotation-z={Math.PI / 4}>
        <torusGeometry args={[0.25, 0.013, 5, 4]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <sprite position={[0, 1.5, 0.16]} scale={[4.8, 5.3, 1]}>
        <spriteMaterial map={glow} color={color} opacity={0.59} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </group>
  );
}
