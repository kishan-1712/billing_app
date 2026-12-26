# Test checklist

| # | Acceptance test | How to demo live | Automated |
|---|---|---|---|
| 1 | Invoice totals recalculate | New invoice: change qty, discount, tax and watch the total | AT1 |
| 2 | Partial payment reduces balance | Pay part of an invoice; status becomes "partial" | AT2 |
| 3 | Cannot overpay | Enter more than the balance; it is blocked (the API also rejects it) | AT3 |
| 4 | Expenses appear in reports | Add expense → Reports → Expenses and Cash movement | AT4 |
| 5 | Unique, printable number | Create two invoices; press Print / PDF | AT5 |
| 6 | Configurable tax | Masters → Tax settings: add 12%, use it in an invoice | AT6 |

Also automated: role permissions, customer isolation, input validation, fake receipt rejection, AI refusal of tax advice.

Result on the local PostgreSQL 16 test database: 3/3 unit tests and 8/8 end-to-end tests passed.
Still to do by the team: repeat on Supabase and on the deployed URL from another device.
