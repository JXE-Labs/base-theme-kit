import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allocation, media, product, variant } from './fixtures.mjs';
import { open, phone, render } from './helpers.mjs';
import { productPage } from './product.test.mjs';

const weekly = { id: 71, name: 'Delivered weekly' };
const yearly = { id: 72, name: 'A year, paid up front' };
const trial = { id: 73, name: 'Try before you buy' };
const groups = [
  { id: 'a', name: 'Subscription', selling_plans: [weekly] },
  { id: 'b', name: 'Prepaid', selling_plans: [yearly] },
  { id: 'c', name: 'Trial', selling_plans: [trial] },
];
const image = (id) => ({ featured_media: media(id), featured_image: media(id).preview_image });
const wax = variant(1, ['Wax'], {
  ...image('main'),
  selling_plan_allocations: [
    allocation(weekly, 850, { compare_at_price: 1000 }),
    allocation(yearly, 9600, { compare_at_price: 12000, per_delivery_price: 800 }),
  ],
});
const sample = variant(2, ['Sample'], { ...image('back'), selling_plan_allocations: [allocation(trial, 2000, { checkout_charge_amount: 0 })] });
const plain = variant(3, ['Plain'], { selling_plan_allocations: [] });
const item = (variants = [wax, sample, plain], extra = {}) => product(variants, { selling_plan_groups: groups, ...extra });

const price = (page) => page.locator('[data-product-price]').innerText();
const plans = (page) => page.getByRole('group', { name: 'Purchase options' });
const choose = (page, name) => plans(page).getByRole('radio', { name }).check();
const pick = (page, value) => page.locator('label.variant-option__button-label', { hasText: value }).click();
// Shopify's "Buy it now" button reads the first field with this name, so there may be only one
const sentPlan = (page) => page.locator('[data-product-form]').evaluate((form) => form.querySelector('[name="selling_plan"]')?.value ?? null);

test('a plan updates the price, the link and what is sent to the cart', async () => {
  const page = await open(productPage(item()));
  assert.equal(await price(page), '$10.00');
  assert.equal(await sentPlan(page), '');
  await choose(page, /Delivered weekly/);
  assert.equal(await price(page), '$8.50');
  assert.equal(await page.locator('[data-product-compare-price]').innerText(), '$10.00');
  assert.equal(await sentPlan(page), '71');
  assert.match(page.url(), /selling_plan=71/);
  await choose(page, /One-time/);
  assert.equal(await price(page), '$10.00');
  assert.equal(await sentPlan(page), '');
  assert.doesNotMatch(page.url(), /selling_plan/);
});

test('each plan states what is charged when it differs from the price per item', async () => {
  const page = await open(productPage(item()));
  assert.match(await plans(page).locator('label', { hasText: yearly.name }).innerText(), /Prepaid · \$8\.00 per delivery[\s\S]*\$96\.00/);
  await pick(page, 'Sample');
  assert.match(await plans(page).locator('label', { hasText: trial.name }).innerText(), /Trial · \$0\.00 due today[\s\S]*\$20\.00/);
  const changing = allocation(weekly, 850, { price_adjustments: [{ position: 1, price: 850 }, { position: 2, price: 950 }] });
  const later = await open(productPage(item([variant(1, ['Wax'], { selling_plan_allocations: [changing] })])));
  assert.match(await plans(later).innerText(), /then \$9\.50/);
});

test('only plans the chosen variant offers can be picked', async () => {
  const page = await open(productPage(item()));
  await choose(page, /Delivered weekly/);
  await pick(page, 'Sample');
  assert.equal(await sentPlan(page), '', 'falls back to a one-time purchase');
  assert.equal(await price(page), '$20.00');
  assert.deepEqual(await plans(page).getByRole('radio').evaluateAll((all) => all.filter((r) => !r.disabled).map((r) => r.value)), ['', '73']);
  await pick(page, 'Plain');
  assert.equal(await plans(page).count(), 0);
});

test('no second line shows under the last plan when others are hidden', async () => {
  const page = await open(productPage(item()));
  const width = await plans(page).locator('label:visible').last().evaluate((row) => getComputedStyle(row).borderBottomWidth);
  assert.equal(width, '0px');
});

test('choosing a plan leaves the picture the shopper is looking at', async () => {
  const page = await open(productPage(item()));
  await page.locator('[data-gallery-thumb]').nth(1).click();
  await choose(page, /Delivered weekly/);
  assert.match(await page.locator('[data-gallery-main] img').getAttribute('src'), /back/);
});

test('a product sold only by subscription starts on a plan, with or without JavaScript', async () => {
  const only = variant(1, ['Default Title'], { requires_selling_plan: true, selling_plan_allocations: wax.selling_plan_allocations });
  for (const javaScriptEnabled of [true, false]) {
    const page = await open(productPage(item([only], { requires_selling_plan: true })), { javaScriptEnabled, device: phone });
    assert.equal(await price(page), '$8.50');
    assert.equal(await page.locator('[data-sticky-atc-price]').textContent(), '$8.50');
    assert.equal(await plans(page).getByRole('radio', { name: /One-time/ }).count(), 0);
    assert.ok(await plans(page).getByRole('radio', { name: /Delivered weekly/ }).isChecked());
    assert.equal(await sentPlan(page), '71');
  }
  const page = await open(productPage(item([only], { requires_selling_plan: true })));
  await choose(page, /A year/);
  assert.equal(await price(page), '$96.00');
  assert.ok(await page.locator('[data-product-submit]').isEnabled());
  const card = await open(render('snippets/product-card.liquid', { product: item([only], { requires_selling_plan: true }) }));
  assert.equal(await card.locator('[data-quick-add-form]').count(), 0, 'quick add would be refused by Shopify');
});

test('a link to a plan opens with that plan and its price', async () => {
  const linked = { ...wax, selected_selling_plan_allocation: wax.selling_plan_allocations[1] };
  const page = await open(productPage(item([linked, sample])));
  assert.ok(await plans(page).getByRole('radio', { name: /A year/ }).isChecked());
  assert.equal(await price(page), '$96.00');
});

test('a product without plans shows no purchase options', async () => {
  const page = await open(productPage(product()));
  assert.equal(await page.getByText('Purchase options').count(), 0);
  assert.equal(await sentPlan(page), null);
});

test('unselected plans look empty on a dark color scheme', async () => {
  const page = await open(productPage(item()));
  // Chromium paints a native radio solid white whatever the scheme, so the theme draws its own
  const look = (radio) => radio.evaluate((el) => (({ appearance, backgroundColor, borderTopWidth }) => [appearance, backgroundColor, borderTopWidth])(getComputedStyle(el)));
  const [once, weeklyRadio] = await plans(page).getByRole('radio').all();
  assert.deepEqual(await look(once), ['none', 'rgba(0, 0, 0, 0)', '5px']);
  assert.deepEqual(await look(weeklyRadio), ['none', 'rgba(0, 0, 0, 0)', '1px']);
});
