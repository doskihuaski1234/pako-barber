import { useState } from 'react';
import { api } from '../../services/api.js';
import { useLoad } from '../../hooks/useLoad.js';
import { money } from '../../utils/format.js';
import { Err, Loading } from './ui.jsx';

const EMPTY = { name: '', description: '', price: '', duration: 30, active: 1 };
export default function Services() {
  const { data, loading, error, reload } = useLoad(() => api('/admin/services'), []);
  const [f, setF] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const act = async (fn) => { setErr(''); setMsg(''); try { await fn(); reload(); } catch (e) { setErr(e.message); } };
  const save = (e) => {
    e.preventDefault();
    act(async () => {
      const body = { ...f, price: Number(f.price), duration: Number(f.duration) };
      editing ? await api('/admin/services/' + editing, { method: 'PUT', body }) : await api('/admin/services', { method: 'POST', body });
      setMsg(editing ? 'Servicio actualizado' : 'Servicio creado'); setF(EMPTY); setEditing(null);
    });
  };
  const edit = (s) => { setEditing(s.id); setF({ name: s.name, description: s.description || '', price: s.price, duration: s.duration, active: s.active }); scrollTo({ top: 0, behavior: 'smooth' }); };
  const toggle = (s) => act(() => api('/admin/services/' + s.id, { method: 'PUT', body: { ...s, active: s.active ? 0 : 1 } }));
  const remove = (s) => confirm(`¿Eliminar "${s.name}"? Si tiene citas históricas solo se desactivará.`) && act(async () => { const r = await api('/admin/services/' + s.id, { method: 'DELETE' }); setMsg(r.deactivated ? 'Tenía citas: se desactivó en lugar de borrarse' : 'Servicio eliminado'); });
  return (
    <section>
      <h1>Servicios</h1>
      <form className="card inline" onSubmit={save} noValidate data-testid="service-form">
        <h2>{editing ? 'Editar servicio' : 'Nuevo servicio'}</h2>
        <div className="grid4">
          <label>Nombre<input value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} data-testid="svc-name" /></label>
          <label>Precio (Q)<input type="number" min="0" step="0.01" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} data-testid="svc-price" /></label>
          <label>Duración (min)<input type="number" min="5" max="480" step="5" value={f.duration} onChange={(e) => setF({ ...f, duration: e.target.value })} data-testid="svc-duration" /></label>
          <label>Descripción<input value={f.description} maxLength={255} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
        </div>
        <div className="row"><button className="btn gold" data-testid="svc-save">{editing ? 'Guardar cambios' : 'Crear servicio'}</button>{editing && <button type="button" className="btn ghost" onClick={() => { setEditing(null); setF(EMPTY); }}>Cancelar</button>}</div>
        <Err>{err}</Err>{msg && <p className="okmsg" data-testid="svc-msg">{msg}</p>}
      </form>
      <Loading l={loading && !data} e={error} />
      {data && <div className="tablewrap"><table data-testid="services-table"><thead><tr><th>Servicio</th><th>Precio</th><th>Duración</th><th>Estado</th><th></th></tr></thead><tbody>
        {data.map((s) => <tr key={s.id} data-testid="service-row"><td>{s.name}<small>{s.description}</small></td><td>{money(s.price)}</td><td>{s.duration} min</td><td><span className={'badge ' + (s.active ? 'confirmada' : 'cancelada')}>{s.active ? 'activo' : 'inactivo'}</span></td>
          <td className="acts"><button className="btn ghost sm" onClick={() => edit(s)}>Editar</button><button className="btn ghost sm" onClick={() => toggle(s)}>{s.active ? 'Desactivar' : 'Activar'}</button><button className="btn danger sm" onClick={() => remove(s)}>Eliminar</button></td></tr>)}
      </tbody></table></div>}
    </section>
  );
}
