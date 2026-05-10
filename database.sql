-- ============================================================
--  TP3 - App de Hábitos Personales
--  Motor: MySQL  |  Importar desde phpMyAdmin
-- ============================================================

CREATE DATABASE IF NOT EXISTS habitos_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE habitos_db;

-- ============================================================
-- TABLA 1: usuarios
-- ============================================================
CREATE TABLE IF NOT EXISTS usuarios (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  nombre         VARCHAR(100)  NOT NULL,
  email          VARCHAR(150)  NOT NULL UNIQUE,
  password_hash  VARCHAR(255)  NOT NULL,
  rol            VARCHAR(20)   NOT NULL DEFAULT 'usuario',
  fecha_registro TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- TABLA 2: categorias
-- ============================================================
CREATE TABLE IF NOT EXISTS categorias (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  nombre      VARCHAR(100) NOT NULL UNIQUE,
  icono       VARCHAR(10)  NOT NULL DEFAULT '📌',
  descripcion VARCHAR(255)
);

-- ============================================================
-- TABLA 3: habitos
-- ============================================================
CREATE TABLE IF NOT EXISTS habitos (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  id_usuario    INT          NOT NULL,
  id_categoria  INT,
  nombre        VARCHAR(150) NOT NULL,
  descripcion   VARCHAR(255),
  frecuencia    VARCHAR(20)  NOT NULL DEFAULT 'diario',  -- diario / semanal
  racha_actual  INT          NOT NULL DEFAULT 0,
  activo        TINYINT(1)   NOT NULL DEFAULT 1,
  fecha_creacion TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_habito_usuario   FOREIGN KEY (id_usuario)   REFERENCES usuarios(id)   ON DELETE CASCADE,
  CONSTRAINT fk_habito_categoria FOREIGN KEY (id_categoria) REFERENCES categorias(id) ON DELETE SET NULL
);

-- ============================================================
-- TABLA 4: registros  (completaciones diarias)
-- ============================================================
CREATE TABLE IF NOT EXISTS registros (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  id_habito   INT  NOT NULL,
  id_usuario  INT  NOT NULL,
  fecha       DATE NOT NULL DEFAULT (CURRENT_DATE),
  nota        VARCHAR(255),
  CONSTRAINT fk_registro_habito  FOREIGN KEY (id_habito)  REFERENCES habitos(id)   ON DELETE CASCADE,
  CONSTRAINT fk_registro_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id)  ON DELETE CASCADE,
  CONSTRAINT uq_registro_dia     UNIQUE (id_habito, fecha)   -- solo 1 completación por día
);

-- ============================================================
-- PROCEDIMIENTO ALMACENADO
-- Completa un hábito para hoy: verifica que no esté ya
-- registrado, inserta el registro y actualiza la racha.
-- ============================================================
DELIMITER $$

CREATE PROCEDURE completar_habito(
  IN p_id_habito  INT,
  IN p_id_usuario INT,
  IN p_nota       VARCHAR(255)
)
BEGIN
  DECLARE v_ya_completado INT DEFAULT 0;
  DECLARE v_duenio        INT DEFAULT 0;

  -- Verificar que el hábito pertenece al usuario
  SELECT COUNT(*) INTO v_duenio
  FROM habitos
  WHERE id = p_id_habito AND id_usuario = p_id_usuario AND activo = 1;

  IF v_duenio = 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'El hábito no existe o no te pertenece';
  END IF;

  -- Verificar si ya fue completado hoy
  SELECT COUNT(*) INTO v_ya_completado
  FROM registros
  WHERE id_habito = p_id_habito AND fecha = CURRENT_DATE;

  IF v_ya_completado > 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Este hábito ya fue completado hoy';
  END IF;

  -- Insertar el registro de completación
  INSERT INTO registros (id_habito, id_usuario, fecha, nota)
  VALUES (p_id_habito, p_id_usuario, CURRENT_DATE, p_nota);

  -- Actualizar la racha
  UPDATE habitos SET racha_actual = racha_actual + 1
  WHERE id = p_id_habito;

END$$

DELIMITER ;

-- ============================================================
-- TRIGGER
-- Cuando se elimina un registro (ej: el usuario deshace una
-- completación), resta 1 a la racha del hábito correspondiente.
-- ============================================================
DELIMITER $$

CREATE TRIGGER trg_deshacer_racha
AFTER DELETE ON registros
FOR EACH ROW
BEGIN
  UPDATE habitos
  SET racha_actual = GREATEST(racha_actual - 1, 0)
  WHERE id = OLD.id_habito;
END$$

DELIMITER ;

-- ============================================================
-- DATOS DE EJEMPLO
-- ============================================================
INSERT INTO categorias (nombre, icono, descripcion) VALUES
  ('Salud',         '💪', 'Ejercicio, alimentación y bienestar físico'),
  ('Mente',         '🧠', 'Meditación, lectura y desarrollo mental'),
  ('Productividad', '⚡', 'Trabajo, estudio y gestión del tiempo'),
  ('Bienestar',     '🌿', 'Descanso, hidratación y autocuidado');

-- Los usuarios y sus hábitos se crean por la API
-- ============================================================
--  EJECUTAR EN phpMyAdmin sobre habitos_db
--  Solo agregar estas 2 tablas nuevas (no borrar las existentes)
-- ============================================================

USE habitos_db;

-- TABLA: notificaciones (avisos al padre cuando el hijo canjea)
CREATE TABLE IF NOT EXISTS notificaciones (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  id_destinatario  INT          NOT NULL,   -- el padre que recibe
  id_origen        INT          NOT NULL,   -- el hijo que canjeó
  mensaje          VARCHAR(255) NOT NULL,
  leida            TINYINT(1)   NOT NULL DEFAULT 0,
  creada_en        TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_noti_dest   FOREIGN KEY (id_destinatario) REFERENCES usuarios(id) ON DELETE CASCADE,
  CONSTRAINT fk_noti_origen FOREIGN KEY (id_origen)       REFERENCES usuarios(id) ON DELETE CASCADE
);