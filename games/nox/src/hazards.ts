import { DIRECTIONS, TILE, cellAt, cellKey, distanceField, tileAt, type Cell, type Level } from './levels';

export type TrapKind = 'wire' | 'plate' | 'fragile' | 'snare';
export type Hazard = {
  id: string;
  kind: TrapKind;
  x: number;
  z: number;
  angle: number;
  armed: boolean;
  triggered: boolean;
  inside: boolean;
  timer: number;
};
export type HazardEvent = { kind: TrapKind; x: number; z: number; source: 'foot' | 'shot'; message: string };

export class Hazards {
  readonly traps: Hazard[];
  readonly events: HazardEvent[] = [];
  trapped: Hazard | null = null;
  release = 0;
  stumble = 0;
  fall = 0;
  damage = 0;

  constructor(level: Level, seed: number, occupied: ReadonlySet<string>) {
    const distance = distanceField(level, level.start);
    let value = (seed + 1) * 91771;
    const random = () => {
      value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
      return value / 4294967296;
    };
    const pool = level.walkable.filter(cell => tileAt(level, cell.x, cell.z) === '.' &&
      (distance.get(cellKey(cell)) ?? 0) >= 8 && !occupied.has(cellKey(cell)) &&
      !level.rooms.some(room => Math.abs(room.center.x - cell.x) <= 2 && Math.abs(room.center.z - cell.z) <= 2) &&
      DIRECTIONS.filter(d => tileAt(level, cell.x + d.x, cell.z + d.z) !== '#').length === 2);
    for (let i = pool.length - 1; i > 0; i--) {
      const other = Math.floor(random() * (i + 1));
      [pool[i], pool[other]] = [pool[other], pool[i]];
    }
    const chosen: Cell[] = [];
    const kinds: TrapKind[] = ['wire', 'plate', 'fragile', 'snare'];
    this.traps = [];
    for (const cell of pool) {
      if (chosen.length >= 4 + (seed % 2)) break;
      if (chosen.some(previous => Math.abs(previous.x - cell.x) + Math.abs(previous.z - cell.z) < 4)) continue;
      const northSouth = tileAt(level, cell.x, cell.z - 1) !== '#' && tileAt(level, cell.x, cell.z + 1) !== '#';
      const eastWest = tileAt(level, cell.x - 1, cell.z) !== '#' && tileAt(level, cell.x + 1, cell.z) !== '#';
      // Grates span a straight corridor, leaving the pressure plate outside the closing plane.
      const kind = kinds[chosen.length % kinds.length];
      if (kind === 'plate' && !northSouth && !eastWest) continue;
      chosen.push(cell);
      this.traps.push({ id: 'hazard-' + chosen.length, kind, x: cell.x * TILE, z: cell.z * TILE,
        angle: northSouth ? 0 : Math.PI / 2, armed: true, triggered: false, inside: false, timer: 0 });
    }
  }

  blocks(x: number, z: number) {
    return this.traps.some(trap => {
      if (trap.kind !== 'plate' || trap.timer <= 0) return false;
      const dx = x - trap.x;
      const dz = z - trap.z;
      const across = dx * Math.cos(trap.angle) - dz * Math.sin(trap.angle);
      const along = dx * Math.sin(trap.angle) + dz * Math.cos(trap.angle);
      return Math.abs(across) < 1.96 && Math.abs(along - TILE * 0.43) < 0.35;
    });
  }

  activate(trap: Hazard, source: 'foot' | 'shot') {
    if (!trap.armed) return false;
    trap.armed = false;
    trap.triggered = true;
    trap.timer = trap.kind === 'plate' ? 7 : trap.kind === 'wire' ? 1.5 : 0;
    const messages: Record<TrapKind, string> = {
      wire: 'O fio acionou os sinos. Algo pode ter ouvido.',
      plate: 'A grade caiu. Ela abre em sete segundos. Procure uma passagem ou recue.',
      fragile: 'As tábuas cederam.',
      snare: source === 'foot' ? 'Sua perna ficou presa. Segure F para se soltar!' : 'A armadilha mecânica foi desarmada.',
    };
    this.events.push({ kind: trap.kind, x: trap.x, z: trap.z, source, message: messages[trap.kind] });
    if (source === 'foot' && trap.kind === 'snare') { this.trapped = trap; this.release = 0; }
    return true;
  }

  tick(dt: number, player: { x: number; z: number }, running: boolean, holding: boolean, protectedPlayer: boolean) {
    this.damage = 0;
    this.stumble = Math.max(0, this.stumble - dt);
    this.fall = Math.max(0, this.fall - dt);
    if (this.trapped) {
      this.release = holding ? Math.min(1, this.release + dt / 1.8) : Math.max(0, this.release - dt * 0.5);
      if (this.release >= 1) { this.trapped = null; this.release = 0; }
    }
    for (const trap of this.traps) {
      trap.timer = Math.max(0, trap.timer - dt);
      const inside = !protectedPlayer && Math.hypot(player.x - trap.x, player.z - trap.z) < 1.18;
      if (trap.kind === 'plate' && !trap.timer && !inside) trap.armed = true;
      if (inside && !trap.inside) {
        if (trap.kind === 'fragile') {
          if (running || trap.triggered) {
            if (trap.triggered) this.events.push({ kind: 'fragile', x: trap.x, z: trap.z, source: 'foot', message: 'Você pisou no piso quebrado.' });
            this.activate(trap, 'foot');
            this.damage += 12;
            this.stumble = 0.7;
            this.fall = 1;
          }
        } else this.activate(trap, 'foot');
      } else if (inside && running && trap.kind === 'fragile' && !trap.triggered) {
        this.activate(trap, 'foot');
        this.damage += 12;
        this.stumble = 0.7;
        this.fall = 1;
      }
      trap.inside = inside;
    }
  }

  get blockedMovement() { return Boolean(this.trapped) || this.stumble > 0; }
  get escapeProgress() { return this.trapped ? Math.round(this.release * 100) : 0; }
}

export const occupiedCells = (positions: { x: number; z: number }[]) =>
  new Set(positions.map(position => cellKey(cellAt(position.x, position.z))));
