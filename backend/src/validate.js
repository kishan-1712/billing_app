export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const bad = (msg) => { throw new ApiError(400, msg); };

// async route wrapper so errors reach the error handler
export const h = (fn) => (req, res, next) => fn(req, res, next).catch(next);

export function str(v, name, { required = true, max = 200 } = {}) {
  const s = typeof v === 'string' ? v.trim() : '';
  if (required && !s) bad(`${name} is required`);
  if (s.length > max) bad(`${name} is too long (max ${max})`);
  return s;
}
export function num(v, name, { min = 0, max = 1e8 } = {}) {
  const n = Number(v);
  if (v === '' || v === null || v === undefined || !Number.isFinite(n)) bad(`${name} must be a number`);
  if (n < min || n > max) bad(`${name} must be between ${min} and ${max}`);
  if (Math.abs(n * 100 - Math.round(n * 100)) > 1e-6) bad(`${name} can have at most 2 decimals`);
  return n;
}
export function id(v, name) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 2e9) bad(`${name} is required`);
  return n;
}
export function date(v, name) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '') || Number.isNaN(Date.parse(v)) ||
      new Date(v).toISOString().slice(0, 10) !== v) bad(`${name} must be a valid date`);
  return v;
}
export function oneOf(v, list, name) {
  if (!list.includes(v)) bad(`${name} must be one of: ${list.join(', ')}`);
  return v;
}
export function email(v, { required = false } = {}) {
  const s = str(v, 'Email', { required }).toLowerCase();
  if (s && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) bad('Email is not valid');
  return s;
}
