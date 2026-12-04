// WebGL view: renderer, camera, orbit controls, picking and HTML labels.
// The scene graph itself lives in drone3d.js, which is renderer-free.

import { themeFor } from './palette.js';

export async function createScene3D({ THREE, container, labelLayer, onSelect }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#dbeafe');
  const hemi = new THREE.HemisphereLight('#ffffff', '#8a97a6', 0.95);
  const sun = new THREE.DirectionalLight('#ffffff', 1.2);
  sun.position.set(2.5, 4, 3);
  scene.add(hemi, sun);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 100);
  const target = new THREE.Vector3(0, 0, 0);
  const orbit = { radius: 2, theta: 0.8, phi: 1.1 };
  const labels = new Map();
  let model = null;
  let current = null;

  function placeCamera() {
    const { radius, theta, phi } = orbit;
    camera.position.set(
      target.x + radius * Math.sin(phi) * Math.sin(theta),
      target.y + radius * Math.cos(phi),
      target.z + radius * Math.sin(phi) * Math.cos(theta),
    );
    camera.lookAt(target);
  }

  function resize() {
    const width = container.clientWidth || 900;
    const height = container.clientHeight || 600;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function fitCamera() {
    if (!model) return;
    const box = new THREE.Box3().setFromObject(model.root);
    const size = box.getSize(new THREE.Vector3());
    box.getCenter(target);
    orbit.radius = Math.max(size.x, size.y, size.z) * 3.0 + 0.3;
    placeCamera();
  }

  function setModel(next) {
    if (model) scene.remove(model.root);
    model = next;
    labelLayer.innerHTML = '';
    labels.clear();
    if (!model) return;
    scene.add(model.root);
    model.parts.forEach((entry, partId) => {
      const node = document.createElement('div');
      node.className = 'part-label';
      node.dataset.part = partId;
      node.textContent = entry.part.name;
      labelLayer.appendChild(node);
      labels.set(partId, node);
    });
    fitCamera();
  }

  // --- labels ---
  const scratch = new THREE.Vector3();

  function updateLabels() {
    if (!model || !current) return;
    const width = container.clientWidth || 900;
    const height = container.clientHeight || 600;
    const show = current.labels && current.explode > 0.35;
    model.parts.forEach((entry, partId) => {
      const node = labels.get(partId);
      if (!show) {
        node.style.display = 'none';
        return;
      }
      entry.object.getWorldPosition(scratch);
      scratch.project(camera);
      const visible = scratch.z > -1 && scratch.z < 1;
      node.style.display = visible ? 'block' : 'none';
      node.style.left = `${(scratch.x * 0.5 + 0.5) * width}px`;
      node.style.top = `${(-scratch.y * 0.5 + 0.5) * height}px`;
      node.classList.toggle('selected', current.selected === partId);
    });
  }

  // --- picking ---
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function pick(event) {
    if (!model) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(model.root.children, true);
    for (const hit of hits) {
      let node = hit.object;
      while (node) {
        if (node.userData && node.userData.partId) return node.userData.partId;
        node = node.parent;
      }
    }
    return null;
  }

  // --- orbit controls ---
  let dragging = false;
  let moved = 0;
  let lastX = 0;
  let lastY = 0;

  function onPointerDown(event) {
    dragging = true;
    moved = 0;
    lastX = event.clientX;
    lastY = event.clientY;
  }

  function onPointerMove(event) {
    if (!dragging) return;
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    orbit.theta -= dx * 0.006;
    orbit.phi = Math.max(0.25, Math.min(1.5, orbit.phi - dy * 0.006));
    placeCamera();
  }

  function onPointerUp(event) {
    if (!dragging) return;
    dragging = false;
    if (moved < 6) {
      const partId = pick(event);
      onSelect(partId);
    }
  }

  function onWheel(event) {
    event.preventDefault();
    orbit.radius = Math.max(0.4, Math.min(30, orbit.radius * (1 + event.deltaY * 0.001)));
    placeCamera();
  }

  const dom = renderer.domElement;
  dom.addEventListener('pointerdown', onPointerDown);
  dom.addEventListener('pointermove', onPointerMove);
  dom.addEventListener('pointerup', onPointerUp);
  dom.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('resize', resize);

  let frame = 0;
  function loop() {
    frame = requestAnimationFrame(loop);
    if (model) model.root.updateMatrixWorld(true);
    updateLabels();
    renderer.render(scene, camera);
  }

  resize();
  placeCamera();
  loop();

  return {
    kind: '3d',
    setModel,
    update(state) {
      current = state;
      scene.background.set(themeFor(state.category).sky);
    },
    resize,
    dispose() {
      cancelAnimationFrame(frame);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', resize);
      renderer.dispose();
      labelLayer.innerHTML = '';
      container.innerHTML = '';
    },
  };
}
