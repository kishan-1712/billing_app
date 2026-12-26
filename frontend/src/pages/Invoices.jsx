import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLoad, State, Table, Badge, rs, day, exportCSV } from '../ui.jsx';

export default function Invoices({ user }) {
  const load = useLoad('/invoices');
  const go = useNavigate();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const canCreate = ['owner', 'cashier', 'accountant'].includes(user.role);
  return (
    <>
      <div className="row between wrap">
        <h1>{user.role === 'customer' ? 'My invoices' : 'Invoices'}</h1>
        {canCreate && <Link className="btn" to="/invoices/new">+ New invoice</Link>}
      </div>
      <State load={load}>{(data) => {
        const rows = data.filter((i) => (!status || i.status === status) &&
          `${i.number} ${i.customer}`.toLowerCase().includes(search.toLowerCase()));
        return (
          <>
            <div className="filters">
              <input aria-label="Search invoices" placeholder="Search number or customer" value={search} onChange={(e) => setSearch(e.target.value)} />
              <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">All statuses</option>{['unpaid', 'partial', 'paid', 'cancelled'].map((s) => <option key={s}>{s}</option>)}
              </select>
              <button className="btn ghost" disabled={!rows.length} onClick={() => exportCSV(rows.map((i) => ({ number: i.number, date: i.issue_date, due: i.due_date, customer: i.customer, total: i.total, paid: i.paid, balance: i.balance, status: i.status })), 'invoices.csv')}>Export CSV</button>
            </div>
            <Table rows={rows} empty="No invoices found." onRow={(r) => go(`/invoices/${r.id}`)} cols={[
              { label: 'Number', render: (r) => <b>{r.number}</b> },
              { label: 'Customer', key: 'customer' },
              { label: 'Date', render: (r) => day(r.issue_date) },
              { label: 'Due', render: (r) => day(r.due_date) },
              { label: 'Total', num: true, render: (r) => rs(r.total) },
              { label: 'Balance', num: true, render: (r) => rs(r.cancelled ? 0 : r.balance) },
              { label: 'Status', render: (r) => <Badge s={r.status} /> },
            ]} />
          </>
        );
      }}</State>
    </>
  );
}
