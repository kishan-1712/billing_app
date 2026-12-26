import { useState } from 'react';
import { api } from '../api.js';
import { useLoad, useUI, State, Table, Modal, Form } from '../ui.jsx';

export default function Users({ user }) {
  const load = useLoad('/users');
  const customers = useLoad('/customers');
  const { toast, confirm } = useUI();
  const [open, setOpen] = useState(false);
  const disable = async (u) => {
    if (!(await confirm(`Disable ${u.name}'s account?`))) return;
    try { await api.del(`/users/${u.id}`); toast('User disabled'); load.reload(); } catch (e) { toast(e.message, 'bad'); }
  };
  return (
    <>
      <div className="row between"><h1>Users & roles</h1><button className="btn" onClick={() => setOpen(true)}>+ Add user</button></div>
      <State load={load}>{(rows) => <Table rows={rows} cols={[
        { label: 'Name', key: 'name' }, { label: 'Email', key: 'email' }, { label: 'Role', key: 'role' },
        { label: 'Customer', render: (r) => r.customer || '-' },
        { label: 'Action', render: (r) => !r.active ? <span className="muted">Disabled</span> : r.id === user.id ? 'You'
          : <button className="btn sm ghost" onClick={() => disable(r)}>Disable</button> },
      ]} />}</State>
      {open && (
        <Modal title="Add user" onClose={() => setOpen(false)}>
          <Form fields={[
            { name: 'name', label: 'Name', required: true }, { name: 'email', label: 'Email', type: 'email', required: true },
            { name: 'password', label: 'Password (8+ characters)', type: 'password', required: true },
            { name: 'role', label: 'Role', required: true, options: ['owner', 'cashier', 'accountant', 'ca', 'customer'].map((r) => ({ value: r, label: r })) },
            { name: 'customer_id', label: 'Customer (only for customer role)', options: (customers.data || []).map((c) => ({ value: c.id, label: c.name })) },
          ]} onSubmit={async (v) => { await api.post('/users', v); toast('User added'); setOpen(false); load.reload(); }} />
        </Modal>
      )}
    </>
  );
}
