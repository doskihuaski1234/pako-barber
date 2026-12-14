const { HttpError } = require('./errors');
const bad = (m) => { throw new HttpError(400, m); };
exports.str = (v, name, { min = 1, max = 100 } = {}) => {
  if (typeof v !== 'string' || v.trim().length < min || v.trim().length > max) bad(`${name} inválido`);
  return v.trim();
};
exports.optStr = (v, name, max = 255) => (v == null || v === '' ? null : exports.str(v, name, { max }));
exports.int = (v, name, { min = 1, max = 1e9 } = {}) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) bad(`${name} inválido`);
  return n;
};
exports.money = (v, name) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 99999) bad(`${name} inválido`);
  return Math.round(n * 100) / 100;
};
exports.date = (v, name = 'Fecha') => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) bad(`${name} inválida`);
  const d = new Date(v + 'T00:00:00Z');
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) bad(`${name} inválida`);
  return v;
};
exports.time = (v, name = 'Hora') => {
  if (typeof v !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d(:00)?$/.test(v)) bad(`${name} inválida`);
  return v.slice(0, 5);
};
exports.phone = (v) => {
  const d = String(v ?? '').replace(/\D/g, '');
  if (d.length < 8 || d.length > 15) bad('Teléfono inválido (8 a 15 dígitos)');
  return d;
};
exports.oneOf = (v, list, name) => { if (!list.includes(v)) bad(`${name} inválido`); return v; };
