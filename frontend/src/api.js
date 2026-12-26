const BASE = (import.meta.env.VITE_API_URL || '') + '/api';

export const token = {
  get: () => { try { return sessionStorage.getItem('token'); } catch { return null; } },
  set: (t) => { try { t ? sessionStorage.setItem('token', t) : sessionStorage.removeItem('token'); } catch { /* ignore */ } },
};

async function request(method, url, body) {
  let res;
  try {
    res = await fetch(BASE + url, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token.get() && { Authorization: `Bearer ${token.get()}` }) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  if (res.status === 401 && url !== '/auth/login') { token.set(null); location.assign('/'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  get: (u) => request('GET', u),
  post: (u, b) => request('POST', u, b),
  put: (u, b) => request('PUT', u, b),
  del: (u) => request('DELETE', u),
};

export async function download(url, name) {
  const res = await fetch(BASE + url, { headers: { Authorization: `Bearer ${token.get()}` } });
  if (!res.ok) throw new Error('Download failed');
  save(await res.blob(), name);
}

export function save(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
