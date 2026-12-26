// Runs the 6 acceptance tests against a real database.
// Start from a seeded TEST database (it adds records): npm run test:e2e
import test from 'node:test';
import assert from 'node:assert';
import { app } from '../src/app.js';
import { pool } from '../src/db.js';
import { today } from '../src/money.js';

const server = app.listen(0);
const base = `http://127.0.0.1:${server.address().port}/api`;
const tokens = {};
async function call(role, method, url, body) {
  const res = await fetch(base + url, { method,
    headers: { 'Content-Type': 'application/json', ...(role && { Authorization: `Bearer ${tokens[role]}` }) },
    body: body && JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
}
const line = { description: 'Test item', qty: 2, price: 500, discount_pct: 10, tax_rate: 18 };
let invoice;

test.before(async () => {
  const creds = { owner: process.env.SEED_OWNER_PASSWORD, cashier: 'Demo@1234', accountant: 'Demo@1234', ca: 'Demo@1234', customer: 'Demo@1234' };
  for (const [role, password] of Object.entries(creds))
    tokens[role] = (await call(null, 'POST', '/auth/login', { email: `${role}@demo.test`, password })).body.token;
});
test.after(async () => { server.close(); await pool.end(); });

test('AT1 invoice totals recalculate on the server', async () => {
  const r = await call('cashier', 'POST', '/invoices', { customer_id: 2, issue_date: today(), due_date: today(), lines: [line], total: 1 });
  assert.equal(r.status, 201);
  assert.equal(r.body.total, 1062);
  invoice = r.body;
});

test('AT2 partial payment reduces outstanding', async () => {
  const r = await call('cashier', 'POST', '/payments', { invoice_id: invoice.id, pay_date: today(), mode: 'cash', amount: 400 });
  assert.equal(r.body.balance, 662);
  const inv = (await call('owner', 'GET', `/invoices/${invoice.id}`)).body;
  assert.deepEqual([inv.status, inv.balance], ['partial', 662]);
});

test('AT3 payment cannot exceed balance, even when sent in parallel', async () => {
  const pay = (amount) => call('cashier', 'POST', '/payments', { invoice_id: invoice.id, pay_date: today(), mode: 'cash', amount });
  assert.equal((await pay(662.01)).status, 400);
  const both = await Promise.all([pay(662), pay(662)]);
  assert.deepEqual(both.map((x) => x.status).sort(), [201, 400]);
});

test('AT4 expenses appear in reports', async () => {
  const r = await call('accountant', 'POST', '/expenses', { category_id: 1, exp_date: today(), amount: 123.45, mode: 'cash', note: 'e2e-marker' });
  assert.equal(r.status, 201);
  const exp = (await call('ca', 'GET', `/reports/expenses?from=${today()}&to=${today()}`)).body;
  assert.ok(exp.some((e) => e.note === 'e2e-marker' && e.amount === 123.45));
  const cash = (await call('ca', 'GET', `/reports/cash?from=${today()}&to=${today()}`)).body;
  assert.ok(cash.some((e) => e.money_out === 123.45));
});

test('AT5 invoice numbers are unique', async () => {
  const make = () => call('owner', 'POST', '/invoices', { customer_id: 2, issue_date: today(), due_date: today(), lines: [line] });
  const many = await Promise.all([make(), make(), make(), make()]);
  assert.equal(new Set(many.map((m) => m.body.number)).size, 4);
});

test('AT6 tax rates are configurable', async () => {
  const r = await call('accountant', 'POST', '/taxes', { name: 'Test 12%', rate: 12 });
  assert.equal(r.status, 201);
  assert.equal((await call('accountant', 'PUT', `/taxes/${r.body.id}`, { name: 'Test 12%', rate: 12.5 })).body.rate, 12.5);
  await call('accountant', 'DELETE', `/taxes/${r.body.id}`);
});

test('security: role checks, customer isolation, validation', async () => {
  assert.equal((await call(null, 'GET', '/invoices')).status, 401);
  assert.equal((await call('ca', 'POST', '/invoices', {})).status, 403);
  assert.equal((await call('cashier', 'GET', '/dashboard')).status, 403);
  assert.equal((await call('customer', 'GET', '/customers')).status, 403);
  assert.ok((await call('customer', 'GET', '/invoices')).body.every((i) => i.customer_id === 1));
  assert.equal((await call('customer', 'GET', `/invoices/${invoice.id}`)).status, 404);
  assert.equal((await call('cashier', 'POST', '/invoices', { customer_id: 2, issue_date: 'x', lines: [] })).status, 400);
  const fake = { name: 'a.png', type: 'image/png', data: Buffer.from('hello').toString('base64') };
  assert.equal((await call('owner', 'POST', '/expenses', { category_id: 1, exp_date: today(), amount: 1, mode: 'cash', receipt: fake })).status, 400);
});

test('AI helper answers and refuses tax advice', async () => {
  delete process.env.GEMINI_API_KEY;
  const a = await call('owner', 'POST', '/ai/ask', { question: 'What is outstanding?' });
  assert.match(a.body.answer, /outstanding/);
  assert.match((await call('owner', 'POST', '/ai/ask', { question: 'How do I save GST tax?' })).body.answer, /cannot give tax/);
});
