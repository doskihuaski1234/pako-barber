const API = import.meta.env.VITE_API || 'http://localhost:4000/api';
let token = sessionStorage.getItem('pb_token');
export const setToken = (t) => { token = t; t ? sessionStorage.setItem('pb_token', t) : sessionStorage.removeItem('pb_token'); };
export const hasToken = () => !!token;

const headers = () => ({ 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) });
async function handle(r) {
  if (r.status === 401 && token) { setToken(null); location.hash = '#/admin'; dispatchEvent(new Event('pb-logout')); }
  if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.error || 'Error de conexión con el servidor'); }
  return r;
}
export async function api(path, { method = 'GET', body } = {}) {
  let r;
  try { r = await fetch(API + path, { method, headers: headers(), body: body && JSON.stringify(body), cache: 'no-store' }); }
  catch { throw new Error('No se pudo conectar con el servidor'); }
  return (await handle(r)).json();
}
export async function download(path, filename) {
  const r = await handle(await fetch(API + path, { headers: headers(), cache: 'no-store' }));
  const url = URL.createObjectURL(await r.blob());
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}
