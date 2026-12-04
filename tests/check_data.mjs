// Data checks (T01-T05): structure and parameter validity of drones.json.
//   node tests/check_data.mjs

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const data = JSON.parse(await readFile(resolve(ROOT, 'public/data/drones.json'), 'utf8'));

const MIN_PARTS = { multirotor: 20, fixedwing: 14, vtol: 20, fpv: 16, hexacopter: 24 };
const GROUPS = new Set(['机身', '动力', '航电', '载荷', '起落架', '气动面']);
const SHAPES = new Set(['box', 'cylinder', 'sphere', 'cone', 'torus', 'prop']);
const summary = {};

// --- T01: categories ---
assert.equal(data.categories.length, 5, 'five categories');
const categoryIds = data.categories.map((category) => category.id);
assert.equal(new Set(categoryIds).size, 5, 'category ids are unique');
summary.categories = categoryIds;

// --- T02: a drone per category, enough parts ---
summary.drones = [];
for (const [id, min] of Object.entries(MIN_PARTS)) {
  const drones = data.drones.filter((drone) => drone.category === id);
  assert.ok(drones.length >= 1, `category ${id} has a drone`);
  for (const drone of drones) {
    assert.ok(drone.parts.length >= min, `${drone.id} has ${drone.parts.length} parts, need ${min}`);
    summary.drones.push({ id: drone.id, category: drone.category, parts: drone.parts.length });
  }
}

// --- T03 / T04 / T05: parts are well formed ---
for (const drone of data.drones) {
  const ids = new Set();
  let anchors = 0;
  for (const part of drone.parts) {
    const label = `${drone.id}/${part.id}`;
    assert.ok(!ids.has(part.id), `${label} duplicate id`);
    ids.add(part.id);
    assert.ok(part.name, `${label} needs a name`);
    assert.ok(part.desc, `${label} needs a description`);
    assert.ok(GROUPS.has(part.group), `${label} unknown group ${part.group}`);
    assert.ok(SHAPES.has(part.shape.type), `${label} unknown shape ${part.shape.type}`);

    const shape = part.shape;
    const sizes = shape.type === 'box'
      ? shape.size
      : [shape.radius, shape.height, shape.tube, shape.thickness].filter((v) => v !== undefined);
    for (const value of sizes) {
      assert.ok(Number.isFinite(value) && value > 0, `${label} size must be positive`);
    }
    for (const value of [...part.pos, ...part.explode, ...part.rot]) {
      assert.ok(Number.isFinite(value), `${label} non-finite vector component`);
    }
    assert.match(part.color, /^#[0-9a-f]{6}$/i, `${label} colour must be #rrggbb`);
    assert.ok([0, 1, 2, 3].includes(part.stage), `${label} stage must be 0..3`);
    if (part.stage === 0) anchors += 1;
  }
  assert.ok(anchors >= 1, `${drone.id} needs at least one anchor part`);
}

summary.totalParts = data.drones.reduce((n, drone) => n + drone.parts.length, 0);
console.log(JSON.stringify(summary));
