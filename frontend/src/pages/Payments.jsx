import { useState } from 'react';
import { api } from '../api.js';
import { useLoad, useUI, State, Table, Modal, Form, rs, day, today, exportCSV } from '../ui.jsx';

export const MODES = ['cash', 'upi', 'card', 'bank', 'cheque'].map((m) => ({ value: m, label: m.toUpperCase() }));

export function PaymentForm({ invoice, invoices, onDone }) {
  const { toast } = useUI();
  const fields = [
    ...(invoice ? [] : [{ name: 'invoice_id', label: 'Invoice', required: true,
      options: invoices.map((i) => ({ value: i.id, label: `${i.number} – ${i.customer} (due ${rs(i.balance)})` })) }]),
    { name: 'amount', label: invoice ? `Amount (balance ${rs(invoice.balance)})` : 'Amount ₹', type: 'number', required: true, max: invoice?.balance },
    { name: 'pay_date', label: 'Date', type: 'date', required: true, default: today(), max: today() },
    { name: 'mode', label: 'Mode', options: MODES, required: true, default: 'cash' },
    { name: 'reference', label: 'Reference (needed unless cash)' },
  ];
  return <Form fields={fields} submitLabel="Record payment" onSubmit={async (v) => {
    const r = await api.post('/payments', { ...v, invoice_id: invoice?.id ?? v.invoice_id });
    toast(`Payment saved. Balance ${rs(r.balance)}`);
    onDone();
  }} />;
}

export default function Payments({ user }) {
  const load = useLoad('/payments');
  const invoices = useLoad('/invoices');
  const [open, setOpen] = useState(false);
  const due = invoices.data?.filter((i) => !i.cancelled && i.balance > 0) || [];
  return (
    <>
      <div className="row between wrap">
        <h1>Payments</h1>
        <div className="row">
          <button className="btn ghost" disabled={!load.data?.length} onClick={() => exportCSV(load.data.map(({ pay_date, number, customer, mode, reference, amount }) => ({ date: pay_date, invoice: number, customer, mode, reference, amount })), 'payments.csv')}>Export CSV</button>
          {user.role !== 'ca' && <button className="btn" onClick={() => setOpen(true)}>+ Record payment</button>}
        </div>
      </div>
      <State load={load}>{(rows) => <Table rows={rows} empty="No payments recorded yet." cols={[
        { label: 'Date', render: (r) => day(r.pay_date) }, { label: 'Invoice', key: 'number' }, { label: 'Customer', key: 'customer' },
        { label: 'Mode', render: (r) => r.mode.toUpperCase() }, { label: 'Reference', render: (r) => r.reference || '-' },
        { label: 'Amount', num: true, render: (r) => rs(r.amount) },
      ]} />}</State>
      {open && (
        <Modal title="Record payment" onClose={() => setOpen(false)}>
          {due.length ? <PaymentForm invoices={due} onDone={() => { setOpen(false); load.reload(); invoices.reload(); }} />
            : <p>No invoice has a pending balance.</p>}
        </Modal>
      )}
    </>
  );
}
