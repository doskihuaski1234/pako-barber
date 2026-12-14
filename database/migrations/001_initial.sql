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
