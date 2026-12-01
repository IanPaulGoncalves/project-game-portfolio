import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function compile(path) {
  return ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
}
const dataUrl = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
const levelsUrl = dataUrl(compile('../src/levels.ts'));
const { levels, TILE, canStand, cellAt, cellKey, distanceField } = await import(levelsUrl);
const hazardsUrl = dataUrl(compile('../src/hazards.ts').replace("from './levels'", 'from ' + JSON.stringify(levelsUrl)));
const storyUrl = dataUrl(compile('../src/story.ts'));
const { lockerCode } = await import(storyUrl);
const survivalSource = compile('../src/survival.ts').replace("from './levels'", 'from ' + JSON.stringify(levelsUrl)).replace("from './hazards'", 'from ' + JSON.stringify(hazardsUrl)).replace("from './story'", 'from ' + JSON.stringify(storyUrl));
const { Survival, pathBetween, lineOfSight } = await import(dataUrl(survivalSource));
const actor = (cell, yaw = 0) => ({ x: cell.x * TILE, z: cell.z * TILE, yaw, pitch: 0 });
const advance = (world, player, seconds, running = false) => {
  for (let t = 0; t < seconds; t += 0.02) world.tick(0.02, player, running && world.canSprint);
};

for (const [index, level] of levels.entries()) {
  const world = new Survival(level, index);
  const distance = distanceField(level, level.start);
  assert.ok(level.walkable.length >= 180, 'Mapas ampliados');
  assert.equal(level.rooms.length, 4);
  assert.ok(world.hideouts.some(hideout => hideout.kind === 'wardrobe'));
  assert.ok(world.hideouts.some(hideout => hideout.kind === 'chest'));
  assert.equal(world.supplies.some(supply => supply.kind === 'weapon'), index % 4 !== 2);
  assert.equal(world.creatures.every(creature => creature.mode === 'dormant'), true, 'Entrada sem criaturas visíveis');
  for (const object of [...world.hideouts, ...world.supplies, ...world.stations]) {
    assert.ok(canStand(level, object.x, object.z), 'Objeto dentro do mapa, fase ' + (index + 1));
    assert.ok(pathBetween(level, level.start, cellAt(object.x, object.z)).length, 'Objeto acessível');
  }
  for (const weapon of world.supplies.filter(supply => supply.kind === 'weapon')) {
    assert.ok(distance.get(cellKey(cellAt(weapon.x, weapon.z))) >= 12, 'Arma longe da entrada');
  }
  for (const room of level.rooms) {
    assert.ok(pathBetween(level, level.start, room.center).length, 'Sala conectada');
  }
  for (const cell of level.walkable) assert.ok(world.canMove(cell.x * TILE, cell.z * TILE), 'Centro do corredor livre');
  advance(world, actor(level.start), 30);
  world.makeNoise(actor(level.start), 1000);
  assert.ok(world.creatures.every(creature => creature.mode === 'dormant'), 'Barulho não antecipa o encontro inicial');
  console.log('Fase ' + (index + 1) + ' — ' + level.walkable.length + ' casas, 4 salas, armas tardias e início silencioso');
}

// A broad straight gallery isolates combat and hiding from the chapter topology.
const map = Array.from({ length: 27 }, (_, z) =>
  Array.from({ length: 9 }, (_, x) => z > 0 && z < 26 && x >= 3 && x <= 5 ? '.' : '#').join(''));
map[25] = '####S####';
map[1] = '####E####';
const rooms = [
  { id: 'workshop', kind: 'workshop', name: 'Oficina', center: { x: 4, z: 18 }, station: { x: 3, z: 18 } },
  { id: 'archive', kind: 'archive', name: 'Arquivo', center: { x: 4, z: 11 }, station: { x: 3, z: 11 } },
  { id: 'generator', kind: 'generator', name: 'Gerador', center: { x: 4, z: 5 }, station: { x: 3, z: 5 } },
];
const gallery = { ...levels[0], map, rooms, start: { x: 4, z: 25 }, exit: { x: 4, z: 1 }, seals: [], traps: [],
  walkable: map.flatMap((row, z) => [...row].flatMap((mark, x) => mark === '#' ? [] : [{ x, z }])) };
const world = new Survival(gallery, 0);
world.time = 4;
const player = actor(world.hideouts[0].cell);
const hunter = world.creatures[0];
hunter.mode = 'patrol';
hunter.x = player.x;
hunter.z = player.z - 6.4;
world.tick(0.02, player, false);
assert.equal(world.chasing, true);
world.interact(player);
assert.ok(world.hidden);
advance(world, player, 9);
assert.equal(world.health, 100);
assert.equal(world.chasing, false, 'A busca termina no esconderijo');
world.interact(player);
assert.equal(world.hidden, null);

const combat = new Survival(gallery, 0);
const weapon = combat.supplies.find(supply => supply.kind === 'weapon');
const fighter = { ...weapon, yaw: 0, pitch: 0 };
combat.interact(fighter);
assert.equal(combat.armed, true);
assert.equal(combat.ammo, 5);
const enemy = combat.creatures[0];
enemy.mode = 'patrol';
enemy.x = fighter.x;
enemy.z = fighter.z - TILE;
fighter.pitch = Math.atan2(0.82 - 1.64, TILE);
for (let i = 0; i < 2; i++) { combat.shotCooldown = 0; combat.shoot(fighter); }
assert.equal(enemy.mode, 'dead');
assert.equal(combat.ammo, 3);
assert.equal(combat.kills, 1);

const blocked = new Survival(gallery, 0);
blocked.armed = true;
blocked.ammo = 1;
const shooter = actor({ x: 4, z: 14 });
blocked.creatures[0].mode = 'patrol';
blocked.creatures[0].x = TILE;
blocked.creatures[0].z = shooter.z;
shooter.yaw = Math.PI / 2;
blocked.shoot(shooter);
assert.equal(blocked.creatures[0].health, 2, 'Tiros não atravessam paredes');

const batteries = new Survival(gallery, 0);
const explorer = actor(gallery.start);
assert.equal(cellKey(batteries.route(gallery.start, new Set()).at(-1)), cellKey(cellAt(batteries.stations[0].x, batteries.stations[0].z)),
  'O pulso revela o caminho até os fusíveis enquanto falta energia');
advance(batteries, explorer, 12);
assert.ok(batteries.battery < 90, 'A lanterna consome carga');
batteries.toggleFlashlight();
const charge = batteries.battery;
advance(batteries, explorer, 10);
assert.equal(batteries.battery, charge, 'Desligar conserva a carga');
batteries.packs = 1;
batteries.replaceBattery();
assert.equal(batteries.packs, 0);
assert.equal(batteries.battery, 100);
assert.equal(batteries.flashlight, true);
batteries.battery = 0.01;
advance(batteries, explorer, 1);
assert.equal(batteries.battery, 0);
assert.equal(batteries.flashlight, false, 'A lanterna apaga sem pilhas');
for (const station of batteries.stations.filter(station => station.kind !== 'locker')) {
  const position = { x: station.x, z: station.z, yaw: 0, pitch: 0 };
  batteries.interact(position);
  assert.equal(station.used, true, 'Estações respondem à interação');
}
assert.equal(batteries.powered, true, 'Gerador alimenta o portal');
assert.equal(cellKey(batteries.route(gallery.start, new Set()).at(-1)), cellKey(gallery.exit),
  'O pulso passa a guiar até o portal após restaurar energia');
assert.ok(batteries.packs > 0, 'Gaveta guarda pilhas');

const director = new Survival(levels[0], 0);
const route = pathBetween(levels[0], levels[0].start, levels[0].exit);
let appeared = false;
for (let i = 0; i < route.length - 1; i++) {
  const position = actor(route[i], Math.atan2(-(route[i + 1].x - route[i].x), -(route[i + 1].z - route[i].z)));
  for (let tick = 0; tick < 12; tick++) director.tick(0.1, position, false);
  const creature = director.creatures.find(creature => creature.mode !== 'dormant');
  if (!creature) continue;
  const dx = creature.x - position.x;
  const dz = creature.z - position.z;
  assert.ok(director.time >= 38, 'Suspense antes do encontro');
  assert.ok(-Math.sin(position.yaw) * dx - Math.cos(position.yaw) * dz < 0, 'Criatura surge atrás do jogador');
  appeared = true;
  break;
}
assert.ok(appeared, 'Diretor produz encontro após exploração');
console.log('Lanterna, pilhas, salas, gerador, esconderijos, combate e aparição por trás — OK');



// Traps vary between attempts without occupying objectives, props, or sanctuary approaches.
for (const [index, level] of levels.entries()) {
  const layouts = [];
  for (let seed = 1; seed <= 12; seed++) {
    const trial = new Survival(level, index, seed);
    const distances = distanceField(level, level.start);
    assert.equal(new Set(trial.hazards.traps.map(trap => trap.kind)).size, 4, 'Quatro tipos por mapa');
    for (const trap of trial.hazards.traps) {
      assert.ok(distances.get(cellKey(cellAt(trap.x, trap.z))) >= 8, 'Armadilhas longe da entrada');
      assert.equal(trial.isSafe(trap), false);
      assert.ok(!level.rooms.some(room => Math.abs(room.center.x * TILE - trap.x) <= TILE * 2 &&
        Math.abs(room.center.z * TILE - trap.z) <= TILE * 2), 'Salas e aproximações protegidas');
    }
    layouts.push(trial.hazards.traps.map(trap => trap.x + ':' + trap.z).join(','));
  }
  assert.ok(new Set(layouts).size > 1, 'Posições variam entre tentativas');
}
const trapWorld = () => new Survival(levels[0], 0, 4);
let trial = trapWorld();
let trap = trial.hazards.traps.find(trap => trap.kind === 'wire');
trial.tick(0.02, { ...trap, yaw: 0, pitch: 0 }, false);
assert.equal(trap.triggered, true);
assert.ok(trial.notices.some(notice => notice.kind === 'wire'));
assert.equal(trial.health, 100, 'Sinos alertam sem dano');
trial = trapWorld();
trap = trial.hazards.traps.find(trap => trap.kind === 'plate');
trial.hazards.activate(trap, 'foot');
const grate = { x: trap.x + Math.sin(trap.angle) * TILE * 0.43, z: trap.z + Math.cos(trap.angle) * TILE * 0.43 };
assert.equal(trial.hazards.blocks(grate.x, grate.z), true, 'Grade bloqueia passagem');
advance(trial, actor(levels[0].start), 7.1);
assert.equal(trial.hazards.blocks(grate.x, grate.z), false, 'Grade sempre reabre');
assert.equal(trap.armed, true, 'Placa rearma após saída');
trial = trapWorld();
trap = trial.hazards.traps.find(trap => trap.kind === 'fragile');
trial.tick(0.02, { ...trap, yaw: 0, pitch: 0 }, false);
assert.equal(trap.triggered, false, 'Piso permite caminhar');
trial.tick(0.02, { ...trap, yaw: 0, pitch: 0 }, true);
assert.equal(trap.triggered, true, 'Piso cede correndo');
assert.equal(trial.health, 88);
assert.equal(trial.hazards.blockedMovement, true);
advance(trial, actor(levels[0].start), 1.1);
assert.equal(trial.hazards.blockedMovement, false, 'Queda recuperável');
trial = trapWorld();
trap = trial.hazards.traps.find(trap => trap.kind === 'snare');
const caught = { ...trap, yaw: 0, pitch: 0 };
trial.tick(0.02, caught, false);
assert.equal(trial.canSprint, false);
for (let i = 0; i < 45; i++) trial.tick(0.02, caught, false, true);
assert.ok(trial.snapshot(caught).escape >= 49 && trial.snapshot(caught).escape <= 51);
for (let i = 0; i < 50; i++) trial.tick(0.02, caught, false, true);
assert.equal(trial.hazards.trapped, null, 'Segurar F liberta');
assert.equal(trial.health, 100);
trial = trapWorld();
trap = trial.hazards.traps.find(trap => trap.kind === 'snare');
trial.hazards.activate(trap, 'shot');
trial.tick(0.02, { ...trap, yaw: 0, pitch: 0 }, false);
assert.equal(trial.hazards.trapped, null, 'Armadilha desarmada não prende');

// Aim at a remote tripwire and verify that its louder noise redirects a creature.
const distraction = new Survival(gallery, 0);
const wire = { id: 'test-wire', kind: 'wire', x: 4 * TILE, z: 13 * TILE, angle: 0,
  armed: true, triggered: false, inside: false, timer: 0 };
distraction.hazards.traps.splice(0, distraction.hazards.traps.length, wire);
distraction.armed = true; distraction.ammo = 2;
const lure = actor({ x: 4, z: 16 });
lure.pitch = Math.atan2(0.35 - 1.64, TILE * 3);
const listener = distraction.creatures[0];
listener.mode = 'patrol'; listener.x = wire.x; listener.z = wire.z - TILE * 4;
distraction.shoot(lure);
assert.equal(wire.triggered, true, 'Tiro aciona fio à distância');
distraction.tick(0.02, lure, false);
assert.equal(cellKey(cellAt(listener.lastSeen.x, listener.lastSeen.z)), cellKey(cellAt(wire.x, wire.z)), 'Ruído atrai ao fio');

// Puzzle rewards are finite and power cannot bypass missing fuses.
const puzzle = new Survival(gallery, 0);
const generator = puzzle.stations.find(station => station.kind === 'generator');
const journal = puzzle.stations.find(station => station.kind === 'journal');
const cache = puzzle.stations.find(station => station.kind === 'cache');
const locker = puzzle.stations.find(station => station.kind === 'locker');
const at = station => ({ ...station, yaw: 0, pitch: 0 });
puzzle.interact(at(generator));
assert.equal(puzzle.powered, false);
puzzle.interact(at(journal)); puzzle.interact(at(journal));
assert.equal(puzzle.fuses, 1, 'Anotações não duplicam fusível');
assert.ok(puzzle.notices.some(notice => notice.entry?.text.includes(lockerCode(0))));
puzzle.interact(at(cache)); puzzle.interact(at(cache));
assert.equal(puzzle.fuses, 2);
puzzle.interact(at(generator));
assert.equal(puzzle.powered, true);
const beforePacks = puzzle.packs;
puzzle.unlockLocker('0000', locker);
assert.equal(locker.used, false);
assert.equal(puzzle.packs, beforePacks);
puzzle.unlockLocker(lockerCode(0), locker);
puzzle.unlockLocker(lockerCode(0), locker);
assert.equal(puzzle.packs, beforePacks + 1);

// Sanctuary prevents damage, noise acquisition, battery drain, and hostile entry.
const refuge = new Survival(levels[0], 0);
const sanctuary = levels[0].rooms.find(room => room.kind === 'refuge');
const resting = actor(sanctuary.center);
refuge.health = 50;
const radio = refuge.stations.find(station => station.kind === 'rest');
refuge.interact(at(radio)); refuge.interact(at(radio));
assert.equal(refuge.health, 75, 'Cura única por tentativa');
assert.ok(refuge.notices.some(notice => notice.kind === 'recording' && notice.entry));
assert.equal(refuge.canCreatureMove(resting.x, resting.z), false);
const chargeBefore = refuge.battery;
const stalker = refuge.creatures[0];
stalker.mode = 'search'; stalker.memory = 5; stalker.x = resting.x; stalker.z = resting.z; stalker.attackCooldown = 0;
advance(refuge, resting, 8);
assert.equal(refuge.health, 75);
assert.equal(refuge.battery, chargeBefore);
assert.equal(refuge.safe, true);
assert.equal(refuge.chasing, false);

// Crawler hearing and watcher beam detection have distinct counterplay.
const watcherWorld = new Survival(gallery, 1);
const watchPlayer = actor({ x: 4, z: 20 });
const watcher = watcherWorld.creatures[0];
watcher.mode = 'patrol'; watcher.x = watchPlayer.x; watcher.z = watchPlayer.z - TILE * 3;
watcherWorld.flashlight = false;
watcherWorld.tick(0.02, watchPlayer, false);
assert.equal(watcher.canSee, false);
watcherWorld.flashlight = true; watcher.senseTimer = 0;
watcherWorld.tick(0.02, watchPlayer, false);
assert.equal(watcher.canSee, true, 'Vigia detecta feixe apontado');
watchPlayer.yaw = Math.PI; watcher.senseTimer = 0;
watcherWorld.tick(0.02, watchPlayer, false);
assert.equal(watcher.canSee, false, 'Virar feixe interrompe visão distante');
const hearing = new Survival(gallery, 0);
const crawler = hearing.creatures[0];
crawler.mode = 'patrol'; crawler.x = watchPlayer.x; crawler.z = watchPlayer.z - TILE * 3;
hearing.makeNoise(watchPlayer, 10);
assert.equal(crawler.mode, 'search');
watcher.mode = 'patrol';
watcherWorld.makeNoise(watchPlayer, 10);
assert.equal(watcher.mode, 'patrol', 'Vigia ouve menos longe');

const phantoms = new Survival(gallery, 0);
const types = new Set();
for (const z of [25, 24, 23, 22]) phantoms.tick(0.02, actor({x: 4, z}), false);
for (let step = 0; step < 180; step++) {
  phantoms.tick(1, actor(gallery.start), false);
  if (phantoms.phantom) types.add(phantoms.phantom.kind);
}
assert.equal(types.size, 3, 'Passos, sombra e porta alternam no suspense');
assert.equal(phantoms.health, 100, 'Eventos falsos não causam dano');
assert.equal(phantoms.creatures.every(creature => creature.mode === 'dormant'), true);
console.log('Armadilhas, variação, distração por tiro, fusíveis, senha, gravação, santuário e sentidos — OK');
