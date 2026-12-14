-- Esquema completo para MySQL Workbench (equivale a 'npm run db:migrate').
CREATE DATABASE IF NOT EXISTS pako_barber CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; USE pako_barber;
CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(100) PRIMARY KEY, applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP);
-- Esquema original de Pako Barber v1 (idempotente: no toca bases ya existentes).
CREATE TABLE IF NOT EXISTS services (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  price DECIMAL(8,2) NOT NULL,
  duration INT NOT NULL COMMENT 'minutos',
  active TINYINT(1) NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS appointments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  service_id INT NOT NULL,
  client_name VARCHAR(100) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  date DATE NOT NULL,
  time TIME NOT NULL,
  status ENUM('pendiente','completada','cancelada') NOT NULL DEFAULT 'pendiente',
  FOREIGN KEY (service_id) REFERENCES services(id),
  INDEX (date)
);
CREATE TABLE IF NOT EXISTS blocks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  reason VARCHAR(120),
  INDEX (date)
);
CREATE TABLE IF NOT EXISTS admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL
);
INSERT INTO services (name, price, duration)
SELECT * FROM (SELECT 'Corte clásico' n, 50 p, 30 d UNION ALL SELECT 'Corte + barba', 80, 60 UNION ALL SELECT 'Arreglo de barba', 35, 30 UNION ALL SELECT 'Corte de niño', 40, 30) t
WHERE NOT EXISTS (SELECT 1 FROM services);
-- Evolución a plataforma profesional. NO borra datos: solo agrega columnas/tablas y rellena (backfill) lo existente.
-- Requiere MySQL 8+ (REGEXP_REPLACE).

ALTER TABLE services ADD COLUMN description VARCHAR(255) NULL AFTER name, ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE admins ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE blocks ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE TABLE clients (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  phone VARCHAR(20) NOT NULL UNIQUE,   -- solo dígitos
  booking_code_hash CHAR(64) NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- Un cliente = un teléfono (normalizado a dígitos)
UPDATE appointments SET phone = REGEXP_REPLACE(phone, '[^0-9]', '');
INSERT INTO clients (name, phone) SELECT MAX(client_name), phone FROM appointments GROUP BY phone;

ALTER TABLE appointments
  ADD COLUMN client_id INT NULL,
  ADD COLUMN code VARCHAR(12) NULL,
  ADD COLUMN end_time TIME NULL,
  ADD COLUMN price DECIMAL(8,2) NULL COMMENT 'precio al momento de reservar (base de ingresos)',
  ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  MODIFY status ENUM('pendiente','confirmada','completada','cancelada') NOT NULL DEFAULT 'pendiente';

UPDATE appointments a
  JOIN services s ON s.id = a.service_id
  JOIN clients c ON c.phone = a.phone
SET a.client_id = c.id, a.price = s.price,
    a.end_time = ADDTIME(a.time, SEC_TO_TIME(s.duration * 60)),
    a.code = CONCAT('PB-', UPPER(SUBSTRING(MD5(CONCAT(a.id, RAND())), 1, 6)));

ALTER TABLE appointments
  MODIFY client_id INT NULL, MODIFY code VARCHAR(12) NOT NULL, MODIFY end_time TIME NOT NULL, MODIFY price DECIMAL(8,2) NOT NULL,
  ADD UNIQUE KEY uq_appointments_code (code), ADD KEY idx_appt_date_time (date, time), ADD KEY idx_appt_client (client_id), ADD KEY idx_appt_status (status, date),
  ADD CONSTRAINT fk_appt_client_set_null FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL;

CREATE TABLE appointment_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  appointment_id INT NOT NULL,
  from_status VARCHAR(20) NULL,
  to_status VARCHAR(20) NOT NULL,
  admin_id INT NULL,
  note VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE,
  FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE SET NULL
);
-- Una fila por día: sirve de candado para serializar reservas simultáneas
CREATE TABLE day_locks (day DATE PRIMARY KEY);
INSERT IGNORE INTO schema_migrations (name) VALUES ('001_initial.sql'),('002_professional.sql'),('003_delete_clients.sql'),('004_client_booking_codes.sql');
