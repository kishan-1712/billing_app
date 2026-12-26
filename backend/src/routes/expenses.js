import { Router } from 'express';
import { q } from '../db.js';
import { allow } from '../auth.js';
import { today } from '../money.js';
import { ApiError, bad, h, str, num, id, date, oneOf } from '../validate.js';

const r = Router();
const books = ['owner', 'accountant'];
const viewers = ['owner', 'accountant', 'ca'];

// Receipt upload: max 1 MB, and the file's first bytes must match its type
const SIGNATURES = { 'image/png': '89504e47', 'image/jpeg': 'ffd8ff', 'application/pdf': '25504446' };
function parseReceipt(f) {
  if (!f) return [null, null, null];
  const sig = SIGNATURES[f.type];
  if (!sig) bad('Receipt must be a PNG, JPG or PDF');
  const data = Buffer.from(String(f.data || ''), 'base64');
  if (!data.length || data.length > 1024 * 1024) bad('Receipt must be smaller than 1 MB');
  if (!data.toString('hex', 0, 4).startsWith(sig)) bad('Receipt file content does not match its type');
  return [str(f.name, 'File name', { max: 150 }), f.type, data];
}

r.get('/expenses', allow(...viewers), h(async (_req, res) => {
  res.json(await q(`select e.id,e.category_id,e.supplier_id,e.exp_date,e.amount,e.mode,e.note,e.receipt_name,
      c.name category, s.name vendor
    from expenses e join expense_categories c on c.id=e.category_id
    left join suppliers s on s.id=e.supplier_id order by e.exp_date desc, e.id desc`));
}));

r.post('/expenses', allow(...books), h(async (req, res) => {
  const b = req.body;
  const expDate = date(b.exp_date, 'Date');
  if (expDate > today()) bad('Expense date cannot be in the future');
  const [row] = await q(`insert into expenses
    (category_id,supplier_id,exp_date,amount,mode,note,receipt_name,receipt_type,receipt_data,created_by)
    values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id`,
    [id(b.category_id, 'Category'), b.supplier_id ? id(b.supplier_id, 'Vendor') : null, expDate,
      num(b.amount, 'Amount', { min: 0.01 }), oneOf(b.mode, ['cash', 'upi', 'card', 'bank', 'cheque'], 'Mode'),
      str(b.note, 'Note', { required: false, max: 300 }), ...parseReceipt(b.receipt), req.user.id]);
  res.status(201).json(row);
}));

r.get('/expenses/:id/receipt', allow(...viewers), h(async (req, res) => {
  const [e] = await q('select receipt_name,receipt_type,receipt_data from expenses where id=$1',
    [id(req.params.id, 'Expense')]);
  if (!e?.receipt_data) throw new ApiError(404, 'No receipt attached');
  res.type(e.receipt_type).attachment(e.receipt_name).send(e.receipt_data);
}));

r.delete('/expenses/:id', allow(...books), h(async (req, res) => {
  await q('delete from expenses where id=$1', [id(req.params.id, 'Expense')]);
  res.json({ ok: true });
}));

export default r;
