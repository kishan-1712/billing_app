// Creates tables and loads FICTIONAL demo data:  npm run db:setup
import fs from 'node:fs';
import bcrypt from 'bcryptjs';
import { pool, q } from './db.js';
import { calcInvoice, today } from './money.js';

const ownerPassword = process.env.SEED_OWNER_PASSWORD;
if (!ownerPassword || ownerPassword.length < 8) {
  console.error('Set SEED_OWNER_PASSWORD (8+ characters) in .env first');
  process.exit(1);
}

await q(fs.readFileSync(new URL('../../database/schema.sql', import.meta.url), 'utf8'));

const [{ count }] = await q('select count(*) from users');
if (count > 0) {
  console.log('Tables ready. Demo data already present, skipping seed.');
  await pool.end();
  process.exit(0);
}

const daysAgo = (n) => new Date(Date.parse(today()) - n * 864e5).toISOString().slice(0, 10);
const ins = async (table, obj) => {
  const cols = Object.keys(obj);
  const [row] = await q(`insert into ${table}(${cols}) values(${cols.map((_, i) => `$${i + 1}`)}) returning id`,
    Object.values(obj));
  return row.id;
};

const customers = [];
for (const [name, email, phone] of [['Asha Traders (demo)', 'asha@example.com', '90000 00001'],
  ['Blue Leaf Cafe (demo)', 'cafe@example.com', '90000 00002'], ['Nova Schools Store (demo)', 'nova@example.com', '90000 00003'],
  ['Kiran Electronics (demo)', 'kiran@example.com', '90000 00004']])
  customers.push(await ins('customers', { name, email, phone, address: 'Bengaluru' }));

const users = [['Demo Owner', 'owner@demo.test', ownerPassword, 'owner', null],
  ['Demo Cashier', 'cashier@demo.test', 'Demo@1234', 'cashier', null],
  ['Demo Accountant', 'accountant@demo.test', 'Demo@1234', 'accountant', null],
  ['Demo CA Reviewer', 'ca@demo.test', 'Demo@1234', 'ca', null],
  ['Asha (customer)', 'customer@demo.test', 'Demo@1234', 'customer', customers[0]]];
for (const [name, email, password, role, customer_id] of users)
  await ins('users', { name, email, password_hash: await bcrypt.hash(password, 10), role, customer_id });

const taxes = [];
for (const [name, rate] of [['No tax', 0], ['GST 5% (demo)', 5], ['GST 18% (demo)', 18]])
  taxes.push(await ins('tax_settings', { name, rate }));

const itemDefs = [['A4 Paper Ream', 'product', 320, 1], ['Wireless Mouse', 'product', 650, 2],
  ['Printer Ink Set', 'product', 1450, 2], ['Installation Service', 'service', 1200, 2], ['Notebook Pack', 'product', 180, 1]];
const items = [];
for (const [name, kind, price, t] of itemDefs)
  items.push({ id: await ins('items', { name, kind, price, tax_id: taxes[t] }), name, price, rate: [0, 5, 18][t] });

const suppliers = [];
for (const name of ['Metro Wholesale (demo)', 'City Power Co (demo)', 'Swift Logistics (demo)'])
  suppliers.push(await ins('suppliers', { name }));
const cats = [];
for (const name of ['Rent', 'Utilities', 'Stock Purchase', 'Transport', 'Salaries'])
  cats.push(await ins('expense_categories', { name }));

// 14 invoices over 5 months: fully paid, part paid and unpaid
for (let k = 0; k < 14; k++) {
  const issue = daysAgo(140 - k * 10);
  const due = daysAgo(140 - k * 10 - 15);
  const calc = calcInvoice([0, 1].map((j) => {
    const it = items[(k + j * 2) % items.length];
    return { item_id: it.id, description: it.name, qty: 2 + ((k + j) % 5) + Math.floor(k / 3), price: it.price,
      discount_pct: k % 4 === 0 ? 5 : 0, tax_rate: it.rate };
  }));
  const paid = k % 4 === 3 ? 0 : k % 5 === 2 ? Math.round(calc.total / 2) : k > 11 ? 0 : calc.total;
  const [{ n }] = await q("select nextval('invoice_seq') n");
  const invoiceId = await ins('invoices', { number: `INV-${issue.slice(0, 4)}-${String(n).padStart(4, '0')}`,
    customer_id: customers[k % customers.length], issue_date: issue, due_date: due, subtotal: calc.subtotal,
    discount_total: calc.discount_total, tax_total: calc.tax_total, total: calc.total, paid });
  for (const l of calc.lines) await ins('invoice_lines', { invoice_id: invoiceId, ...l });
  if (paid) await ins('payments', { invoice_id: invoiceId, pay_date: daysAgo(Math.max(0, 140 - k * 10 - 7)),
    mode: ['upi', 'cash', 'bank', 'card'][k % 4], reference: `DEMO-${1000 + k}`, amount: paid });
}

for (let m = 0; m < 5; m++) {
  const rows = [[0, 0, 6000, 'Shop rent'], [1, 1, 1100 + m * 130, 'Electricity'], [2, 0, 3500 + (4 - m) * 900, 'Restock'],
    [3, 2, 700 + m * 60, 'Delivery']];
  for (const [c, s, amount, note] of rows)
    await ins('expenses', { category_id: cats[c], supplier_id: suppliers[s], exp_date: daysAgo(m * 30 + c + 1),
      amount, mode: c % 2 ? 'upi' : 'bank', note });
}

console.log('Database ready with demo data.');
await pool.end();
