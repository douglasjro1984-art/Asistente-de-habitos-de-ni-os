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
