import { useState } from 'react';
import { api, download } from '../api.js';
import { useLoad, useUI, State, Table, Modal, Form, rs, day, today, exportCSV } from '../ui.jsx';
import { MODES } from './Payments.jsx';

const toBase64 = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result.split(',')[1]);
  r.onerror = reject;
  r.readAsDataURL(file);
});

export default function Expenses({ user }) {
  const load = useLoad('/expenses');
  const categories = useLoad('/categories');
  const suppliers = useLoad('/suppliers');
  const { toast, confirm } = useUI();
  const [open, setOpen] = useState(false);
  const canEdit = ['owner', 'accountant'].includes(user.role);
  const opts = (l) => (l.data || []).map((x) => ({ value: x.id, label: x.name }));

  const add = async (v) => {
    let receipt;
    if (v.receipt) {
      if (v.receipt.size > 1024 * 1024) throw new Error('Receipt must be smaller than 1 MB');
      receipt = { name: v.receipt.name, type: v.receipt.type, data: await toBase64(v.receipt) };
    }
    await api.post('/expenses', { ...v, receipt });
    toast('Expense saved'); setOpen(false); load.reload();
  };
  const remove = async (e) => {
    if (!(await confirm(`Delete the ${e.category} expense of ${rs(e.amount)}?`))) return;
    try { await api.del(`/expenses/${e.id}`); toast('Expense deleted'); load.reload(); }
    catch (x) { toast(x.message, 'bad'); }
  };

  return (
    <>
      <div className="row between wrap">
        <h1>Expenses</h1>
        <div className="row">
          <button className="btn ghost" disabled={!load.data?.length} onClick={() => exportCSV(load.data.map(({ exp_date, category, vendor, mode, note, amount }) => ({ date: exp_date, category, vendor, mode, note, amount })), 'expenses.csv')}>Export CSV</button>
          {canEdit && <button className="btn" onClick={() => setOpen(true)}>+ Add expense</button>}
        </div>
      </div>
      <State load={load}>{(rows) => <Table rows={rows} empty="No expenses recorded yet." cols={[
        { label: 'Date', render: (r) => day(r.exp_date) }, { label: 'Category', key: 'category' },
        { label: 'Vendor', render: (r) => r.vendor || '-' }, { label: 'Note', render: (r) => r.note || '-' },
        { label: 'Receipt', render: (r) => r.receipt_name
          ? <button className="btn sm ghost" onClick={() => download(`/expenses/${r.id}/receipt`, r.receipt_name).catch((x) => toast(x.message, 'bad'))}>📎 View</button>
          : <span className="muted">No receipt</span> },
        { label: 'Amount', num: true, render: (r) => rs(r.amount) },
        ...(canEdit ? [{ label: 'Action', render: (r) => <button className="btn sm ghost" onClick={() => remove(r)}>Delete</button> }] : []),
      ]} />}</State>
      {open && (
        <Modal title="Add expense" onClose={() => setOpen(false)}>
          <Form onSubmit={add} fields={[
            { name: 'category_id', label: 'Category', options: opts(categories), required: true },
            { name: 'supplier_id', label: 'Vendor', options: opts(suppliers) },
            { name: 'amount', label: 'Amount ₹', type: 'number', required: true },
            { name: 'exp_date', label: 'Date', type: 'date', required: true, default: today(), max: today() },
            { name: 'mode', label: 'Paid by', options: MODES, required: true, default: 'cash' },
            { name: 'note', label: 'Note' },
            { name: 'receipt', label: 'Receipt (PNG/JPG/PDF, max 1 MB)', type: 'file' },
          ]} />
        </Modal>
      )}
    </>
  );
}
