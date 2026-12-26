# Project report – LedgerLite

## Problem
Small businesses keep invoices, expenses and payments in notebooks or scattered sheets, so they lose track of who owes them money and where cash goes.

## Users
Business owner, cashier, accountant, CA reviewer, customer.

## Features
Masters · invoices with discount and configurable tax · full/partial payments · expenses with receipt upload · outstanding with overdue days · sales, expense, cash and customer balance reports · CSV export and print/PDF · dashboard · AI helper · role based access · mobile responsive UI.

## Workflow
Add customer/item → create invoice → record payment → add expense → review outstanding and reports.

## Architecture
```mermaid
flowchart LR
  B[Browser / mobile] -->|HTTPS| R[React app]
  R -->|REST + JWT| E[Express API]
  E -->|parameterised SQL over SSL| D[(Supabase PostgreSQL)]
  E -->|server-side key| G[Gemini API]
  E -.fallback.-> F[Rule-based assistant]
```

## Data model
```mermaid
erDiagram
  ROLES ||--o{ USERS : has
  CUSTOMERS ||--o{ INVOICES : receives
  CUSTOMERS |o--o{ USERS : "portal login"
  INVOICES ||--|{ INVOICE_LINES : contains
  INVOICES ||--o{ PAYMENTS : "paid by"
  ITEMS |o--o{ INVOICE_LINES : "used in"
  TAX_SETTINGS |o--o{ ITEMS : "default tax"
  EXPENSE_CATEGORIES ||--o{ EXPENSES : groups
  SUPPLIERS |o--o{ EXPENSES : "paid to"
```

## Data integrity and security
- Totals are calculated on the server in paise, so there is no floating point drift.
- A payment locks the invoice row in a transaction; a database CHECK also blocks overpayment.
- Invoice numbers come from a database sequence with a unique constraint (gaps are possible).
- Tax rate is copied onto each invoice line, so changing settings never alters old invoices.
- Passwords hashed with bcrypt, JWT expires in 8 hours, login is rate limited.
- Role checks on every API route; customers can read only their own invoices.
- Row Level Security is on with no policies, so Supabase's public key cannot read the tables.
- Secrets stay in environment variables. Receipt uploads are limited by size and file signature.

## Responsible AI
Only business totals, monthly trends, category and customer balances are sent to the model (demo data). The system prompt and the UI say it is not tax or legal advice. The answer is labelled with its source.

## Wireframes (key screens)
```
LOGIN             DASHBOARD                 LIST                    FORM                  DETAILS
[ logo     ]      [menu][5 KPI cards ]      [search][filter][+]     [customer][dates]     [number  status]
[ email    ]      [menu][bar  ][donut]      [table rows      ]      [line items + ]       [lines table   ]
[ password ]      [menu][top balances]      [                ]      [totals] [save]       [totals][pay]
[ sign in  ]
```

## Known limitations
- Demo only, not statutory GST filing; no credit notes or refunds.
- Invoices cannot be edited; cancel an unpaid one and create it again.
- Single business, single currency (INR). Receipts are stored in the database.
- Lists are not paginated. Cancelling is not possible after any payment.
- Deleting an expense is permanent.

## Screenshots
See `docs/screenshots/`.
