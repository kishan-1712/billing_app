import { Router } from 'express';
import { q, tx } from '../db.js';
import { allow } from '../auth.js';
import { calcInvoice, toPaise, today } from '../money.js';
import { ApiError, bad, h, str, num, id, date, oneOf } from '../validate.js';

const r = Router();
const MODES = ['cash', 'upi', 'card', 'bank', 'cheque'];
const everyone = ['owner', 'cashier', 'accountant', 'ca', 'customer'];
const billing = ['owner', 'cashier', 'accountant'];

// balance and status are always derived, never stored twice
export const INVOICE_SELECT = `
  select i.*, c.name customer, (i.total - i.paid) balance,
    case when i.cancelled then 'cancelled' when i.paid >= i.total then 'paid'
         when i.paid > 0 then 'partial' else 'unpaid' end status
  from invoices i join customers c on c.id = i.customer_id`;

// customers can only ever see their own records
const own = (user) => (user.role === 'customer' ? user.customer_id : null);

r.get('/invoices', allow(...everyone), h(async (req, res) => {
  res.json(await q(`${INVOICE_SELECT} where ($1::int is null or i.customer_id=$1) order by i.id desc`,
    [own(req.user)]));
}));

r.get('/invoices/:id', allow(...everyone), h(async (req, res) => {
  const [inv] = await q(`${INVOICE_SELECT} where i.id=$1 and ($2::int is null or i.customer_id=$2)`,
    [id(req.params.id, 'Invoice'), own(req.user)]);
  if (!inv) throw new ApiError(404, 'Invoice not found');
  const [customer] = await q('select name,email,phone,address from customers where id=$1', [inv.customer_id]);
  const lines = await q('select * from invoice_lines where invoice_id=$1 order by id', [inv.id]);
  const payments = await q('select * from payments where invoice_id=$1 order by pay_date,id', [inv.id]);
  res.json({ ...inv, customer_details: customer, lines, payments });
}));

r.post('/invoices', allow(...billing), h(async (req, res) => {
  const b = req.body;
  const customerId = id(b.customer_id, 'Customer');
  const issue = date(b.issue_date, 'Invoice date');
  const due = date(b.due_date, 'Due date');
  if (due < issue) bad('Due date cannot be before invoice date');
  if (!Array.isArray(b.lines) || !b.lines.length) bad('Add at least one line item');
  if (b.lines.length > 50) bad('Too many lines');

  // totals are recalculated on the server; values sent by the browser are ignored
  const calc = calcInvoice(b.lines.map((l, i) => ({
    item_id: l.item_id ? id(l.item_id, 'Item') : null,
    description: str(l.description, `Line ${i + 1} description`),
    qty: num(l.qty, `Line ${i + 1} quantity`, { min: 0.01, max: 100000 }),
    price: num(l.price, `Line ${i + 1} price`),
    discount_pct: num(l.discount_pct || 0, `Line ${i + 1} discount`, { max: 100 }),
    tax_rate: num(l.tax_rate || 0, `Line ${i + 1} tax`, { max: 100 }),
  })));
  if (calc.total <= 0) bad('Invoice total must be greater than zero');
  if (calc.total > 1e9) bad('Invoice total is too large');

  const invoice = await tx(async (run) => {
    const [c] = await run('select id from customers where id=$1 and active', [customerId]);
    if (!c) bad('Customer not found');
    const [{ n }] = await run("select nextval('invoice_seq') n");
    const number = `INV-${issue.slice(0, 4)}-${String(n).padStart(4, '0')}`;
    const [inv] = await run(`insert into invoices
      (number,customer_id,issue_date,due_date,notes,subtotal,discount_total,tax_total,total,created_by)
      values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id,number,total`,
      [number, customerId, issue, due, str(b.notes, 'Notes', { required: false, max: 500 }),
        calc.subtotal, calc.discount_total, calc.tax_total, calc.total, req.user.id]);
    for (const l of calc.lines) {
      await run(`insert into invoice_lines(invoice_id,item_id,description,qty,price,discount_pct,tax_rate,amount)
        values($1,$2,$3,$4,$5,$6,$7,$8)`,
        [inv.id, l.item_id, l.description, l.qty, l.price, l.discount_pct, l.tax_rate, l.amount]);
    }
    return inv;
  });
  res.status(201).json(invoice);
}));

r.post('/invoices/:id/cancel', allow('owner', 'accountant'), h(async (req, res) => {
  const rows = await q('update invoices set cancelled=true where id=$1 and paid=0 and not cancelled returning id',
    [id(req.params.id, 'Invoice')]);
  if (!rows.length) bad('Only an unpaid, active invoice can be cancelled');
  res.json({ ok: true });
}));

r.get('/payments', allow('owner', 'cashier', 'accountant', 'ca'), h(async (_req, res) => {
  res.json(await q(`select p.*, i.number, c.name customer from payments p
    join invoices i on i.id=p.invoice_id join customers c on c.id=i.customer_id
    order by p.pay_date desc, p.id desc`));
}));

r.post('/payments', allow(...billing), h(async (req, res) => {
  const b = req.body;
  const invoiceId = id(b.invoice_id, 'Invoice');
  const amount = num(b.amount, 'Amount', { min: 0.01, max: 1e9 });
  const payDate = date(b.pay_date, 'Payment date');
  if (payDate > today()) bad('Payment date cannot be in the future');
  const mode = oneOf(b.mode, MODES, 'Mode');
  const reference = str(b.reference, 'Reference', { required: mode !== 'cash', max: 80 });

  const result = await tx(async (run) => {
    // FOR UPDATE locks the row so two payments at once cannot overpay
    const [inv] = await run('select * from invoices where id=$1 for update', [invoiceId]);
    if (!inv) bad('Invoice not found');
    if (inv.cancelled) bad('This invoice is cancelled');
    const balance = toPaise(inv.total) - toPaise(inv.paid);
    if (toPaise(amount) > balance) bad(`Payment cannot exceed remaining balance of Rs ${(balance / 100).toFixed(2)}`);
    await run('insert into payments(invoice_id,pay_date,mode,reference,amount,created_by) values($1,$2,$3,$4,$5,$6)',
      [invoiceId, payDate, mode, reference, amount, req.user.id]);
    await run('update invoices set paid = paid + $1 where id=$2', [amount, invoiceId]);
    return { balance: (balance - toPaise(amount)) / 100 };
  });
  res.status(201).json(result);
}));

export default r;
