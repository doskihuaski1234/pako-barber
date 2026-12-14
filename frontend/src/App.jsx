import { lazy, Suspense } from 'react';
import { useHashRoute } from './hooks/useHashRoute.js';
import Public from './pages/Public.jsx';
const Admin = lazy(() => import('./pages/admin/AdminApp.jsx'));

export default function App() {
  const route = useHashRoute();
  if (route.startsWith('#/admin') || route === '#panel') {
    return <Suspense fallback={<p className="center-note">Cargando panel…</p>}><Admin /></Suspense>;
  }
  return <Public />;
}
