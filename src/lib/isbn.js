const digits = (s) => String(s ?? '').replace(/[\s-]/g, '').toUpperCase();

export function isbn13Valid(s) {
  const d = digits(s);
  if (!/^\d{13}$/.test(d)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(d[i]) * (i % 2 ? 3 : 1);
  return (10 - (sum % 10)) % 10 === Number(d[12]);
}
export function isbn10Valid(s) {
  const d = digits(s);
  if (!/^\d{9}[\dX]$/.test(d)) return false;
  let sum = 0;
  for (let i = 0; i < 10; i++) sum += (d[i] === 'X' ? 10 : Number(d[i])) * (10 - i);
  return sum % 11 === 0;
}
export function isbn10to13(s) {
  const d = digits(s);
  if (!isbn10Valid(d)) return null;
  const core = '978' + d.slice(0, 9);
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(core[i]) * (i % 2 ? 3 : 1);
  return core + ((10 - (sum % 10)) % 10);
}
/** Normalise en ISBN-13 valide, ou null. */
export function toIsbn13(s) {
  const d = digits(s);
  if (d.length === 13) return isbn13Valid(d) ? d : null;
  if (d.length === 10) return isbn10to13(d);
  return null;
}
