import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import { test } from 'node:test';
import { read } from './helpers.mjs';

const files = globSync('{layout,sections,blocks,snippets,templates}/*.liquid', { cwd: new URL('../', import.meta.url).pathname });
const source = files.map((file) => ({ file, text: read(file) }));

test('storefront text and locale keys match in both directions', () => {
  const flatten = (node, path = '') =>
    Object.entries(node).flatMap(([key, value]) => (typeof value === 'string' ? [path + key] : flatten(value, `${path}${key}.`)));
  const defined = flatten(JSON.parse(read('locales/en.default.json')));
  const used = new Set(source.flatMap(({ text }) => [...text.matchAll(/'([\w.]+)' \| t\b/g)].map((match) => match[1])));
  assert.deepEqual([...used].filter((key) => !defined.includes(key)), [], 'used but not translated');
  assert.deepEqual(defined.filter((key) => !used.has(key)), [], 'translated but never used');
});

test('package.json and the theme settings carry the same version', () => {
  const [info] = JSON.parse(read('config/settings_schema.json'));
  assert.equal(info.theme_version, JSON.parse(read('package.json')).version);
});
