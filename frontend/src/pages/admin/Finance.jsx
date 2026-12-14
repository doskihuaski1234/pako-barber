import { useState } from 'react';
import { api } from '../../services/api.js';
import { useLoad } from '../../hooks/useLoad.js';
import { today, money, shortDate, hhmm } from '../../utils/format.js';
import { Card, Loading } from './ui.jsx';

export default function Finance() {
  const [r, setR] = useState({ from: today().slice(0, 8) + '01', to: today() });
  const { data, loading, error } = useLoad(() => api(`/admin/finance?from=${r.from}&to=${r.to}`), [r.from, r.to]);
  const max = Math.max(1, ...(data?.byDay || []).map((d) => d.total));
  return (
    <section>
      <h1>Finanzas</h1>
      <p className="muted">Los ingresos cuentan únicamente las citas <b>completadas</b>, con el precio vigente cuando se reservó.</p>
      <div className="filters"><label>Desde<input type="date" value={r.from} onChange={(e) => setR({ ...r, from: e.target.value })} data-testid="fin-from" /></label><label>Hasta<input type="date" value={r.to} onChange={(e) => setR({ ...r, to: e.target.value })} data-testid="fin-to" /></label></div>
      <Loading l={loading && !data} e={error} />
      {data && <>
        <div className="stats"><Card label="Ingreso del período" value={money(data.total)} testid="fin-total" /><Card label="Servicios completados" value={data.count} testid="fin-count" /><Card label="Ticket promedio" value={money(data.average)} /></div>
        <div className="panel"><h2>Ingresos por día</h2>{!data.byDay.length && <p className="hint">Sin ingresos en este período.</p>}
          {data.byDay.map((d) => <div className="bar" key={d.date}><span>{shortDate(d.date)}</span><i style={{ width: `${(d.total / max) * 100}%` }} /><b>{money(d.total)}</b></div>)}</div>
        <div className="tablewrap"><table><thead><tr><th>Fecha</th><th>Cliente</th><th>Servicio</th><th>Monto</th></tr></thead><tbody>
          {data.rows.map((x) => <tr key={x.code}><td>{shortDate(x.date)} {hhmm(x.time)}</td><td>{x.name}</td><td>{x.service}</td><td>{money(x.price)}</td></tr>)}</tbody></table></div>
      </>}
    </section>
  );
}
