import { useState } from 'react';
import { api } from '../../services/api.js';
import { useLoad } from '../../hooks/useLoad.js';
import { money, shortDate, hhmm } from '../../utils/format.js';
import { Status, Loading, Err } from './ui.jsx';

export default function Clients() {
  const [q, setQ] = useState('');
  const [detail, setDetail] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const { data, loading, error, reload } = useLoad(() => api('/admin/clients?q=' + encodeURIComponent(q)), [q]);
  const open = async (id) => { try { setDetail(await api('/admin/clients/' + id)); } catch (e) { setErr(e.message); } };
  const remove = async (c) => {
    if (!confirm(`¿Eliminar a "${c.name}"? Se conservarán sus citas anteriores.`)) return;
    setErr(''); setMsg('');
    try {
      await api('/admin/clients/' + c.id, { method: 'DELETE' });
      setMsg('Cliente eliminado; sus citas anteriores se conservaron.');
      await reload();
    } catch (e) { setErr(e.message); }
  };
  return (
    <section>
      <h1>Clientes</h1>
      <div className="filters"><label>Buscar por nombre o teléfono<input value={q} onChange={(e) => setQ(e.target.value)} data-testid="client-q" /></label></div>
      <Err>{err}</Err>{msg && <p className="okmsg" role="status">{msg}</p>}<Loading l={loading && !data} e={error} />
      {data && <div className="tablewrap"><table data-testid="clients-table"><thead><tr><th>Cliente</th><th>Teléfono</th><th>Citas</th><th>Última visita</th><th>Gastado</th><th></th></tr></thead><tbody>
        {!data.length && <tr><td colSpan="6" className="hint">Sin clientes.</td></tr>}
        {data.map((c) => <tr key={c.id} data-testid="client-row"><td><button className="link" onClick={() => open(c.id)}>{c.name}</button></td><td>{c.phone}</td><td>{c.visits}</td><td>{c.last_visit ? shortDate(c.last_visit) : '—'}</td><td>{money(c.spent)}</td><td className="acts"><button className="btn danger sm" onClick={() => remove(c)} data-testid="client-delete">Eliminar</button></td></tr>)}
      </tbody></table></div>}
      {detail && <div className="modal" onClick={() => setDetail(null)}><div className="card" onClick={(e) => e.stopPropagation()}>
        <h2>{detail.name}</h2><p className="muted">{detail.phone}</p><h3>Historial de reservaciones</h3>
        <ul className="plain">{detail.history.map((h) => <li key={h.code}>{shortDate(h.date)} {hhmm(h.time)} · {h.service} · {money(h.price)} <Status s={h.status} /></li>)}</ul>
        <button className="btn ghost" onClick={() => setDetail(null)}>Cerrar</button></div></div>}
    </section>
  );
}
