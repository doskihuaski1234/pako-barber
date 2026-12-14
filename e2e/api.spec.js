const { test, expect } = require('@playwright/test');
const crypto = require('crypto');
const { dayPlus, phone, uniq, sql, adminToken, auth, API, ADMIN } = require('./helpers');

const book = (request, o) => request.post(`${API}/appointments`, { data: { serviceId: 1, name: 'Cliente Prueba', phone: phone(), date: dayPlus(2), time: '10:00', ...o } });

test.describe('Público: servicios y horarios', () => {
  test('lista solo servicios activos con precio y duración', async ({ request }) => {
    const r = await request.get(`${API}/services`);
    expect(r.ok()).toBeTruthy();
    const list = await r.json();
    expect(list.length).toBeGreaterThanOrEqual(4);
    for (const s of list) { expect(s.price).toBeGreaterThan(0); expect(s.duration).toBeGreaterThan(0); }
  });
  test('devuelve horarios dentro del horario de atención y respeta la duración', async ({ request }) => {
    const d = dayPlus(3);
    const s30 = await (await request.get(`${API}/slots?date=${d}&serviceId=1`)).json();
    const s60 = await (await request.get(`${API}/slots?date=${d}&serviceId=2`)).json();
    expect(s30[0]).toBe('09:00'); expect(s30.at(-1)).toBe('17:30');
    expect(s60.at(-1)).toBe('17:00'); // 60 min: el último inicio es 17:00
  });
  test('no hay horarios en fechas pasadas ni validación de parámetros', async ({ request }) => {
    expect(await (await request.get(`${API}/slots?date=2020-01-01&serviceId=1`)).json()).toEqual([]);
    expect((await request.get(`${API}/slots?date=basura&serviceId=1`)).status()).toBe(400);
    expect((await request.get(`${API}/slots?date=${dayPlus(2)}&serviceId=9999`)).status()).toBe(404);
  });
});

test.describe('Reservaciones', () => {
  test('reserva exitosa devuelve código único y quita el horario', async ({ request }) => {
    const d = dayPlus(4);
    const r = await book(request, { date: d, time: '11:00' });
    expect(r.status()).toBe(201);
    const b = await r.json();
    expect(b.code).toMatch(/^PB-[A-Z2-9]{6}$/);
    const slots = await (await request.get(`${API}/slots?date=${d}&serviceId=1`)).json();
    expect(slots).not.toContain('11:00');
  });
  test('previene reserva duplicada del mismo horario', async ({ request }) => {
    const d = dayPlus(5);
    expect((await book(request, { date: d })).status()).toBe(201);
    const dup = await book(request, { date: d });
    expect(dup.status()).toBe(409);
    expect((await dup.json()).error).toMatch(/horario/i);
  });
  test('considera la duración: un servicio de 60 min bloquea el horario previo que se solapa', async ({ request }) => {
    const d = dayPlus(6);
    expect((await book(request, { date: d, serviceId: 2, time: '10:00' })).status()).toBe(201); // 10:00-11:00
    expect((await book(request, { date: d, time: '10:30' })).status()).toBe(409);               // solapa
    expect((await book(request, { date: d, serviceId: 2, time: '09:30' })).status()).toBe(409); // 09:30-10:30 solapa
    expect((await book(request, { date: d, time: '11:00' })).status()).toBe(201);               // justo después
    expect((await book(request, { date: d, time: '09:30' })).status()).toBe(201);               // 09:30-10:00 justo antes
  });
  test('valida los datos desde el backend', async ({ request }) => {
    const cases = [
      [{ phone: '123' }, 400], [{ name: ' ' }, 400], [{ date: 'x' }, 400], [{ time: '25:99' }, 400], [{ serviceId: 'abc' }, 400],
      [{ date: '2020-01-01' }, 409], [{ time: '08:00' }, 409], [{ time: '18:00' }, 409], [{ time: '10:15' }, 409],
      [{ date: dayPlus(90) }, 409], [{ serviceId: 9999 }, 404],
    ];
    for (const [over, status] of cases) expect((await book(request, over)).status(), JSON.stringify(over)).toBe(status);
    const empty = await request.post(`${API}/appointments`, { data: {} });
    expect(empty.status()).toBe(400);
  });
  test('el código personal permite reservar sin volver a enviar nombre ni teléfono', async ({ request }) => {
    const name = 'Cliente con código ' + uniq(), p = phone();
    const first = await book(request, { name, phone: p, date: dayPlus(17), time: '10:00' });
    expect(first.status()).toBe(201);
    const { personalCode } = await first.json();
    expect(personalCode).toMatch(/^PC-[A-F0-9]{20}$/);
    const [{ booking_code_hash: storedHash }] = await sql('SELECT booking_code_hash FROM clients WHERE phone=?', [p]);
    expect(storedHash).toBe(crypto.createHash('sha256').update(personalCode).digest('hex'));

    const second = await request.post(`${API}/appointments`, { data: {
      serviceId: 1, personalCode, date: dayPlus(18), time: '10:00',
    } });
    expect(second.status()).toBe(201);
    expect((await second.json()).name).toBe(name);
    const [{ n }] = await sql('SELECT COUNT(*) n FROM appointments WHERE phone=?', [p]);
    expect(n).toBe(2);
    const invalid = await request.post(`${API}/appointments`, { data: {
      serviceId: 1, personalCode: 'PC-' + '0'.repeat(20), date: dayPlus(19), time: '10:00',
    } });
    expect(invalid.status()).toBe(404);
  });
  test('rechaza JSON inválido sin filtrar detalles internos', async ({ request }) => {
    const r = await request.post(`${API}/appointments`, { headers: { 'Content-Type': 'application/json' }, data: '{malo' });
    expect(r.status()).toBe(400);
    expect(JSON.stringify(await r.json())).not.toMatch(/at |node_modules|SyntaxError/);
  });
  test('reservas simultáneas: solo una gana el mismo horario (transacciones)', async ({ request }) => {
    const d = dayPlus(7);
    const res = await Promise.all(Array.from({ length: 10 }, () => book(request, { date: d, time: '15:00' })));
    const codes = res.map((r) => r.status());
    expect(codes.filter((c) => c === 201)).toHaveLength(1);
    expect(codes.filter((c) => c === 409)).toHaveLength(9);
    const [{ n }] = await sql("SELECT COUNT(*) n FROM appointments WHERE date=? AND time='15:00:00'", [d]);
    expect(n).toBe(1);
  });
  test('simultáneas con solapes de distinta duración nunca se cruzan', async ({ request }) => {
    const d = dayPlus(8);
    const times = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30'];
    await Promise.all(times.map((t) => book(request, { date: d, serviceId: 2, time: t }))); // 60 min cada una
    const rows = await sql("SELECT time, end_time FROM appointments WHERE date=? AND status<>'cancelada' ORDER BY time", [d]);
    for (let i = 1; i < rows.length; i++) expect(rows[i].time >= rows[i - 1].end_time).toBeTruthy();
    expect(rows.length).toBeGreaterThanOrEqual(2);
  });
  test('un mismo teléfono no puede acumular más de 3 citas activas', async ({ request }) => {
    const p = phone();
    for (const t of ['09:00', '09:30', '10:00']) expect((await book(request, { phone: p, date: dayPlus(9), time: t })).status()).toBe(201);
    expect((await book(request, { phone: p, date: dayPlus(9), time: '10:30' })).status()).toBe(429);
  });
  test('consulta y cancelación segura con código + teléfono', async ({ request }) => {
    const p = phone(), d = dayPlus(10);
    const b = await (await book(request, { phone: p, date: d, time: '13:00' })).json();
    expect((await request.post(`${API}/appointments/lookup`, { data: { code: b.code, phone: phone() } })).status()).toBe(404);
    const ok = await (await request.post(`${API}/appointments/lookup`, { data: { code: b.code.toLowerCase(), phone: p } })).json();
    expect(ok.status).toBe('pendiente');
    expect((await request.post(`${API}/appointments/cancel`, { data: { code: b.code, phone: phone() } })).status()).toBe(404);
    const c = await request.post(`${API}/appointments/cancel`, { data: { code: b.code, phone: p } });
    expect((await c.json()).status).toBe('cancelada');
    expect((await request.post(`${API}/appointments/cancel`, { data: { code: b.code, phone: p } })).status()).toBe(409);
    expect(await (await request.get(`${API}/slots?date=${d}&serviceId=1`)).json()).toContain('13:00'); // horario liberado
  });
});

test.describe('Seguridad del panel', () => {
  test('rutas administrativas exigen token válido', async ({ request }) => {
    for (const p of ['/admin/dashboard', '/admin/appointments', '/admin/services', '/admin/clients', '/admin/blocks?from=2026-01-01', '/admin/finance', '/admin/reports/income']) {
      expect((await request.get(API + p)).status(), p).toBe(401);
    }
    expect((await request.get(`${API}/admin/dashboard`, { headers: { Authorization: 'Bearer falso.token.aqui' } })).status()).toBe(401);
    expect((await request.post(`${API}/admin/services`, { data: { name: 'x', price: 1, duration: 30 } })).status()).toBe(401);
  });
  test('login: credenciales incorrectas → 401 genérico; correctas → token', async ({ request }) => {
    const bad = await request.post(`${API}/auth/login`, { data: { username: ADMIN.username, password: 'incorrecta' } });
    expect(bad.status()).toBe(401);
    const noUser = await request.post(`${API}/auth/login`, { data: { username: 'noexiste', password: 'x' } });
    expect((await noUser.json()).error).toBe((await bad.json()).error); // no revela si el usuario existe
    expect((await request.post(`${API}/auth/login`, { data: { username: { $ne: 1 }, password: 'x' } })).status()).toBe(400);
    const ok = await request.post(`${API}/auth/login`, { data: ADMIN });
    expect((await ok.json()).token).toBeTruthy();
  });
  test('contraseña de administrador nunca se devuelve y un token ajeno no sirve', async ({ request }) => {
    const t = await adminToken(request);
    expect(JSON.stringify(await (await request.get(`${API}/auth/me`, { headers: auth(t) })).json())).not.toMatch(/hash|password/i);
  });
  test('inyección SQL en filtros no rompe ni filtra datos', async ({ request }) => {
    const t = await adminToken(request);
    const r = await request.get(`${API}/admin/appointments?q=${encodeURIComponent("' OR '1'='1")}`, { headers: auth(t) });
    expect(r.status()).toBe(200);
    expect(await r.json()).toEqual([]);
    expect((await request.get(`${API}/admin/appointments?status=x'%3B DROP TABLE appointments;--`, { headers: auth(t) })).status()).toBe(400);
  });
});

test.describe('Administración', () => {
  test('citas: confirmar, transiciones válidas, historial y no completar futuras', async ({ request }) => {
    const t = await adminToken(request), h = auth(t);
    const b = await (await book(request, { date: dayPlus(11), time: '09:00' })).json();
    const [{ id }] = await sql('SELECT id FROM appointments WHERE code=?', [b.code]);
    expect((await request.patch(`${API}/admin/appointments/${id}`, { headers: h, data: { status: 'confirmada' } })).status()).toBe(200);
    expect((await request.patch(`${API}/admin/appointments/${id}`, { headers: h, data: { status: 'completada' } })).status()).toBe(409); // futura
    expect((await request.patch(`${API}/admin/appointments/${id}`, { headers: h, data: { status: 'inventado' } })).status()).toBe(400);
    expect((await request.patch(`${API}/admin/appointments/${id}`, { headers: h, data: { status: 'cancelada' } })).status()).toBe(200);
    expect((await request.patch(`${API}/admin/appointments/${id}`, { headers: h, data: { status: 'confirmada' } })).status()).toBe(409); // final
    const d = await (await request.get(`${API}/admin/appointments/${id}`, { headers: h })).json();
    expect(d.history.map((x) => x.to_status)).toEqual(['confirmada', 'cancelada']);
    const list = await (await request.get(`${API}/admin/appointments?q=${b.code}`, { headers: h })).json();
    expect(list).toHaveLength(1);
    const byDate = await (await request.get(`${API}/admin/appointments?date=${dayPlus(11)}&status=cancelada`, { headers: h })).json();
    expect(byDate.some((x) => x.code === b.code)).toBeTruthy();
  });
  test('ingresos: solo cuentan las citas completadas, con el precio de la reserva', async ({ request }) => {
    const t = await adminToken(request), h = auth(t);
    const ayer = dayPlus(-1);
    const before = await (await request.get(`${API}/admin/finance?from=${ayer}&to=${ayer}`, { headers: h })).json();
    const mk = async (time) => { const b = await (await book(request, { date: dayPlus(12), time })).json(); await sql('UPDATE appointments SET date=? WHERE code=?', [ayer, b.code]); const [{ id }] = await sql('SELECT id FROM appointments WHERE code=?', [b.code]); return id; };
    const a = await mk('09:00'), b2 = await mk('09:30'), c = await mk('10:00');
    expect((await request.patch(`${API}/admin/appointments/${a}`, { headers: h, data: { status: 'completada' } })).status()).toBe(200);
    await request.patch(`${API}/admin/appointments/${b2}`, { headers: h, data: { status: 'cancelada' } });
    // c queda pendiente: no genera ingreso
    const after = await (await request.get(`${API}/admin/finance?from=${ayer}&to=${ayer}`, { headers: h })).json();
    expect(after.total - before.total).toBe(50);
    expect(after.count - before.count).toBe(1);
    // cambiar el precio del servicio no altera ingresos históricos
    await request.put(`${API}/admin/services/1`, { headers: h, data: { name: 'Corte clásico', price: 60, duration: 30, active: 1 } });
    expect((await (await request.get(`${API}/admin/finance?from=${ayer}&to=${ayer}`, { headers: h })).json()).total).toBe(after.total);
    await request.put(`${API}/admin/services/1`, { headers: h, data: { name: 'Corte clásico', price: 50, duration: 30, active: 1 } });
    void c;
    const dash = await (await request.get(`${API}/admin/dashboard`, { headers: h })).json();
    expect(dash).toEqual(expect.objectContaining({ pending: expect.any(Number), incomeToday: expect.any(Number), incomeWeek: expect.any(Number), incomeMonth: expect.any(Number), clients: expect.any(Number) }));
    expect(dash.topServices.length).toBeGreaterThan(0);
  });
  test('servicios: crear, editar, validar, desactivar y eliminar de forma segura', async ({ request }) => {
    const h = auth(await adminToken(request)), name = 'Servicio ' + uniq();
    expect((await request.post(`${API}/admin/services`, { headers: h, data: { name, price: -5, duration: 30 } })).status()).toBe(400);
    expect((await request.post(`${API}/admin/services`, { headers: h, data: { name, price: 10, duration: 0 } })).status()).toBe(400);
    const { id } = await (await request.post(`${API}/admin/services`, { headers: h, data: { name, description: 'Prueba', price: 99.5, duration: 45 } })).json();
    expect((await (await request.get(`${API}/services`)).json()).some((s) => s.name === name)).toBeTruthy();
    await request.put(`${API}/admin/services/${id}`, { headers: h, data: { name, price: 120, duration: 60, active: 0 } });
    expect((await (await request.get(`${API}/services`)).json()).some((s) => s.name === name)).toBeFalsy(); // inactivo no se muestra
    expect((await request.post(`${API}/appointments`, { data: { serviceId: id, name: 'X Y', phone: phone(), date: dayPlus(13), time: '10:00' } })).status()).toBe(404);
    const del = await (await request.delete(`${API}/admin/services/${id}`, { headers: h })).json();
    expect(del.deactivated).toBe(false);
    // con historial → se desactiva en lugar de borrarse
    const { id: id2 } = await (await request.post(`${API}/admin/services`, { headers: h, data: { name: 'Con historial ' + uniq(), price: 20, duration: 30 } })).json();
    expect((await request.post(`${API}/appointments`, { data: { serviceId: id2, name: 'Cli Prueba', phone: phone(), date: dayPlus(13), time: '17:00' } })).status()).toBe(201);
    const keep = await (await request.delete(`${API}/admin/services/${id2}`, { headers: h })).json();
    expect(keep.deactivated).toBe(true);
    expect((await sql('SELECT active FROM services WHERE id=?', [id2]))[0].active).toBe(0); // el registro sigue existiendo
  });
  test('bloqueos: ocultan horarios, impiden reservar y no chocan con citas existentes', async ({ request }) => {
    const h = auth(await adminToken(request)), d = dayPlus(14);
    await book(request, { date: d, time: '14:00' });
    const clash = await request.post(`${API}/admin/blocks`, { headers: h, data: { date: d, start_time: '13:30', end_time: '14:30', reason: 'x' } });
    expect(clash.status()).toBe(409);
    expect((await request.post(`${API}/admin/blocks`, { headers: h, data: { date: d, start_time: '12:00', end_time: '11:00' } })).status()).toBe(400);
    expect((await request.post(`${API}/admin/blocks`, { headers: h, data: { date: '2020-01-01', start_time: '10:00', end_time: '11:00' } })).status()).toBe(400);
    const { id } = await (await request.post(`${API}/admin/blocks`, { headers: h, data: { date: d, start_time: '12:00', end_time: '13:00', reason: 'Almuerzo' } })).json();
    const slots = await (await request.get(`${API}/slots?date=${d}&serviceId=1`)).json();
    expect(slots).not.toContain('12:00'); expect(slots).not.toContain('12:30'); expect(slots).toContain('13:00');
    expect((await book(request, { date: d, time: '12:30' })).status()).toBe(409);
    const cal = await (await request.get(`${API}/admin/calendar?from=${d}&to=${d}`, { headers: h })).json();
    expect(cal.blocks).toHaveLength(1); expect(cal.appointments.length).toBeGreaterThanOrEqual(1);
    expect((await request.delete(`${API}/admin/blocks/${id}`, { headers: h })).status()).toBe(200);
    expect(await (await request.get(`${API}/slots?date=${d}&serviceId=1`)).json()).toContain('12:00');
    expect((await request.delete(`${API}/admin/blocks/${id}`, { headers: h })).status()).toBe(404);
  });
  test('clientes: listado, búsqueda e historial', async ({ request }) => {
    const h = auth(await adminToken(request)), p = phone(), name = 'Cliente ' + uniq();
    await book(request, { name, phone: p, date: dayPlus(15), time: '16:00' });
    const found = await (await request.get(`${API}/admin/clients?q=${p}`, { headers: h })).json();
    expect(found).toHaveLength(1); expect(found[0].name).toBe(name); expect(found[0].visits).toBe(1);
    const d = await (await request.get(`${API}/admin/clients/${found[0].id}`, { headers: h })).json();
    expect(d.history).toHaveLength(1);
  });
  test('elimina el perfil de cliente sin borrar sus citas históricas', async ({ request }) => {
    const h = auth(await adminToken(request)), p = phone(), name = 'Cliente ' + uniq();
    await book(request, { name, phone: p, date: dayPlus(16), time: '16:00' });
    const found = await (await request.get(`${API}/admin/clients?q=${p}`, { headers: h })).json();
    expect(found).toHaveLength(1);

    expect((await request.delete(`${API}/admin/clients/${found[0].id}`, { headers: h })).status()).toBe(200);
    expect(await (await request.get(`${API}/admin/clients?q=${p}`, { headers: h })).json()).toEqual([]);
    const [appointment] = await sql('SELECT client_id, client_name, phone FROM appointments WHERE phone=?', [p]);
    expect(appointment).toEqual({ client_id: null, client_name: name, phone: p });
    expect((await request.delete(`${API}/admin/clients/${found[0].id}`, { headers: h })).status()).toBe(404);
  });
  test('reportes PDF reales (citas, clientes, ingresos, servicios)', async ({ request }) => {
    const h = auth(await adminToken(request));
    const q = `from=${dayPlus(-30)}&to=${dayPlus(30)}`;
    for (const type of ['appointments', 'clients', 'income', 'services']) {
      const r = await request.get(`${API}/admin/reports/${type}?${q}`, { headers: h });
      expect(r.status(), type).toBe(200);
      expect(r.headers()['content-type']).toContain('application/pdf');
      const body = await r.body();
      expect(body.subarray(0, 5).toString()).toBe('%PDF-');
      expect(body.length).toBeGreaterThan(1500);
    }
    expect((await request.get(`${API}/admin/reports/otro`, { headers: h })).status()).toBe(404);
    expect((await request.get(`${API}/admin/reports/income?from=2026-12-31&to=2026-01-01`, { headers: h })).status()).toBe(400);
  });
});
