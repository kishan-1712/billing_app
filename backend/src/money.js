// All maths is done in paise (integers) to avoid floating point errors.
export const toPaise = (v) => Math.round(Number(v) * 100);
export const toRupees = (p) => p / 100;

// Line total: (qty x price) - discount% , then tax% on the discounted value
export function calcInvoice(lines) {
  let subtotal = 0, discount = 0, tax = 0;
  const out = lines.map((l) => {
    const gross = Math.round((toPaise(l.qty) * toPaise(l.price)) / 100);
    const disc = Math.round((gross * toPaise(l.discount_pct || 0)) / 10000);
    const t = Math.round(((gross - disc) * toPaise(l.tax_rate || 0)) / 10000);
    subtotal += gross; discount += disc; tax += t;
    return { ...l, amount: toRupees(gross - disc + t) };
  });
  return {
    lines: out,
    subtotal: toRupees(subtotal),
    discount_total: toRupees(discount),
    tax_total: toRupees(tax),
    total: toRupees(subtotal - discount + tax),
  };
}

// Today's date in India, as YYYY-MM-DD
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
