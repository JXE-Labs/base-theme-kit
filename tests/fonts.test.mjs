import assert from 'node:assert/strict';
import { test } from 'node:test';
import { product } from './fixtures.mjs';
import { open, read, render, themeStyle } from './helpers.mjs';

const typography = JSON.parse(read('config/settings_schema.json')).flatMap((group) => group.settings ?? []);
const family = (locator) => locator.first().evaluate((node) => getComputedStyle(node).fontFamily);
const mono = /^"?Test Mono"?, monospace$/;

test('merchants pick the monospace font next to the other two', () => {
  const pickers = typography.filter((setting) => setting.type === 'font_picker');
  assert.deepEqual(pickers.map((setting) => setting.id), ['type_font_1', 'type_font_2', 'type_font_mono']);
  assert.equal(pickers[2].default, 'geist_mono_n4');
});

test('body and headings cannot be set to the monospace font', () => {
  const choices = typography.filter((setting) => /^font_(body|h\d)$/.test(setting.id));
  assert.equal(choices.length, 7);
  for (const { id, options } of choices) assert.deepEqual(options.map((option) => option.value), ['font_1', 'font_2'], id);
});

test('only one file of the monospace font is loaded, the regular one', () => {
  assert.deepEqual(themeStyle.match(/face: Test Mono.*?(?= \*\/)/g), ['face: Test Mono 400 normal']);
});

test('the footer version is monospace, the rest of the footer is not', async () => {
  const page = await open(render('sections/footer.liquid'));
  assert.match(await family(page.getByText(/^v\d+\.\d+\.\d+$/)), mono);
  assert.doesNotMatch(await family(page.getByText('©')), mono);
});

test('the gift card code is monospace, its balance is not', async () => {
  const card = { balance: 5000, enabled: true, code: 'ABCD1234', qr_identifier: 'x' };
  const page = await open(render('templates/gift_card.liquid', { gift_card: card }));
  assert.match(await family(page.getByText('ABCD1234')), mono);
  assert.doesNotMatch(await family(page.getByText('$50.00')), mono);
});

test('code in merchant text is monospace and close to the text size', async () => {
  const content = '<p>Use <code>SAVE10</code></p><pre><code>line one\nline two</code></pre>';
  const page = await open(render('sections/main-page.liquid', { page: { title: 'Help', content } }));
  const size = (selector) => page.locator(selector).evaluate((node) => parseFloat(getComputedStyle(node).fontSize));
  const text = await size('.jxe-rte p');
  for (const selector of ['p code', 'pre', 'pre code']) {
    assert.match(await family(page.locator(selector)), mono, selector);
    const ratio = (await size(selector)) / text;
    assert.ok(ratio >= 0.85 && ratio <= 1, `${selector} is ${ratio} of the text size`);
  }
  assert.doesNotMatch(await family(page.locator('.jxe-rte p')), mono);
});

test('prices keep the body font', async () => {
  const page = await open(render('blocks/product-price.liquid', { product: product() }));
  assert.doesNotMatch(await family(page.locator('[data-product-price]')), mono);
});
