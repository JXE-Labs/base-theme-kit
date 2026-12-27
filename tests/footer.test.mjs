import assert from 'node:assert/strict';
import { test } from 'node:test';
import { desktop, open, phone, read, render } from './helpers.mjs';

const country = (iso_code, name, code, symbol) => ({ iso_code, name, currency: { iso_code: code, symbol } });
const countries = [country('IN', 'India', 'INR', '₹'), country('DE', 'Germany', 'EUR', '€')];
const languages = [{ iso_code: 'en', endonym_name: 'English' }, { iso_code: 'de', endonym_name: 'Deutsch' }];
const footer = (available_countries, available_languages) =>
  render('sections/footer.liquid', {
    localization: { available_countries, available_languages, country: countries[0], language: languages[0] },
  });
const menu = (page, label) => page.locator('footer summary', { hasText: `${label}:` });

test('picking a country or language switches at once, with or without JavaScript', async () => {
  for (const javaScriptEnabled of [true, false]) {
    for (const [label, name, body] of [['Country', /Germany/, 'country_code=DE'], ['Language', 'Deutsch', 'locale_code=de']]) {
      const page = await open(footer(countries, languages), { javaScriptEnabled, api: { '/form/localization': 'ok' } });
      await menu(page, label).click();
      await page.getByRole('button', { name }).click();
      await page.getByText('ok').waitFor();
      assert.equal(page.requests[0].body, body);
    }
  }
});

test('the menus show the current country and language, and mark them in the list', async () => {
  const page = await open(footer([...countries].reverse(), [...languages].reverse()));
  for (const [label, current] of [['Country', /India/], ['Language', /English/]]) {
    assert.match(await menu(page, label).innerText(), current);
    await menu(page, label).click();
    assert.match(await page.locator('footer details[open] [aria-current]').innerText(), current);
  }
});

test('currency is named only when it differs between countries', async () => {
  const same = await open(footer([countries[0], country('CA', 'Canada', 'INR', '₹')], []));
  assert.doesNotMatch(await same.locator('footer').textContent(), /INR/);
  const mixed = await open(footer(countries, []));
  assert.match(await menu(mixed, 'Country').innerText(), /INR ₹/);
});

test('a long country list stays on screen and scrolls', async () => {
  const many = Array.from({ length: 200 }, (_, i) => country(`C${i}`, `South Georgia & South Sandwich Islands ${i}`, 'GBP', '£'));
  for (const device of [phone, desktop]) {
    const page = await open(`<div style="height: 1500px"></div>${footer([countries[0], ...many], languages)}`, { device });
    await menu(page, 'Country').click();
    const box = await page.locator('footer details[open] form').boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= device.viewport.width, JSON.stringify(box));
    assert.ok(box.y >= 0 && box.y + box.height <= device.viewport.height, JSON.stringify(box));
  }
});

test('a store with one market and one language shows no selectors', async () => {
  const page = await open(footer(countries.slice(0, 1), languages.slice(0, 1)));
  assert.equal(await page.locator('footer details').count(), 0);
});

test('the footer shows the release version', async () => {
  const page = await open(footer([], []));
  await page.getByText(`v${JSON.parse(read('package.json')).version}`, { exact: true }).waitFor();
});

test('social links come from the Brand settings and only filled ones show', async () => {
  const shop = (brand) => ({ name: 'Test shop', policies: [], enabled_payment_types: [], brand });
  const social_links = { tiktok: { value: 'https://tiktok.com/@shop' }, twitter: { value: 'https://x.com/shop' }, youtube: { value: '' } };
  const page = await open(render('sections/footer.liquid', { shop: shop({ metafields: { social_links } }) }));
  const list = page.getByRole('list', { name: 'Social media' });
  assert.deepEqual(await list.getByRole('link').evaluateAll((all) => all.map((a) => [a.textContent.trim(), a.href])), [
    ['TikTok', 'https://tiktok.com/@shop'],
    ['X', 'https://x.com/shop'],
  ]);
  const empty = await open(render('sections/footer.liquid', { shop: shop({ metafields: {} }) }));
  assert.equal(await empty.getByRole('list', { name: 'Social media' }).count(), 0);
});
