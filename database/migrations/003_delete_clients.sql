ALTER TABLE appointments
  DROP FOREIGN KEY fk_appt_client,
  MODIFY client_id INT NULL,
  ADD CONSTRAINT fk_appt_client_set_null FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL;
