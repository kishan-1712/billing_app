import { Router } from 'express';
import { q } from '../db.js';
import { allow } from '../auth.js';
import { ApiError, h, str, num, id, email, oneOf } from '../validate.js';

const r = Router();

const party = (b) => ({
  name: str(b.name, 'Name'), email: email(b.email),
  phone: str(b.phone, 'Phone', { required: false, max: 20 }),
  address: str(b.address, 'Address', { required: false, max: 300 }),
});

// One generic CRUD builder for every master table.
// Table/column names come only from this file, never from the user.
function crud(path, table, parse, read, write) {
  r.get(path, allow(...read), h(async (_req, res) => {
    res.json(await q(`select * from ${table} where active order by name`));
  }));
  r.post(path, allow(...write), h(async (req, res) => {
    const data = parse(req.body);
    const cols = Object.keys(data);
    const [row] = await q(`insert into ${table}(${cols}) values(${cols.map((_, i) => `$${i + 1}`)}) returning *`,
      Object.values(data));
    res.status(201).json(row);
  }));
  r.put(`${path}/:id`, allow(...write), h(async (req, res) => {
    const data = parse(req.body);
    const set = Object.keys(data).map((c, i) => `${c}=$${i + 1}`);
    const [row] = await q(`update ${table} set ${set} where id=$${set.length + 1} and active returning *`,
      [...Object.values(data), id(req.params.id, 'Id')]);
    if (!row) throw new ApiError(404, 'Record not found');
    res.json(row);
  }));
  // soft delete: old invoices and expenses keep their references
  r.delete(`${path}/:id`, allow(...write), h(async (req, res) => {
    await q(`update ${table} set active=false where id=$1`, [id(req.params.id, 'Id')]);
    res.json({ ok: true });
  }));
}

const staff = ['owner', 'cashier', 'accountant', 'ca'];
const books = ['owner', 'accountant'];

crud('/customers', 'customers', party, staff, ['owner', 'cashier', 'accountant']);
crud('/suppliers', 'suppliers', party, staff, books);
crud('/items', 'items', (b) => ({
  name: str(b.name, 'Name'), kind: oneOf(b.kind, ['product', 'service'], 'Type'),
  price: num(b.price, 'Price'), tax_id: b.tax_id ? id(b.tax_id, 'Tax') : null,
}), staff, books);
crud('/categories', 'expense_categories', (b) => ({ name: str(b.name, 'Name') }), staff, books);
crud('/taxes', 'tax_settings', (b) => ({
  name: str(b.name, 'Name'), rate: num(b.rate, 'Rate', { max: 100 }),
}), staff, books);

export default r;
