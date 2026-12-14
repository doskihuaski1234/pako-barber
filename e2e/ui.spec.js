const { test, expect } = require('@playwright/test');
const fs = require('fs');
const { dayPlus, phone, uniq, sql, ADMIN, API } = require('./helpers');

const loginUI = async (page, pass = ADMIN.password) => {
  await page.goto('/#/admin');
  await page.getByTestId('login-user').fill(ADMIN.username);
  await page.getByTestId('login-pass').fill(pass);
  await page.getByTestId('login-submit').click();
};
const apiBook = (request, o) => request.post(`${API}/appointments`, { data: { serviceId: 1, name: 'Cliente UI', phone: phone(), date: dayPlus(21), time: '10:00', ...o } });
const bookUI = async (page, { serviceId = 1, date, time, name = 'María López', tel = phone() }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Reservar', exact: true }).click();
  await page.getByTestId(`pick-service-${serviceId}`).click();
  await page.getByTestId('booking-date').fill(date);
  await page.getByTestId('slots').getByRole('button', { name: time, exact: true }).click();
  await page.getByTestId('booking-name').fill(name);
  await page.getByTestId('booking-phone').fill(tel);
  await page.getByTestId('booking-submit').click();
  return tel;
};

test.describe('Sitio público', () => {
  test('carga la página principal completa sin errores ni recursos rotos', async ({ page }) => {
    const errors = [], failed = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('requestfailed', (r) => { if (!/fonts\.(googleapis|gstatic)/.test(r.url())) failed.push(r.url()); });
    await page.goto('/');
    await expect(page).toHaveTitle(/Pako Barber/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Tu estilo');
    await page.getByRole('button', { name: 'Nosotros', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Tradición y detalle');
    await page.getByRole('button', { name: 'Servicios', exact: true }).click();
    await expect(page.getByTestId('service-card').first()).toBeVisible();
    await page.getByRole('button', { name: 'Galería', exact: true }).click();
    await expect(page.locator('.gallery figure')).toHaveCount(6);
    await page.getByRole('button', { name: 'Reservar', exact: true }).click();
    await expect(page.getByTestId('booking-form')).toBeVisible();
    await page.getByRole('button', { name: 'Contacto', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Nos vemos');
    await expect(page.locator('footer')).toContainText('Pako Barber');
    expect(await page.locator('img').evaluateAll((l) => l.filter((i) => !i.complete || i.naturalWidth === 0).length)).toBe(0);
    expect(errors).toEqual([]); expect(failed).toEqual([]);
  });
  test('muestra los servicios con precio y duración reales', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Servicios', exact: true }).click();
    const cards = page.getByTestId('service-card');
    await expect(cards.first()).toBeVisible();
    expect(await cards.count()).toBeGreaterThanOrEqual(4);
    await expect(page.getByTestId('services-list')).toContainText('Corte clásico');
    await expect(page.getByTestId('services-list')).toContainText('Q50.00');
    await expect(page.getByTestId('services-list')).toContainText('60 minutos');
  });
  test('reserva completa: servicio → fecha → horario → datos → código y WhatsApp', async ({ page }) => {
    const date = dayPlus(22);
    await bookUI(page, { date, time: '10:00' });
    await expect(page.getByTestId('booking-success')).toBeVisible();
    await expect(page.getByTestId('booking-code')).toHaveText(/^PB-[A-Z2-9]{6}$/);
    await expect(page.getByTestId('personal-booking-code')).toHaveText(/^PC-[A-F0-9]{20}$/);
    const code = await page.getByTestId('booking-code').innerText();
    const wa = await page.getByTestId('booking-success').getByRole('link', { name: /WhatsApp/ }).getAttribute('href');
    expect(wa).toContain('https://wa.me/50255550000?text=');
    const msg = decodeURIComponent(wa.split('text=')[1]);
    expect(msg).toContain(code); expect(msg).toContain('Corte clásico'); expect(msg).toContain('10:00');
    const rows = await sql('SELECT status FROM appointments WHERE code=?', [code]);
    expect(rows[0].status).toBe('pendiente'); // realmente guardada en MySQL
  });
  test('permite reservar con código personal sin escribir nombre y teléfono', async ({ page, request }) => {
    const name = 'Cliente código UI ' + Date.now();
    const first = await apiBook(request, { name, phone: phone(), date: dayPlus(33), time: '15:00' });
    const personalCode = (await first.json()).personalCode;

    await page.goto('/');
    await page.getByRole('button', { name: 'Reservar', exact: true }).click();
    await page.getByTestId('pick-service-1').click();
    await page.getByTestId('booking-date').fill(dayPlus(34));
    await page.getByTestId('slots').getByRole('button', { name: '15:00', exact: true }).click();
    await page.getByTestId('booking-code-toggle').click();
    await page.getByTestId('booking-personal-code').fill(personalCode);
    await expect(page.getByTestId('booking-name')).toHaveCount(0);
    await expect(page.getByTestId('booking-phone')).toHaveCount(0);
    await page.getByTestId('booking-submit').click();
    await expect(page.getByTestId('booking-success')).toBeVisible();
    await expect(page.getByTestId('personal-booking-code')).toHaveText(personalCode);
  });
  test('un horario ya reservado deja de ofrecerse (sin duplicados)', async ({ page, request }) => {
    const date = dayPlus(23);
    expect((await apiBook(request, { date, time: '11:00' })).status()).toBe(201);
    await page.goto('/');
    await page.getByRole('button', { name: 'Reservar', exact: true }).click();
    await page.getByTestId('pick-service-1').click();
    await page.getByTestId('booking-date').fill(date);
    await expect(page.getByTestId('slots')).toBeVisible();
    await expect(page.getByTestId('slots').getByRole('button', { name: '11:00', exact: true })).toHaveCount(0);
    await expect(page.getByTestId('slots').getByRole('button', { name: '11:30', exact: true })).toHaveCount(1);
  });
  test('si alguien gana el horario mientras tanto, se avisa y se refresca', async ({ page, request }) => {
    const date = dayPlus(24);
    await page.goto('/');
    await page.getByRole('button', { name: 'Reservar', exact: true }).click();
    await page.getByTestId('pick-service-1').click();
    await page.getByTestId('booking-date').fill(date);
    await page.getByTestId('slots').getByRole('button', { name: '12:00', exact: true }).click();
    await page.getByTestId('booking-name').fill('Carlos Ruiz'); await page.getByTestId('booking-phone').fill(phone());
    await apiBook(request, { date, time: '12:00' }); // otro cliente reserva primero
    await page.getByTestId('booking-submit').click();
    await expect(page.getByTestId('booking-error')).toContainText(/ya no está disponible/i);
    await expect(page.getByTestId('slots').getByRole('button', { name: '12:00', exact: true })).toHaveCount(0);
  });
  test('valida los campos del formulario paso a paso', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Reservar', exact: true }).click();
    const err = page.getByTestId('booking-error');
    await page.getByTestId('booking-submit').click(); await expect(err).toHaveText('Elige un servicio');
    await page.getByTestId('pick-service-1').click(); await page.getByTestId('booking-date').fill(dayPlus(25));
    await page.getByTestId('booking-submit').click(); await expect(err).toHaveText('Elige un horario');
    await page.getByTestId('slots').getByRole('button').first().click();
    await page.getByTestId('booking-submit').click(); await expect(err).toHaveText('Escribe tu nombre');
    await page.getByTestId('booking-name').fill('Ana'); await page.getByTestId('booking-phone').fill('123');
    await page.getByTestId('booking-submit').click(); await expect(err).toContainText('teléfono válido');
    await expect(page.getByTestId('booking-success')).toHaveCount(0);
  });
  test('consultar y cancelar la reservación con código + teléfono', async ({ page }) => {
    const date = dayPlus(26), tel = await bookUI(page, { date, time: '13:00' });
    const code = await page.getByTestId('booking-code').innerText();
    await page.goto('/');
    await page.getByRole('button', { name: 'Reservar', exact: true }).click();
    await page.getByTestId('lookup-code').fill(code); await page.getByTestId('lookup-phone').fill('00000000');
    await page.getByTestId('lookup-form').getByRole('button', { name: 'Consultar' }).click();
    await expect(page.getByRole('alert')).toContainText('No encontramos');
    await page.getByTestId('lookup-phone').fill(tel);
    await page.getByTestId('lookup-form').getByRole('button', { name: 'Consultar' }).click();
    await expect(page.getByTestId('lookup-status')).toHaveText('pendiente');
    page.once('dialog', (d) => d.accept());
    await page.getByTestId('cancel-btn').click();
    await expect(page.getByTestId('cancel-ok')).toBeVisible();
    await expect(page.getByTestId('lookup-status')).toHaveText('cancelada');
    expect((await sql('SELECT status FROM appointments WHERE code=?', [code]))[0].status).toBe('cancelada');
  });
});

test.describe('Panel del barbero', () => {
  test('rechaza credenciales incorrectas', async ({ page }) => {
    await loginUI(page, 'mala-contraseña');
    await expect(page.getByTestId('login-error')).toContainText('incorrectos');
    await expect(page.getByTestId('admin-nav')).toHaveCount(0);
  });
  test('rutas protegidas: sin sesión solo se ve el login; con sesión, el panel; al salir se bloquea', async ({ page }) => {
    await page.goto('/#/admin');
    await expect(page.getByTestId('login-form')).toBeVisible();
    await expect(page.getByTestId('admin-nav')).toHaveCount(0);
    await loginUI(page);
    await expect(page.getByRole('heading', { name: 'Resumen' })).toBeVisible();
    for (const k of ['stat-today', 'stat-pending']) await expect(page.getByTestId(k)).toHaveText(/^\d+$/);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Resumen' })).toBeVisible(); // la sesión persiste en la pestaña
    await page.getByTestId('logout').click();
    await expect(page.getByTestId('login-form')).toBeVisible();
    await page.reload();
    await expect(page.getByTestId('login-form')).toBeVisible();
  });
  test('token vencido o falso: el panel vuelve al login', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('pb_token', 'token.falso.123'));
    await page.goto('/#/admin');
    await expect(page.getByTestId('login-form')).toBeVisible({ timeout: 10000 });
    expect(await page.evaluate(() => sessionStorage.getItem('pb_token'))).toBeNull();
  });
  test('administrar citas: buscar, filtrar, ver detalle, confirmar y cancelar', async ({ page, request }) => {
    const date = dayPlus(27), b = await (await apiBook(request, { date, time: '09:00', name: 'Pedro Búsqueda' })).json();
    await loginUI(page); await page.getByTestId('tab-citas').click();
    await page.getByTestId('filter-date').fill(date);
    await page.getByTestId('filter-q').fill(b.code);
    const row = page.getByTestId('appointment-row').filter({ hasText: 'Pedro Búsqueda' });
    await expect(row).toHaveCount(1);
    await row.getByTestId('act-confirmada').click();
    await expect(row.locator('.badge')).toHaveText('confirmada');
    await row.getByRole('button', { name: 'Pedro Búsqueda' }).click();
    await expect(page.getByTestId('detail')).toContainText('pendiente → confirmada');
    await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
    page.once('dialog', (d) => d.accept());
    await row.getByTestId('act-cancelada').click();
    await expect(row.locator('.badge')).toHaveText('cancelada');
    await page.getByTestId('filter-status').selectOption('completada');
    await expect(page.getByTestId('appointment-row')).toHaveCount(0);
  });
  test('completar una cita futura muestra el error del servidor', async ({ page, request }) => {
    const date = dayPlus(28); await apiBook(request, { date, time: '09:30', name: 'Futuro Cliente' });
    await loginUI(page); await page.getByTestId('tab-citas').click();
    await page.getByTestId('filter-date').fill(date);
    await page.getByTestId('act-completada').first().click();
    await expect(page.getByRole('alert')).toContainText('futura');
  });
  test('servicios: crear, editar precio, desactivar (desaparece del sitio) y eliminar', async ({ page }) => {
    const name = 'Afeitado ' + uniq();
    await loginUI(page); await page.getByTestId('tab-servicios').click();
    await page.getByTestId('svc-name').fill(name); await page.getByTestId('svc-price').fill('65'); await page.getByTestId('svc-duration').fill('45');
    await page.getByTestId('svc-save').click();
    await expect(page.getByTestId('svc-msg')).toHaveText('Servicio creado');
    const row = page.getByTestId('service-row').filter({ hasText: name });
    await expect(row).toContainText('Q65.00'); await expect(row).toContainText('45 min');
    await row.getByRole('button', { name: 'Editar' }).click();
    await page.getByTestId('svc-price').fill('70'); await page.getByTestId('svc-save').click();
    await expect(row).toContainText('Q70.00');
    const pub = await page.context().newPage(); await pub.goto('/');
    await pub.getByRole('button', { name: 'Servicios', exact: true }).click();
    await expect(pub.getByTestId('services-list')).toContainText(name);
    await row.getByRole('button', { name: 'Desactivar' }).click();
    await expect(row).toContainText('inactivo');
    await pub.reload(); await pub.getByRole('button', { name: 'Servicios', exact: true }).click();
    await expect(pub.getByTestId('services-list')).toContainText('Corte clásico'); await expect(pub.getByTestId('services-list')).not.toContainText(name);
    page.once('dialog', (d) => d.accept());
    await row.getByRole('button', { name: 'Eliminar' }).click();
    await expect(page.getByTestId('service-row').filter({ hasText: name })).toHaveCount(0);
  });
  test('servicios: valida precio inválido', async ({ page }) => {
    await loginUI(page); await page.getByTestId('tab-servicios').click();
    await page.getByTestId('svc-name').fill('Mal precio'); await page.getByTestId('svc-price').fill('-3');
    await page.getByTestId('svc-save').click();
    await expect(page.getByRole('alert')).toContainText('Precio inválido');
  });
  test('bloqueos: crear con motivo, ocultar horario en el sitio y eliminar', async ({ page, request }) => {
    const date = dayPlus(29), reason = 'Trámite ' + uniq();
    await loginUI(page); await page.getByTestId('tab-bloqueos').click();
    await page.getByTestId('blk-date').fill(date); await page.getByTestId('blk-start').fill('12:00'); await page.getByTestId('blk-end').fill('13:00'); await page.getByTestId('blk-reason').fill(reason);
    await page.getByTestId('blk-save').click();
    await expect(page.getByTestId('blk-msg')).toBeVisible();
    const row = page.getByTestId('block-row').filter({ hasText: reason });
    await expect(row).toContainText('12:00 – 13:00');
    expect(await (await request.get(`${API}/slots?date=${date}&serviceId=1`)).json()).not.toContain('12:00');
    await page.getByTestId('blk-end').fill('11:00'); await page.getByTestId('blk-save').click();
    await expect(page.getByRole('alert')).toContainText('posterior');
    await row.getByTestId('blk-del').click();
    await expect(row).toHaveCount(0);
    expect(await (await request.get(`${API}/slots?date=${date}&serviceId=1`)).json()).toContain('12:00');
  });
  test('bloqueo que choca con una cita existente es rechazado', async ({ page, request }) => {
    const date = dayPlus(30); await apiBook(request, { date, time: '15:00' });
    await loginUI(page); await page.getByTestId('tab-bloqueos').click();
    await page.getByTestId('blk-date').fill(date); await page.getByTestId('blk-start').fill('14:30'); await page.getByTestId('blk-end').fill('15:30');
    await page.getByTestId('blk-save').click();
    await expect(page.getByRole('alert')).toContainText('choca con 1 cita');
  });
  test('calendario: vista diaria (ocupado/libre), semanal y mensual', async ({ page, request }) => {
    const date = dayPlus(31); await apiBook(request, { date, time: '10:00', name: 'Calendario Cliente' });
    await loginUI(page); await page.getByTestId('tab-calendario').click();
    await page.locator('input[type=date]').fill(date);
    await expect(page.getByTestId('day-grid')).toContainText('Calendario Cliente');
    await expect(page.locator('.slotrow.busy')).toHaveCount(1); await expect(page.locator('.slotrow.free').first()).toContainText('Disponible');
    await page.getByTestId('view-week').click(); await expect(page.locator('.cal.week .cell')).toHaveCount(7); await expect(page.getByTestId('cal-grid')).toContainText('Calendario Cliente');
    await page.getByTestId('view-month').click(); await expect(page.locator('.cal.month .cell')).toHaveCount(42);
  });
  test('clientes: listado y búsqueda con historial', async ({ page, request }) => {
    const tel = phone(), name = 'Cliente Visible ' + uniq(); await apiBook(request, { name, phone: tel, date: dayPlus(32), time: '16:00' });
    await loginUI(page); await page.getByTestId('tab-clientes').click();
    await page.getByTestId('client-q').fill(tel);
    await expect(page.getByTestId('client-row')).toHaveCount(1);
    await page.getByTestId('client-row').getByRole('button', { name }).click();
    await expect(page.locator('.modal')).toContainText('Corte clásico');
    await page.locator('.modal').getByRole('button', { name: 'Cerrar' }).click();
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByTestId('client-row').getByTestId('client-delete').click();
    await expect(page.getByTestId('clients-table')).toContainText('Sin clientes.');
  });
  test('finanzas: resumen del período y regla de ingresos visible', async ({ page }) => {
    await loginUI(page); await page.getByTestId('tab-finanzas').click();
    await expect(page.getByTestId('fin-total')).toHaveText(/^Q\d+\.\d{2}$/);
    await expect(page.locator('section')).toContainText('completadas');
  });
  test('reportes: descarga de los 4 PDF con contenido válido', async ({ page }) => {
    await loginUI(page); await page.getByTestId('tab-reportes').click();
    for (const t of ['appointments', 'clients', 'income', 'services']) {
      const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId(`rep-${t}`).click()]);
      expect(dl.suggestedFilename()).toBe(`pako-barber-${t}.pdf`);
      expect(fs.readFileSync(await dl.path()).subarray(0, 5).toString()).toBe('%PDF-');
    }
  });
});
