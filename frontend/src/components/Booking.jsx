import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { useLoad } from '../hooks/useLoad.js';
import { money, today, addDays, longDate, hhmm, waLink } from '../utils/format.js';

export function Booking({ services, config, preset }) {
  const [f, setF] = useState({ serviceId: '', date: today(), time: '', name: '', phone: '', personalCode: '' });
  const [usingCode, setUsingCode] = useState(false);
  const [slots, setSlots] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(null);
  const [tick, setTick] = useState(0); // fuerza recargar horarios tras un conflicto
  useEffect(() => { if (preset) setF((p) => ({ ...p, serviceId: String(preset), time: '' })); }, [preset]);
  const service = services.find((s) => String(s.id) === String(f.serviceId));

  useEffect(() => {
    setSlots(null);
    if (!f.serviceId || !f.date) return;
    let alive = true;
    api(`/slots?date=${f.date}&serviceId=${f.serviceId}`).then((s) => alive && setSlots(s)).catch(() => alive && setSlots([]));
    return () => { alive = false; };
  }, [f.serviceId, f.date, done, tick]);

  const set = (k, v) => { setErr(''); setF((p) => ({ ...p, [k]: v, ...(k === 'serviceId' || k === 'date' ? { time: '' } : {}) })); };
  const submit = async (e) => {
    e.preventDefault();
    if (!f.serviceId) return setErr('Elige un servicio');
    if (!f.time) return setErr('Elige un horario');
    if (usingCode && !f.personalCode.trim()) return setErr('Escribe tu código personal');
    if (!usingCode && f.name.trim().length < 2) return setErr('Escribe tu nombre');
    if (!usingCode && f.phone.replace(/\D/g, '').length < 8) return setErr('Escribe un teléfono válido (mínimo 8 dígitos)');
    setBusy(true); setErr('');
    try {
      const customer = usingCode ? { personalCode: f.personalCode.trim() } : { name: f.name, phone: f.phone };
      setDone(await api('/appointments', { method: 'POST', body: { ...customer, serviceId: Number(f.serviceId), date: f.date, time: f.time } }));
    }
    catch (e2) { setErr(e2.message); setF((p) => ({ ...p, time: '' })); setTick((t) => t + 1); }
    finally { setBusy(false); }
  };

  if (done) {
    const msg = `Hola, reservé en ${config.name}. Código: ${done.code}. Servicio: ${done.service}. Fecha: ${longDate(done.date)}. Hora: ${done.time}.`;
    return (
      <div className="card ok-card" data-testid="booking-success">
        <h3>¡Reservación confirmada!</h3>
        <p>Código de esta cita:</p><p className="code" data-testid="booking-code">{done.code}</p>
        <p>Guarda el código de la cita para consultarla o cancelarla.</p>
        <p>Código personal para futuras reservas:</p>
        <p className="code" data-testid="personal-booking-code">{done.personalCode || 'Usa el código personal que guardaste anteriormente.'}</p>
        <ul className="plain">
          <li><b>Servicio:</b> {done.service} ({money(done.price)} · {done.duration} min)</li>
          <li><b>Fecha:</b> {longDate(done.date)}</li><li><b>Hora:</b> {done.time}</li>
        </ul>
        <div className="row">
          {config.whatsapp && <a className="btn gold" target="_blank" rel="noreferrer" href={waLink(config.whatsapp, msg)}>Enviar por WhatsApp</a>}
          <button className="btn ghost" onClick={() => { setDone(null); setUsingCode(false); setF({ serviceId: '', date: today(), time: '', name: '', phone: '', personalCode: '' }); }}>Nueva reservación</button>
        </div>
      </div>
    );
  }
  return (
    <form className="card" onSubmit={submit} noValidate data-testid="booking-form">
      <h3>1. Elige tu servicio</h3>
      <div className="svc-pick">
        {services.map((s) => (
          <button type="button" key={s.id} data-testid={`pick-service-${s.id}`} className={'pick' + (String(s.id) === String(f.serviceId) ? ' on' : '')} onClick={() => set('serviceId', String(s.id))} aria-pressed={String(s.id) === String(f.serviceId)}>
            <b>{s.name}</b><span>{money(s.price)} · {s.duration} min</span>
          </button>
        ))}
      </div>
      <h3>2. Fecha y hora</h3>
      <label>Fecha<input type="date" value={f.date} min={today()} max={addDays(today(), 60)} onChange={(e) => set('date', e.target.value)} data-testid="booking-date" /></label>
      {!service ? <p className="hint">Elige un servicio para ver los horarios.</p>
        : slots === null ? <p className="hint">Buscando horarios…</p>
        : !slots.length ? <p className="hint" data-testid="no-slots">No hay horarios disponibles ese día. Prueba con otra fecha.</p>
        : <div className="slots" data-testid="slots">{slots.map((t) => <button type="button" key={t} className={'slot' + (f.time === t ? ' on' : '')} onClick={() => set('time', t)} aria-pressed={f.time === t}>{t}</button>)}</div>}
      <h3>3. Tus datos</h3>
      <button type="button" className="btn ghost sm" onClick={() => { setUsingCode(!usingCode); setErr(''); }} data-testid="booking-code-toggle">
        {usingCode ? 'Reservar con nombre y teléfono' : 'Ya tengo un código personal'}
      </button>
      {usingCode
        ? <label>Código personal<input value={f.personalCode} maxLength={23} autoCapitalize="characters" onChange={(e) => set('personalCode', e.target.value.toUpperCase())} placeholder="PC-XXXXXXXXXXXXXXXXXXXX" data-testid="booking-personal-code" /></label>
        : <div className="grid2">
          <label>Nombre<input value={f.name} maxLength={100} autoComplete="name" onChange={(e) => set('name', e.target.value)} data-testid="booking-name" /></label>
          <label>Teléfono<input value={f.phone} maxLength={20} inputMode="tel" autoComplete="tel" onChange={(e) => set('phone', e.target.value)} data-testid="booking-phone" /></label>
        </div>}
      {err && <p className="err" role="alert" data-testid="booking-error">{err}</p>}
      <button className="btn gold wide" disabled={busy} data-testid="booking-submit">{busy ? 'Reservando…' : 'Confirmar reservación'}</button>
    </form>
  );
}

export function Lookup({ config }) {
  const [f, setF] = useState({ code: '', phone: '' });
  const [a, setA] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const send = async (path, e) => {
    e?.preventDefault(); setErr(''); setMsg('');
    try { const r = await api(path, { method: 'POST', body: f }); setA(r); if (path.endsWith('cancel')) setMsg('Tu cita fue cancelada.'); }
    catch (e2) { setA(null); setErr(e2.message); }
  };
  return (
    <form className="card" onSubmit={(e) => send('/appointments/lookup', e)} data-testid="lookup-form">
      <div className="grid2">
        <label>Código de reservación<input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} placeholder="PB-XXXXXX" data-testid="lookup-code" /></label>
        <label>Teléfono con el que reservaste<input value={f.phone} inputMode="tel" onChange={(e) => setF({ ...f, phone: e.target.value })} data-testid="lookup-phone" /></label>
      </div>
      <button className="btn gold">Consultar</button>
      {err && <p className="err" role="alert">{err}</p>}
      {msg && <p className="okmsg" data-testid="cancel-ok">{msg}</p>}
      {a && (
        <div className="found" data-testid="lookup-result">
          <p><b>{a.service}</b> · {longDate(a.date)} · {hhmm(a.time)}</p>
          <p>Estado: <span className={'badge ' + a.status} data-testid="lookup-status">{a.status}</span></p>
          {['pendiente', 'confirmada'].includes(a.status) && (
            <button type="button" className="btn danger" data-testid="cancel-btn" onClick={() => confirm('¿Seguro que deseas cancelar tu cita?') && send('/appointments/cancel')}>Cancelar mi cita</button>
          )}
          {config.whatsapp && <a className="btn ghost" target="_blank" rel="noreferrer" href={waLink(config.whatsapp, `Hola, consulto mi reservación ${a.code}: ${a.service}, ${longDate(a.date)} a las ${hhmm(a.time)}.`)}>Escribir por WhatsApp</a>}
        </div>
      )}
    </form>
  );
}
