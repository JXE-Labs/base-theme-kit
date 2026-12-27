import assert from 'node:assert/strict';
import { test } from 'node:test';
import { open, render } from './helpers.mjs';

const card = { balance: 5000, enabled: true, code: 'ABCD1234', qr_identifier: 'shopify-giftcard-v1-ABCD1234' };
const stub = 'window.QRCode = class { constructor(node, { text }) { node.dataset.scanned = text; } };';

test('the gift card shows a QR code that staff can scan', async () => {
  const page = await open(render('templates/gift_card.liquid', { gift_card: card }), { api: { '/shopify/vendor/qrcode.js': stub } });
  const code = page.getByRole('img', { name: 'QR code' });
  assert.equal(await code.getAttribute('data-scanned'), card.qr_identifier);
  assert.deepEqual(page.errors, []);
});

test('the gift card still shows its code when the QR script is blocked', async () => {
  const page = await open(render('templates/gift_card.liquid', { gift_card: card }));
  assert.ok(await page.getByText('ABCD1234').isVisible());
  assert.deepEqual(page.errors, []);
});
