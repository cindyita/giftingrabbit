-- Gifting Rabbit: tablas para la API de la app móvil.
-- Córrela una sola vez en la base de datos (phpMyAdmin > SQL).

-- Sesiones de la app (se guarda solo el hash SHA-256 del token)
CREATE TABLE IF NOT EXISTS SYS_API_TOKENS (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_user INT NOT NULL,
    token_hash CHAR(64) NOT NULL,
    timestamp_create DATETIME NOT NULL,
    last_used DATETIME NULL,
    expiration_date DATETIME NOT NULL,
    UNIQUE KEY uq_token_hash (token_hash),
    KEY idx_user (id_user)
);

-- Intentos por IP para login, registro, etc. (la app no usa reCAPTCHA)
CREATE TABLE IF NOT EXISTS REG_API_ATTEMPTS (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ip VARCHAR(45) NOT NULL,
    action VARCHAR(40) NOT NULL,
    timestamp_create DATETIME NOT NULL,
    KEY idx_ip_action_time (ip, action, timestamp_create)
);
