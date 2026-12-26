import { useState } from 'react';
import { api, token } from '../api.js';
import { Field } from '../ui.jsx';

export default function Login({ onLogin }) {
  const [form, set] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const r = await api.post('/auth/login', form);
      token.set(r.token);
      onLogin(r.user);
    } catch (x) { setError(x.message); setBusy(false); }
  };
  return (
    <div className="login">
      <div className="blob a" /><div className="blob b" />
      <form className="card login-card" onSubmit={submit}>
        <div className="brand dark">◆ LedgerLite</div>
        <p className="muted">Billing, expenses and accounting for small businesses</p>
        <Field label="Email"><input type="email" required autoComplete="username" value={form.email} onChange={(e) => set({ ...form, email: e.target.value })} /></Field>
        <Field label="Password"><input type="password" required autoComplete="current-password" value={form.password} onChange={(e) => set({ ...form, password: e.target.value })} /></Field>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <small className="muted">Demo project with fictional data. Not for statutory filing.</small>
      </form>
    </div>
  );
}
