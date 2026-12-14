-- Evolución a plataforma profesional. NO borra datos: solo agrega columnas/tablas y rellena (backfill) lo existente.
-- Requiere MySQL 8+ (REGEXP_REPLACE).

ALTER TABLE services ADD COLUMN description VARCHAR(255) NULL AFTER name, ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE admins ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE blocks ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE TABLE clients (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  phone VARCHAR(20) NOT NULL UNIQUE,   -- solo dígitos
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
  MODIFY client_id INT NOT NULL, MODIFY code VARCHAR(12) NOT NULL, MODIFY end_time TIME NOT NULL, MODIFY price DECIMAL(8,2) NOT NULL,
  ADD UNIQUE KEY uq_appointments_code (code), ADD KEY idx_appt_date_time (date, time), ADD KEY idx_appt_client (client_id), ADD KEY idx_appt_status (status, date),
  ADD CONSTRAINT fk_appt_client FOREIGN KEY (client_id) REFERENCES clients(id);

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
