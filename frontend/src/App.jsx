import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { api, token } from './api.js';
import { UIProvider } from './ui.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Invoices from './pages/Invoices.jsx';
import InvoiceForm from './pages/InvoiceForm.jsx';
import InvoiceDetail from './pages/InvoiceDetail.jsx';
import Payments from './pages/Payments.jsx';
import Expenses from './pages/Expenses.jsx';
import Outstanding from './pages/Outstanding.jsx';
import Reports from './pages/Reports.jsx';
import Masters from './pages/Masters.jsx';
import Assistant from './pages/Assistant.jsx';
import Users from './pages/Users.jsx';

const books = ['owner', 'accountant', 'ca'];
const staff = ['owner', 'cashier', 'accountant', 'ca'];
const everyone = [...staff, 'customer'];
const billing = ['owner', 'cashier', 'accountant'];

const routes = [
  { path: '/dashboard', label: 'Dashboard', icon: '📊', roles: books, el: Dashboard },
  { path: '/invoices', label: 'Invoices', icon: '🧾', roles: everyone, el: Invoices },
  { path: '/invoices/new', roles: billing, el: InvoiceForm },
  { path: '/invoices/:id', roles: everyone, el: InvoiceDetail },
  { path: '/payments', label: 'Payments', icon: '💳', roles: staff, el: Payments },
  { path: '/expenses', label: 'Expenses', icon: '💸', roles: books, el: Expenses },
  { path: '/outstanding', label: 'Outstanding', icon: '⏳', roles: staff, el: Outstanding },
  { path: '/reports', label: 'Reports', icon: '📈', roles: books, el: Reports },
  { path: '/masters', label: 'Masters', icon: '🗂️', roles: staff, el: Masters },
  { path: '/assistant', label: 'AI Helper', icon: '✨', roles: books, el: Assistant },
  { path: '/users', label: 'Users', icon: '👥', roles: ['owner'], el: Users },
];

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!token.get());
  const [menu, setMenu] = useState(false);
  const location = useLocation();

  useEffect(() => {
    if (token.get()) api.get('/auth/me').then(setUser).catch(() => token.set(null)).finally(() => setReady(true));
  }, []);
  useEffect(() => { setMenu(false); }, [location.pathname]);

  if (!ready) return <div className="splash"><div className="spinner" />Waking up the server…</div>;
  if (!user) return <UIProvider><Login onLogin={setUser} /></UIProvider>;

  const allowed = routes.filter((r) => r.roles.includes(user.role));
  const logout = () => { token.set(null); setUser(null); history.replaceState(null, '', '/'); };

  return (
    <UIProvider>
      <header className="topbar">
        <button className="btn ghost" onClick={() => setMenu(!menu)} aria-label="Menu" aria-expanded={menu}>☰</button>
        <strong>LedgerLite</strong>
      </header>
      <aside className={menu ? 'open' : ''}>
        <div className="brand">◆ LedgerLite</div>
        <nav>{allowed.filter((r) => r.label).map((r) => <NavLink key={r.path} to={r.path}><span>{r.icon}</span>{r.label}</NavLink>)}</nav>
        <div className="me"><b>{user.name}</b><small>{user.role}</small><button className="btn sm ghost" onClick={logout}>Log out</button></div>
      </aside>
      {menu && <div className="scrim" onClick={() => setMenu(false)} />}
      <main key={location.pathname} className="page">
        <Routes>
          {allowed.map((r) => <Route key={r.path} path={r.path} element={<r.el user={user} />} />)}
          <Route path="*" element={<Navigate to={allowed[0].path} replace />} />
        </Routes>
      </main>
    </UIProvider>
  );
}
