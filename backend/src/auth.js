import jwt from 'jsonwebtoken';
import { q } from './db.js';
import { ApiError, h } from './validate.js';

const secret = () => {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 16) throw new Error('JWT_SECRET must be set (16+ characters)');
  return s;
};
export const sign = (user) => jwt.sign({ id: user.id }, secret(), { expiresIn: '8h' });

// Verifies the token and reloads the user, so disabled users lose access at once
export const auth = h(async (req, _res, next) => {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  let payload;
  try { payload = jwt.verify(token, secret()); }
  catch { throw new ApiError(401, 'Please log in again'); }
  const [user] = await q('select id,name,email,role,customer_id from users where id=$1 and active', [payload.id]);
  if (!user) throw new ApiError(401, 'Account is disabled');
  req.user = user;
  next();
});

export const allow = (...roles) => (req, _res, next) =>
  roles.includes(req.user.role) ? next() : next(new ApiError(403, 'Your role does not have permission for this'));
