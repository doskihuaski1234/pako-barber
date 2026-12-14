# Base de datos MySQL

Las migraciones están en `migrations/` y se aplican **en orden, una sola vez** con:

```powershell
npm run db:migrate
```

El script crea la base si no existe, guarda un **respaldo del esquema** en `backend/backups/` antes de aplicar cambios y registra lo aplicado en la tabla `schema_migrations`.

## Conexión segura con MySQL 8

`mysql2` soporta `caching_sha2_password`. Si la conexión no usa TLS, configura `DB_SERVER_PUBLIC_KEY_PATH` con la ruta local a la clave pública RSA confiable del servidor (por ejemplo, `C:\MySQL83\data\public_key.pem`). El backend y el migrador usan la misma clave fijada; la recuperación automática de claves públicas permanece desactivada. No cambies el plugin global de autenticación del servidor.

Para instalaciones locales con varias instancias, `DB_EXPECTED_DATADIR` puede fijar el directorio de datos esperado. El migrador aborta antes de crear o alterar bases si MySQL informa un directorio diferente.

| Migración | Qué hace |
|---|---|
| `001_initial.sql` | Esquema original de la v1 (`services`, `appointments`, `blocks`, `admins`). Es idempotente: no modifica una base que ya existe. |
| `002_professional.sql` | Evolución a plataforma profesional (ver abajo). **No borra datos.** |
| `003_delete_clients.sql` | Permite eliminar perfiles de clientes sin borrar sus citas anteriores: las citas quedan desvinculadas del perfil. |
| `004_client_booking_codes.sql` | Agrega el código personal único, guardado como hash, para reservar sin volver a escribir nombre y celular. |

## Cambios de la migración 002
- `services`: columnas `description`, `created_at`.
- **`clients`** (nueva): un cliente por teléfono (solo dígitos, único).
- `appointments`: columnas `client_id` (FK), `code` (código de confirmación único), `end_time`, `price` (precio al reservar), `created_at`, `updated_at`; el estado ahora admite `confirmada`; nuevos índices por fecha/hora, cliente y estado.
- **`appointment_history`** (nueva): auditoría de cada cambio de estado (quién y cuándo).
- **`day_locks`** (nueva): un registro por día; se bloquea con `SELECT … FOR UPDATE` para serializar reservas simultáneas.
- `admins`, `blocks`: columna `created_at`.
- **Datos existentes:** los teléfonos se normalizan a dígitos, se crean los clientes a partir de las citas, y cada cita antigua recibe cliente, código, hora de fin y precio (el precio actual del servicio).
- Al eliminar un cliente, sus citas e historial permanecen; los registros históricos conservan el nombre y teléfono guardados en la cita.
- Al reservar por primera vez, el cliente recibe un código personal para sus próximas citas. Los clientes ya registrados lo reciben al volver a reservar con su nombre y celular.

## Respaldo antes de migrar una base con datos reales
El script respalda solo el esquema. Respalda también los datos:

```powershell
mysqldump -u root -p pako_barber > respaldo-pako-barber.sql
```
(Si `mysqldump` no está en el PATH usa la ruta completa, p. ej. `& "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqldump.exe" -u root -p pako_barber > respaldo.sql`.)

## MySQL Workbench
`schema.sql` contiene el esquema completo para **bases nuevas** (equivale a migrar desde cero). Para una base que ya tenía datos de la v1 usa `npm run db:migrate`, no `schema.sql`.

## Regla de ingresos
Solo las citas en estado **`completada`** generan ingreso. Se suma `appointments.price` (el precio vigente al reservar, así un cambio de precio posterior no altera el historial) y se fecha por el día de la cita. Pendientes, confirmadas y canceladas **no** cuentan.
