export const money = (n) => 'Q' + Number(n || 0).toFixed(2);
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala' }).format(new Date());
export const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const hhmm = (t) => String(t).slice(0, 5);
const fmt = (d, o) => new Intl.DateTimeFormat('es-GT', { timeZone: 'UTC', ...o }).format(new Date(d + 'T00:00:00Z'));
export const longDate = (d) => fmt(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const shortDate = (d) => fmt(String(d).slice(0, 10), { weekday: 'short', day: 'numeric', month: 'short' });
export const monthName = (d) => fmt(d, { month: 'long', year: 'numeric' });
export const waLink = (number, text) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
