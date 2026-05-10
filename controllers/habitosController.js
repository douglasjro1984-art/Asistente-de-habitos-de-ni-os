const db = require('../db');

// ── GET /api/habitos ──────────────────────────────────────────
async function getAll(req, res) {
  try {
    const usuario = req.usuario;
    let query = '';
    let params = [];
    
    if (usuario.rol === 'padre') {
      // Padre ve hábitos que CREÓ, con puntos actuales del hijo
      query = `
        SELECT h.*, c.nombre AS categoria, c.icono,
               u.nombre AS asignado_a, u.avatar AS asignado_avatar, u.puntos AS puntos_hijo,
               (SELECT COUNT(*) FROM registros r WHERE r.id_habito = h.id AND r.fecha = CURRENT_DATE) AS completado_hoy
        FROM habitos h
        LEFT JOIN categorias c ON h.id_categoria = c.id
        LEFT JOIN usuarios u ON h.id_usuario_objetivo = u.id
        WHERE h.id_usuario_creador = ? AND h.activo = 1
        ORDER BY h.fecha_creacion DESC
      `;
      params = [usuario.id];
    } else {
      // Hijo ve hábitos asignados a ÉL
      query = `
        SELECT h.*, c.nombre AS categoria, c.icono,
               (SELECT COUNT(*) FROM registros r WHERE r.id_habito = h.id AND r.fecha = CURRENT_DATE AND r.id_usuario = ?) AS completado_hoy
        FROM habitos h
        LEFT JOIN categorias c ON h.id_categoria = c.id
        WHERE h.id_usuario_objetivo = ? AND h.activo = 1
        ORDER BY h.fecha_creacion DESC
      `;
      params = [usuario.id, usuario.id];
    }
    
    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (e) { 
    console.error(e); 
    res.status(500).json({ error: 'Error al obtener hábitos' }); 
  }
}

// ── GET /api/habitos/:id ──────────────────────────────────────
async function getOne(req, res) {
  try {
    const usuario = req.usuario;
    let query = '';
    let params = [];
    
    if (usuario.rol === 'padre') {
      query = `
        SELECT h.*, c.nombre AS categoria, c.icono
        FROM habitos h 
        LEFT JOIN categorias c ON h.id_categoria = c.id
        WHERE h.id = ? AND h.id_usuario_creador = ?
      `;
      params = [req.params.id, usuario.id];
    } else {
      query = `
        SELECT h.*, c.nombre AS categoria, c.icono
        FROM habitos h 
        LEFT JOIN categorias c ON h.id_categoria = c.id
        WHERE h.id = ? AND h.id_usuario_objetivo = ?
      `;
      params = [req.params.id, usuario.id];
    }
    
    const [rows] = await db.query(query, params);
    if (!rows.length) return res.status(404).json({ error: 'Hábito no encontrado' });
    res.json(rows[0]);
  } catch (e) { 
    console.error(e); 
    res.status(500).json({ error: 'Error al obtener hábito' }); 
  }
}

// ── POST /api/habitos ─────────────────────────────────────────
async function create(req, res) {
  const { nombre, descripcion, frecuencia, id_categoria, hora_limite, hora_inicio, puntos_recompensa, id_usuario_objetivo } = req.body;
  
  if (!nombre) return res.status(400).json({ error: 'El nombre es obligatorio' });
  if (!id_usuario_objetivo) return res.status(400).json({ error: 'Debes asignar esta misión a alguien' });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [r] = await conn.query(
      `INSERT INTO habitos 
       (id_usuario_creador, id_usuario_objetivo, nombre, descripcion, frecuencia, id_categoria, hora_limite, hora_inicio, puntos_recompensa) 
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [req.usuario.id, id_usuario_objetivo, nombre, descripcion || null, frecuencia || 'diario', id_categoria || null, hora_limite || '23:59:59', hora_inicio || '00:00:00', puntos_recompensa || 10]
    );

    await conn.commit();
    res.status(201).json({ mensaje: 'Misión creada', id: r.insertId });
  } catch (e) {
    await conn.rollback();
    res.status(400).json({ error: e.message || 'Error al crear misión' });
  } finally {
    conn.release();
  }
}

// ── PUT /api/habitos/:id ──────────────────────────────────────
async function update(req, res) {
  const { nombre, descripcion, frecuencia, id_categoria, hora_limite, hora_inicio, puntos_recompensa, id_usuario_objetivo } = req.body;
  
  try {
    const [r] = await db.query(`
      UPDATE habitos SET
        nombre = COALESCE(?, nombre),
        descripcion = COALESCE(?, descripcion),
        frecuencia = COALESCE(?, frecuencia),
        id_categoria = COALESCE(?, id_categoria),
        hora_limite = COALESCE(?, hora_limite),
        hora_inicio = COALESCE(?, hora_inicio),
        puntos_recompensa = COALESCE(?, puntos_recompensa),
        id_usuario_objetivo = COALESCE(?, id_usuario_objetivo)
      WHERE id = ? AND id_usuario_creador = ?
    `, [nombre, descripcion, frecuencia, id_categoria, hora_limite, hora_inicio, puntos_recompensa, id_usuario_objetivo, req.params.id, req.usuario.id]);

    if (!r.affectedRows) return res.status(404).json({ error: 'Hábito no encontrado' });
    res.json({ mensaje: 'Hábito actualizado' });
  } catch (e) { 
    console.error(e); 
    res.status(500).json({ error: 'Error al actualizar' }); 
  }
}

// ── DELETE /api/habitos/:id ────────────────────────────────────
async function remove(req, res) {
  try {
    const [r] = await db.query(
      'UPDATE habitos SET activo = 0 WHERE id = ? AND id_usuario_creador = ?',
      [req.params.id, req.usuario.id]
    );
    if (!r.affectedRows) return res.status(404).json({ error: 'Hábito no encontrado' });
    res.json({ mensaje: 'Hábito eliminado' });
  } catch (e) { 
    console.error(e); 
    res.status(500).json({ error: 'Error al eliminar' }); 
  }
}

// ── POST /api/habitos/completar ──────────────────────────────
async function completar(req, res) {
  const { id_habito, nota } = req.body;
  if (!id_habito) return res.status(400).json({ error: 'id_habito es requerido' });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    await conn.query('CALL completar_habito(?, ?, ?)', [id_habito, req.usuario.id, nota || null]);

    const [[user]] = await conn.query('SELECT puntos FROM usuarios WHERE id = ?', [req.usuario.id]);
    const nuevoNivel = Math.floor(user.puntos / 100) + 1;
    await conn.query('UPDATE usuarios SET nivel = ? WHERE id = ?', [nuevoNivel, req.usuario.id]);

    await conn.commit();

    res.status(201).json({ 
      mensaje: '¡Misión completada!',
      puntos_totales: user.puntos,
      nuevo_nivel: nuevoNivel
    });

  } catch (e) {
    await conn.rollback();
    console.error(e);
    res.status(400).json({ error: e.sqlMessage || e.message || 'Error al completar' });
  } finally {
    conn.release();
  }
}

// ── DELETE /api/habitos/registros/:id ────────────────────────
async function deshacerCompletacion(req, res) {
  const { motivo } = req.body;
  const conn = await db.getConnection();
  
  try {
    await conn.beginTransaction();

    // Obtener registro con información del hijo y hábito
    const [registro] = await conn.query(`
      SELECT r.*, u.id_padre, u.nombre AS nombre_hijo, h.puntos_recompensa, h.nombre AS nombre_habito
      FROM registros r
      JOIN usuarios u ON r.id_usuario = u.id
      JOIN habitos h ON r.id_habito = h.id
      WHERE r.id = ?
    `, [req.params.id]);

    if (!registro.length) {
      await conn.rollback();
      return res.status(404).json({ error: 'Registro no encontrado' });
    }

    const esPropietario = registro[0].id_usuario === req.usuario.id;
    const esPadre = registro[0].id_padre === req.usuario.id;

    if (!esPropietario && !esPadre) {
      await conn.rollback();
      return res.status(403).json({ error: 'No autorizado' });
    }

    // Guardar registro de penalización (opcional)
    if (motivo && esPadre) {
      console.log(`Padre ${req.usuario.nombre} eliminó registro de ${registro[0].nombre_hijo}: ${motivo}`);
    }

    // Borrar el registro
    await conn.query('DELETE FROM registros WHERE id = ?', [req.params.id]);

    // RESTAR los puntos del hábito al hijo
    const puntosARestar = registro[0].puntos_recompensa || 10;
    await conn.query('UPDATE usuarios SET puntos = GREATEST(0, puntos - ?) WHERE id = ?', 
      [puntosARestar, registro[0].id_usuario]);

    // Obtener puntos actualizados del hijo
    const [[user]] = await conn.query('SELECT puntos FROM usuarios WHERE id = ?', [registro[0].id_usuario]);

    await conn.commit();
    
    res.json({ 
      mensaje: 'Registro eliminado y puntos restados',
      puntos_restados: puntosARestar,
      puntos_restantes: user.puntos,
      nombre_hijo: registro[0].nombre_hijo
    });

  } catch (e) {
    await conn.rollback();
    console.error(e);
    res.status(500).json({ error: 'Error al eliminar' });
  } finally {
    conn.release();
  }
}

// ── GET /api/habitos/registros ──────────────────────────────
async function historial(req, res) {
  try {
    const usuario = req.usuario;
    let query = '';
    let params = [];
    
    if (usuario.rol === 'padre') {
      // Padre ve registros de TODOS sus hijos
      query = `
        SELECT r.id, r.fecha, r.nota, h.nombre AS habito, c.icono, h.puntos_recompensa, 
               u.nombre AS nombre_hijo, u.id AS id_hijo
        FROM registros r
        JOIN habitos h ON r.id_habito = h.id
        LEFT JOIN categorias c ON h.id_categoria = c.id
        JOIN usuarios u ON r.id_usuario = u.id
        WHERE u.id_padre = ?
        ORDER BY r.fecha DESC
        LIMIT 50
      `;
      params = [usuario.id];
    } else {
      // Hijo ve sus propios registros
      query = `
        SELECT r.id, r.fecha, r.nota, h.nombre AS habito, c.icono, h.puntos_recompensa
        FROM registros r
        JOIN habitos h ON r.id_habito = h.id
        LEFT JOIN categorias c ON h.id_categoria = c.id
        WHERE r.id_usuario = ?
        ORDER BY r.fecha DESC
        LIMIT 50
      `;
      params = [usuario.id];
    }
    
    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (e) { 
    console.error(e); 
    res.status(500).json({ error: 'Error al obtener historial' }); 
  }
}
// ── GET /api/habitos/categorias ─────────────────────────────
async function getCategorias(req, res) {
  try {
    const [rows] = await db.query('SELECT * FROM categorias ORDER BY nombre');
    res.json(rows);
  } catch (e) { 
    console.error(e); 
    res.status(500).json({ error: 'Error' }); 
  }
}

// ── POST /api/habitos/penalizar/:id ─────────────────────────
async function penalizar(req, res) {
  const { id } = req.params;
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    await conn.query('UPDATE habitos SET activo = 0 WHERE id = ? AND id_usuario_creador = ?', [id, req.usuario.id]);
    await conn.query('UPDATE usuarios SET puntos = GREATEST(0, puntos - 10) WHERE id = ?', [req.usuario.id]);

    const [[user]] = await conn.query('SELECT puntos FROM usuarios WHERE id = ?', [req.usuario.id]);
    await conn.commit();

    res.json({ mensaje: 'Misión fallida. -10 puntos', puntos_totales: user.puntos });
  } catch (e) {
    await conn.rollback();
    res.status(500).json({ error: e.message });
  } finally {
    conn.release();
  }
}

// ── GET /api/habitos/hijos ──────────────────────────────────
async function getHijos(req, res) {
  try {
    const [rows] = await db.query(
      'SELECT id, nombre, avatar, puntos FROM usuarios WHERE id_padre = ? AND rol = "hijo"',
      [req.usuario.id]
    );
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al obtener hijos' });
  }
}

module.exports = { getAll, getOne, create, update, remove, completar, deshacerCompletacion, historial, getCategorias, penalizar, getHijos };