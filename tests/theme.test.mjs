import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import { test } from 'node:test';
import { read, schemaOf } from './helpers.mjs';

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

test('every rich text output sits in a .jxe-rte element', () => {
  const missing = source.flatMap(({ file, text }) => {
    const richtext = (schemaOf(file).settings ?? []).filter((s) => s.type === 'richtext').map((s) => `settings.${s.id}`);
    const outputs = ['page.content', 'article.content', 'product.description', 'collection.description', ...richtext];
    return outputs
      .flatMap((output) => [...text.matchAll(new RegExp(`{{-? *[\\w.]*\\b${output.replace('.', '\\.')} *-?}}`, 'g'))])
      .filter((match) => !text.slice(0, match.index).match(/<\w+[^<]*$/)?.[0].includes('jxe-rte'))
      .map((match) => `${file}: ${match[0]}`);
  });
  assert.deepEqual(missing, []);
});

test('loops over lists that Shopify caps at 50 are paginated or limited', () => {
  const capped = /{%-? for \w+ in ([\w.]*\b(?:collections|products|articles|comments|results|pages))(\s[^%]*)%}/g;
  const unbounded = source.flatMap(({ file, text }) =>
    [...text.matchAll(capped)]
      // recommendations are limited by the request URL
      .filter(([, list, rest]) => list !== 'recommendations.products' && !rest.includes('limit:') && !text.includes(`paginate ${list} by`))
      .map(([loop]) => `${file}: ${loop}`),
  );
  assert.deepEqual(unbounded, []);
});
