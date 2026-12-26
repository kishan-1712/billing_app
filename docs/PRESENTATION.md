# 5 slides, 5 minutes

1. **Problem and users (30 s)** – Small shops lose track of dues and spending. Owner, cashier, accountant, CA, customer.
2. **Live workflow (3 min)** – Cashier: add customer → invoice → part payment → try overpaying. Accountant: add expense → outstanding → reports → CSV/print.
3. **Dashboard, AI, mobile (45 s)** – Owner dashboard, ask "Who should I collect from first?", show it on a phone.
4. **Architecture and security (30 s)** – React → Express → Supabase; bcrypt, JWT, roles, row lock, RLS.
5. **Next steps (15 s)** – Credit notes, payment reminders, pagination, multi-business.

## Likely judge questions
- **Why paise?** Floats cannot store 0.1 exactly; integers can.
- **Two cashiers pay at once?** `SELECT ... FOR UPDATE` makes the second wait, then it sees the new balance.
- **Why not call Supabase from React?** Business rules and role checks must run on the server.
- **What if the AI is down?** A labelled rule-based assistant answers.
- **Why RLS with no policies?** It blocks the public key completely; only our backend reads data.
