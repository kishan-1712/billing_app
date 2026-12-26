import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { q } from '../db.js';
import { auth, allow, sign } from '../auth.js';
import { ApiError, bad, h, str, email, oneOf, id } from '../validate.js';

const r = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, skipSuccessfulRequests: true,
  message: { error: 'Too many failed logins. Try again later.' } });

r.post('/auth/login', limiter, h(async (req, res) => {
  const mail = email(req.body.email, { required: true });
  const password = str(req.body.password, 'Password');
  const [u] = await q('select * from users where email=$1 and active', [mail]);
  if (!u || !(await bcrypt.compare(password, u.password_hash))) throw new ApiError(401, 'Wrong email or password');
  res.json({ token: sign(u), user: { id: u.id, name: u.name, email: u.email, role: u.role } });
}));

r.get('/auth/me', auth, (req, res) => res.json(req.user));

// ---- User management (owner only) ----
r.get('/users', auth, allow('owner'), h(async (_req, res) => {
  res.json(await q(`select u.id,u.name,u.email,u.role,u.active,u.customer_id,c.name customer
    from users u left join customers c on c.id=u.customer_id order by u.id`));
}));

r.post('/users', auth, allow('owner'), h(async (req, res) => {
  const b = req.body;
  const password = str(b.password, 'Password', { max: 72 });
  if (password.length < 8) bad('Password must be at least 8 characters');
  const role = oneOf(b.role, ['owner', 'cashier', 'accountant', 'ca', 'customer'], 'Role');
  const [u] = await q(`insert into users(name,email,password_hash,role,customer_id)
    values($1,$2,$3,$4,$5) returning id`,
    [str(b.name, 'Name'), email(b.email, { required: true }), await bcrypt.hash(password, 10), role,
      role === 'customer' ? id(b.customer_id, 'Customer') : null]);
  res.status(201).json(u);
}));

r.delete('/users/:id', auth, allow('owner'), h(async (req, res) => {
  const uid = id(req.params.id, 'User');
  if (uid === req.user.id) bad('You cannot disable your own account');
  await q('update users set active=false where id=$1', [uid]);
  res.json({ ok: true });
}));

export default r;
