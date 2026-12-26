# LedgerLite – Billing, Expenses & Accounting

VIBEATHON E2E 2026. Create invoices, record expenses, track full/partial payments and view business reports.

**Stack:** React + Vite, Recharts · Node.js + Express REST · PostgreSQL (Supabase) · Gemini API with rule-based fallback

## Run locally (Node 20+)
1. Create a project at supabase.com. Click **Connect** and copy the **Session pooler** connection string.
2. `cp .env.example backend/.env` and fill in the values.
3. Install, create tables and demo data:
   ```
   npm run install:all
   npm run db:setup
   ```
4. Terminal 1: `npm run dev:api` · Terminal 2: `npm run dev:web`
5. Open http://localhost:5173

## Demo logins
| Role | Email | Password | Can do |
|---|---|---|---|
| Owner | owner@demo.test | your `SEED_OWNER_PASSWORD` | Everything, including users |
| Cashier | cashier@demo.test | Demo@1234 | Customers, invoices, payments, outstanding |
| Accountant | accountant@demo.test | Demo@1234 | Masters, invoices, payments, expenses, tax, reports, AI |
| CA reviewer | ca@demo.test | Demo@1234 | Read only, reports, AI |
| Customer | customer@demo.test | Demo@1234 | Own invoices only, print |

## Deploy (Render, one HTTPS URL)
1. Push this folder to GitHub.
2. Run `npm run db:setup` once from your laptop (it fills the same Supabase database).
3. Render → New → Web Service → pick the repo. Build: `npm run build`. Start: `npm start`.
4. Add env vars `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY` (optional).
5. Test the live URL from a phone on mobile data.

The free Render plan sleeps when idle: open the URL a few minutes before your demo.

## Tests
- `npm test` – money calculation unit tests (no database needed)
- `cd backend && npm run test:e2e` – the 6 acceptance tests plus security checks. It **adds records**, so use a separate test database, or run it before recreating your demo data.

## Folders
```
database/schema.sql      tables, constraints, row level security
backend/src/             Express app, routes, auth, business rules, seed
backend/tests/           unit and end-to-end tests
frontend/src/            React pages and components
docs/                    report, API list, test checklist, slides, screenshots
```

## AI tool disclosure
The code and documents were generated with Claude (Anthropic) and reviewed by the team. Libraries: React, React Router, Recharts, Vite, Express, pg, bcryptjs, jsonwebtoken, helmet, cors, express-rate-limit, dotenv.
