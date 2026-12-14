ALTER TABLE clients
  ADD COLUMN booking_code_hash CHAR(64) NULL,
  ADD UNIQUE KEY uq_clients_booking_code_hash (booking_code_hash);
