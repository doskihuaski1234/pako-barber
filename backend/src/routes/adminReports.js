const router = require('express').Router();
const stats = require('../services/stats');
const pdf = require('../services/pdf');
const { now, weekStart } = require('../utils/time');
const { ah, HttpError } = require('../utils/errors');
const v = require('../utils/validate');

const range = (q) => {
  const today = now().date, from = v.date(q.from || today.slice(0, 8) + '01', 'Desde'), to = v.date(q.to || today, 'Hasta');
  if (to < from) throw new HttpError(400, 'El rango de fechas es inválido');
  return { from, to };
};
const Q = (n) => 'Q' + Number(n).toFixed(2);
const d10 = (x) => String(x).slice(0, 10);

router.get('/dashboard', ah(async (req, res) => res.json(await stats.dashboard())));
router.get('/finance', ah(async (req, res) => { const { from, to } = range(req.query); res.json(await stats.finance(from, to)); }));

router.get('/reports/:type', ah(async (req, res) => {
  const { from, to } = range(req.query), sub = `Período: ${from} al ${to}`;
  const file = (n) => `pako-barber-${n}-${from}_${to}.pdf`;
  switch (req.params.type) {
    case 'appointments': {
      const rows = await stats.appointmentsRange(from, to);
      const done = rows.filter((r) => r.status === 'completada');
      return pdf.send(res, file('citas'), { title: 'Reporte de citas', subtitle: sub, rows, columns: [
        { label: 'Código', key: 'code', width: 62 }, { label: 'Fecha', key: 'date', width: 62 }, { label: 'Hora', key: 'time', width: 40, fmt: (t) => t.slice(0, 5) },
        { label: 'Cliente', key: 'name', width: 125 }, { label: 'Servicio', key: 'service', width: 110 }, { label: 'Estado', key: 'status', width: 66 }, { label: 'Precio', key: 'price', width: 50, align: 'right', fmt: Q }],
        totals: [['Total de citas', rows.length], ['Completadas', done.length], ['Canceladas', rows.filter((r) => r.status === 'cancelada').length], ['Ingresos (completadas)', Q(done.reduce((s, r) => s + r.price, 0))]] });
    }
    case 'clients': {
      const rows = await stats.clientsList('');
      return pdf.send(res, 'pako-barber-clientes.pdf', { title: 'Reporte de clientes', subtitle: 'Historial acumulado (todas las fechas)', rows, columns: [
        { label: 'Cliente', key: 'name', width: 155 }, { label: 'Teléfono', key: 'phone', width: 90 }, { label: 'Citas', key: 'visits', width: 50, align: 'right' },
        { label: 'Última visita', key: 'last_visit', width: 100, fmt: (x) => (x ? d10(x) : '—') }, { label: 'Gastado', key: 'spent', width: 120, align: 'right', fmt: Q }],
        totals: [['Total de clientes', rows.length], ['Total gastado', Q(rows.reduce((s, r) => s + r.spent, 0))]] });
    }
    case 'income': {
      const f = await stats.finance(from, to);
      return pdf.send(res, file('ingresos'), { title: 'Reporte de ingresos', subtitle: `${sub} · Solo citas completadas`, rows: f.rows, columns: [
        { label: 'Fecha', key: 'date', width: 70 }, { label: 'Hora', key: 'time', width: 45, fmt: (t) => t.slice(0, 5) }, { label: 'Código', key: 'code', width: 70 },
        { label: 'Cliente', key: 'name', width: 150 }, { label: 'Servicio', key: 'service', width: 110 }, { label: 'Monto', key: 'price', width: 70, align: 'right', fmt: Q }],
        totals: [['Servicios completados', f.count], ['Ingreso total', Q(f.total)], ['Ticket promedio', Q(f.average)]] });
    }
    case 'services': {
      const rows = await stats.servicesStats(from, to);
      return pdf.send(res, file('servicios'), { title: 'Reporte de servicios', subtitle: sub, rows, columns: [
        { label: 'Servicio', key: 'name', width: 160 }, { label: 'Precio', key: 'price', width: 60, align: 'right', fmt: Q }, { label: 'Min', key: 'duration', width: 40, align: 'right' },
        { label: 'Reservadas', key: 'booked', width: 70, align: 'right' }, { label: 'Completadas', key: 'completed', width: 75, align: 'right', fmt: (x) => x ?? 0 }, { label: 'Ingresos', key: 'income', width: 110, align: 'right', fmt: Q }],
        totals: [['Ingreso total', Q(rows.reduce((s, r) => s + r.income, 0))]] });
    }
    default: throw new HttpError(404, 'Tipo de reporte desconocido');
  }
}));
module.exports = router;
