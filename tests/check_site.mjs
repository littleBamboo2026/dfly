// Deployment-shape checks (T19-T21): the site must stay a pure static bundle.
//   node tests/check_site.mjs

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PUBLIC = resolve(ROOT, 'public');
const html = await readFile(resolve(PUBLIC, 'index.html'), 'utf8');
const summary = {};

// --- T19: relative references only, and every referenced file exists ---
const refs = [...html.matchAll(/(?:src|href)\s*=\s*"([^"]+)"/g)].map((match) => match[1]);
for (const ref of refs) {
  assert.ok(!/^[a-z][a-z0-9+.-]*:\/\//i.test(ref), `absolute URL in index.html: ${ref}`);
  assert.ok(!ref.startsWith('/'), `root-absolute path in index.html: ${ref}`);
  if (ref.startsWith('#') || ref.startsWith('data:')) continue;
  await readFile(resolve(PUBLIC, ref)); // throws when the asset is missing
}
summary.refs = refs;

// --- T20: no inline script code ---
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
assert.ok(scripts.length >= 2, 'at least errors.js and app.js are loaded');
for (const [, attrs, body] of scripts) {
  assert.match(attrs, /src=/, 'every script tag must reference a file');
  assert.equal(body.trim(), '', 'inline script code found');
}

// --- T21: deploy configuration ---
const toml = await readFile(resolve(ROOT, 'wrangler.toml'), 'utf8');
assert.match(toml, /pages_build_output_dir\s*=\s*"\.\/public"/, 'Pages output dir must be ./public');
const headers = await readFile(resolve(PUBLIC, '_headers'), 'utf8');
assert.match(headers, /Content-Security-Policy/);
assert.match(headers, /X-Content-Type-Options/);
assert.match(headers, /Cache-Control/);

// --- no backend calls, no remote assets ---
const sources = ['js/app.js', 'js/scene3d.js', 'js/drone3d.js', 'js/palette.js', 'js/errors.js'];
for (const source of sources) {
  const code = await readFile(resolve(PUBLIC, source), 'utf8');
  assert.ok(!/\/api\//.test(code), `${source} must not call a backend`);
  assert.ok(!/https?:\/\//.test(code), `${source} must not reference a remote URL`);
}
const css = await readFile(resolve(PUBLIC, 'css/app.css'), 'utf8');
assert.ok(!/url\(\s*['"]?https?:/i.test(css), 'css must not load remote assets');

// --- the site ships its own 404 page ---
const notFound = await readFile(resolve(PUBLIC, '404.html'), 'utf8');
assert.match(notFound, /404/, 'the 404 page says 404');
assert.ok(!/<script/i.test(notFound), 'the 404 page needs no script');
summary.notFoundPage = true;

summary.static = true;
console.log(JSON.stringify(summary));
