import { useState } from 'react';
import { api } from '../services/api.js';
import { useLoad } from '../hooks/useLoad.js';
import { money, waLink } from '../utils/format.js';
import { Booking, Lookup } from '../components/Booking.jsx';
import { Cut, CUTS, Scissors } from '../components/Cuts.jsx';

const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const PAGES = [
  ['inicio', 'Inicio'],
  ['nosotros', 'Nosotros'],
  ['servicios', 'Servicios'],
  ['galeria', 'Galería'],
  ['reservar', 'Reservar'],
  ['contacto', 'Contacto'],
];
const BENEFITS = [
  ['✂', 'Barberos expertos', 'Técnica clásica y tendencias actuales en cada corte.'],
  ['⏱', 'Cita puntual', 'Reservas en línea: sin filas ni esperas innecesarias.'],
  ['🧴', 'Higiene y calidad', 'Herramientas desinfectadas y productos profesionales.'],
  ['★', 'Atención personalizada', 'Escuchamos lo que quieres y te asesoramos.'],
];

export default function Public() {
  const cfg = useLoad(() => api('/config'), []);
  const svc = useLoad(() => api('/services'), []);
  const [preset, setPreset] = useState(null);
  const [page, setPage] = useState('inicio');
  const [menu, setMenu] = useState(false);
  const config = cfg.data || { name: 'Pako Barber', whatsapp: '', phone: '', address: '', mapsUrl: '', open: '09:00', close: '18:00', closedWeekdays: [] };
  const services = svc.data || [];
  const days = DAYS.filter((_, i) => !config.closedWeekdays.includes(i));
  const go = (id) => {
    setPage(id === 'top' ? 'inicio' : id);
    setMenu(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const openBarberLogin = () => {
    setMenu(false);
    window.location.hash = '#/admin';
  };
  const reserve = (id) => { setPreset(id); go('reservar'); };

  return (
    <div className="public-app">
      <header className="nav">
        <div className="brand">
          <button className="brand-mark" type="button" onClick={openBarberLogin} aria-label="Acceso privado del barbero">PB</button>
          <button className="brand-type" type="button" onClick={() => go('inicio')} aria-label="Pako Barber, inicio"><b>PAKO</b> BARBER</button>
        </div>
        <button className="burger" aria-label="Menú" aria-expanded={menu} onClick={() => setMenu(!menu)}>☰</button>
        <nav className={menu ? 'open' : ''} aria-label="Navegación principal">
          {PAGES.map(([id, label]) => (
            <button key={id} type="button" className={page === id ? 'nav-active' : ''} aria-current={page === id ? 'page' : undefined} onClick={() => go(id)}>{label}</button>
          ))}
          <button className="btn gold sm nav-book" type="button" onClick={() => go('reservar')}>Reservar cita</button>
        </nav>
      </header>

      <main className="view-enter" key={page}>
        {page === 'inicio' && (
          <>
            <section className="hero">
              <div className="hero-in">
                <div className="hero-copy">
                  <p className="eyebrow"><span /> Barbería profesional</p>
                  <h1>Tu estilo,<br /><em>bien hecho.</em></h1>
                  <p className="lead">Corte preciso, barba definida y una atención que se siente distinta. Reserva tu cita y deja el resto en nuestras manos.</p>
                  <div className="row"><button className="btn gold" onClick={() => go('reservar')}>Reservar mi cita <span>↗</span></button><button className="btn ghost" onClick={() => go('servicios')}>Explorar servicios</button></div>
                </div>
                <div className="hero-visual" aria-hidden="true">
                  <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
                  <div className="monogram">PB</div>
                  <div className="hero-seal"><span>PRECISIÓN</span><i>✦</i><span>ESTILO</span></div>
                  <div className="hero-meta"><b>{config.open} — {config.close}</b><span>Horario de atención</span></div>
                </div>
              </div>
            </section>
            <section className="home-strip">
              <div><span>01</span><b>Estilo con intención</b><small>Cada detalle cuenta.</small></div>
              <div><span>02</span><b>Atención personalizada</b><small>Tu tiempo, bien cuidado.</small></div>
              <div><span>03</span><b>Reserva sin espera</b><small>Elige tu horario en línea.</small></div>
              <button type="button" onClick={() => go('nosotros')}>Conoce nuestra barbería <span>↗</span></button>
            </section>
          </>
        )}

        {page === 'nosotros' && (
          <section className="page-section">
            <div className="wrap">
              <div className="page-heading"><p className="eyebrow"><span /> La barbería</p><h1>Tradición y detalle<br /><em>en cada servicio.</em></h1><p className="lead">Un espacio pensado para que te sientas cómodo, salgas con confianza y vuelvas por la experiencia.</p></div>
              <div className="about-layout">
                <div className="about-emblem" aria-hidden="true"><span>PB</span><small>{config.name}</small></div>
                <div className="about-copy"><p className="eyebrow">Nuestra filosofía</p><h2>El buen estilo está en los detalles.</h2><p className="muted">En {config.name} combinamos la técnica clásica de barbería con un ambiente moderno. Trabajamos con cita para dedicarte el tiempo que mereces, cuidando cada línea, cada degradado y cada acabado.</p><button className="btn gold" onClick={() => go('reservar')}>Vive la experiencia <span>↗</span></button></div>
              </div>
              <div className="benefits">{BENEFITS.map(([icon, title, description]) => <article key={title}><span className="ico" aria-hidden="true">{icon}</span><h3>{title}</h3><p className="muted">{description}</p></article>)}</div>
            </div>
          </section>
        )}

        {page === 'servicios' && (
          <section className="page-section">
            <div className="wrap">
              <div className="page-heading"><p className="eyebrow"><span /> Servicio a tu medida</p><h1>Elige tu<br /><em>siguiente estilo.</em></h1><p className="lead">Conoce nuestras opciones, precios y duración. Selecciona tu servicio para comenzar a reservar.</p></div>
              {svc.error && <p className="err">{svc.error}</p>}
              <div className="svc-grid" data-testid="services-list">
                {services.map((s, index) => (
                  <article className="svc" key={s.id} data-testid="service-card">
                    <span className="svc-index">0{index + 1}</span><Scissors /><h3>{s.name}</h3>{s.description && <p className="muted">{s.description}</p>}
                    <p className="price">{money(s.price)}</p><p className="muted">{s.duration} minutos</p>
                    <button className="btn ghost sm" onClick={() => reserve(s.id)}>Elegir servicio <span>↗</span></button>
                  </article>
                ))}
                {!services.length && !svc.error && <p className="hint">Cargando servicios…</p>}
              </div>
            </div>
          </section>
        )}

        {page === 'galeria' && (
          <section className="page-section">
            <div className="wrap">
              <div className="page-heading"><p className="eyebrow"><span /> Nuestro trabajo</p><h1>Inspiración para<br /><em>tu próximo look.</em></h1><p className="lead">Explora algunos de los estilos que trabajamos con precisión y atención al detalle.</p></div>
              <div className="gallery">{CUTS.map((cut) => <figure key={cut.kind}><div className="art"><Cut kind={cut.kind} beard={cut.beard} /></div><figcaption><b>{cut.title}</b><span>{cut.text}</span></figcaption></figure>)}</div>
              <div className="gallery-cta"><p>¿Listo para renovar tu estilo?</p><button className="btn gold" onClick={() => go('reservar')}>Agenda tu cita <span>↗</span></button></div>
            </div>
          </section>
        )}

        {page === 'reservar' && (
          <section className="page-section">
            <div className="wrap narrow">
              <div className="page-heading"><p className="eyebrow"><span /> Reserva en línea</p><h1>Tu próxima cita<br /><em>empieza aquí.</em></h1><p className="lead">Elige tu servicio, selecciona el horario que mejor te convenga y confirma tus datos.</p></div>
              <Booking services={services} config={config} preset={preset} />
              <div className="lookup-block"><h2>¿Ya tienes una cita?</h2><p className="muted">Consúltala o cancélala con tu código de reservación y teléfono.</p><Lookup config={config} /></div>
            </div>
          </section>
        )}

        {page === 'contacto' && (
          <section className="page-section contact-page">
            <div className="wrap two">
              <div>
                <div className="page-heading"><p className="eyebrow"><span /> Ubicación y contacto</p><h1>Nos vemos<br /><em>en la barbería.</em></h1></div>
                <ul className="plain muted contact-details">
                  <li><b>Horario</b><span>{days.length ? `${days[0]} a ${days[days.length - 1]}` : ''}, {config.open} – {config.close}</span></li>
                  {config.address && <li><b>Dirección</b><span>{config.address}</span></li>}
                  {config.phone && <li><b>Teléfono</b><span>{config.phone}</span></li>}
                </ul>
                <div className="row">
                  {config.whatsapp && <a className="btn gold" target="_blank" rel="noreferrer" href={waLink(config.whatsapp, `Hola ${config.name}, quisiera más información.`)}>Escribir por WhatsApp</a>}
                  {config.mapsUrl && <a className="btn ghost" target="_blank" rel="noreferrer" href={config.mapsUrl}>Ver en el mapa</a>}
                </div>
                {!config.whatsapp && !config.address && <p className="hint">Configura BUSINESS_WHATSAPP, BUSINESS_ADDRESS y BUSINESS_MAPS_URL en backend/.env para mostrar tus datos aquí.</p>}
              </div>
              <div className="mapcard" aria-hidden="true"><span>📍</span><p>{config.address || config.name}</p></div>
            </div>
          </section>
        )}
      </main>

      <footer className="foot"><div className="wrap"><button className="brand" type="button" onClick={() => go('inicio')}><span className="brand-mark">PB</span><span className="brand-type"><b>PAKO</b> BARBER</span></button><p>© {new Date().getFullYear()} {config.name}. Todos los derechos reservados.</p></div></footer>
    </div>
  );
}
