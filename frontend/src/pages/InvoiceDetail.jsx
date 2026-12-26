import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useLoad, useUI, State, Modal, Badge, rs, day } from '../ui.jsx';
import { PaymentForm } from './Payments.jsx';

export default function InvoiceDetail({ user }) {
  const { id } = useParams();
  const load = useLoad(`/invoices/${id}`);
  const { toast, confirm } = useUI();
  const [paying, setPaying] = useState(false);
  const canPay = ['owner', 'cashier', 'accountant'].includes(user.role);
  const canCancel = ['owner', 'accountant'].includes(user.role);

  const cancel = async () => {
    if (!(await confirm('Cancel this invoice? This cannot be undone.'))) return;
    try { await api.post(`/invoices/${id}/cancel`); toast('Invoice cancelled'); load.reload(); }
    catch (e) { toast(e.message, 'bad'); }
  };

  return (
    <State load={load}>{(inv) => (
      <>
        <div className="row between wrap no-print">
          <Link to="/invoices">← Back</Link>
          <div className="row wrap">
            <button className="btn ghost" onClick={() => window.print()}>🖨 Print / PDF</button>
            {canPay && !inv.cancelled && inv.balance > 0 && <button className="btn" onClick={() => setPaying(true)}>Record payment</button>}
            {canCancel && !inv.cancelled && inv.paid === 0 && <button className="btn danger" onClick={cancel}>Cancel invoice</button>}
          </div>
        </div>
        <article className="card invoice">
          <div className="row between wrap">
            <div><h1>{inv.number}</h1><Badge s={inv.status} /></div>
            <div className="right"><b>Demo Business, Bengaluru</b><br />Date: {day(inv.issue_date)}<br />Due: {day(inv.due_date)}</div>
          </div>
          <p><b>Bill to:</b> {inv.customer_details.name}<br />
            <span className="muted">{[inv.customer_details.address, inv.customer_details.phone, inv.customer_details.email].filter(Boolean).join(' · ')}</span></p>
          <div className="table-wrap">
            <table className="plain">
              <thead><tr><th>Description</th><th className="num">Qty</th><th className="num">Price</th><th className="num">Disc %</th><th className="num">Tax %</th><th className="num">Amount</th></tr></thead>
              <tbody>{inv.lines.map((l) => (
                <tr key={l.id}><td>{l.description}</td><td className="num">{l.qty}</td><td className="num">{rs(l.price)}</td>
                  <td className="num">{l.discount_pct}</td><td className="num">{l.tax_rate}</td><td className="num">{rs(l.amount)}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <div className="totals">
            <div><span>Subtotal</span><b>{rs(inv.subtotal)}</b></div>
            <div><span>Discount</span><b>− {rs(inv.discount_total)}</b></div>
            <div><span>Tax</span><b>{rs(inv.tax_total)}</b></div>
            <div className="grand"><span>Total</span><b>{rs(inv.total)}</b></div>
            <div><span>Paid</span><b>{rs(inv.paid)}</b></div>
            <div className="grand"><span>Balance due</span><b>{rs(inv.cancelled ? 0 : inv.balance)}</b></div>
          </div>
          <div className="track no-print" aria-label="Payment progress"><i style={{ width: `${(inv.paid / inv.total) * 100}%` }} /></div>
          {inv.notes && <p>Notes: {inv.notes}</p>}
          {inv.payments.length > 0 && (
            <>
              <h2>Payments</h2>
              <ul className="plain-list">{inv.payments.map((p) => <li key={p.id}>{day(p.pay_date)} · {p.mode.toUpperCase()} {p.reference && `· ${p.reference}`} · <b>{rs(p.amount)}</b></li>)}</ul>
            </>
          )}
          <small className="muted">Demo document. Not a statutory tax invoice.</small>
        </article>
        {paying && (
          <Modal title={`Payment for ${inv.number}`} onClose={() => setPaying(false)}>
            <PaymentForm invoice={inv} onDone={() => { setPaying(false); load.reload(); }} />
          </Modal>
        )}
      </>
    )}</State>
  );
}
