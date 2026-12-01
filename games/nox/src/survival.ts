import { Hazards, occupiedCells } from './hazards';
import { chapterEntry, lockerCode, recordingText, type JournalEntry } from './story';
import { DIRECTIONS, TILE, canStand, cellAt, cellKey, findPath, findRoute, distanceField, tileAt, type Cell, type Level } from './levels';

export type Position = { x: number; z: number };
export type Actor = Position & { yaw: number; pitch: number };
export type Hideout = Position & { id: string; angle: number; kind: 'wardrobe' | 'chest'; cell: Cell };
export type Supply = Position & { id: string; kind: 'weapon' | 'ammo' | 'battery'; taken: boolean };
export type Creature = Position & {
  id: string;
  kind: 'crawler' | 'watcher';
  home: Cell;
  health: number;
  mode: 'dormant' | 'patrol' | 'chase' | 'search' | 'dead';
  yaw: number;
  lastSeen: Position;
  memory: number;
  witnessedHide: string | null;
  path: Cell[];
  repath: number;
  attackCooldown: number;
  stagger: number;
  patrolTarget: Cell;
  senseTimer: number;
  canSee: boolean;
  direct: boolean;
};
export type SurvivalHud = {
  health: number;
  stamina: number;
  ammo: number;
  armed: boolean;
  hidden: 'wardrobe' | 'chest' | null;
  chasing: boolean;
  running: boolean;
  prompt: string;
  kills: number;
  flashlight: boolean;
  battery: number;
  packs: number;
  powered: boolean;
  room: string;
  safe: boolean;
  fuses: number;
  requiredFuses: number;
  escape: number;
  trapped: boolean;
};
export type SurvivalNotice = {
  kind: 'found' | 'hide' | 'emerge' | 'alert' | 'safe' | 'damage' | 'shot' | 'hit' | 'kill' | 'empty' | 'omen' | 'switch' | 'battery' | 'room' | 'wire' | 'plate' | 'fragile' | 'snare' | 'code' | 'code-error' | 'recording';
  message: string;
  position?: Position;
  entry?: JournalEntry;
  hurt?: boolean;
};

export function pathBetween(level: Level, start: Cell, target: Cell) {
  return findPath(level, start, [target]);
}

export function lineOfSight(level: Level, from: Position, to: Position) {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.45);
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    const x = Math.round((from.x + (to.x - from.x) * t) / TILE);
    const z = Math.round((from.z + (to.z - from.z) * t) / TILE);
    if (tileAt(level, x, z) === '#') return false;
  }
  return true;
}

function propPose(level: Level, cell: Cell, offset = 1.62) {
  const wall = [...DIRECTIONS].reverse().find(d => tileAt(level, cell.x + d.x, cell.z + d.z) === '#') ?? DIRECTIONS[3];
  return {
    x: cell.x * TILE + wall.x * offset,
    z: cell.z * TILE + wall.z * offset,
    angle: Math.atan2(-wall.x, -wall.z),
  };
}

export type RoomStation = Position & {
  id: string;
  kind: 'cache' | 'journal' | 'generator' | 'rest' | 'locker';
  angle: number;
  used: boolean;
};

export function survivalLayout(level: Level, index: number) {
  const distances = distanceField(level, level.start);
  const route = pathBetween(level, level.start, level.exit);
  const maximum = Math.max(...distances.values());
  const walls = level.walkable.filter(cell => tileAt(level, cell.x, cell.z) === '.' &&
    DIRECTIONS.some(d => tileAt(level, cell.x + d.x, cell.z + d.z) === '#'));
  const hideCells = [route[5], route[Math.floor(route.length * 0.35)], route[Math.floor(route.length * 0.65)]]
    .filter((cell): cell is Cell => Boolean(cell))
    .filter((cell, i, cells) => tileAt(level, cell.x, cell.z) !== 'E' &&
      tileAt(level, cell.x, cell.z) !== 'K' && cells.findIndex(other => cellKey(other) === cellKey(cell)) === i);
  for (const room of level.rooms) {
    const cell = { x: room.center.x + 1, z: room.center.z };
    if (tileAt(level, cell.x, cell.z) === '.') hideCells.push(cell);
  }
  const hideouts: Hideout[] = hideCells.map((cell, i) => ({
    ...propPose(level, cell), cell, id: 'hide-' + i, kind: i % 2 ? 'chest' : 'wardrobe',
  }));
  const occupied = new Set([...hideCells, ...level.rooms.map(room => room.station)].map(cellKey));
  const supplies: Supply[] = [];
  const eligible = walls.filter(cell => !occupied.has(cellKey(cell)) &&
    (distances.get(cellKey(cell)) ?? 0) >= Math.max(12, maximum * 0.38));
  // Some chapters center on evasion, while weapon placement varies across the explored portion.
  if (index % 4 !== 2 && eligible.length) {
    const cell = eligible[(index * 17 + Math.floor(eligible.length * 0.37)) % eligible.length];
    supplies.push({ ...propPose(level, cell, 1.15), id: 'weapon', kind: 'weapon', taken: false });
    occupied.add(cellKey(cell));
  }
  const ammoCell = eligible.find(cell => !occupied.has(cellKey(cell)) &&
    (distances.get(cellKey(cell)) ?? 0) > maximum * 0.7);
  if (ammoCell && supplies.some(supply => supply.kind === 'weapon')) {
    supplies.push({ ...propPose(level, ammoCell, 1.02), id: 'ammo', kind: 'ammo', taken: false });
    occupied.add(cellKey(ammoCell));
  }
  const batteryTargets = [3, maximum * 0.22, maximum * 0.45, maximum * 0.68, maximum * 0.85];
  for (const [i, target] of batteryTargets.entries()) {
    const candidate = walls.filter(cell => !occupied.has(cellKey(cell)))
      .sort((a, b) => Math.abs((distances.get(cellKey(a)) ?? 0) - target) -
        Math.abs((distances.get(cellKey(b)) ?? 0) - target))[0];
    if (!candidate) continue;
    supplies.push({ ...propPose(level, candidate, 1.0), id: 'battery-' + i, kind: 'battery', taken: false });
    occupied.add(cellKey(candidate));
  }
  const stations: RoomStation[] = level.rooms.map(room => ({
    ...propPose(level, room.station, 0.9),
    id: room.id, kind: room.kind === 'workshop' ? 'cache' : room.kind === 'archive' ? 'journal' : room.kind === 'refuge' ? 'rest' : 'generator', used: false,
  }));
  const archive = level.rooms.find(room => room.kind === 'archive');
  if (archive) stations.push({ ...propPose(level, { x: archive.center.x, z: archive.center.z - 1 }, 1.1),
    id: 'locker', kind: 'locker', used: false });
  const home = route[Math.floor(route.length * 0.7)] ?? level.exit;
  return { hideouts, supplies, stations, homes: index >= 5 ? [home, level.rooms[1].center] : [home] };
}

export class Survival {
  readonly hideouts: Hideout[];
  readonly supplies: Supply[];
  readonly creatures: Creature[];
  readonly notices: SurvivalNotice[] = [];
  readonly stations: RoomStation[];
  readonly hazards: Hazards;
  readonly safeCells = new Set<string>();
  safe = false;
  fuses = 0;
  readonly requiredFuses: number;
  phantom: { kind: 'shadow' | 'door' | 'footsteps'; x: number; z: number; angle: number; life: number; duration: number } | null = null;
  private nextFalseEvent = 13;
  private falseEventCount = 0;
  private lastPosition: Position | null = null;
  moving = false;
  flashlight = true;
  battery = 100;
  packs = 0;
  powered = false;
  private visited = new Set<string>();
  private breadcrumbs: Cell[] = [];
  private lastCell = '';
  private directorTimer = 0;
  health = 100;
  stamina = 100;
  ammo = 0;
  armed = false;
  hidden: Hideout | null = null;
  chasing = false;
  running = false;
  kills = 0;
  time = 0;
  shotCooldown = 0;
  muzzle = 0;
  hurt = 0;
  private exhausted = false;
  private recoveryDelay = 0;
  private lastSound = 0;
  private exitPosition: Actor | null = null;

  constructor(readonly level: Level, readonly index: number, readonly seed = 0) {
    const layout = survivalLayout(level, index);
    this.hideouts = layout.hideouts;
    this.stations = layout.stations;
    this.powered = !level.powerRequired;
    this.supplies = layout.supplies;
    this.requiredFuses = level.powerRequired ? 2 : 0;
    for (const room of level.rooms.filter(room => room.kind === 'refuge')) {
      for (let z = room.center.z - 1; z <= room.center.z + 1; z++)
        for (let x = room.center.x - 1; x <= room.center.x + 1; x++) this.safeCells.add(cellKey({ x, z }));
    }
    this.hazards = new Hazards(level, seed + index * 31, occupiedCells([...layout.hideouts, ...layout.supplies, ...layout.stations]));
    this.nextFalseEvent += (seed * 7 + index * 3) % 8;
    this.creatures = layout.homes.map((home, i) => ({
      id: 'creature-' + i, kind: (index + i) % 2 ? 'watcher' : 'crawler',
      x: home.x * TILE, z: home.z * TILE, home, health: (index + i) % 2 ? 3 : 2,
      mode: 'dormant', yaw: 0, lastSeen: { x: home.x * TILE, z: home.z * TILE },
      memory: 0, witnessedHide: null, path: [], repath: 0, attackCooldown: 1.2,
      stagger: 0, patrolTarget: home, senseTimer: 0, canSee: false, direct: false,
    }));
  }

  get canSprint() { return this.stamina > 0 && !this.exhausted && !this.hidden && !this.hazards.blockedMovement; }

  isSafe(position: Position) {
    return this.safeCells.has(cellKey(cellAt(position.x, position.z)));
  }

  canCreatureMove(x: number, z: number) {
    return this.canMove(x, z) && !this.isSafe({ x, z });
  }

  route(start: Cell, collected: ReadonlySet<string>) {
    if (this.level.seals.some(seal => !collected.has(cellKey(seal)))) return findRoute(this.level, start, collected);
    if (!this.powered) {
      const generator = this.level.rooms.find(room => room.kind === 'generator');
      const missing = this.stations.filter(station => (station.kind === 'cache' || station.kind === 'journal') && !station.used);
      if (this.fuses < this.requiredFuses && missing.length) {
        return findPath(this.level, start, missing.map(station => cellAt(station.x, station.z)));
      }
      if (generator) return pathBetween(this.level, start, generator.station);
    }
    return pathBetween(this.level, start, this.level.exit);
  }

  canMove(x: number, z: number) {
    if (!canStand(this.level, x, z) || this.hazards.blocks(x, z)) return false;
    const sheltersClear = this.hideouts.every(hideout => {
      const dx = x - hideout.x;
      const dz = z - hideout.z;
      const localX = dx * Math.cos(hideout.angle) - dz * Math.sin(hideout.angle);
      const localZ = dx * Math.sin(hideout.angle) + dz * Math.cos(hideout.angle);
      return Math.abs(localX) > 0.87 || Math.abs(localZ) > 0.72;
    });
    return sheltersClear && this.stations.every(station => {
      const dx = x - station.x;
      const dz = z - station.z;
      const localX = dx * Math.cos(station.angle) - dz * Math.sin(station.angle);
      const localZ = dx * Math.sin(station.angle) + dz * Math.cos(station.angle);
      return Math.abs(localX) > 0.88 || Math.abs(localZ) > 0.69;
    });
  }

  private nearby(player: Position) {
    const objects = [
      ...this.supplies.filter(supply => !supply.taken),
      ...this.hideouts,
      ...this.stations,
    ];
    return objects.filter(object => Math.hypot(object.x - player.x, object.z - player.z) < ('used' in object ? 3 : 2.15) &&
      lineOfSight(this.level, player, object))
      .sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z))[0];
  }

  snapshot(player: Position): SurvivalHud {
    const nearby = this.nearby(player);
    let prompt = '';
    if (this.hazards.trapped) prompt = 'Segure F para se soltar';
    else if (this.hidden) prompt = 'Sair do esconderijo';
    else if (nearby) {
      if ('taken' in nearby) prompt = nearby.kind === 'weapon' ? 'Pegar besta de luz' :
        nearby.kind === 'battery' ? 'Pegar pilhas' : 'Pegar 4 virotes';
      else if ('used' in nearby) prompt = nearby.kind === 'cache' ? (nearby.used ? 'Examinar gaveta vazia' : 'Abrir gaveta') :
        nearby.kind === 'journal' ? 'Ler anotações' : nearby.kind === 'rest' ? 'Descansar e ouvir gravação' :
        nearby.kind === 'locker' ? nearby.used ? 'Examinar armário aberto' : 'Abrir armário com código' :
        nearby.used ? 'Examinar gerador' : 'Acionar gerador';
      else prompt = nearby.kind === 'wardrobe' ? 'Esconder no armário' : 'Esconder no baú';
    }
    return {
      health: this.health, stamina: Math.round(this.stamina), ammo: this.ammo, armed: this.armed,
      hidden: this.hidden?.kind ?? null, chasing: this.chasing, running: this.running, prompt, kills: this.kills,
      flashlight: this.flashlight, battery: Math.ceil(this.battery), packs: this.packs, powered: this.powered,
      safe: this.safe, fuses: this.fuses, requiredFuses: this.requiredFuses,
      escape: this.hazards.escapeProgress, trapped: Boolean(this.hazards.trapped),
      room: this.level.rooms.find(room => Math.abs(player.x / TILE - room.center.x) < 1.5 &&
        Math.abs(player.z / TILE - room.center.z) < 1.5)?.name ?? '',
    };
  }

  interact(player: Actor) {
    if (this.hazards.trapped) return;
    if (this.hidden) {
      if (this.exitPosition) Object.assign(player, this.exitPosition);
      this.hidden = null;
      this.exitPosition = null;
      this.notices.push({ kind: 'emerge', message: 'Você saiu do esconderijo.' });
      return;
    }
    const object = this.nearby(player);
    if (!object) return;
    if ('taken' in object) {
      object.taken = true;
      if (object.kind === 'weapon') {
        this.armed = true;
        this.ammo += 5;
        this.notices.push({ kind: 'found', message: 'Besta de luz · 5 virotes. Mire e atire com Espaço ou clique.' });
      } else if (object.kind === 'battery') {
        this.packs++;
        this.notices.push({ kind: 'found', message: 'Pilhas encontradas. Use B para trocar a carga da lanterna.' });
      } else {
        this.ammo += 4;
        this.notices.push({ kind: 'found', message: '+4 virotes de luz.' });
      }
      return;
    }
    if ('used' in object) {
      if (object.kind === 'locker') {
        this.notices.push({ kind: object.used ? 'room' : 'code', message: object.used ? 'O armário está vazio.' : 'Digite a combinação de quatro números.' });
        return;
      }
      if (object.kind === 'rest') {
        if (!object.used) { this.health = Math.min(100, this.health + 25); object.used = true; }
        this.notices.push({ kind: 'recording', message: 'Gravação da equipe Aurora. J abre as anotações.',
          entry: { id: 'sanctuary', title: 'Mensagem do santuário', text: recordingText + ' O círculo no chão protege esta sala. As criaturas não atravessam a marca da Aurora.' } });
        return;
      }
      if (object.kind === 'journal') {
        const collected = !object.used && this.requiredFuses > 0;
        if (collected) this.fuses++;
        object.used = true;
        const entry = chapterEntry(this.index);
        this.notices.push({ kind: 'room', message: entry.text + (collected ? ' Você recolheu um fusível.' : ''), entry });
      } else if (object.used) {
        this.notices.push({ kind: 'room', message: object.kind === 'cache' ? 'A gaveta está vazia.' : 'O gerador já está funcionando.' });
      } else if (object.kind === 'cache') {
        object.used = true;
        this.packs++;
        if (this.requiredFuses) this.fuses++;
        if (this.armed) this.ammo += 2;
        this.notices.push({ kind: 'found', message: this.requiredFuses ? 'Na gaveta: pilhas e um fusível.' : 'Você encontrou pilhas na gaveta.' });
      } else if (this.fuses < this.requiredFuses) {
        this.notices.push({ kind: 'room', message: 'Faltam fusíveis. Procure na gaveta da oficina e junto às anotações do arquivo.' });
      } else {
        object.used = true;
        this.powered = true;
        this.notices.push({ kind: 'switch', message: this.level.powerRequired ? 'Fusíveis instalados. O portal recebeu energia.' : 'Você reativou o gerador auxiliar.' });
      }
      return;
    }
    this.exitPosition = { ...player };
    for (const creature of this.creatures) {
      if (creature.mode !== 'dead' && creature.mode !== 'dormant' && Math.hypot(creature.x - player.x, creature.z - player.z) < 5 &&
        lineOfSight(this.level, creature, player)) {
        creature.witnessedHide = object.id;
        creature.mode = 'search';
        creature.memory = 7;
        creature.lastSeen = { x: object.x, z: object.z };
        creature.repath = 0;
      }
    }
    this.hidden = object;
    player.x = object.x + Math.sin(object.angle) * 0.08;
    player.z = object.z + Math.cos(object.angle) * 0.08;
    player.yaw = object.angle + Math.PI;
    player.pitch = 0;
    this.running = false;
    this.notices.push({ kind: 'hide', message: 'Escondido. Espere a criatura desistir antes de sair.' });
  }

  shoot(player: Actor) {
    if (!this.armed || this.hidden || this.shotCooldown > 0) return;
    if (!this.ammo) {
      this.shotCooldown = 0.4;
      this.notices.push({ kind: 'empty', message: 'Sem virotes. Procure munição ou um esconderijo.' });
      return;
    }
    this.ammo--;
    this.shotCooldown = 0.55;
    this.muzzle = 0.15;
    this.makeNoise(player, 12);
    this.notices.push({ kind: 'shot', message: '' });
    const aimed = (position: Position, height: number, radius: number) => {
      const dx = position.x - player.x;
      const dz = position.z - player.z;
      const dy = height - 1.64;
      const distance = Math.hypot(dx, dy, dz);
      const projection = -Math.sin(player.yaw) * Math.cos(player.pitch) * dx +
        Math.sin(player.pitch) * dy - Math.cos(player.yaw) * Math.cos(player.pitch) * dz;
      return projection > 0 && distance < 22 &&
        distance * distance - projection * projection < (radius + distance * 0.035) ** 2 &&
        lineOfSight(this.level, player, position);
    };
    const distanceTo = (position: Position) => Math.hypot(position.x - player.x, position.z - player.z);
    const targets = this.creatures.filter(creature => creature.mode !== 'dead' && creature.mode !== 'dormant' &&
      aimed(creature, creature.kind === 'crawler' ? 0.82 : 1.62, 0.65)).sort((a, b) => distanceTo(a) - distanceTo(b));
    const hazard = this.hazards.traps.filter(trap => trap.armed && aimed(trap, trap.kind === 'wire' ? 0.35 : 0.12, 0.45))
      .sort((a, b) => distanceTo(a) - distanceTo(b))[0];
    if (hazard && (!targets[0] || distanceTo(hazard) < distanceTo(targets[0]))) {
      this.hazards.activate(hazard, 'shot');
      return;
    }
    const target = targets[0];
    if (!target) return;
    target.health--;
    target.stagger = 0.45;
    target.mode = target.health <= 0 ? 'dead' : 'chase';
    target.lastSeen = { x: player.x, z: player.z };
    target.memory = 7;
    if (target.mode === 'dead') {
      this.kills++;
      this.notices.push({ kind: 'kill', message: 'A criatura foi abatida.' });
    } else this.notices.push({ kind: 'hit', message: 'Acertou a criatura.' });
  }

  makeNoise(player: Position, radius: number) {
    if (this.isSafe(player)) return;
    for (const creature of this.creatures) {
      if (creature.mode === 'dead' || creature.mode === 'dormant') continue;
      const path = pathBetween(this.level, cellAt(creature.x, creature.z), cellAt(player.x, player.z));
      const hearing = creature.kind === 'crawler' ? radius * 1.35 : radius * 0.7;
      if (!path.length || (path.length - 1) * TILE > hearing) continue;
      creature.lastSeen = { x: player.x, z: player.z };
      creature.memory = 7;
      creature.repath = 0;
      if (creature.mode !== 'chase') creature.mode = 'search';
    }
  }

  unlockLocker(code: string, player: Position) {
    const station = this.stations.find(station => station.kind === 'locker' && !station.used &&
      Math.hypot(station.x - player.x, station.z - player.z) < 3 && lineOfSight(this.level, player, station));
    if (!station) return;
    if (code !== lockerCode(this.index)) {
      this.notices.push({ kind: 'code-error', message: 'Combinação incorreta. Consulte as anotações do arquivo.' });
      return;
    }
    station.used = true;
    this.packs++;
    if (this.armed) this.ammo += 4;
    this.notices.push({ kind: 'found', message: this.armed ? 'Armário aberto: pilhas e 4 virotes.' : 'Armário aberto: pilhas.' });
  }

  toggleFlashlight() {
    if (!this.battery) {
      this.notices.push({ kind: 'empty', message: 'A lanterna está sem carga. Encontre pilhas e use B.' });
      return;
    }
    this.flashlight = !this.flashlight;
    this.notices.push({ kind: 'switch', message: this.flashlight ? 'Lanterna ligada.' : 'Lanterna desligada.' });
  }

  replaceBattery() {
    if (!this.packs) {
      this.notices.push({ kind: 'empty', message: 'Você precisa encontrar pilhas pelo mapa.' });
      return;
    }
    if (this.battery > 90) {
      this.notices.push({ kind: 'room', message: 'A carga ainda está quase cheia.' });
      return;
    }
    this.packs--;
    this.battery = Math.min(100, this.battery + 85);
    this.flashlight = true;
    this.notices.push({ kind: 'battery', message: 'Pilhas trocadas.' });
  }

  private directEncounters(player: Actor, dt: number) {
    const cell = cellAt(player.x, player.z);
    const key = cellKey(cell);
    if (!this.hidden && key !== this.lastCell) {
      this.lastCell = key;
      this.visited.add(key);
      this.breadcrumbs.push(cell);
      if (this.breadcrumbs.length > 80) this.breadcrumbs.shift();
    }
    this.directorTimer -= dt;
    if (this.directorTimer > 0 || this.hidden || this.safe) return;
    this.directorTimer = 0.5;
    if (this.time >= this.nextFalseEvent && this.visited.size >= 4) {
      const candidates = this.level.walkable.filter(previous => {
        const distance = Math.hypot(previous.x * TILE - player.x, previous.z * TILE - player.z);
        return distance >= 7 && distance <= 17 && !this.isSafe({ x: previous.x * TILE, z: previous.z * TILE }) &&
          lineOfSight(this.level, player, { x: previous.x * TILE, z: previous.z * TILE });
      });
      const cell = candidates[(this.seed + this.falseEventCount * 7) % Math.max(1, candidates.length)];
      if (cell) {
        const kind = (['footsteps', 'shadow', 'door'] as const)[this.falseEventCount % 3];
        this.phantom = { kind, x: cell.x * TILE, z: cell.z * TILE, angle: player.yaw, life: kind === 'footsteps' ? 4 : 1.25, duration: kind === 'footsteps' ? 4 : 1.25 };
        this.notices.push({ kind: 'omen', message: '', position: this.phantom });
        this.falseEventCount++;
      }
      this.nextFalseEvent = this.time + 17 + (this.falseEventCount * 11 + this.seed) % 15;
    }
    for (const [i, creature] of this.creatures.entries()) {
      if (creature.mode !== 'dormant' || this.time < 38 + this.index % 4 * 5 + i * 48 || this.visited.size < 10) continue;
      const candidate = [...this.breadcrumbs].reverse().find(previous => {
        const x = previous.x * TILE;
        const z = previous.z * TILE;
        const dx = x - player.x;
        const dz = z - player.z;
        const distance = Math.hypot(dx, dz);
        if (distance < 12 || distance > 30 || !this.canCreatureMove(x, z)) return false;
        const facing = (-Math.sin(player.yaw) * dx - Math.cos(player.yaw) * dz) / distance;
        if (facing > -0.3) return false;
        const route = pathBetween(this.level, cell, previous);
        return route.length >= 4 && route.length <= 9;
      });
      if (!candidate) continue;
      creature.x = candidate.x * TILE;
      creature.z = candidate.z * TILE;
      creature.home = candidate;
      creature.patrolTarget = candidate;
      creature.yaw = Math.atan2(player.x - creature.x, player.z - creature.z);
      creature.mode = 'search';
      creature.lastSeen = { x: player.x, z: player.z };
      creature.memory = 9;
      creature.attackCooldown = 2.5;
      creature.repath = 0;
      this.notices.push({ kind: 'omen', message: '', position: creature });
    }
  }

  private damage(creature: Creature, player: Actor) {
    this.health = Math.max(0, this.health - 34);
    this.hurt = 0.65;
    creature.attackCooldown = 1.4;
    if (this.hidden) {
      if (this.exitPosition) Object.assign(player, this.exitPosition);
      this.hidden = null;
      this.exitPosition = null;
    }
    this.notices.push({ kind: 'damage', message: this.health ? 'Você foi atingido. Corra e quebre a linha de visão!' : 'A criatura encontrou você.' });
  }

  tick(dt: number, player: Actor, running: boolean, holding = false) {
    if (!this.health) return;
    this.time += dt;
    this.safe = this.isSafe(player);
    this.moving = this.lastPosition !== null && Math.hypot(player.x - this.lastPosition.x, player.z - this.lastPosition.z) > 0.001;
    this.lastPosition = { x: player.x, z: player.z };
    if (this.phantom) { this.phantom.life -= dt; if (this.phantom.life <= 0) this.phantom = null; }
    if (this.flashlight && !this.hidden && !this.safe) {
      this.battery = Math.max(0, this.battery - dt * 1.15);
      if (this.battery === 0) {
        this.flashlight = false;
        this.notices.push({ kind: 'empty', message: 'A lanterna apagou. Use B para trocar as pilhas.' });
      }
    }
    const wasTrapped = Boolean(this.hazards.trapped);
    this.hazards.tick(dt, player, running, holding, Boolean(this.hidden) || this.safe);
    if (wasTrapped && !this.hazards.trapped) this.notices.push({ kind: 'switch', message: 'Você se soltou da armadilha.' });
    if (this.hazards.damage) {
      this.health = Math.max(0, this.health - this.hazards.damage);
      this.hurt = 0.6;
    }
    for (const event of this.hazards.events.splice(0)) {
      this.makeNoise(event, event.kind === 'wire' ? 32 : 24);
      this.notices.push({ kind: event.kind, message: event.message, position: event, hurt: event.source === 'foot' && event.kind === 'fragile' });
    }
    this.directEncounters(player, dt);
    this.running = running && !this.hidden;
    this.shotCooldown = Math.max(0, this.shotCooldown - dt);
    this.muzzle = Math.max(0, this.muzzle - dt);
    this.hurt = Math.max(0, this.hurt - dt);
    this.recoveryDelay = Math.max(0, this.recoveryDelay - dt);
    if (this.running) {
      this.stamina = Math.max(0, this.stamina - dt * 21);
      this.recoveryDelay = 0.9;
      if (!this.stamina) this.exhausted = true;
      if (this.time - this.lastSound > 0.65) {
        this.makeNoise(player, 9);
        this.lastSound = this.time;
      }
    } else if (!this.recoveryDelay) {
      this.stamina = Math.min(100, this.stamina + dt * 18);
      if (this.stamina >= 28) this.exhausted = false;
    }

    for (const creature of this.creatures) {
      if (creature.mode === 'dead' || creature.mode === 'dormant') continue;
      creature.attackCooldown = Math.max(0, creature.attackCooldown - dt);
      creature.stagger = Math.max(0, creature.stagger - dt);
      const distance = Math.hypot(creature.x - player.x, creature.z - player.z);
      creature.senseTimer -= dt;
      if (creature.senseTimer <= 0) {
        creature.senseTimer = 0.16;
        const beamFacing = distance > 0 ? (-Math.sin(player.yaw) * (creature.x - player.x) -
          Math.cos(player.yaw) * (creature.z - player.z)) / distance : 1;
        const visibleRange = creature.kind === 'crawler' ? 7 : this.flashlight && beamFacing > 0.65 ? 22 : 3;
        creature.canSee = !this.hidden && !this.safe && distance < visibleRange && lineOfSight(this.level, creature, player);
      }
      if (this.hidden || this.safe) creature.canSee = false;
      if (creature.canSee) {
        creature.mode = 'chase';
        creature.lastSeen = { x: player.x, z: player.z };
        creature.memory = 7;
        creature.witnessedHide = null;
      } else if (creature.mode === 'chase') creature.mode = 'search';

      if (creature.mode === 'search') {
        creature.memory -= dt;
        if (creature.memory <= 0) {
          creature.mode = 'patrol';
          creature.witnessedHide = null;
          creature.repath = 0;
        }
      }
      if (creature.mode === 'patrol' && Math.hypot(creature.x - creature.patrolTarget.x * TILE, creature.z - creature.patrolTarget.z * TILE) < 0.3) {
        const neighbors = DIRECTIONS.map(d => ({ x: creature.home.x + d.x, z: creature.home.z + d.z }))
          .filter(cell => tileAt(this.level, cell.x, cell.z) !== '#' && tileAt(this.level, cell.x, cell.z) !== 'X' && !this.safeCells.has(cellKey(cell)));
        creature.patrolTarget = cellKey(creature.patrolTarget) === cellKey(creature.home) ?
          neighbors[Math.floor(this.time) % neighbors.length] ?? creature.home : creature.home;
        creature.repath = 0;
      }

      const target = creature.mode === 'patrol' ?
        { x: creature.patrolTarget.x * TILE, z: creature.patrolTarget.z * TILE } : creature.lastSeen;
      creature.repath -= dt;
      if (creature.repath <= 0) {
        creature.path = findPath(this.level, cellAt(creature.x, creature.z), [cellAt(target.x, target.z)], this.safeCells);
        if (creature.path.length > 1 &&
          lineOfSight(this.level, creature, { x: creature.path[1].x * TILE, z: creature.path[1].z * TILE })) creature.path.shift();
        const steps = Math.ceil(Math.hypot(target.x - creature.x, target.z - creature.z) / (TILE * 0.4));
        let crossesRefuge = false;
        for (let step = 1; step <= steps; step++) {
          if (this.isSafe({ x: creature.x + (target.x - creature.x) * step / steps,
            z: creature.z + (target.z - creature.z) * step / steps })) { crossesRefuge = true; break; }
        }
        creature.direct = !crossesRefuge && lineOfSight(this.level, creature, target);
        creature.repath = 0.45;
      }
      let waypoint = creature.path[0] ? { x: creature.path[0].x * TILE, z: creature.path[0].z * TILE } : target;
      if (creature.direct) waypoint = target;
      const dx = waypoint.x - creature.x;
      const dz = waypoint.z - creature.z;
      const length = Math.hypot(dx, dz);
      if (length > 0.13 && !creature.stagger) {
        const speed = creature.mode === 'patrol' ? 1.15 : creature.kind === 'crawler' ? 4.95 : 4.65;
        const step = Math.min(length, speed * dt);
        const x = creature.x + dx / length * step;
        const z = creature.z + dz / length * step;
        if (this.canCreatureMove(x, creature.z)) creature.x = x;
        if (this.canCreatureMove(creature.x, z)) creature.z = z;
        creature.yaw = Math.atan2(dx, dz);
      } else if (creature.path.length) creature.path.shift();

      const revealedHide = this.hidden && creature.witnessedHide === this.hidden.id &&
        Math.hypot(creature.x - this.hidden.x, creature.z - this.hidden.z) < 1.9;
      const exposed = !this.hidden && distance < 1.25 && lineOfSight(this.level, creature, player);
      if (!this.safe && (exposed || revealedHide) && creature.attackCooldown === 0 && !creature.stagger) this.damage(creature, player);
    }
    const chasing = this.creatures.some(creature => creature.mode === 'chase' || creature.mode === 'search');
    if (chasing !== this.chasing) {
      this.chasing = chasing;
      if (chasing) {
        this.notices.push({ kind: 'alert', message: 'Uma criatura percebeu você. Corra com Shift e procure um esconderijo!' });
      } else if (!this.notices.some(notice => notice.kind === 'kill')) {
        this.notices.push({ kind: 'safe', message: 'A criatura perdeu seu rastro.' });
      }
    }
  }
}
