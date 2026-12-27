import assert from 'node:assert/strict';
import { test } from 'node:test';
import { links } from './fixtures.mjs';
import { open, render } from './helpers.mjs';

const menu = links('Home', 'Shop');
menu.links[1].links = links('Rings', 'Sale').links;
menu.links[1].links[0].links = links('Gold').links;
const header = render('sections/header.liquid', { settings: { menu } });

test('nested menu links are reachable on desktop and in the mobile drawer', async () => {
  const page = await open(header);
  for (const nav of ['header nav', '#jxe-mobile-menu nav']) {
    const hrefs = await page.locator(`${nav} a`).evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')));
    assert.deepEqual(hrefs, ['/Home', '/Shop', '/Rings', '/Gold', '/Sale']);
  }
});

test('a menu dropdown closes on Escape and on an outside click', async () => {
  const page = await open(header);
  const dropdown = page.locator('header details');
  await dropdown.locator('summary').click();
  await page.keyboard.press('Escape');
  assert.equal(await dropdown.getAttribute('open'), null);
  await dropdown.locator('summary').click();
  await page.mouse.click(700, 700);
  assert.equal(await dropdown.getAttribute('open'), null);
});
