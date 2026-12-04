// Application wiring: data, category switching, parts list, panel and view.

import { applyExplode, buildDrone, getPart, highlightPart } from './drone3d.js';
import { groupColor, themeFor } from './palette.js';

const STAGE_LABEL = {
  0: '基准件（不移动）',
  1: '第 1 阶段 · 最外层',
  2: '第 2 阶段 · 中间层',
  3: '第 3 阶段 · 核心层',
};

const SHAPE_LABEL = {
  box: '盒体',
  cylinder: '圆柱',
  sphere: '球体',
  cone: '圆锥',
  torus: '圆环',
  prop: '螺旋桨',
};

const state = {
  data: null,
  category: null,
  drone: null,
  explode: 0,
  selected: null,
  labels: true,
  webglError: null,
  threeError: null,
  error: null,
  ready: false,
};

let THREE = null;
let model = null;
let view = null;

const $ = (id) => document.getElementById(id);

function banner(message) {
  const node = $('banner');
  if (!message) {
    node.hidden = true;
    node.textContent = '';
    return;
  }
  node.hidden = false;
  node.textContent = message;
}

async function loadData() {
  const response = await fetch('data/drones.json');
  if (!response.ok) throw new Error(`data/drones.json -> HTTP ${response.status}`);
  return response.json();
}

// --- model ----------------------------------------------------------------

function rebuildModel() {
  model = THREE && state.drone ? buildDrone(THREE, state.drone) : null;
}

function viewState() {
  return {
    model,
    drone: state.drone,
    category: state.category,
    explode: state.explode,
    selected: state.selected,
    labels: state.labels,
  };
}

function refresh() {
  if (model) {
    applyExplode(model, state.explode);
    highlightPart(model, state.selected);
  }
  if (view) view.update(viewState());
  renderCategoryInfo();
  renderPartList();
  renderPanel();
  syncControls();
}

// --- actions --------------------------------------------------------------

function setCategory(categoryId) {
  const drones = state.data.drones.filter((drone) => drone.category === categoryId);
  if (drones.length === 0) return;
  state.category = categoryId;
  state.drone = drones[0];
  state.explode = 0;
  state.selected = null;
  rebuildModel();
  if (view) view.setModel(model);
  refresh();
}

function selectPart(partId) {
  state.selected = partId;
  refresh();
}

function setExplode(value) {
  state.explode = Math.max(0, Math.min(1, Number(value) || 0));
  refresh();
}

async function initView() {
  const root = $('view-root');
  root.innerHTML = '';
  if (!THREE) {
    state.webglError = state.threeError || 'three.js 不可用';
    showFallback();
    return;
  }
  try {
    const { createScene3D } = await import('./scene3d.js');
    view = await createScene3D({
      THREE, container: root, labelLayer: $('labels'), onSelect: selectPart,
    });
    view.setModel(model);
    banner('');
  } catch (error) {
    state.webglError = error.message || String(error);
    view = null;
    showFallback();
  }
}

function showFallback() {
  $('labels').style.display = 'none';
  banner(`3D 视图不可用（${state.webglError}）。部件列表与详情仍可正常使用。`);
}

// --- sidebar --------------------------------------------------------------

function renderCategoryButtons() {
  const host = $('category-buttons');
  host.innerHTML = '';
  state.data.categories.forEach((category) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.category = category.id;
    button.textContent = category.name;
    button.addEventListener('click', () => setCategory(category.id));
    host.appendChild(button);
  });
}

function renderCategoryInfo() {
  const category = state.data.categories.find((item) => item.id === state.category);
  $('category-blurb').textContent = category ? category.blurb : '';
  document.querySelectorAll('#category-buttons button').forEach((button) => {
    button.classList.toggle('active', button.dataset.category === state.category);
  });
}

function syncControls() {
  $('explode').value = String(Math.round(state.explode * 100));
  $('toggle-labels').checked = state.labels;
}

function renderPartList() {
  const host = $('part-list');
  host.innerHTML = '';
  const drone = state.drone;
  if (!drone) return;
  $('part-count').textContent = `${drone.parts.length} 件`;

  const groups = new Map();
  drone.parts.forEach((part) => {
    if (!groups.has(part.group)) groups.set(part.group, []);
    groups.get(part.group).push(part);
  });

  groups.forEach((parts, group) => {
    const block = document.createElement('div');
    block.className = 'group';

    const title = document.createElement('h3');
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.dataset.group = group;
    title.appendChild(dot);
    title.appendChild(document.createTextNode(`${group} `));
    const count = document.createElement('span');
    count.className = 'count';
    count.textContent = String(parts.length);
    title.appendChild(count);
    block.appendChild(title);

    const list = document.createElement('ul');
    parts.forEach((part) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'part-item';
      button.dataset.part = part.id;
      button.textContent = part.name;
      if (part.id === state.selected) button.classList.add('active');
      button.addEventListener('click', () => selectPart(part.id));
      item.appendChild(button);
      list.appendChild(item);
    });
    block.appendChild(list);
    host.appendChild(block);
  });
}

// --- panel ----------------------------------------------------------------

function kvHtml(pairs) {
  return `<div class="kv">${pairs
    .map(([key, value]) => `<span>${key}</span><span>${value}</span>`)
    .join('')}</div>`;
}

function renderPanel() {
  const body = $('panel-body');
  const drone = state.drone;
  if (!drone) {
    body.innerHTML = '';
    return;
  }

  const part = state.selected ? drone.parts.find((item) => item.id === state.selected) : null;
  if (!part) {
    $('panel-title').textContent = '机型概览';
    body.innerHTML = `
      <div class="card">
        <h3 id="panel-drone-name">${drone.name}</h3>
        <p class="hint">${drone.name_en}</p>
        <p>${drone.summary}</p>
        ${kvHtml(Object.entries(drone.specs || {}))}
      </div>
      <div class="card">
        <h3>操作</h3>
        <p class="hint">拖拽旋转，滚轮缩放，点击部件选中；拖动左侧滑块拆解。</p>
        <p class="hint">点击已选中的部件或空白处可取消选中。</p>
      </div>`;
    return;
  }

  const specs = Object.entries(part.specs || {});
  $('panel-title').textContent = '部件详情';
  body.innerHTML = `
    <div class="card">
      <h3 id="panel-part-name">${part.name}</h3>
      ${kvHtml([
        ['分组', `<span id="panel-part-group">${part.group}</span>`],
        ['拆解阶段', STAGE_LABEL[part.stage] || String(part.stage)],
        ['形状', SHAPE_LABEL[part.shape.type] || part.shape.type],
        ['装配位置 (m)', part.pos.map((v) => v.toFixed(3)).join(', ')],
      ])}
    </div>
    <div class="card">
      <h3>说明</h3>
      <p id="panel-part-desc">${part.desc}</p>
    </div>
    ${specs.length ? `<div class="card"><h3>参数</h3>${kvHtml(specs)}</div>` : ''}`;
}

// --- controls -------------------------------------------------------------

function bindControls() {
  $('explode').addEventListener('input', (event) => setExplode(event.target.value / 100));
  $('btn-explode').addEventListener('click', () => setExplode(1));
  $('btn-reset').addEventListener('click', () => {
    state.selected = null;
    setExplode(0);
  });
  $('toggle-labels').addEventListener('change', (event) => {
    state.labels = event.target.checked;
    refresh();
  });
}

// --- boot -----------------------------------------------------------------

window.__dfly = {
  state,
  selectPart,
  setCategory,
  setExplode,
  refresh,
  modelPartCount: () => (model ? model.parts.size : 0),
  partPosition: (partId) => {
    const entry = model ? getPart(model, partId) : null;
    return entry
      ? [entry.object.position.x, entry.object.position.y, entry.object.position.z]
      : null;
  },
  ready: false,
};

async function boot() {
  try {
    state.data = await loadData();
    renderCategoryButtons();
    bindControls();
    try {
      THREE = await import('../vendor/three.module.min.js');
    } catch (error) {
      state.threeError = error.message || String(error);
    }
    setCategory(state.data.categories[0].id);
    await initView();
    refresh();
    state.ready = true;
  } catch (error) {
    state.error = error.message || String(error);
    banner(`加载失败：${state.error}`);
  }
  window.__dfly.ready = true;
}

boot();
