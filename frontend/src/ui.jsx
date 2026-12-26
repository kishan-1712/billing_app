import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, save } from './api.js';

export const rs = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const day = (d) => (d ? new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

// ---- toast + confirm dialog ----
const Ctx = createContext(null);
export const useUI = () => useContext(Ctx);

export function UIProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [ask, setAsk] = useState(null);
  const toast = useCallback((text, type = 'ok') => {
    const id = Math.random();
    setToasts((t) => [...t, { id, text, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);
  const confirm = useCallback((message) => new Promise((resolve) => setAsk({ message, resolve })), []);
  const close = (v) => { ask.resolve(v); setAsk(null); };
  return (
    <Ctx.Provider value={{ toast, confirm }}>
      {children}
      <div className="toasts" role="status">{toasts.map((t) => <div key={t.id} className={`toast ${t.type}`}>{t.text}</div>)}</div>
      {ask && (
        <Modal title="Please confirm" onClose={() => close(false)}>
          <p>{ask.message}</p>
          <div className="row end">
            <button className="btn ghost" onClick={() => close(false)}>No, go back</button>
            <button className="btn danger" onClick={() => close(true)}>Yes, continue</button>
          </div>
        </Modal>
      )}
    </Ctx.Provider>
  );
}

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onClose();
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="row between"><h2>{title}</h2><button className="btn ghost sm" onClick={onClose} aria-label="Close">✕</button></div>
        {children}
      </div>
    </div>
  );
}

// ---- data loading with loading / error states ----
export function useLoad(url) {
  const [state, set] = useState({ data: null, error: '', loading: true });
  const reload = useCallback(async () => {
    if (!url) return set({ data: [], error: '', loading: false });
    set((s) => ({ ...s, loading: true, error: '' }));
    try { set({ data: await api.get(url), error: '', loading: false }); }
    catch (e) { set({ data: null, error: e.message, loading: false }); }
  }, [url]);
  useEffect(() => { reload(); }, [reload]);
  return { ...state, reload };
}

export function State({ load, children }) {
  if (load.error) return <div className="card center error-box"><p>{load.error}</p><button className="btn" onClick={load.reload}>Try again</button></div>;
  if (!load.data) return <div className="card" aria-busy="true" aria-label="Loading">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" />)}</div>;
  return children(load.data);
}

// ---- table that becomes cards on phones ----
export function Table({ cols, rows, empty = 'Nothing here yet.', onRow }) {
  if (!rows.length) return <div className="card center empty"><div className="empty-icon">📭</div><p>{empty}</p></div>;
  return (
    <div className="card table-wrap">
      <table>
        <thead><tr>{cols.map((c) => <th key={c.label} className={c.num ? 'num' : ''}>{c.label}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id ?? i} style={{ animationDelay: `${Math.min(i, 15) * 30}ms` }} className={onRow ? 'click' : ''}
              tabIndex={onRow ? 0 : undefined} onClick={onRow && (() => onRow(r))}
              onKeyDown={onRow && ((e) => e.key === 'Enter' && onRow(r))}>
              {cols.map((c) => <td key={c.label} data-label={c.label} className={c.num ? 'num' : ''}>{c.render ? c.render(r) : r[c.key]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const Badge = ({ s }) => <span className={`badge ${s}`}>{s}</span>;

export function CountUp({ value }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setV(value);
    let frame, start;
    const step = (t) => {
      start ??= t;
      const p = Math.min((t - start) / 800, 1);
      setV(value * (1 - (1 - p) ** 3));
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return rs(v);
}

export const Field = ({ label, children }) => <label className="field"><span>{label}</span>{children}</label>;

// Generic form used by masters, payments, expenses, users
export function Form({ fields, initial = {}, onSubmit, submitLabel = 'Save' }) {
  const [values, set] = useState(() => Object.fromEntries(fields.map((f) => [f.name, initial[f.name] ?? f.default ?? ''])));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try { await onSubmit(values); } catch (x) { setError(x.message); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="grid2">
      {fields.map((f) => {
        const props = { value: values[f.name], required: f.required, onChange: (e) => set({ ...values, [f.name]: e.target.value }) };
        return (
          <Field key={f.name} label={f.label + (f.required ? ' *' : '')}>
            {f.options ? (
              <select {...props}><option value="">Select…</option>{f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
            ) : f.type === 'file' ? (
              <input type="file" accept="image/png,image/jpeg,application/pdf" onChange={(e) => set({ ...values, [f.name]: e.target.files[0] || '' })} />
            ) : (
              <input type={f.type || 'text'} step={f.type === 'number' ? '0.01' : undefined} min={f.type === 'number' ? '0' : undefined} max={f.max} {...props} />
            )}
          </Field>
        );
      })}
      {error && <p className="error full" role="alert">{error}</p>}
      <div className="full row end"><button className="btn" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button></div>
    </form>
  );
}

export function exportCSV(rows, name) {
  if (!rows.length) return;
  const cell = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@]/.test(s) && Number.isNaN(Number(s))) s = "'" + s; // stop spreadsheet formula injection
    return `"${s.replaceAll('"', '""')}"`;
  };
  const csv = [Object.keys(rows[0]), ...rows.map(Object.values)].map((r) => r.map(cell).join(',')).join('\n');
  save(new Blob(['\ufeff' + csv], { type: 'text/csv' }), name);
}
