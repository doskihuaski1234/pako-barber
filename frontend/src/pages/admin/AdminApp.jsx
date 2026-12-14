import { useEffect, useState } from 'react';
import { api, setToken, hasToken } from '../../services/api.js';
import Dashboard from './Dashboard.jsx';
import Appointments from './Appointments.jsx';
import Calendar from './Calendar.jsx';
import Services from './Services.jsx';
import Clients from './Clients.jsx';
import Blocks from './Blocks.jsx';
import Finance from './Finance.jsx';
import Reports from './Reports.jsx';

const TABS = [['dashboard', 'Resumen', Dashboard], ['citas', 'Citas', Appointments], ['calendario', 'Calendario', Calendar], ['servicios', 'Servicios', Services],
  ['clientes', 'Clientes', Clients], ['bloqueos', 'Bloqueos', Blocks], ['finanzas', 'Finanzas', Finance], ['reportes', 'Reportes', Reports]];

function Login({ onDone }) {
  const [f, setF] = useState({ username: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { const r = await api('/auth/login', { method: 'POST', body: f }); setToken(r.token); onDone(r.username); }
    catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };
  return (
    <main className="login">
      <form className="card" onSubmit={submit} data-testid="login-form">
        <p className="brand"><span>PAKO</span> BARBER</p><h2>Panel del barbero</h2>
        <label>Usuario<input value={f.username} autoComplete="username" onChange={(e) => setF({ ...f, username: e.target.value })} data-testid="login-user" /></label>
        <label>Contraseña<input type="password" value={f.password} autoComplete="current-password" onChange={(e) => setF({ ...f, password: e.target.value })} data-testid="login-pass" /></label>
        {err && <p className="err" role="alert" data-testid="login-error">{err}</p>}
        <button className="btn gold wide" disabled={busy} data-testid="login-submit">{busy ? 'Entrando…' : 'Entrar'}</button>
        <a className="muted" href="#top" onClick={() => (location.hash = '')}>← Volver al sitio</a>
      </form>
    </main>
  );
}

export default function AdminApp() {
  const [user, setUser] = useState(hasToken() ? 'admin' : null);
  const [tab, setTab] = useState('dashboard');
  useEffect(() => { const f = () => setUser(null); addEventListener('pb-logout', f); return () => removeEventListener('pb-logout', f); }, []);
  if (!user) return <Login onDone={setUser} />;
  const Current = TABS.find((t) => t[0] === tab)[2];
  const logout = () => { setToken(null); setUser(null); };
  return (
    <div className="adm">
      <aside>
        <p className="brand"><span>PAKO</span> BARBER</p>
        <nav data-testid="admin-nav">{TABS.map(([id, label]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)} data-testid={`tab-${id}`}>{label}</button>)}</nav>
        <button className="logout" onClick={logout} data-testid="logout">Cerrar sesión</button>
        <a href="#top" onClick={() => (location.hash = '')}>Ver sitio</a>
      </aside>
      <main><Current goto={setTab} /></main>
    </div>
  );
}
