# Pako Barber — reservas de citas y panel del barbero

React (Vite) + Node.js (Express) + MySQL.

## 1. Base de datos
Ejecuta `database/schema.sql` en MySQL (Workbench o `mysql -u root -p < database/schema.sql`).

## 2. Backend
```
cd backend
cp .env.example .env     # edita usuario/clave de MySQL, JWT_SECRET, ADMIN_USER y ADMIN_PASS
npm install
npm run dev
```
La primera vez crea el usuario administrador con ADMIN_USER y ADMIN_PASS. API en http://localhost:4000

## 3. Frontend
```
cd frontend
cp .env.example .env
npm install
npm run dev
```
Abre http://localhost:5173. El barbero entra con "Soy el barbero" (o `/#panel`).

## Qué incluye
- Cliente: elige servicio, fecha y hora libre; reserva con nombre y teléfono (sin cuenta).
- Barbero: agenda del día (completar/cancelar), servicios y precios, bloqueo de horarios.
- Horario de atención y citas cada 30 min: variables OPEN_HOUR y CLOSE_HOUR en `backend/.env`.
