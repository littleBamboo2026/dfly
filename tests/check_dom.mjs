// Page checks (T13-T18): jsdom drives the real page against the real files.
//   node tests/check_dom.mjs
//
// No server and no GPU: resources are read from ./public and the WebGL view
// fails on purpose, so the data UI (categories, parts list, panel) has to keep
// working — the same fallback a user hits on a GPU-less machine.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import jsdom from 'jsdom';

// jsdom is CommonJS: take everything from the default export.
const { JSDOM, VirtualConsole, requestInterceptor } = jsdom;

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PUBLIC = resolve(ROOT, 'public');
const ORIGIN = 'https://dfly.example';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

/** Serves jsdom's own subresource requests (classic scripts, css) from ./public. */
const fileInterceptor = requestInterceptor((request) => {
  const url = new URL(request.url);
  if (url.origin !== ORIGIN) return undefined;
  const relative = url.pathname.replace(/^\/+/, '') || 'index.html';
  try {
    return new Response(readFileSync(join(PUBLIC, relative)), {
      status: 200,
      headers: {
        'Content-Type': MIME[extname(relative).toLowerCase()] || 'application/octet-stream',
      },
    });
  } catch {
    return new Response('not found', { status: 404 });
  }
});

const html = await readFile(join(PUBLIC, 'index.html'), 'utf8');
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', () => {});
const dom = new JSDOM(html, {
  url: `${ORIGIN}/`,
  runScripts: 'dangerously',
  resources: { interceptors: [fileInterceptor] },
  pretendToBeVisual: true,
  virtualConsole,
});
const { window } = dom;

const errors = [];
process.on('unhandledRejection', (reason) => {
  errors.push(`unhandledRejection: ${reason}`);
  process.exitCode = 1;
});

globalThis.window = window;
globalThis.document = window.document;
globalThis.Event = window.Event;
globalThis.MouseEvent = window.MouseEvent;
globalThis.requestAnimationFrame = window.requestAnimationFrame
  ? window.requestAnimationFrame.bind(window)
  : (callback) => setTimeout(callback, 16);
globalThis.cancelAnimationFrame = window.cancelAnimationFrame
  ? window.cancelAnimationFrame.bind(window)
  : (id) => clearTimeout(id);

// The app fetches data/drones.json relative to the page; serve it from disk.
globalThis.fetch = async (input, init) => {
  const url = typeof input === 'string' ? new URL(input, window.location.href) : new URL(input.url);
  if (url.origin !== ORIGIN) return fetch(url, init);
  const relative = url.pathname.replace(/^\/+/, '') || 'index.html';
  try {
    const body = await readFile(join(PUBLIC, relative));
    return new Response(body, {
      status: 200,
      headers: { 'Content-Type': MIME[extname(relative).toLowerCase()] || 'application/octet-stream' },
    });
  } catch {
    return new Response('not found', { status: 404 });
  }
};

await import('../public/js/app.js');

const sleep = (ms) => new Promise((resolve_) => setTimeout(resolve_, ms));
for (let i = 0; i < 100 && !(window.__dfly && window.__dfly.ready); i += 1) {
  await sleep(100);
}

const app = window.__dfly;
const doc = window.document;
const summary = {};

assert.ok(app && app.ready, 'app booted');
assert.equal(app.state.error, null, `boot error: ${app.state.error}`);

// --- T13: initial render ---
const buttons = doc.querySelectorAll('#category-buttons button');
assert.equal(buttons.length, 5, 'five category buttons');
const firstDrone = app.state.drone;
assert.equal(doc.querySelectorAll('#part-list .part-item').length, firstDrone.parts.length);
assert.equal(app.modelPartCount(), firstDrone.parts.length, 'scene graph built for the drone');
assert.ok(doc.getElementById('panel-drone-name').textContent.includes(firstDrone.name));
summary.initial = {
  category: app.state.category,
  drone: firstDrone.id,
  listItems: doc.querySelectorAll('#part-list .part-item').length,
  modelParts: app.modelPartCount(),
};

// --- T14: switching category rebuilds everything ---
doc.querySelector('#category-buttons button[data-category="fixedwing"]').click();
assert.equal(app.state.category, 'fixedwing');
assert.notEqual(app.state.drone.id, firstDrone.id);
assert.equal(doc.querySelectorAll('#part-list .part-item').length, app.state.drone.parts.length);
assert.equal(app.modelPartCount(), app.state.drone.parts.length);
assert.ok(doc.getElementById('panel-drone-name').textContent.includes(app.state.drone.name));
summary.switched = {
  category: app.state.category,
  drone: app.state.drone.id,
  listItems: doc.querySelectorAll('#part-list .part-item').length,
  modelParts: app.modelPartCount(),
};

// --- T15: selecting a part from the list ---
const firstItem = doc.querySelector('#part-list .part-item');
firstItem.click();
assert.equal(app.state.selected, firstItem.dataset.part);
assert.equal(doc.getElementById('panel-part-name').textContent, firstItem.textContent);
assert.ok(doc.getElementById('panel-part-group').textContent.length > 0);
assert.ok(doc.getElementById('panel-part-desc').textContent.length > 0);
summary.selected = {
  part: app.state.selected,
  name: doc.getElementById('panel-part-name').textContent,
  group: doc.getElementById('panel-part-group').textContent,
};

// --- T16: the explode slider moves parts ---
const movingPart = app.state.drone.parts.find((part) => part.stage > 0);
const before = app.partPosition(movingPart.id);
const slider = doc.getElementById('explode');
slider.value = '100';
slider.dispatchEvent(new window.Event('input', { bubbles: true }));
const after = app.partPosition(movingPart.id);
assert.equal(app.state.explode, 1);
assert.notDeepEqual(before, after, 'the part moved');
summary.explode = { part: movingPart.id, before, after };

// --- T17: buttons ---
doc.getElementById('btn-reset').click();
assert.equal(app.state.explode, 0, 'reset returns to assembled');
assert.equal(app.state.selected, null, 'reset clears the selection');
doc.getElementById('btn-explode').click();
assert.equal(app.state.explode, 1, 'explode-all opens the drone');
doc.getElementById('btn-reset').click();

// --- T18: WebGL unavailable, data UI still works ---
const banner = doc.getElementById('banner');
assert.equal(banner.hidden, false, 'fallback banner is visible');
assert.match(banner.textContent, /3D 视图不可用/);
assert.ok(app.state.webglError, 'the WebGL error is recorded');
doc.querySelector('#part-list .part-item').click();
assert.ok(doc.getElementById('panel-part-name').textContent.length > 0,
  'the panel still works without 3D');
summary.fallback = { banner: banner.textContent, webglError: app.state.webglError };

// --- no uncaught errors anywhere ---
assert.equal(window.__errors.length, 0, 'errors.js collected nothing');
assert.deepEqual(errors, [], 'no unhandled rejections');

console.log(JSON.stringify(summary));
dom.window.close();
