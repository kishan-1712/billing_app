import test from 'node:test';
import assert from 'node:assert';
import { calcInvoice } from '../src/money.js';

test('invoice totals: discount then tax', () => {
  const r = calcInvoice([{ qty: 2, price: 100, discount_pct: 10, tax_rate: 18 }]);
  assert.deepEqual([r.subtotal, r.discount_total, r.tax_total, r.total], [200, 20, 32.4, 212.4]);
});

test('no floating point drift', () => {
  const r = calcInvoice([{ qty: 3, price: 0.1 }, { qty: 1, price: 0.2 }]);
  assert.equal(r.total, 0.5);
});

test('multiple lines with different tax rates', () => {
  const r = calcInvoice([{ qty: 1.5, price: 320, tax_rate: 5 }, { qty: 1, price: 650, tax_rate: 18 }]);
  assert.equal(r.total, 1271);
});
