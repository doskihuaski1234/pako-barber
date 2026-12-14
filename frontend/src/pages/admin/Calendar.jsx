import { useState } from 'react';
import { api } from '../../services/api.js';
import { useLoad } from '../../hooks/useLoad.js';
import { today, addDays, hhmm, shortDate, monthName } from '../../utils/format.js';
import { Status, Loading } from './ui.jsx';

const toMin = (t) => { const [h, m] = String(t).split(':'); return +h * 60 + +m; };
const label = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const monday = (d) => addDays(d, -((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7));

export default function Calendar() {
  const [view, setView] = useState('day');
  const [date, setDate] = useState(today());
  const first = date.slice(0, 8) + '01';
  const [from, to] = view === 'day' ? [date, date] : view === 'week' ? [monday(date), addDays(monday(date), 6)] : [monday(first), addDays(monday(first), 41)];
  const { data, loading, error } = useLoad(() => api(`/admin/calendar?from=${from}&to=${to}`), [from, to]);
  const step = view === 'day' ? 1 : view === 'week' ? 7 : 30;
  const move = (n) => setDate(view === 'month' ? addDays(first, n > 0 ? 32 : -1).slice(0, 8) + '01' : addDays(date, n * step));

  const onDay = (d) => data ? { a: data.appointments.filter((x) => x.date === d), b: data.blocks.filter((x) => x.date === d) } : { a: [], b: [] };
  const daySlots = () => {
    const { a, b } = onDay(date), out = [];
    for (let t = toMin(data.open); t < toMin(data.close); t += data.step) {
      const ap = a.find((x) => t >= toMin(x.time) && t < toMin(x.end_time)), bl = b.find((x) => t >= toMin(x.start_time) && t < toMin(x.end_time));
      out.push({ t, ap, bl });
    }
    return out;
  };
  return (
    <section>
      <h1>Calendario</h1>
      <div className="filters">
        {['day', 'week', 'month'].map((v) => <button key={v} className={'btn sm ' + (view === v ? 'gold' : 'ghost')} onClick={() => setView(v)} data-testid={`view-${v}`}>{{ day: 'Día', week: 'Semana', month: 'Mes' }[v]}</button>)}
        <button className="btn ghost sm" onClick={() => move(-1)}>‹</button><input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /><button className="btn ghost sm" onClick={() => move(1)}>›</button>
        <button className="btn ghost sm" onClick={() => setDate(today())}>Hoy</button>
      </div>
      <p className="legend"><i className="free" /> Libre <i className="busy" /> Ocupado <i className="blk" /> Bloqueado</p>
      <Loading l={loading && !data} e={error} />
      {data && view === 'day' && (
        <div className="daygrid" data-testid="day-grid">{daySlots().map(({ t, ap, bl }) => (
          <div key={t} className={'slotrow ' + (ap ? 'busy' : bl ? 'blk' : 'free')}><b>{label(t)}</b>
            <span>{ap ? <>{ap.name} · {ap.service} <Status s={ap.status} /></> : bl ? `Bloqueado${bl.reason ? ': ' + bl.reason : ''}` : 'Disponible'}</span></div>
        ))}</div>
      )}
      {data && view !== 'day' && (
        <div className={'cal ' + view} data-testid="cal-grid">
          {Array.from({ length: view === 'week' ? 7 : 42 }, (_, i) => addDays(from, i)).map((d) => {
            const { a, b } = onDay(d);
            return (
              <button key={d} className={'cell' + (d === today() ? ' today' : '') + (view === 'month' && d.slice(0, 7) !== date.slice(0, 7) ? ' off' : '')} onClick={() => { setDate(d); setView('day'); }}>
                <b>{view === 'week' ? shortDate(d) : +d.slice(8)}</b>
                {view === 'week' ? <>{a.map((x) => <small key={x.id} className="chip">{hhmm(x.time)} {x.name}</small>)}{b.map((x) => <small key={x.id} className="chip blk">{hhmm(x.start_time)}–{hhmm(x.end_time)} bloq.</small>)}</>
                  : <>{a.length > 0 && <small className="chip">{a.length} cita{a.length > 1 ? 's' : ''}</small>}{b.length > 0 && <small className="chip blk">{b.length} bloq.</small>}</>}
              </button>
            );
          })}
        </div>
      )}
      {view === 'month' && <p className="muted">{monthName(first)}</p>}
    </section>
  );
}
