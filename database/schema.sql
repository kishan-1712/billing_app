-- Billing, Expenses & Accounting - PostgreSQL schema (Supabase)
-- Run with: npm run db:setup   (or paste into Supabase SQL Editor)

create table if not exists roles (
  name text primary key,
  description text not null
);
insert into roles values
 ('owner','Business owner - full access'),
 ('cashier','Creates invoices and records payments'),
 ('accountant','Masters, expenses, tax settings and reports'),
 ('ca','CA reviewer - read only'),
 ('customer','Sees only own invoices')
on conflict do nothing;

create table if not exists customers (
  id serial primary key,
  name text not null,
  email text not null default '',
  phone text not null default '',
  address text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists users (
  id serial primary key,
  name text not null,
  email text not null unique,
  password_hash text not null,
  role text not null references roles(name),
  customer_id int references customers(id),
  active boolean not null default true,
  check (role <> 'customer' or customer_id is not null)
);

create table if not exists suppliers (
  id serial primary key,
  name text not null,
  email text not null default '',
  phone text not null default '',
  address text not null default '',
  active boolean not null default true
);

create table if not exists tax_settings (
  id serial primary key,
  name text not null,
  rate numeric(5,2) not null check (rate between 0 and 100),
  active boolean not null default true
);

create table if not exists items (
  id serial primary key,
  name text not null,
  kind text not null default 'product' check (kind in ('product','service')),
  price numeric(12,2) not null check (price >= 0),
  tax_id int references tax_settings(id),
  active boolean not null default true
);

create table if not exists expense_categories (
  id serial primary key,
  name text not null,
  active boolean not null default true
);

create sequence if not exists invoice_seq start 1;

create table if not exists invoices (
  id serial primary key,
  number text not null unique,
  customer_id int not null references customers(id),
  issue_date date not null,
  due_date date not null,
  notes text not null default '',
  subtotal numeric(12,2) not null,
  discount_total numeric(12,2) not null,
  tax_total numeric(12,2) not null,
  total numeric(12,2) not null check (total > 0),
  paid numeric(12,2) not null default 0,
  cancelled boolean not null default false,
  created_by int references users(id),
  created_at timestamptz not null default now(),
  check (paid >= 0 and paid <= total),   -- database-level overpayment guard
  check (due_date >= issue_date)
);

create table if not exists invoice_lines (
  id serial primary key,
  invoice_id int not null references invoices(id) on delete cascade,
  item_id int references items(id),
  description text not null,
  qty numeric(10,2) not null check (qty > 0),
  price numeric(12,2) not null check (price >= 0),
  discount_pct numeric(5,2) not null default 0 check (discount_pct between 0 and 100),
  tax_rate numeric(5,2) not null default 0 check (tax_rate between 0 and 100),
  amount numeric(12,2) not null
);

create table if not exists payments (
  id serial primary key,
  invoice_id int not null references invoices(id),
  pay_date date not null,
  mode text not null check (mode in ('cash','upi','card','bank','cheque')),
  reference text not null default '',
  amount numeric(12,2) not null check (amount > 0),
  created_by int references users(id),
  created_at timestamptz not null default now()
);

create table if not exists expenses (
  id serial primary key,
  category_id int not null references expense_categories(id),
  supplier_id int references suppliers(id),
  exp_date date not null,
  amount numeric(12,2) not null check (amount > 0),
  mode text not null default 'cash' check (mode in ('cash','upi','card','bank','cheque')),
  note text not null default '',
  receipt_name text,
  receipt_type text,
  receipt_data bytea,
  created_by int references users(id),
  created_at timestamptz not null default now()
);

create index if not exists idx_invoices_customer on invoices(customer_id);
create index if not exists idx_invoices_date on invoices(issue_date);
create index if not exists idx_payments_invoice on payments(invoice_id);
create index if not exists idx_expenses_date on expenses(exp_date);

-- Supabase safety: enable Row Level Security with NO policies, so the public
-- anon key cannot read anything. Only our backend (direct DB connection) can.
do $$
declare t text;
begin
  foreach t in array array['roles','customers','users','suppliers','tax_settings','items',
    'expense_categories','invoices','invoice_lines','payments','expenses']
  loop execute format('alter table %I enable row level security', t); end loop;
end $$;
