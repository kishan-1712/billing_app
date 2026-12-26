import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useLoad, useUI, Field, rs, today } from '../ui.jsx';

const blank = () => ({ key: Math.random(), item_id: '', description: '', qty: 1, price: 0, discount_pct: 0, tax_rate: 0 });
const plusDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);

// Preview only - the server recalculates and is the source of truth
function preview(lines) {
  let sub = 0, disc = 0, tax = 0;
  for (const l of lines) {
    const gross = Math.round(l.qty * l.price * 100);
    const d = Math.round((gross * l.discount_pct) / 100);
    sub += gross; disc += d; tax += Math.round(((gross - d) * l.tax_rate) / 100);
  }
  return { sub: sub / 100, disc: disc / 100, tax: tax / 100, total: (sub - disc + tax) / 100 };
}

export default function InvoiceForm() {
  const customers = useLoad('/customers');
  const items = useLoad('/items');
  const taxes = useLoad('/taxes');
  const go = useNavigate();
  const { toast } = useUI();
  const [head, setHead] = useState({ customer_id: '', issue_date: today(), due_date: plusDays(today(), 15), notes: '' });
  const [lines, setLines] = useState([blank()]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const t = preview(lines);

  const update = (i, patch) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const pickItem = (i, itemId) => {
    const it = items.data.find((x) => x.id === Number(itemId));
    if (!it) return update(i, { item_id: '' });
    update(i, { item_id: it.id, description: it.name, price: it.price, tax_rate: taxes.data?.find((x) => x.id === it.tax_id)?.rate || 0 });
  };
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const inv = await api.post('/invoices', { ...head, lines });
      toast(`${inv.number} created`);
      go(`/invoices/${inv.id}`);
    } catch (x) { setError(x.message); setBusy(false); }
  };
  const loadError = customers.error || items.error || taxes.error;

  return (
    <form onSubmit={submit}>
      <h1>New invoice</h1>
      {loadError && <p className="error" role="alert">{loadError}</p>}
      {customers.data?.length === 0 && <p className="card">No customers yet. <Link to="/masters">Add one first</Link>.</p>}
      <div className="card grid2">
        <Field label="Customer *">
          <select required value={head.customer_id} onChange={(e) => setHead({ ...head, customer_id: e.target.value })}>
            <option value="">{customers.loading ? 'Loading…' : 'Select customer…'}</option>
            {customers.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Notes"><input maxLength="500" value={head.notes} onChange={(e) => setHead({ ...head, notes: e.target.value })} /></Field>
        <Field label="Invoice date *"><input type="date" required value={head.issue_date} onChange={(e) => setHead({ ...head, issue_date: e.target.value })} /></Field>
        <Field label="Due date *"><input type="date" required min={head.issue_date} value={head.due_date} onChange={(e) => setHead({ ...head, due_date: e.target.value })} /></Field>
      </div>

      <h2>Line items</h2>
      {lines.map((l, i) => (
        <div key={l.key} className="card line">
          <Field label="Item">
            <select value={l.item_id} onChange={(e) => pickItem(i, e.target.value)}>
              <option value="">Custom</option>{items.data?.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </Field>
          <Field label="Description *"><input required value={l.description} onChange={(e) => update(i, { description: e.target.value })} /></Field>
          {[['qty', 'Qty', 0.01], ['price', 'Price ₹', 0], ['discount_pct', 'Discount %', 0]].map(([k, label, min]) => (
            <Field key={k} label={label}><input type="number" step="0.01" min={min} max={k === 'discount_pct' ? 100 : undefined} required value={l[k]} onChange={(e) => update(i, { [k]: e.target.value })} /></Field>
          ))}
          <Field label="Tax">
            <select value={l.tax_rate} onChange={(e) => update(i, { tax_rate: Number(e.target.value) })}>
              <option value={0}>0%</option>
              {taxes.data?.filter((x) => x.rate > 0).map((x) => <option key={x.id} value={x.rate}>{x.name} ({x.rate}%)</option>)}
            </select>
          </Field>
          <button type="button" className="btn ghost sm" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, j) => j !== i))} aria-label={`Remove line ${i + 1}`}>🗑</button>
        </div>
      ))}
      <button type="button" className="btn ghost" onClick={() => setLines([...lines, blank()])}>+ Add line</button>

      <div className="card totals">
        <div><span>Subtotal</span><b>{rs(t.sub)}</b></div>
        <div><span>Discount</span><b>− {rs(t.disc)}</b></div>
        <div><span>Tax</span><b>{rs(t.tax)}</b></div>
        <div className="grand"><span>Total</span><b key={t.total} className="pop">{rs(t.total)}</b></div>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row end">
        <Link className="btn ghost" to="/invoices">Cancel</Link>
        <button className="btn" disabled={busy || t.total <= 0}>{busy ? 'Saving…' : 'Create invoice'}</button>
      </div>
    </form>
  );
}
