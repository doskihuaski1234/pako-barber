import { useState } from 'react';
import { api } from '../../services/api.js';
import { useLoad } from '../../hooks/useLoad.js';
import { today, shortDate, hhmm, money, longDate } from '../../utils/format.js';
import { Err, Status, Loading } from './ui.jsx';

const ACTIONS = { pendiente: [['confirmada', 'Confirmar'], ['completada', 'Completar'], ['cancelada', 'Cancelar']], confirmada: [['completada', 'Completar'], ['cancelada', 'Cancelar']] };

export default function Appointments() {
  const [f, setF] = useState({ date: today(), status: '', q: '' });
  const [err, setErr] = useState('');
  const [detail, setDetail] = useState(null);
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  const { data, loading, error, reload } = useLoad(() => api('/admin/appointments?' + qs), [qs]);
  const change = async (id, status) => {
    setErr('');
    if (status === 'cancelada' && !confirm('¿Cancelar esta cita?')) return;
    try { await api(`/admin/appointments/${id}`, { method: 'PATCH', body: { status } }); reload(); if (detail) open(id); } catch (e) { setErr(e.message); }
  };
  const open = async (id) => { try { setDetail(await api('/admin/appointments/' + id)); } catch (e) { setErr(e.message); } };
  return (
    <section>
      <h1>Citas</h1>
      <div className="filters">
        <label>Fecha<input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} data-testid="filter-date" /></label>
        <label>Estado<select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} data-testid="filter-status"><option value="">Todos</option>{['pendiente', 'confirmada', 'completada', 'cancelada'].map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Buscar cliente / teléfono / código<input value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} data-testid="filter-q" /></label>
        <button className="btn ghost sm" onClick={() => setF({ date: '', status: '', q: '' })}>Ver todas</button>
      </div>
      <Err>{err}</Err><Loading l={loading && !data} e={error} />
      {data && (
        <div className="tablewrap"><table data-testid="appointments-table">
          <thead><tr><th>Fecha</th><th>Hora</th><th>Cliente</th><th>Servicio</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            {!data.length && <tr><td colSpan="6" className="hint">No hay citas con esos filtros.</td></tr>}
            {data.map((a) => (
              <tr key={a.id} data-testid="appointment-row">
                <td>{shortDate(a.date)}</td><td>{hhmm(a.time)}</td>
                <td><button className="link" onClick={() => open(a.id)}>{a.name}</button><small>{a.phone}</small></td>
                <td>{a.service}</td><td><Status s={a.status} /></td>
                <td className="acts">{(ACTIONS[a.status] || []).map(([s, l]) => <button key={s} className={'btn sm ' + (s === 'cancelada' ? 'danger' : 'ghost')} onClick={() => change(a.id, s)} data-testid={`act-${s}`}>{l}</button>)}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      {detail && (
        <div className="modal" onClick={() => setDetail(null)}><div className="card" onClick={(e) => e.stopPropagation()} data-testid="detail">
          <h2>Cita {detail.code}</h2>
          <ul className="plain"><li><b>Cliente:</b> {detail.name} · {detail.phone}</li><li><b>Servicio:</b> {detail.service} ({money(detail.price)}, {detail.duration} min)</li>
            <li><b>Fecha:</b> {longDate(detail.date)} · {hhmm(detail.time)}–{hhmm(detail.end_time)}</li><li><b>Estado:</b> <Status s={detail.status} /></li></ul>
          <h3>Historial</h3>{!detail.history.length && <p className="hint">Sin cambios de estado.</p>}
          <ul className="plain">{detail.history.map((h, i) => <li key={i}>{String(h.created_at).slice(0, 16)} · {h.from_status} → {h.to_status} {h.admin ? `(${h.admin})` : h.note ? `(${h.note})` : ''}</li>)}</ul>
          <button className="btn ghost" onClick={() => setDetail(null)}>Cerrar</button>
        </div></div>
      )}
    </section>
  );
}
