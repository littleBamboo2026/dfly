// Scene-graph construction and explode logic for one drone.
//
// Pure by design: THREE is passed in and no DOM is touched, so this module runs
// unchanged in the browser and headless in Node (tests/check_drone3d.mjs).

/** Progress window per explode stage: [start, end] on the global slider. */
export const STAGE_WINDOWS = {
  1: [0.0, 0.45],
  2: [0.25, 0.75],
  3: [0.55, 1.0],
};

export const GROUPS = ['机身', '动力', '航电', '载荷', '起落架', '气动面'];

const DEG = Math.PI / 180;

export function smoothstep(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

/** How far a stage has progressed at global explode value e (0..1). */
export function stageProgress(stage, e) {
  const window = STAGE_WINDOWS[stage];
  if (!window) return 0; // stage 0 is the anchor and never moves
  const [start, end] = window;
  return smoothstep((e - start) / (end - start));
}

function material(THREE, color) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.15 });
}

function box(THREE, w, h, d, mat, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  return mesh;
}

/** Build the geometry for one part, centred on its own origin. */
export function buildPart(THREE, part) {
  const group = new THREE.Group();
  group.name = part.id;
  const mat = material(THREE, part.color);
  const shape = part.shape;

  switch (shape.type) {
    case 'box':
      group.add(box(THREE, shape.size[0], shape.size[1], shape.size[2], mat));
      break;
    case 'cylinder':
      group.add(new THREE.Mesh(
        new THREE.CylinderGeometry(shape.radius, shape.radius, shape.height, 24), mat));
      break;
    case 'sphere':
      group.add(new THREE.Mesh(new THREE.SphereGeometry(shape.radius, 24, 16), mat));
      break;
    case 'cone':
      group.add(new THREE.Mesh(new THREE.ConeGeometry(shape.radius, shape.height, 24), mat));
      break;
    case 'torus': {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(shape.radius, shape.tube, 12, 36), mat);
      ring.rotation.x = Math.PI / 2; // lie flat in the rotor plane
      group.add(ring);
      break;
    }
    case 'prop': {
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(shape.radius * 0.1, shape.radius * 0.1,
          shape.thickness * 3, 16), mat);
      group.add(hub);
      const blades = shape.blades || 2;
      for (let i = 0; i < blades; i += 1) {
        const arm = new THREE.Group();
        arm.rotation.y = (i * 2 * Math.PI) / blades;
        arm.add(box(THREE, shape.radius, shape.thickness, shape.radius * 0.18, mat,
          shape.radius / 2, 0, 0));
        group.add(arm);
      }
      break;
    }
    default:
      throw new Error(`unknown shape type: ${shape.type}`);
  }

  return { group, material: mat };
}

/** Build the whole drone: one group per part, positioned as assembled. */
export function buildDrone(THREE, drone) {
  const root = new THREE.Group();
  root.name = drone.id;
  const parts = new Map();

  drone.parts.forEach((part) => {
    const built = buildPart(THREE, part);
    const object = built.group;
    object.position.set(part.pos[0], part.pos[1], part.pos[2]);
    object.rotation.set(part.rot[0] * DEG, part.rot[1] * DEG, part.rot[2] * DEG);
    object.traverse((node) => { node.userData.partId = part.id; });
    root.add(object);

    parts.set(part.id, {
      part,
      object,
      material: built.material,
      base: { x: part.pos[0], y: part.pos[1], z: part.pos[2] },
      explode: { x: part.explode[0], y: part.explode[1], z: part.explode[2] },
      stage: part.stage,
    });
  });

  return { root, parts, drone };
}

/** Move every part along its explode vector according to the global slider. */
export function applyExplode(model, e) {
  model.parts.forEach((entry) => {
    const k = stageProgress(entry.stage, e);
    entry.object.position.set(
      entry.base.x + entry.explode.x * k,
      entry.base.y + entry.explode.y * k,
      entry.base.z + entry.explode.z * k,
    );
  });
}

/** Give the selected part an emissive glow; clear every other part. */
export function highlightPart(model, partId) {
  model.parts.forEach((entry, id) => {
    const selected = id === partId;
    entry.material.emissive.set(selected ? '#ff8a00' : '#000000');
    entry.material.emissiveIntensity = selected ? 0.55 : 0;
    entry.material.needsUpdate = true;
  });
}

export function getPart(model, partId) {
  return model.parts.get(partId) || null;
}
