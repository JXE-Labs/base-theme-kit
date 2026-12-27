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

const logo = { src: '/img/logo.png', width: 400, height: 100, alt: '' };
const homeLink = (page) => page.locator('header a[href="/"]').first();

test('the header shows the uploaded logo, at the chosen width and named after the shop', async () => {
  const page = await open(render('sections/header.liquid', { settings: { menu, logo, logo_width: 160 } }));
  const image = homeLink(page).getByRole('img', { name: 'Test shop' });
  const box = await image.boundingBox();
  assert.equal(box.width, 160);
  assert.ok(box.height <= 64, `logo is ${box.height}px high in a 64px header`);
  assert.equal((await homeLink(page).innerText()).trim(), '');
});

test('the header falls back to the shop name without a logo', async () => {
  const page = await open(header);
  assert.equal(await homeLink(page).innerText(), 'Test shop');
});

const longMenu = render('sections/header.liquid', {
  settings: { menu: links('New arrivals', 'Best sellers', 'Clothing', 'Accessories', 'Homeware', 'Gift cards', 'Our story', 'Journal') },
});

for (const width of [768, 1024, 1280]) {
  test(`eight menu links stay on one line or move into the drawer: ${width}px`, async () => {
    const page = await open(longMenu, { device: { viewport: { width, height: 900 } } });
    if (await page.getByRole('button', { name: 'Menu' }).isVisible()) {
      await page.getByRole('button', { name: 'Menu' }).click();
      assert.ok(await page.getByRole('dialog').getByRole('link', { name: 'Journal' }).isVisible());
      return;
    }
    const heights = await page.locator('header nav a').evaluateAll((nodes) => nodes.map((node) => node.offsetHeight));
    assert.ok(Math.max(...heights) < 30, `link heights: ${heights}`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  });
}

test('the cart link announces how many items it holds', async () => {
  const context = { settings: { menu } };
  let page = await open(render('sections/header.liquid', { ...context, cart: { item_count: 3 } }));
  assert.ok(await page.getByRole('link', { name: 'Cart 3', exact: true }).isVisible());
  page = await open(header);
  assert.ok(await page.getByRole('link', { name: 'Cart', exact: true }).isVisible());
});
