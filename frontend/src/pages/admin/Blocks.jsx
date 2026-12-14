import { useState } from 'react';
import { api } from '../../services/api.js';
import { useLoad } from '../../hooks/useLoad.js';
import { today, shortDate, hhmm } from '../../utils/format.js';
import { Err, Loading } from './ui.jsx';

export default function Blocks() {
  const { data, loading, error, reload } = useLoad(() => api('/admin/blocks?from=' + today()), []);
  const [f, setF] = useState({ date: today(), start_time: '12:00', end_time: '13:00', reason: '' });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const add = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    try { await api('/admin/blocks', { method: 'POST', body: f }); setMsg('Horario bloqueado'); setF({ ...f, reason: '' }); reload(); } catch (e2) { setErr(e2.message); }
  };
  const del = async (id) => { setErr(''); try { await api('/admin/blocks/' + id, { method: 'DELETE' }); reload(); } catch (e) { setErr(e.message); } };
  return (
    <section>
      <h1>Bloqueos de horario</h1>
      <form className="card inline" onSubmit={add} data-testid="block-form">
        <div className="grid4">
          <label>Fecha<input type="date" min={today()} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} data-testid="blk-date" /></label>
          <label>Desde<input type="time" value={f.start_time} onChange={(e) => setF({ ...f, start_time: e.target.value })} data-testid="blk-start" /></label>
          <label>Hasta<input type="time" value={f.end_time} onChange={(e) => setF({ ...f, end_time: e.target.value })} data-testid="blk-end" /></label>
          <label>Motivo<input value={f.reason} maxLength={120} onChange={(e) => setF({ ...f, reason: e.target.value })} data-testid="blk-reason" /></label>
        </div>
        <button className="btn gold" data-testid="blk-save">Bloquear</button>
        <Err>{err}</Err>{msg && <p className="okmsg" data-testid="blk-msg">{msg}</p>}
      </form>
      <Loading l={loading && !data} e={error} />
      {data && <div className="tablewrap"><table data-testid="blocks-table"><thead><tr><th>Fecha</th><th>Horario</th><th>Motivo</th><th></th></tr></thead><tbody>
        {!data.length && <tr><td colSpan="4" className="hint">No hay bloqueos próximos.</td></tr>}
        {data.map((b) => <tr key={b.id} data-testid="block-row"><td>{shortDate(b.date)}</td><td>{hhmm(b.start_time)} – {hhmm(b.end_time)}</td><td>{b.reason || '—'}</td><td className="acts"><button className="btn danger sm" onClick={() => del(b.id)} data-testid="blk-del">Quitar</button></td></tr>)}
      </tbody></table></div>}
    </section>
  );
}
