export type Cell = { x: number; z: number };

export const TILE = 4.4;
export const DIRECTIONS = [
  { x: 0, z: -1 }, { x: 1, z: 0 }, { x: 0, z: 1 }, { x: -1, z: 0 },
] as const;

type LevelDesign = {
  name: string;
  hint: string;
  charges: number;
  duration: number;
  map: string[];
  rooms: Room[];
  powerRequired: boolean;
};

const chapters = [
  ['O Despertar', 'Explore com a lanterna. Procure pilhas e leia as anotações.', 3, 4],
  ['A Bifurcação', 'Investigue as salas laterais antes de seguir para o portal.', 3, 4],
  ['Ecos de Âmbar', 'Os cristais marcam cruzamentos. O pulso revela o caminho.', 3, 3.5],
  ['Luz Passageira', 'Memorize as curvas. Procure a sala de manutenção.', 2, 3],
  ['O Falso Portal', 'A passagem rubra devolve você ao início. Procure o portal azul.', 2, 3],
  ['O Primeiro Selo', 'Encontre o selo e investigue a energia do portal.', 3, 3],
  ['O Labirinto das Luzes', 'Um selo ilumina a saída. Guarde a rota de volta.', 3, 3],
  ['Depois do Clarão', 'Você tem um único pulso. Poupe a bateria da lanterna.', 1, 3],
  ['Dois Selos', 'Encontre os dois selos e investigue as salas.', 3, 3],
  ['A Última Luz', 'Reúna os selos, restaure a energia e encontre a última saída.', 2, 2.8],
] as const;

export type Room = {
  id: string;
  name: string;
  kind: 'workshop' | 'archive' | 'generator' | 'refuge';
  center: Cell;
  station: Cell;
};

function buildDesign(index: number): LevelDesign {
  const width = 23 + index % 3 * 2;
  const height = 21 + Math.floor(index / 3) * 2;
  const grid = Array.from({ length: height }, () => Array<string>(width).fill('#'));
  let seed = 14673 + index * 8701;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const start = { x: Math.floor(width / 2) | 1, z: height - 2 };
  const stack = [start];
  grid[start.z][start.x] = '.';
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const choices = DIRECTIONS.filter(d => {
      const x = cell.x + d.x * 2;
      const z = cell.z + d.z * 2;
      return x > 0 && z > 0 && x < width - 1 && z < height - 1 && grid[z][x] === '#';
    });
    if (!choices.length) { stack.pop(); continue; }
    const direction = choices[Math.floor(random() * choices.length)];
    const next = { x: cell.x + direction.x * 2, z: cell.z + direction.z * 2 };
    grid[cell.z + direction.z][cell.x + direction.x] = '.';
    grid[next.z][next.x] = '.';
    stack.push(next);
  }
  // A short entrance corridor gives players space to learn the flashlight before the maze opens.
  for (let z = start.z - 4; z <= start.z; z++) grid[z][start.x] = '.';
  const rooms: Room[] = [
    { id: 'workshop', name: 'Oficina abandonada', kind: 'workshop',
      center: { x: Math.max(3, start.x - 4), z: height - 6 }, station: { x: 0, z: 0 } },
    { id: 'archive', name: 'Arquivo esquecido', kind: 'archive',
      center: { x: width - 4, z: Math.floor(height / 2) | 1 }, station: { x: 0, z: 0 } },
    { id: 'generator', name: 'Sala do gerador', kind: 'generator',
      center: { x: 3 + index % 2 * 4, z: 3 }, station: { x: 0, z: 0 } },
    { id: 'refuge', name: 'Santuário da Aurora', kind: 'refuge',
      center: { x: Math.min(width - 4, start.x + 4), z: height - 4 }, station: { x: 0, z: 0 } },
  ];
  for (const room of rooms) {
    for (let z = room.center.z - 1; z <= room.center.z + 1; z++) {
      for (let x = room.center.x - 1; x <= room.center.x + 1; x++) grid[z][x] = '.';
    }
    room.station = { x: room.center.x - 1, z: room.center.z };
  }
  const distance = new Map<string, number>([[start.x + ',' + start.z, 0]]);
  const queue = [start];
  for (const cell of queue) {
    for (const direction of DIRECTIONS) {
      const next = { x: cell.x + direction.x, z: cell.z + direction.z };
      const key = next.x + ',' + next.z;
      if (grid[next.z]?.[next.x] !== '.' || distance.has(key)) continue;
      distance.set(key, distance.get(cell.x + ',' + cell.z)! + 1);
      queue.push(next);
    }
  }
  const ranked = [...queue].sort((a, b) => distance.get(b.x + ',' + b.z)! - distance.get(a.x + ',' + a.z)!);
  const refuge = rooms.find(room => room.kind === 'refuge')!;
  const exit = ranked.find(cell => Math.abs(cell.x - refuge.center.x) > 1 ||
    Math.abs(cell.z - refuge.center.z) > 1)!;
  grid[start.z][start.x] = 'S';
  grid[exit.z][exit.x] = 'E';
  const sealCount = index >= 8 ? 2 : index >= 5 ? 1 : 0;
  for (let i = 0; i < sealCount; i++) {
    const room = rooms[i === 0 ? 1 : 0];
    grid[room.center.z][room.center.x] = 'K';
  }
  if (index >= 4) {
    const trap = ranked.find(cell => grid[cell.z][cell.x] === '.' &&
      !rooms.some(room => Math.abs(cell.x - room.center.x) <= 1 && Math.abs(cell.z - room.center.z) <= 1) &&
      DIRECTIONS.filter(d => grid[cell.z + d.z]?.[cell.x + d.x] !== '#').length === 1);
    if (trap) grid[trap.z][trap.x] = 'X';
  }
  let crystals = 0;
  for (const cell of queue) {
    if (crystals >= 7) break;
    if (distance.get(cell.x + ',' + cell.z)! > 4 && grid[cell.z][cell.x] === '.' && random() < 0.045) {
      grid[cell.z][cell.x] = 'A';
      crystals++;
    }
  }
  const [name, hint, charges, duration] = chapters[index];
  return { name, hint, charges, duration, map: grid.map(row => row.join('')), rooms,
    powerRequired: index % 3 !== 1 };
}

export type Level = LevelDesign & {
  start: Cell;
  exit: Cell;
  seals: Cell[];
  traps: Cell[];
  walkable: Cell[];
};

export const levels: Level[] = chapters.map((_, index) => {
  const design = buildDesign(index);
  const walkable: Cell[] = [];
  const seals: Cell[] = [];
  const traps: Cell[] = [];
  let start: Cell | undefined;
  let exit: Cell | undefined;
  design.map.forEach((row, z) => [...row].forEach((mark, x) => {
    const cell = { x, z };
    if (mark !== '#') walkable.push(cell);
    if (mark === 'S') start = cell;
    if (mark === 'E') exit = cell;
    if (mark === 'K') seals.push(cell);
    if (mark === 'X') traps.push(cell);
  }));
  if (!start || !exit) throw new Error(`Mapa sem entrada ou saída: ${design.name}`);
  return { ...design, start, exit, seals, traps, walkable };
});

export const cellKey = ({ x, z }: Cell) => `${x},${z}`;
export const cellAt = (x: number, z: number): Cell => ({ x: Math.round(x / TILE), z: Math.round(z / TILE) });
export const tileAt = (level: Level, x: number, z: number) => level.map[z]?.[x] ?? '#';

export function canStand(level: Level, x: number, z: number) {
  const minX = Math.round((x - 0.29) / TILE);
  const maxX = Math.round((x + 0.29) / TILE);
  const minZ = Math.round((z - 0.29) / TILE);
  const maxZ = Math.round((z + 0.29) / TILE);
  return tileAt(level, minX, minZ) !== '#' && tileAt(level, minX, maxZ) !== '#' &&
    tileAt(level, maxX, minZ) !== '#' && tileAt(level, maxX, maxZ) !== '#';
}

export function distanceField(level: Level, start: Cell) {
  const result = new Map<string, number>([[cellKey(start), 0]]);
  const queue = [start];
  for (const cell of queue) {
    const distance = result.get(cellKey(cell))! + 1;
    for (const direction of DIRECTIONS) {
      const next = { x: cell.x + direction.x, z: cell.z + direction.z };
      const key = cellKey(next);
      const mark = tileAt(level, next.x, next.z);
      if (mark === '#' || mark === 'X' || result.has(key)) continue;
      result.set(key, distance);
      queue.push(next);
    }
  }
  return result;
}

export function findPath(level: Level, start: Cell, targets: Cell[], blocked?: ReadonlySet<string>): Cell[] {
  const width = level.map[0].length;
  const count = width * level.map.length;
  const targetIds = new Set(targets.map(cell => cell.z * width + cell.x));
  const parents = new Int32Array(count).fill(-1);
  const queue = new Int32Array(count);
  const first = start.z * width + start.x;
  if (first < 0 || first >= count || tileAt(level, start.x, start.z) === '#') return [];
  parents[first] = first;
  queue[0] = first;
  let head = 0;
  let tail = 1;
  while (head < tail) {
    const id = queue[head++];
    const x = id % width;
    const z = Math.floor(id / width);
    if (targetIds.has(id)) {
      const path: Cell[] = [];
      let current = id;
      while (current !== first) {
        path.push({ x: current % width, z: Math.floor(current / width) });
        current = parents[current];
      }
      path.push(start);
      return path.reverse();
    }
    for (const direction of DIRECTIONS) {
      const nx = x + direction.x;
      const nz = z + direction.z;
      const next = nz * width + nx;
      const mark = tileAt(level, nx, nz);
      if (mark === '#' || mark === 'X' || next < 0 || next >= count || parents[next] !== -1 ||
        blocked?.has(nx + ',' + nz)) continue;
      parents[next] = id;
      queue[tail++] = next;
    }
  }
  return [];
}

export function findRoute(level: Level, start: Cell, collected: ReadonlySet<string>): Cell[] {
  const remaining = level.seals.filter(seal => !collected.has(cellKey(seal)));
  return findPath(level, start, remaining.length ? remaining : [level.exit]);
}

export function portalPose(level: Level, cell: Cell) {
  const entrances = DIRECTIONS
    .filter(direction => tileAt(level, cell.x + direction.x, cell.z + direction.z) !== '#')
    .map(direction => {
      const neighbor = { x: cell.x + direction.x, z: cell.z + direction.z };
      const path = findPath(level, level.start, [neighbor]);
      return { direction, length: path.length || Infinity };
    })
    .sort((a, b) => a.length - b.length);
  const open = entrances[0]?.direction ?? DIRECTIONS[2];
  const depth = tileAt(level, cell.x - open.x, cell.z - open.z) === '#' ? 1.72 : 0.45;
  return {
    x: cell.x * TILE - open.x * depth,
    z: cell.z * TILE - open.z * depth,
    angle: Math.atan2(open.x, open.z),
  };
}
