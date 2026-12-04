// Scene-graph checks (T06-T12), driven headless in Node — no GPU, no DOM.
//   node tests/check_drone3d.mjs

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from '../public/vendor/three.module.min.js';
import {
  applyExplode, buildDrone, getPart, highlightPart, stageProgress,
} from '../public/js/drone3d.js';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const data = JSON.parse(await readFile(resolve(ROOT, 'public/data/drones.json'), 'utf8'));
const summary = {};

// --- T09 / T10: stage windows ---
for (const e of [0.1, 0.3, 0.5, 0.7, 0.9]) {
  assert.ok(stageProgress(1, e) >= stageProgress(2, e) - 1e-9, `stage 1 leads stage 2 at e=${e}`);
  assert.ok(stageProgress(2, e) >= stageProgress(3, e) - 1e-9, `stage 2 leads stage 3 at e=${e}`);
}
assert.ok(stageProgress(1, 0.5) > 0.99, 'stage 1 is complete at e=0.5');
assert.equal(stageProgress(3, 0.5), 0, 'stage 3 has not started at e=0.5');
assert.equal(stageProgress(0, 1), 0, 'anchors never move');

for (const drone of data.drones) {
  const model = buildDrone(THREE, drone);

  // --- T06: every part is built ---
  assert.equal(model.parts.size, drone.parts.length, `${drone.id} part count`);

  // --- T12: world positions are finite ---
  model.root.updateMatrixWorld(true);
  const world = new THREE.Vector3();
  model.parts.forEach((entry, id) => {
    entry.object.getWorldPosition(world);
    assert.ok(Number.isFinite(world.x) && Number.isFinite(world.y) && Number.isFinite(world.z),
      `${drone.id}/${id} world position`);
  });

  // --- T07: e=0 restores the assembled state ---
  applyExplode(model, 1);
  applyExplode(model, 0);
  model.parts.forEach((entry, id) => {
    const p = entry.object.position;
    assert.ok(Math.abs(p.x - entry.base.x) < 1e-9
      && Math.abs(p.y - entry.base.y) < 1e-9
      && Math.abs(p.z - entry.base.z) < 1e-9, `${drone.id}/${id} back at base`);
  });

  // --- T08: e=1 moves every non-anchor to base + explode ---
  applyExplode(model, 1);
  let moved = 0;
  model.parts.forEach((entry, id) => {
    const p = entry.object.position;
    if (entry.stage === 0) {
      assert.ok(Math.abs(p.x - entry.base.x) < 1e-9, `${drone.id}/${id} anchor stays`);
      return;
    }
    const distance = Math.hypot(p.x - entry.base.x, p.y - entry.base.y, p.z - entry.base.z);
    assert.ok(distance > 1e-6, `${drone.id}/${id} did not move`);
    assert.ok(Math.abs(p.x - (entry.base.x + entry.explode.x)) < 1e-9
      && Math.abs(p.y - (entry.base.y + entry.explode.y)) < 1e-9
      && Math.abs(p.z - (entry.base.z + entry.explode.z)) < 1e-9,
    `${drone.id}/${id} lands on base + explode`);
    moved += 1;
  });

  // --- T11: highlight on and off ---
  const firstId = drone.parts[0].id;
  highlightPart(model, firstId);
  assert.ok(getPart(model, firstId).material.emissiveIntensity > 0, 'selected part glows');
  assert.equal(getPart(model, drone.parts[1].id).material.emissiveIntensity, 0,
    'other parts stay dark');
  highlightPart(model, null);
  assert.equal(getPart(model, firstId).material.emissiveIntensity, 0, 'highlight clears');

  summary[drone.id] = { parts: model.parts.size, moved };
}

console.log(JSON.stringify(summary));
