import { useNavigate } from 'react-router-dom';
import { useLoad, State, Table, Badge, rs, day } from '../ui.jsx';

export default function Outstanding() {
  const load = useLoad('/outstanding');
  const go = useNavigate();
  return (
    <>
      <h1>Outstanding</h1>
      <State load={load}>{(rows) => (
        <>
          <div className="kpis">
            <div className="card kpi"><span>Total due</span><strong>{rs(rows.reduce((s, r) => s + r.balance, 0))}</strong></div>
            <div className="card kpi"><span>Overdue</span><strong>{rs(rows.filter((r) => r.overdue_days).reduce((s, r) => s + r.balance, 0))}</strong></div>
          </div>
          <Table rows={rows} empty="All invoices are paid. 🎉" onRow={(r) => go(`/invoices/${r.id}`)} cols={[
            { label: 'Invoice', key: 'number' }, { label: 'Customer', key: 'customer' }, { label: 'Due date', render: (r) => day(r.due_date) },
            { label: 'Overdue', render: (r) => r.overdue_days ? <span className="badge unpaid">{r.overdue_days} days</span> : 'Not yet' },
            { label: 'Status', render: (r) => <Badge s={r.status} /> },
            { label: 'Balance', num: true, render: (r) => rs(r.balance) },
          ]} />
        </>
      )}</State>
    </>
  );
}
