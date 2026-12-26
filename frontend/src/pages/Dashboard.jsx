import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useLoad, State, CountUp, rs } from '../ui.jsx';

const COLORS = ['#4361ee', '#f77f00', '#2a9d8f', '#e63946', '#8338ec', '#ffbe0b'];

export default function Dashboard() {
  const load = useLoad('/dashboard');
  return (
    <>
      <h1>Dashboard</h1>
      <State load={load}>{(d) => (
        <>
          <div className="kpis">
            {[['Sales', d.totals.sales, '/reports'], ['Received', d.totals.received, '/payments'], ['Expenses', d.totals.expenses, '/expenses'],
              ['Outstanding', d.totals.outstanding, '/outstanding'], ['Net cash', d.totals.net_cash, '/reports']].map(([label, value, to], i) => (
              <Link to={to} key={label} className="card kpi" style={{ animationDelay: `${i * 80}ms`, borderTopColor: COLORS[i] }}>
                <span>{label}</span><strong><CountUp value={value} /></strong>
                {label === 'Outstanding' && <small className="muted">{d.overdue} overdue</small>}
              </Link>
            ))}
          </div>
          <div className="charts">
            <div className="card">
              <h2>Monthly trend</h2>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={d.monthly}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" fontSize={12} /><YAxis fontSize={12} width={48} />
                  <Tooltip formatter={rs} /><Legend />
                  <Bar dataKey="sales" name="Sales" fill={COLORS[0]} radius={[6, 6, 0, 0]} />
                  <Bar dataKey="received" name="Received" fill={COLORS[2]} radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill={COLORS[1]} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="card">
              <h2>Expenses by category</h2>
              {d.byCategory.length ? (
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie data={d.byCategory} dataKey="total" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={3}>
                      {d.byCategory.map((c, i) => <Cell key={c.name} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={rs} /><Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : <p className="muted">No expenses yet.</p>}
            </div>
          </div>
          <div className="card">
            <h2>Top customer balances</h2>
            {d.topCustomers.length ? d.topCustomers.map((c) => (
              <div key={c.name} className="meter">
                <div className="row between"><span>{c.name}</span><b>{rs(c.balance)}</b></div>
                <div className="track"><i style={{ width: `${(c.balance / d.topCustomers[0].balance) * 100}%` }} /></div>
              </div>
            )) : <p className="muted">Nothing outstanding. 🎉</p>}
          </div>
        </>
      )}</State>
    </>
  );
}
