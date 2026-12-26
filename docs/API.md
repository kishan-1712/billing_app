# REST API
Base path `/api`. JSON in and out. Send `Authorization: Bearer <token>` except for login and health.
Errors: `{ "error": "message" }` with 400 (validation), 401 (login), 403 (role), 404, 429 (rate limit), 500.

Roles: O owner, C cashier, A accountant, R CA reviewer, U customer.

| Method | Path | Roles | Purpose |
|---|---|---|---|
| GET | /health | public | API and database check |
| POST | /auth/login | public | `{email,password}` → `{token,user}` |
| GET | /auth/me | all | Current user |
| GET, POST | /users | O | List / add users |
| DELETE | /users/:id | O | Disable user |
| GET | /customers /suppliers /items /categories /taxes | O C A R | List masters |
| POST, PUT /:id, DELETE /:id | /customers | O C A | Manage customers |
| POST, PUT /:id, DELETE /:id | /suppliers /items /categories /taxes | O A | Manage other masters |
| GET | /invoices, /invoices/:id | all (U sees own) | List / details with lines and payments |
| POST | /invoices | O C A | Create; server calculates totals |
| POST | /invoices/:id/cancel | O A | Cancel an unpaid invoice |
| GET | /payments | O C A R | List payments |
| POST | /payments | O C A | Record full or partial payment |
| GET | /expenses, /expenses/:id/receipt | O A R | List, download receipt |
| POST, DELETE | /expenses, /expenses/:id | O A | Add (optional receipt) / delete |
| GET | /outstanding | O C A R | Unpaid and part-paid with overdue days |
| GET | /dashboard | O A R | Totals and chart data |
| GET | /reports/{sales,expenses,cash,balances}?from=&to= | O A R | Reports |
| POST | /ai/ask | O A R | `{question}` → `{answer,source,disclaimer}` |

## Examples
```
POST /api/invoices
{ "customer_id": 1, "issue_date": "2026-12-26", "due_date": "2027-01-10",
  "lines": [ { "description": "Mouse", "qty": 2, "price": 650, "discount_pct": 0, "tax_rate": 18 } ] }
→ 201 { "id": 15, "number": "INV-2026-0015", "total": 1534 }

POST /api/payments
{ "invoice_id": 15, "pay_date": "2026-12-26", "mode": "upi", "reference": "UPI123", "amount": 500 }
→ 201 { "balance": 1034 }
```
