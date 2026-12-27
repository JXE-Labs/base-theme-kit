import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cart, line, product } from './fixtures.mjs';
import { open, render } from './helpers.mjs';

const drawer = render('sections/cart-drawer.liquid');
const trigger = '<a href="/cart" data-cart-drawer-trigger>Open cart</a>';
const card = render('snippets/product-card.liquid', { product: product() });

test('quick add puts the item in the cart and opens the drawer', async () => {
  const page = await open(drawer + card, { api: { '/cart/add.js': {}, '/cart.js': cart(line('a')) } });
  await page.getByRole('button', { name: 'Add' }).click();
  const dialog = page.getByRole('dialog', { name: 'Cart' });
  await dialog.getByRole('link', { name: 'Linen shirt' }).last().waitFor();
  assert.match(page.requests[0].body, /name="id"\r\n\r\n1\r\n/);
  assert.match(await dialog.innerText(), /\$10\.00/);
});

test('a rejected add shows the reason from Shopify', async () => {
  const page = await open(drawer + card, {
    api: { '/cart/add.js': { status: 422, description: 'Only 2 left' }, '/cart.js': cart() },
  });
  await page.getByRole('button', { name: 'Add' }).click();
  await page.getByRole('alert').getByText('Only 2 left').waitFor();
});

test('an HTML reply to add-to-cart shows a readable error', async () => {
  const page = await open(drawer + card, { api: { '/cart/add.js': '<html>', '/cart.js': cart() } });
  await page.getByRole('button', { name: 'Add' }).click();
  await page.getByRole('alert').getByText('Could not update cart. Please try again.').waitFor();
});

test('changing quantity saves a typed note first and keeps keyboard focus', async () => {
  let state = cart(line('a'));
  const page = await open(drawer + trigger, {
    api: {
      '/cart.js': () => state,
      '/cart/update.js': (request) => (state = { ...state, ...request.postDataJSON() }),
      '/cart/change.js': (request) => (state = { ...state, items: [line('a', { quantity: request.postDataJSON().quantity })] }),
    },
  });
  await page.getByText('Open cart').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByText('Add order note').click();
  await dialog.getByRole('textbox').fill('Gift wrap');
  await dialog.getByRole('button', { name: 'Increase quantity' }).click();
  await dialog.getByText('2', { exact: true }).waitFor();
  assert.deepEqual(page.requests.map((r) => r.path), ['/cart.js', '/cart/update.js', '/cart/change.js']);
  assert.equal(state.note, 'Gift wrap');
  assert.equal(await dialog.getByRole('textbox').inputValue(), 'Gift wrap');
  await page.waitForFunction(() => document.activeElement.dataset.cartAction === 'increase');
});

const engraved = {
  original_line_price: 2000,
  final_line_price: 1500,
  selling_plan_allocation: { selling_plan: { name: 'Monthly' } },
  line_level_discount_allocations: [{ amount: 500, discount_application: { title: 'VIP' } }],
};
const properties = { Engraving: '<b>Mia</b>', _hidden: 'x', File: 'https://cdn.test/uploads/1/art.png' };

async function checkLine(row) {
  const text = (await row.innerText()).replace(/\s+/g, ' ');
  for (const part of ['Engraving: <b>Mia</b>', 'File: art.png', 'Monthly', 'VIP', '$20.00', '$15.00']) {
    assert.ok(text.includes(part), `${part} missing from: ${text}`);
  }
  assert.ok(!text.includes('_hidden'));
}

test('the drawer shows properties, plan and discounts of a line', async () => {
  const page = await open(drawer + trigger, { api: { '/cart.js': cart(line('a', { ...engraved, properties })) } });
  await page.getByText('Open cart').click();
  await page.getByText('Monthly').waitFor();
  await checkLine(page.locator('[data-cart-items]'));
});

test('the cart page shows properties, plan and discounts of a line', async () => {
  const items = [line('a', { ...engraved, properties: Object.entries(properties) })];
  const page = await open(render('sections/main-cart.liquid', { cart: cart(...items) }));
  await checkLine(page.locator('form'));
});
