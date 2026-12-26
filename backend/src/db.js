import pg from 'pg';
import 'dotenv/config';

// numeric -> JS number, date -> 'YYYY-MM-DD' string, bigint -> number
pg.types.setTypeParser(1700, Number);
pg.types.setTypeParser(1082, (v) => v);
pg.types.setTypeParser(20, Number);

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing - see .env.example');

const local = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL);
export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: local ? false : { rejectUnauthorized: false }, // Supabase requires SSL
  max: 8,
});
pool.on('error', (e) => console.error('DB pool error', e.message));

// Parameterised queries only: q('select * from x where id=$1', [id])
export const q = async (sql, params = []) => (await pool.query(sql, params)).rows;

export async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const result = await fn(async (sql, p = []) => (await client.query(sql, p)).rows);
    await client.query('commit');
    return result;
  } catch (e) {
    await client.query('rollback');
    throw e;
  } finally {
    client.release();
  }
}
