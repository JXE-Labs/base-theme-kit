import assert from 'node:assert/strict';
import { test } from 'node:test';
import { open, read, render, phone } from './helpers.mjs';

const contact = (context) => render('blocks/contact-form.liquid', context);
const typed = { name: 'Ada "A" Lovelace', email: 'ada@example.com', phone: '+44 20 7946 0000', body: 'Where is <my> order?' };

test('a shopper can send a message', async () => {
  const page = await open(contact(), { api: { '/form/contact': 'ok' } });
  await page.getByLabel('Name').fill(typed.name);
  await page.getByLabel('Email').fill(typed.email);
  await page.getByLabel('Phone').fill(typed.phone);
  await page.getByLabel('Message').fill(typed.body);
  await page.getByRole('button', { name: 'Send message' }).click();
  await page.getByText('ok').waitFor();
  const sent = Object.fromEntries(new URLSearchParams(page.requests[0].body));
  assert.deepEqual(sent, { 'contact[name]': typed.name, 'contact[email]': typed.email, 'contact[phone]': typed.phone, 'contact[body]': typed.body });
});

test('email and message are required, name and phone are not', async () => {
  const page = await open(contact(), { api: { '/form/contact': 'ok' } });
  await page.getByRole('button', { name: 'Send message' }).click();
  const required = await page.locator('form :invalid').evaluateAll((fields) => fields.map((field) => field.name));
  assert.deepEqual(required, ['contact[email]', 'contact[body]']);
  assert.equal(page.requests.length, 0);
});

test('a rejected message says why and keeps what was typed', async () => {
  const page = await open(contact({ submitted: { ...typed, errors: ['email'] } }));
  await page.getByRole('alert').waitFor();
  for (const [label, value] of [['Name', typed.name], ['Email', typed.email], ['Phone', typed.phone], ['Message', typed.body]]) {
    assert.equal(await page.getByLabel(label).inputValue(), value);
  }
});

test('a sent message is confirmed and the form goes away', async () => {
  const page = await open(contact({ submitted: { 'posted_successfully?': true } }));
  assert.match(await page.getByRole('status').innerText(), /message/i);
  assert.equal(await page.locator('textarea').count(), 0);
});

test('a signed-in customer does not retype their details', async () => {
  const page = await open(contact({ customer: { name: typed.name, email: typed.email } }));
  assert.equal(await page.getByLabel('Name').inputValue(), typed.name);
  assert.equal(await page.getByLabel('Email').inputValue(), typed.email);
});

test('fields are at least 44px tall on phones', async () => {
  const page = await open(contact(), { device: phone });
  for (const field of await page.locator('form input:not([type=hidden]), form textarea, form button').all()) {
    assert.ok((await field.boundingBox()).height >= 44);
  }
});

test('the contact page template contains the form', () => {
  const { main } = JSON.parse(read('templates/page.contact.json')).sections;
  assert.equal(main.type, 'main-page');
  assert.deepEqual(main.block_order.map((id) => main.blocks[id].type), ['contact-form']);
});
