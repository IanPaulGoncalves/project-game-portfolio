import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Environment } from './environment';
import { footstep, updateGameplayAudio, updateSpatialAudio, resetRunAudio } from './audio';
import { SurvivalScene } from './survival-scene';
import { HorrorScene } from './horror-scene';
import { Survival, type SurvivalHud, type SurvivalNotice } from './survival';
import { DIRECTIONS, TILE, cellAt, cellKey, portalPose, tileAt, type Cell, type Level } from './levels';

export type Input = { keys: Set<string>; lookX: number; lookY: number; pulse: boolean; interact: boolean; attack: boolean; flashlight: boolean; reloadBattery: boolean; code: string | null };
export type Settings = { brightness: number; sensitivity: number; volume: number; motion: boolean; quality: 'auto' | 'low' | 'high' };
export type Run = { id: number; level: number; attempts: number };
export type Result = { seconds: number; pulses: number; attempts: number; kills?: number; mapRevision?: number };
export type GameEvent =
  | { type: 'ready' }
  | { type: 'pulse'; left: number; duration: number }
  | { type: 'seal'; count: number }
  | { type: 'trap' }
  | { type: 'locked' }
  | { type: 'empty' }
  | { type: 'survival'; hud: SurvivalHud }
  | { type: 'notice'; notice: SurvivalNotice }
  | { type: 'caught' }
  | { type: 'performance'; fps: number; calls: number; triangles: number; resolution: number }
  | { type: 'finish'; result: Result };

type Props = {
  level: Level;
  run: Run;
  input: Input;
  active: boolean;
  settings: Settings;
  onEvent: (event: GameEvent) => void;
};

export function Labyrinth(props: Props) {
  return (
    <Canvas
      frameloop={props.active ? 'always' : 'demand'}
      camera={{ fov: 68, near: 0.06, far: 46 }}
      dpr={[0.8, 1.25]}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      fallback={<div className="webgl-error">Ative a aceleração gráfica do navegador para jogar em 3D.</div>}
      onCreated={({ gl }) => {
        gl.domElement.setAttribute('aria-hidden', 'true');
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.14;
      }}
    >
      <Explorer key={props.run.id} {...props} />
      <AdaptiveQuality settings={props.settings} onEvent={props.onEvent} active={props.active} />
    </Canvas>
  );
}

function Explorer({ level, run, input, active, settings, onEvent }: Props) {
  const camera = useThree(state => state.camera);
  const { gl, scene } = useThree();
  const [collected, setCollected] = useState<ReadonlySet<string>>(() => new Set());
  const [trail, setTrail] = useState<Cell[]>([]);
  const elapsed = useRef(0);
  const remaining = useRef(level.charges);
  const attempts = useRef(run.attempts);
  const pulseLeft = useRef(0);
  const ended = useRef(false);
  const lastPortal = useRef('');
  const stride = useRef(0);
  const lamp = useRef<THREE.PointLight>(null);
  const flashlight = useRef<THREE.SpotLight>(null);
  const flashlightTarget = useMemo(() => new THREE.Object3D(), []);
  const beamTarget = useMemo(() => new THREE.Vector3(), []);
  const [powered, setPowered] = useState(!level.powerRequired);
  const player = useRef({ x: 0, z: 0, yaw: 0, pitch: 0 });
  const portals = useMemo(() => [level.exit, ...level.traps].map(cell => ({ cell, ...portalPose(level, cell) })), [level]);
  const world = useMemo(() => new Survival(level, run.level, run.id), [level, run.level, run.id]);
  const hudTimer = useRef(0);
  const previousHud = useRef('');
  const stepDistance = useRef(0);

  useEffect(() => { resetRunAudio(); }, [world]);
  useEffect(() => () => updateGameplayAudio({ chasing: false, running: false, hidden: false }), []);

  function spawn() {
    const { x, z } = level.start;
    const forward = DIRECTIONS.find(d => tileAt(level, x + d.x, z + d.z) !== '#') ?? DIRECTIONS[0];
    const yaw = Math.atan2(-forward.x, -forward.z);
    player.current = { x: x * TILE - forward.x * 0.65, z: z * TILE - forward.z * 0.65, yaw, pitch: -0.035 };
    camera.position.set(player.current.x, 1.64, player.current.z);
    camera.rotation.set(-0.035, yaw, 0, 'YXZ');
    lastPortal.current = '';
  }

  useEffect(spawn, [camera, level]);
  useEffect(() => {
    let cancelled = false;
    void gl.compileAsync(scene, camera).then(() => {
      if (!cancelled) onEvent({ type: 'ready' });
    }).catch(() => {
      if (!cancelled) onEvent({ type: 'ready' });
    });
    return () => { cancelled = true; };
  }, [gl, scene, camera]);

  useFrame(({ scene }, delta) => {
    const dt = Math.min(delta, 0.04);
    const actor = player.current;
    if (active && !ended.current) {
      elapsed.current += dt;
      const keys = input.keys;
      const blocked = world.hidden || world.hazards.blockedMovement;
      const forward = blocked ? 0 : Number(keys.has('w') || keys.has('arrowup')) - Number(keys.has('s') || keys.has('arrowdown'));
      const side = blocked ? 0 : Number(keys.has('d')) - Number(keys.has('a'));
      const turn = Number(keys.has('arrowleft')) - Number(keys.has('arrowright'));
      const movement = Math.hypot(forward, side);
      actor.yaw += turn * dt * 1.9 - input.lookX * settings.sensitivity * 0.0026;
      actor.pitch = THREE.MathUtils.clamp(actor.pitch - input.lookY * settings.sensitivity * 0.0026, -1.15, 1.15);
      input.lookX = input.lookY = 0;

      const before = { x: actor.x, z: actor.z };
      const wantsSprint = keys.has('shift') && world.canSprint;
      if (movement) {
        const step = dt * (wantsSprint ? 7.4 : 4.55) / movement;
        const x = actor.x + step * (side * Math.cos(actor.yaw) - forward * Math.sin(actor.yaw));
        const z = actor.z + step * (-side * Math.sin(actor.yaw) - forward * Math.cos(actor.yaw));
        if (world.canMove(x, actor.z)) actor.x = x;
        if (world.canMove(actor.x, z)) actor.z = z;
      }
      const moved = Math.hypot(actor.x - before.x, actor.z - before.z);
      const running = wantsSprint && moved > 0.001;
      if (moved > 0.001) {
        stride.current += dt * (running ? 17 : 11);
        stepDistance.current += moved;
        if (stepDistance.current >= (running ? 2.05 : 1.6)) {
          footstep(running);
          stepDistance.current = 0;
        }
      } else stepDistance.current = 0;
      if (input.interact) {
        input.interact = false;
        world.interact(actor);
      }
      if (input.attack) {
        input.attack = false;
        world.shoot(actor);
      }
      if (input.flashlight) {
        input.flashlight = false;
        world.toggleFlashlight();
      }
      if (input.reloadBattery) {
        input.reloadBattery = false;
        world.replaceBattery();
      }
      if (input.code !== null) {
        world.unlockLocker(input.code, actor);
        input.code = null;
      }
      world.tick(dt, actor, running, keys.has('f'));
      if (world.powered !== powered) {
        setPowered(world.powered);
        if (pulseLeft.current > 0) setTrail(world.route(cellAt(actor.x, actor.z), collected));
      }
      updateGameplayAudio({ chasing: world.chasing && !world.safe, running, hidden: Boolean(world.hidden) });
      for (const notice of world.notices.splice(0)) onEvent({ type: 'notice', notice });
      hudTimer.current -= dt;
      if (hudTimer.current <= 0) {
        hudTimer.current = 0.1;
        const hud = world.snapshot(actor);
        const signature = JSON.stringify(hud);
        if (signature !== previousHud.current) {
          previousHud.current = signature;
          onEvent({ type: 'survival', hud });
        }
      }
      if (!world.health) {
        ended.current = true;
        onEvent({ type: 'caught' });
        return;
      }
      if (world.hidden) actor.pitch = THREE.MathUtils.clamp(actor.pitch, -0.35, 0.35);
      const bob = settings.motion && moved > 0.001 ? Math.sin(stride.current) * (running ? 0.048 : 0.025) : 0;
      const stumble = -Math.sin((1 - world.hazards.fall) * Math.PI) * 0.6;
      camera.position.set(actor.x, (world.hidden?.kind === 'chest' ? 0.86 : 1.64) + bob + stumble, actor.z);
      camera.rotation.set(actor.pitch, actor.yaw, 0, 'YXZ');
      updateSpatialAudio({ x: actor.x, y: camera.position.y, z: actor.z, yaw: actor.yaw, pitch: actor.pitch },
        world.creatures, dt, world.phantom, moved > 0.001);
      if (camera instanceof THREE.PerspectiveCamera) {
        const targetFov = running && settings.motion ? 74 : 68;
        if (Math.abs(camera.fov - targetFov) > 0.01) {
          camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7, dt);
          camera.updateProjectionMatrix();
        }
      }
      const current = cellAt(actor.x, actor.z);
      const nearCenter = Math.hypot(actor.x - current.x * TILE, actor.z - current.z * TILE) < 1.1;
      const key = cellKey(current);
      const mark = tileAt(level, current.x, current.z);

      if (pulseLeft.current > 0) {
        pulseLeft.current = Math.max(0, pulseLeft.current - dt);
        if (pulseLeft.current === 0) setTrail([]);
      }
      if (input.pulse) {
        input.pulse = false;
        if (world.hidden) {
          onEvent({ type: 'notice', notice: { kind: 'empty', message: 'Saia do esconderijo para emitir um pulso.' } });
        } else if (remaining.current === 0) {
          onEvent({ type: 'empty' });
        } else if (pulseLeft.current <= 0.15) {
          remaining.current--;
          pulseLeft.current = level.duration;
          setTrail(world.route(current, collected));
          world.makeNoise(actor, 17);
          onEvent({ type: 'pulse', left: remaining.current, duration: level.duration });
        }
      }

      if (!world.hidden && nearCenter && mark === 'K' && !collected.has(key)) {
        const next = new Set(collected).add(key);
        setCollected(next);
        if (pulseLeft.current > 0) setTrail(world.route(current, next));
        onEvent({ type: 'seal', count: next.size });
      }
      const portal = portals.find(portal => Math.hypot(actor.x - portal.x, actor.z - portal.z) < 0.90);
      const portalKey = portal ? cellKey(portal.cell) : '';
      if (!portal) lastPortal.current = '';
      if (!world.hidden && portal && lastPortal.current !== portalKey) {
        if (tileAt(level, portal.cell.x, portal.cell.z) === 'X') {
          attempts.current++;
          pulseLeft.current = 0;
          setTrail([]);
          spawn();
          onEvent({ type: 'trap' });
        } else {
          lastPortal.current = portalKey;
          if (collected.size === level.seals.length && world.powered) {
            ended.current = true;
            onEvent({
              type: 'finish',
              result: { seconds: Math.ceil(elapsed.current), attempts: attempts.current, pulses: level.charges - remaining.current, kills: world.kills, mapRevision: 4 },
            });
          } else {
            onEvent({ type: 'notice', notice: { kind: 'room', message: !world.powered ?
              'O portal está sem energia. Procure o gerador em uma das salas.' : 'Encontre os selos para abrir o portal.' } });
          }
        }
      }
    }

    const pulse = Math.min(1, pulseLeft.current * 1.8);
    if (lamp.current) {
      lamp.current.position.copy(camera.position);
      lamp.current.position.y -= 0.2;
      lamp.current.intensity = 0.65 * settings.brightness + pulse * 26;
    }
    if (flashlight.current) {
      flashlight.current.position.copy(camera.position);
      camera.getWorldDirection(beamTarget);
      flashlightTarget.position.copy(camera.position).addScaledVector(beamTarget, 12);
      flashlightTarget.updateMatrixWorld();
      flashlight.current.intensity = world.flashlight && world.battery > 0 && !world.hidden ?
        125 * settings.brightness * (world.battery < 15 ? 0.7 + Math.sin(world.time * 19) * 0.12 : 1) : 0;
    }
    if (scene.fog instanceof THREE.FogExp2) scene.fog.density = 0.055 - pulse * 0.019;
  }, -1);

  return (
    <>
      <Environment level={level} collected={collected} brightness={settings.brightness} powered={powered} />
      <SurvivalScene world={world} />
      <HorrorScene world={world} />
      <pointLight ref={lamp} color="#91c9ff" distance={15} decay={2} />
      <primitive object={flashlightTarget} />
      <spotLight ref={flashlight} target={flashlightTarget} color="#f0e5d2" intensity={0}
        angle={0.48} penumbra={0.65} distance={25} decay={1.6} />
      {trail.length > 0 && <PulseTrail route={trail} left={pulseLeft} duration={level.duration} />}
    </>
  );
}

function AdaptiveQuality({ settings, onEvent, active }: Pick<Props, 'settings' | 'onEvent' | 'active'>) {
  const { gl, setDpr } = useThree();
  const sample = useRef({ time: 0, frames: 0, stable: 0 });
  useEffect(() => {
    const ratio = settings.quality === 'low' ? 0.8 : settings.quality === 'high' ? 1.5 : 1.25;
    setDpr(Math.min(window.devicePixelRatio, ratio));
    sample.current = { time: 0, frames: 0, stable: 0 };
  }, [settings.quality, setDpr]);
  useFrame((_, delta) => {
    if (!active || delta > 0.25) { sample.current.time = 0; sample.current.frames = 0; return; }
    const stats = sample.current;
    stats.time += delta;
    stats.frames++;
    if (stats.time < 2) return;
    const average = stats.time / stats.frames;
    const ratio = gl.getPixelRatio();
    if (settings.quality === 'auto') {
      if (average > 0.023 && ratio > 0.8) {
        setDpr(Math.max(0.8, ratio - 0.15));
        stats.stable = 0;
      } else if (average < 0.016) {
        stats.stable += stats.time;
        if (stats.stable > 12 && ratio < Math.min(1.25, window.devicePixelRatio)) {
          setDpr(Math.min(1.25, window.devicePixelRatio, ratio + 0.1));
          stats.stable = 0;
        }
      } else stats.stable = 0;
    }
    onEvent({ type: 'performance', fps: Math.round(1 / average), calls: gl.info.render.calls,
      triangles: gl.info.render.triangles, resolution: gl.getPixelRatio() });
    stats.time = 0;
    stats.frames = 0;
  });
  return null;
}

function PulseTrail({ route, left, duration }: { route: Cell[]; left: { current: number }; duration: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const material = useRef<THREE.MeshBasicMaterial>(null);
  const points = useMemo(() => route.slice(0, -1).flatMap((cell, index) => {
    const next = route[index + 1];
    return Array.from({ length: 2 }, (_, i) => ({
      x: THREE.MathUtils.lerp(cell.x, next.x, (i + 0.25) / 2) * TILE,
      z: THREE.MathUtils.lerp(cell.z, next.z, (i + 0.25) / 2) * TILE,
      yaw: Math.atan2(next.x - cell.x, next.z - cell.z),
    }));
  }), [route]);
  const arrow = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.23, -0.13);
    shape.lineTo(0, 0.12);
    shape.lineTo(0.23, -0.13);
    shape.lineTo(0.23, -0.02);
    shape.lineTo(0, 0.24);
    shape.lineTo(-0.23, -0.02);
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  }, []);
  useEffect(() => () => arrow.dispose(), [arrow]);
  useEffect(() => {
    const target = mesh.current;
    if (!target) return;
    const transform = new THREE.Object3D();
    points.forEach((point, i) => {
      transform.position.set(point.x, 0.022, point.z);
      transform.rotation.set(Math.PI / 2, point.yaw, 0, 'YXZ');
      transform.updateMatrix();
      target.setMatrixAt(i, transform.matrix);
    });
    target.instanceMatrix.needsUpdate = true;
    target.computeBoundingSphere();
  }, [points]);
  useFrame(() => {
    if (material.current) material.current.opacity = Math.min(1, (duration - left.current) * 4) * Math.min(0.9, left.current * 1.4);
  });
  return <instancedMesh ref={mesh} args={[arrow, undefined, points.length]}>
    <meshBasicMaterial ref={material} color="#76e3ff" transparent opacity={0} side={THREE.DoubleSide} depthWrite={false} />
  </instancedMesh>;
}
