import { useState } from 'react';
import { download } from '../../services/api.js';
import { today } from '../../utils/format.js';
import { Err } from './ui.jsx';

const TYPES = [['appointments', 'Reporte de citas', 'Todas las citas del período con su estado y totales.'], ['clients', 'Reporte de clientes', 'Clientes con número de citas, última visita y gasto total.'],
  ['income', 'Reporte de ingresos', 'Servicios completados y total de ingresos del período.'], ['services', 'Reporte de servicios', 'Rendimiento de cada servicio en el período.']];
export default function Reports() {
  const [r, setR] = useState({ from: today().slice(0, 8) + '01', to: today() });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const get = async (t) => { setErr(''); setBusy(t); try { await download(`/admin/reports/${t}?from=${r.from}&to=${r.to}`, `pako-barber-${t}.pdf`); } catch (e) { setErr(e.message); } finally { setBusy(''); } };
  return (
    <section>
      <h1>Reportes PDF</h1>
      <div className="filters"><label>Desde<input type="date" value={r.from} onChange={(e) => setR({ ...r, from: e.target.value })} data-testid="rep-from" /></label><label>Hasta<input type="date" value={r.to} onChange={(e) => setR({ ...r, to: e.target.value })} data-testid="rep-to" /></label></div>
      <Err>{err}</Err>
      <div className="stats">{TYPES.map(([t, title, d]) => <div className="stat" key={t}><b>{title}</b><small>{d}</small><button className="btn gold sm" disabled={!!busy} onClick={() => get(t)} data-testid={`rep-${t}`}>{busy === t ? 'Generando…' : 'Descargar PDF'}</button></div>)}</div>
    </section>
  );
}
