import { useState } from 'react';
import { api } from '../api.js';
import { useLoad, useUI, State, Table, Modal, Form, rs } from '../ui.jsx';

const contact = [
  { name: 'name', label: 'Name', required: true }, { name: 'email', label: 'Email', type: 'email' },
  { name: 'phone', label: 'Phone', type: 'tel' }, { name: 'address', label: 'Address' },
];
const books = ['owner', 'accountant'];

export default function Masters({ user }) {
  const [tab, setTab] = useState('customers');
  const taxes = useLoad('/taxes');
  const config = {
    customers: { label: 'Customers', fields: contact, write: [...books, 'cashier'], cols: ['name', 'email', 'phone', 'address'] },
    suppliers: { label: 'Suppliers', fields: contact, write: books, cols: ['name', 'email', 'phone', 'address'] },
    items: { label: 'Products & services', write: books, cols: ['name', 'kind', 'price', 'tax_id'], fields: [
      { name: 'name', label: 'Name', required: true },
      { name: 'kind', label: 'Type', required: true, default: 'product', options: [{ value: 'product', label: 'Product' }, { value: 'service', label: 'Service' }] },
      { name: 'price', label: 'Price ₹', type: 'number', required: true },
      { name: 'tax_id', label: 'Default tax', options: (taxes.data || []).map((t) => ({ value: t.id, label: t.name })) },
    ] },
    categories: { label: 'Expense categories', write: books, cols: ['name'], fields: [contact[0]] },
    taxes: { label: 'Tax settings', write: books, cols: ['name', 'rate'], fields: [contact[0], { name: 'rate', label: 'Rate %', type: 'number', required: true, max: 100 }] },
  };
  return (
    <>
      <h1>Masters</h1>
      <div className="tabs" role="tablist">{Object.entries(config).map(([k, v]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{v.label}</button>)}</div>
      {tab === 'taxes' && <p className="muted">Demo tax rates only. This app does not do statutory filing.</p>}
      <Master key={tab} path={`/${tab}`} config={config[tab]} user={user} taxes={taxes} />
    </>
  );
}

function Master({ path, config, user, taxes }) {
  const load = useLoad(path);
  const { toast, confirm } = useUI();
  const [edit, setEdit] = useState(null);
  const canWrite = config.write.includes(user.role);
  const done = (msg) => { toast(msg); setEdit(null); load.reload(); if (path === '/taxes') taxes.reload(); };

  const cols = config.cols.map((k) => ({
    label: k === 'tax_id' ? 'Tax' : k === 'rate' ? 'Rate %' : k[0].toUpperCase() + k.slice(1),
    render: (r) => k === 'price' ? rs(r.price) : k === 'tax_id' ? taxes.data?.find((t) => t.id === r.tax_id)?.name || '-' : r[k] === '' ? '-' : r[k],
  }));
  if (canWrite) cols.push({ label: 'Actions', render: (r) => (
    <div className="row">
      <button className="btn sm ghost" onClick={() => setEdit(r)}>Edit</button>
      <button className="btn sm ghost" onClick={async () => {
        if (!(await confirm(`Remove "${r.name}"? Old records keep their data.`))) return;
        try { await api.del(`${path}/${r.id}`); done('Removed'); } catch (e) { toast(e.message, 'bad'); }
      }}>Delete</button>
    </div>
  ) });

  return (
    <>
      {canWrite && <div className="row end"><button className="btn" onClick={() => setEdit({})}>+ Add</button></div>}
      <State load={load}>{(rows) => <Table rows={rows} cols={cols} />}</State>
      {edit && (
        <Modal title={`${edit.id ? 'Edit' : 'Add'} – ${config.label}`} onClose={() => setEdit(null)}>
          <Form fields={config.fields} initial={edit} onSubmit={async (v) => {
            await (edit.id ? api.put(`${path}/${edit.id}`, v) : api.post(path, v));
            done('Saved');
          }} />
        </Modal>
      )}
    </>
  );
}
