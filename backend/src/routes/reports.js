import { Router } from 'express';
import { q } from '../db.js';
import { allow } from '../auth.js';
import { today } from '../money.js';
import { h, date, bad } from '../validate.js';
import { INVOICE_SELECT } from './invoices.js';

const r = Router();
const viewers = ['owner', 'accountant', 'ca'];

function range(query) {
  const from = query.from ? date(query.from, 'From') : '2000-01-01';
  const to = query.to ? date(query.to, 'To') : today();
  if (from > to) bad('"From" date must be before "To" date');
  return [from, to];
}

export async function outstanding() {
  const rows = await q(`${INVOICE_SELECT} where not i.cancelled and i.paid < i.total order by i.due_date`);
  const now = Date.parse(today());
  return rows.map((i) => ({ ...i, overdue_days: Math.max(0, Math.round((now - Date.parse(i.due_date)) / 864e5)) }));
}

const monthly = (table, dateCol, col, where = 'true') => q(
  `select to_char(${dateCol},'YYYY-MM') as month, sum(${col}) as total from ${table} where ${where} group by 1 order by 1`);

export async function summary() {
  const [t] = await q(`select
    (select coalesce(sum(total),0) from invoices where not cancelled) sales,
    (select coalesce(sum(amount),0) from payments) received,
    (select coalesce(sum(amount),0) from expenses) expenses,
    (select coalesce(sum(total-paid),0) from invoices where not cancelled) outstanding`);
  const [sales, spent, received] = await Promise.all([
    monthly('invoices', 'issue_date', 'total', 'not cancelled'),
    monthly('expenses', 'exp_date', 'amount'),
    monthly('payments', 'pay_date', 'amount'),
  ]);
  const months = [...new Set([...sales, ...spent, ...received].map((x) => x.month))].sort().slice(-6);
  const pick = (list, m) => list.find((x) => x.month === m)?.total || 0;
  const byCategory = await q(`select c.name, sum(e.amount) total from expenses e
    join expense_categories c on c.id=e.category_id group by 1 order by 2 desc`);
  const topCustomers = await q(`select c.name, sum(i.total - i.paid) balance from invoices i
    join customers c on c.id=i.customer_id where not i.cancelled group by 1 having sum(i.total-i.paid) > 0
    order by 2 desc limit 5`);
  const due = await outstanding();
  return {
    totals: { ...t, net_cash: Math.round((t.received - t.expenses) * 100) / 100 },
    overdue: due.filter((i) => i.overdue_days > 0).length,
    monthly: months.map((m) => ({ month: m, sales: pick(sales, m), expenses: pick(spent, m), received: pick(received, m) })),
    byCategory, topCustomers,
  };
}

r.get('/dashboard', allow('owner', 'accountant', 'ca'), h(async (_req, res) => res.json(await summary())));

r.get('/outstanding', allow('owner', 'cashier', 'accountant', 'ca'), h(async (_req, res) => {
  res.json(await outstanding());
}));

r.get('/reports/:type', allow(...viewers), h(async (req, res) => {
  const p = range(req.query);
  const reports = {
    sales: `select i.number, i.issue_date as date, c.name customer, i.subtotal, i.discount_total as discount,
        i.tax_total as tax, i.total, i.paid, i.total-i.paid as balance
      from invoices i join customers c on c.id=i.customer_id
      where not i.cancelled and i.issue_date between $1 and $2 order by i.issue_date, i.id`,
    expenses: `select e.exp_date as date, c.name category, coalesce(s.name,'-') vendor, e.mode, e.note, e.amount
      from expenses e join expense_categories c on c.id=e.category_id left join suppliers s on s.id=e.supplier_id
      where e.exp_date between $1 and $2 order by e.exp_date, e.id`,
    cash: `select * from (
        select p.pay_date as date, 'Receipt '||i.number as particulars, p.mode, p.amount as money_in, 0::numeric as money_out
        from payments p join invoices i on i.id=p.invoice_id
        union all
        select e.exp_date, 'Expense: '||c.name, e.mode, 0, e.amount
        from expenses e join expense_categories c on c.id=e.category_id
      ) x where date between $1 and $2 order by date`,
    balances: `select c.name customer, count(i.id) invoices, coalesce(sum(i.total),0) billed,
        coalesce(sum(i.paid),0) paid, coalesce(sum(i.total-i.paid),0) balance
      from customers c left join invoices i on i.customer_id=c.id and not i.cancelled and i.issue_date between $1 and $2
      group by c.id, c.name order by balance desc, c.name`,
  };
  const sql = Object.hasOwn(reports, req.params.type) ? reports[req.params.type] : bad('Unknown report');
  res.json(await q(sql, p));
}));

export default r;
