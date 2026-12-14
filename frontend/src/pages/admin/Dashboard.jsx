import { api } from '../../services/api.js';
import { useLoad } from '../../hooks/useLoad.js';
import { money, longDate } from '../../utils/format.js';
import { Card, Loading } from './ui.jsx';

export default function Dashboard({ goto }) {
  const { data: d, loading, error } = useLoad(() => api('/admin/dashboard'), []);
  if (!d) return <Loading l={loading} e={error} />;
  const max = Math.max(1, ...d.topServices.map((s) => s.total));
  return (
    <section>
      <h1>Resumen</h1><p className="muted">{longDate(d.today)}</p>
      <div className="stats">
        <Card label="Citas de hoy" value={d.appointmentsToday} testid="stat-today" />
        <Card label="Pendientes (hoy en adelante)" value={d.pending} testid="stat-pending" />
        <Card label="Completadas hoy" value={d.completedToday} />
        <Card label="Canceladas hoy" value={d.cancelledToday} />
        <Card label="Ingresos hoy" value={money(d.incomeToday)} sub="solo citas completadas" />
        <Card label="Ingresos de la semana" value={money(d.incomeWeek)} />
        <Card label="Ingresos del mes" value={money(d.incomeMonth)} />
        <Card label="Clientes" value={d.clients} />
      </div>
      <div className="panel"><h2>Servicios más solicitados (30 días)</h2>
        {!d.topServices.length && <p className="hint">Aún no hay datos.</p>}
        {d.topServices.map((s) => <div className="bar" key={s.name}><span>{s.name}</span><i style={{ width: `${(s.total / max) * 100}%` }} /><b>{s.total}</b></div>)}
      </div>
      <button className="btn ghost" onClick={() => goto('citas')}>Ver citas</button>
    </section>
  );
}
