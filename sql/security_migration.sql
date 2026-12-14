-- Gifting Rabbit: migración para guardar contraseñas con password_hash()
-- Córrela una sola vez en la base de datos (phpMyAdmin > SQL).
-- Mientras no se ejecute, el código sigue guardando md5 para no truncar contraseñas.
-- Las contraseñas md5 existentes se convierten solas cuando cada usuario inicia sesión.

ALTER TABLE SYS_USER MODIFY password VARCHAR(255);
