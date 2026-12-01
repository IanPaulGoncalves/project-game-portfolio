import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../src/levels.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { levels, TILE, cellKey, canStand, tileAt, findRoute, portalPose } =
  await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

for (const [index, level] of levels.entries()) {
  const context = `Fase ${index + 1}, ${level.name}`;
  assert.ok(level.map.every(row => row.length === level.map[0].length), `${context}, mapa retangular`);
  const collected = new Set();
  let current = level.start;

  // Follow the same routing and collection order used by the real pulse.
  for (let objective = 0; objective <= level.seals.length; objective++) {
    const route = findRoute(level, current, collected);
    assert.ok(route.length, `${context}, objetivo alcançável`);
    for (const cell of route) {
      assert.ok(canStand(level, cell.x * TILE, cell.z * TILE), `${context}, rota sem colisões`);
      assert.notEqual(tileAt(level, cell.x, cell.z), 'X', `${context}, rota evita armadilhas`);
    }
    current = route.at(-1);
    if (objective < level.seals.length) collected.add(cellKey(current));
    else assert.equal(cellKey(current), cellKey(level.exit), `${context}, rota termina na saída`);
  }

  for (const cell of [level.exit, ...level.traps]) {
    const pose = portalPose(level, cell);
    assert.ok(canStand(level, pose.x, pose.z), `${context}, portal fora das paredes`);
  }
  assert.equal(canStand(level, 0, 0), false, `${context}, parede bloqueia movimento`);
  assert.equal(canStand(level, -TILE, -TILE), false, `${context}, limites do mapa bloqueiam movimento`);
  console.log(`${context} — OK`);
}

console.log('10 mapas validados.');
