const pool = require('../db/pool');
const { now, addDays, weekStart } = require('../utils/time');

// REGLA DE INGRESOS: solo las citas en estado 'completada' generan ingreso, con el
// precio guardado al reservar (appointments.price), fechado por el día de la cita.
const income = async (from, to) => {
  const [[r]] = await pool.query("SELECT COALESCE(SUM(price),0) total, COUNT(*) n FROM appointments WHERE status='completada' AND date BETWEEN ? AND ?", [from, to]);
  return r;
};

async function dashboard() {
  const { date: today } = now();
  const week = weekStart(today), month = today.slice(0, 8) + '01';
  const [byStatus] = await pool.query('SELECT status, COUNT(*) n FROM appointments WHERE date=? GROUP BY status', [today]);
  const st = Object.fromEntries(byStatus.map((r) => [r.status, r.n]));
  const [[{ pending }]] = await pool.query("SELECT COUNT(*) pending FROM appointments WHERE status IN ('pendiente','confirmada') AND date>=?", [today]);
  const [[{ clients }]] = await pool.query('SELECT COUNT(*) clients FROM clients');
  const [top] = await pool.query(
    "SELECT s.name, COUNT(*) total FROM appointments a JOIN services s ON s.id=a.service_id WHERE a.status<>'cancelada' AND a.date>=? GROUP BY s.id, s.name ORDER BY total DESC LIMIT 5", [addDays(today, -30)]);
  return {
    today, appointmentsToday: Object.values(st).reduce((a, b) => a + b, 0),
    pending, completedToday: st.completada || 0, cancelledToday: st.cancelada || 0, confirmedToday: st.confirmada || 0,
    incomeToday: (await income(today, today)).total, incomeWeek: (await income(week, addDays(week, 6))).total,
    incomeMonth: (await income(month, today.slice(0, 8) + '31')).total, clients, topServices: top,
  };
}

const appointmentsRange = async (from, to) => (await pool.query(
  `SELECT a.code, a.date, a.time, a.client_name name, a.phone, s.name service, a.price, a.status
   FROM appointments a JOIN services s ON s.id=a.service_id WHERE a.date BETWEEN ? AND ? ORDER BY a.date, a.time`, [from, to]))[0];

const clientsList = async (q = '') => (await pool.query(
  `SELECT c.id, c.name, c.phone, COUNT(a.id) visits, MAX(CASE WHEN a.status='completada' THEN a.date END) last_visit,
          COALESCE(SUM(CASE WHEN a.status='completada' THEN a.price END),0) spent
   FROM clients c LEFT JOIN appointments a ON a.client_id=c.id
   WHERE (? = '' OR c.name LIKE ? OR c.phone LIKE ?) GROUP BY c.id ORDER BY c.name`, [q, `%${q}%`, `%${q}%`]))[0];

async function finance(from, to) {
  const [rows] = await pool.query(
    `SELECT a.code, a.date, a.time, a.client_name name, s.name service, a.price
     FROM appointments a JOIN services s ON s.id=a.service_id WHERE a.status='completada' AND a.date BETWEEN ? AND ? ORDER BY a.date DESC, a.time DESC`, [from, to]);
  const [byDay] = await pool.query("SELECT date, SUM(price) total, COUNT(*) n FROM appointments WHERE status='completada' AND date BETWEEN ? AND ? GROUP BY date ORDER BY date", [from, to]);
  const total = rows.reduce((s, r) => s + r.price, 0);
  return { from, to, total, count: rows.length, average: rows.length ? total / rows.length : 0, byDay, rows };
}

const servicesStats = async (from, to) => (await pool.query(
  `SELECT s.name, s.price, s.duration, s.active, COUNT(a.id) booked,
          SUM(a.status='completada') completed, SUM(a.status='cancelada') cancelled,
          COALESCE(SUM(CASE WHEN a.status='completada' THEN a.price END),0) income
   FROM services s LEFT JOIN appointments a ON a.service_id=s.id AND a.date BETWEEN ? AND ? GROUP BY s.id ORDER BY booked DESC, s.name`, [from, to]))[0];

module.exports = { dashboard, appointmentsRange, clientsList, finance, servicesStats };
