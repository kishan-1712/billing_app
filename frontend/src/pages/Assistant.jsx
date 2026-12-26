import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

const IDEAS = ['Give me a business summary', 'Why did expenses change?', 'Who should I collect from first?', 'How are sales trending?'];

export default function Assistant() {
  const [chat, setChat] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [chat, busy]);

  const ask = async (question) => {
    if (!question.trim() || busy) return;
    setChat((c) => [...c, { me: true, text: question }]);
    setText(''); setBusy(true);
    try {
      const r = await api.post('/ai/ask', { question });
      setChat((c) => [...c, { text: r.answer, source: r.source }]);
    } catch (e) { setChat((c) => [...c, { text: e.message, failed: true }]); }
    setBusy(false);
  };

  return (
    <>
      <h1>AI Helper ✨</h1>
      <p className="muted">Explains trends in your demo data. Not tax or legal advice.</p>
      <div className="card chat">
        <div className="messages" aria-live="polite">
          {!chat.length && <p className="muted center">Ask about sales, expenses, cash or outstanding balances.</p>}
          {chat.map((m, i) => <div key={i} className={`bubble ${m.me ? 'me-b' : ''} ${m.failed ? 'error' : ''}`}>{m.text}{m.source && <small>{m.source}</small>}</div>)}
          {busy && <div className="bubble typing" aria-label="Thinking"><i /><i /><i /></div>}
          <div ref={end} />
        </div>
        <div className="chips">{IDEAS.map((q) => <button key={q} onClick={() => ask(q)} disabled={busy}>{q}</button>)}</div>
        <form className="row" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
          <input aria-label="Your question" maxLength="300" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your question…" />
          <button className="btn" disabled={busy || !text.trim()}>Ask</button>
        </form>
      </div>
    </>
  );
}
