import { useState } from 'react';
import { useLoad, State, Table, Field, rs, day, today, exportCSV } from '../ui.jsx';

const TYPES = { sales: 'Sales', expenses: 'Expenses', cash: 'Cash movement', balances: 'Customer balances' };
const MONEY = ['subtotal', 'discount', 'tax', 'total', 'paid', 'balance', 'amount', 'money_in', 'money_out', 'billed'];
const title = (k) => k.replace('_', ' ').replace(/^./, (c) => c.toUpperCase());

export default function Reports() {
  const [type, setType] = useState('sales');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState(today());
  const load = useLoad(`/reports/${type}?from=${from}&to=${to}`);
  return (
    <>
      <h1>Reports</h1>
      <div className="tabs" role="tablist">{Object.entries(TYPES).map(([k, v]) => <button key={k} role="tab" aria-selected={type === k} className={type === k ? 'on' : ''} onClick={() => setType(k)}>{v}</button>)}</div>
      <div className="filters no-print">
        <Field label="From"><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <button className="btn ghost" disabled={!load.data?.length} onClick={() => exportCSV(load.data, `${type}-report.csv`)}>Export CSV</button>
        <button className="btn ghost" onClick={() => window.print()}>Print / PDF</button>
      </div>
      <State load={load}>{(rows) => {
        const cols = Object.keys(rows[0] || {}).map((k) => ({
          label: title(k), num: MONEY.includes(k) || k === 'invoices',
          render: (r) => (MONEY.includes(k) ? rs(r[k]) : k === 'date' ? day(r[k]) : r[k]),
        }));
        const sums = MONEY.filter((k) => rows[0] && k in rows[0]);
        return (
          <>
            {sums.length > 0 && <div className="kpis">{sums.map((k) => <div key={k} className="card kpi"><span>{title(k)}</span><strong>{rs(rows.reduce((s, r) => s + r[k], 0))}</strong></div>)}</div>}
            <Table rows={rows} cols={cols} empty="No records in this period." />
          </>
        );
      }}</State>
    </>
  );
}
