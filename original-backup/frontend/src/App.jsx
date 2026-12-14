import { useState, useEffect, useCallback } from 'react';

const API = import.meta.env.VITE_API || 'http://localhost:4000/api';
const today = () => new Date().toLocaleDateString('en-CA');
async function call(path, { method = 'GET', body } = {}, token) {
  const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body) });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || 'Error');
  return d;
}
const money = n => 'Q' + Number(n).toFixed(2);

function Booking() {
  const [services, setServices] = useState([]);
  const [f, setF] = useState({ serviceId: '', date: today(), time: '', name: '', phone: '' });
  const [slots, setSlots] = useState([]);
  const [msg, setMsg] = useState(null);
  const set = (k, v) => setF(p => ({ ...p, [k]: v, ...(k !== 'name' && k !== 'phone' && k !== 'time' ? { time: '' } : {}) }));
  useEffect(() => { call('/services').then(setServices).catch(e => setMsg({ err: e.message })); }, []);
  useEffect(() => { if (f.serviceId && f.date) call(`/slots?date=${f.date}&serviceId=${f.serviceId}`).then(setSlots).catch(() => setSlots([])); }, [f.serviceId, f.date, msg?.ok]);
  const submit = async () => {
    try { await call('/appointments', { method: 'POST', body: f }); setMsg({ ok: 'Cita reservada. Te esperamos en Pako Barber.' }); setF(p => ({ ...p, time: '', name: '', phone: '' })); }
    catch (e) { setMsg({ err: e.message }); }
  };
  return (
    <section className="card">
      <h2>Reserva tu cita</h2>
      <p className="hint">Elige el servicio y verás solo las horas libres.</p>
      <div className="services">
        {services.map(s => (
          <button key={s.id} className={'svc' + (f.serviceId == s.id ? ' on' : '')} onClick={() => set('serviceId', s.id)}>
            <b>{s.name}</b><span>{money(s.price)} · {s.duration} min</span>
          </button>
        ))}
      </div>
      <label>Fecha<input type="date" min={today()} value={f.date} onChange={e => set('date', e.target.value)} /></label>
      <div className="slots">
        {f.serviceId && !slots.length && <p className="hint">No hay horas libres este día.</p>}
        {slots.map(t => <button key={t} className={'slot' + (f.time === t ? ' on' : '')} onClick={() => set('time', t)}>{t}</button>)}
      </div>
      <label>Nombre<input value={f.name} onChange={e => set('name', e.target.value)} /></label>
      <label>Teléfono<input inputMode="tel" value={f.phone} onChange={e => set('phone', e.target.value)} /></label>
      <button className="primary" disabled={!f.serviceId || !f.time || !f.name || !f.phone} onClick={submit}>Reservar cita</button>
      {msg?.ok && <p className="ok">{msg.ok}</p>}
      {msg?.err && <p className="err">{msg.err}</p>}
    </section>
  );
}

function Login({ onToken }) {
  const [u, setU] = useState(''), [p, setP] = useState(''), [err, setErr] = useState('');
  const go = async () => { try { const { token } = await call('/login', { method: 'POST', body: { username: u, password: p } }); sessionStorage.setItem('pako_token', token); onToken(token); } catch (e) { setErr(e.message); } };
  return (
    <section className="card narrow">
      <h2>Panel del barbero</h2>
      <label>Usuario<input value={u} onChange={e => setU(e.target.value)} /></label>
      <label>Contraseña<input type="password" value={p} onChange={e => setP(e.target.value)} onKeyDown={e => e.key === 'Enter' && go()} /></label>
      <button className="primary" onClick={go}>Entrar</button>
      {err && <p className="err">{err}</p>}
    </section>
  );
}

function Agenda({ token }) {
  const [date, setDate] = useState(today()), [rows, setRows] = useState([]);
  const load = useCallback(() => call('/admin/appointments?date=' + date, {}, token).then(setRows), [date, token]);
  useEffect(() => { load(); }, [load]);
  const mark = async (id, status) => { await call('/admin/appointments/' + id, { method: 'PATCH', body: { status } }, token); load(); };
  return (
    <>
      <label>Día<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      {!rows.length && <p className="hint">Sin citas este día.</p>}
      {rows.map(r => (
        <div key={r.id} className={'row ' + r.status}>
          <div><b>{r.time.slice(0, 5)}</b> {r.client_name}<br /><small>{r.service} · {r.duration} min · {r.phone}</small></div>
          <div className="acts">
            <span className="tag">{r.status}</span>
            {r.status === 'pendiente' && <><button onClick={() => mark(r.id, 'completada')}>Completar</button><button onClick={() => mark(r.id, 'cancelada')}>Cancelar</button></>}
          </div>
        </div>
      ))}
    </>
  );
}

function Services({ token }) {
  const [list, setList] = useState([]), [n, setN] = useState({ name: '', price: '', duration: 30 });
  const load = useCallback(() => call('/admin/services', {}, token).then(setList), [token]);
  useEffect(() => { load(); }, [load]);
  const edit = (id, k, v) => setList(l => l.map(s => (s.id === id ? { ...s, [k]: v } : s)));
  const save = async s => { await call('/admin/services/' + s.id, { method: 'PUT', body: s }, token); load(); };
  const add = async () => { await call('/admin/services', { method: 'POST', body: n }, token); setN({ name: '', price: '', duration: 30 }); load(); };
  return (
    <>
      {list.map(s => (
        <div key={s.id} className="row">
          <input value={s.name} onChange={e => edit(s.id, 'name', e.target.value)} />
          <input className="sm" type="number" value={s.price} onChange={e => edit(s.id, 'price', e.target.value)} />
          <input className="sm" type="number" value={s.duration} onChange={e => edit(s.id, 'duration', e.target.value)} />
          <label className="chk"><input type="checkbox" checked={!!s.active} onChange={e => edit(s.id, 'active', e.target.checked)} />Activo</label>
          <button onClick={() => save(s)}>Guardar cambios</button>
        </div>
      ))}
      <h3>Nuevo servicio</h3>
      <div className="row">
        <input placeholder="Nombre" value={n.name} onChange={e => setN({ ...n, name: e.target.value })} />
        <input className="sm" type="number" placeholder="Precio" value={n.price} onChange={e => setN({ ...n, price: e.target.value })} />
        <input className="sm" type="number" placeholder="Min" value={n.duration} onChange={e => setN({ ...n, duration: e.target.value })} />
        <button onClick={add} disabled={!n.name || !n.price}>Agregar servicio</button>
      </div>
    </>
  );
}

function Blocks({ token }) {
  const [list, setList] = useState([]), [b, setB] = useState({ date: today(), start_time: '09:00', end_time: '12:00', reason: '' }), [err, setErr] = useState('');
  const load = useCallback(() => call('/admin/blocks?from=' + today(), {}, token).then(setList), [token]);
  useEffect(() => { load(); }, [load]);
  const add = async () => { try { await call('/admin/blocks', { method: 'POST', body: b }, token); setErr(''); load(); } catch (e) { setErr(e.message); } };
  const del = async id => { await call('/admin/blocks/' + id, { method: 'DELETE' }, token); load(); };
  return (
    <>
      <div className="row wrap">
        <input type="date" value={b.date} onChange={e => setB({ ...b, date: e.target.value })} />
        <input type="time" value={b.start_time} onChange={e => setB({ ...b, start_time: e.target.value })} />
        <input type="time" value={b.end_time} onChange={e => setB({ ...b, end_time: e.target.value })} />
        <input placeholder="Motivo (opcional)" value={b.reason} onChange={e => setB({ ...b, reason: e.target.value })} />
        <button onClick={add}>Bloquear horario</button>
      </div>
      {err && <p className="err">{err}</p>}
      {!list.length && <p className="hint">No hay horarios bloqueados.</p>}
      {list.map(x => (
        <div key={x.id} className="row"><div><b>{x.date}</b> {x.start_time.slice(0, 5)} a {x.end_time.slice(0, 5)}<br /><small>{x.reason}</small></div><button onClick={() => del(x.id)}>Quitar bloqueo</button></div>
      ))}
    </>
  );
}

function Panel({ token, onExit }) {
  const [tab, setTab] = useState('agenda');
  return (
    <section className="card">
      <div className="tabs">
        {[['agenda', 'Agenda'], ['servicios', 'Servicios'], ['bloqueos', 'Bloqueos']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
        <button className="out" onClick={onExit}>Cerrar sesión</button>
      </div>
      {tab === 'agenda' && <Agenda token={token} />}
      {tab === 'servicios' && <Services token={token} />}
      {tab === 'bloqueos' && <Blocks token={token} />}
    </section>
  );
}

export default function App() {
  const [admin, setAdmin] = useState(location.hash === '#panel');
  const [token, setToken] = useState(sessionStorage.getItem('pako_token'));
  useEffect(() => { const h = () => setAdmin(location.hash === '#panel'); addEventListener('hashchange', h); return () => removeEventListener('hashchange', h); }, []);
  const exit = () => { sessionStorage.removeItem('pako_token'); setToken(null); };
  return (
    <>
      <header><div className="pole" /><h1>Pako Barber</h1><a href={admin ? '#' : '#panel'}>{admin ? 'Reservar cita' : 'Soy el barbero'}</a></header>
      <main>{admin ? (token ? <Panel token={token} onExit={exit} /> : <Login onToken={setToken} />) : <Booking />}</main>
    </>
  );
}
