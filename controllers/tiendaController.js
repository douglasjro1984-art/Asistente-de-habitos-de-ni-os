const db = require('../db/connection'); // ajustá el path a tu conexión MySQL

// ── POST /api/tienda/comprar ─────────────────────────────
// El hijo canjea un premio. Se guarda en compras y se notifica al padre.
exports.comprar = async (req, res) => {
  const { item, precio } = req.body;
  const idHijo = req.usuario.id;

  if (!item || !precio) return res.status(400).json({ error: 'Faltan datos' });

  try {
    // 1. Verificar puntos del hijo
    const [[hijo]] = await db.query(
      'SELECT id, nombre, puntos FROM usuarios WHERE id = ?', [idHijo]
    );
    if (!hijo) return res.status(404).json({ error: 'Usuario no encontrado' });
    if (hijo.puntos < precio) return res.status(400).json({ error: 'No tenés suficientes puntos' });

    // 2. Descontar puntos
    await db.query('UPDATE usuarios SET puntos = puntos - ? WHERE id = ?', [precio, idHijo]);

    // 3. Guardar en tabla compras
    await db.query(
      'INSERT INTO compras (id_usuario, item_nombre, puntos_costo) VALUES (?, ?, ?)',
      [idHijo, item, precio]
    );

    // 4. Buscar el padre vinculado al hijo
    const [[vinc]] = await db.query(
      'SELECT id_padre FROM vinculaciones WHERE id_hijo = ? LIMIT 1', [idHijo]
    );

    // 5. Guardar notificación para el padre (si existe)
    if (vinc?.id_padre) {
      await db.query(
        `INSERT INTO notificaciones (id_destinatario, id_origen, mensaje, leida)
         VALUES (?, ?, ?, 0)`,
        [
          vinc.id_padre,
          idHijo,
          `🎁 ${hijo.nombre} canjeó: ${item} (${precio} pts)`
        ]
      );
    }

    // 6. Devolver puntos restantes
    const puntosRestantes = hijo.puntos - precio;
    return res.json({
      ok: true,
      puntos_restantes: puntosRestantes,
      mensaje_hijo: `¡Felicidades! Has canjeado: ${item}. Te quedan ${puntosRestantes} puntos.`
    });

  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Error en el servidor' });
  }
};

// ── GET /api/tienda/notificaciones ───────────────────────
// El padre consulta sus notificaciones no leídas.
exports.notificaciones = async (req, res) => {
  const idPadre = req.usuario.id;
  try {
    const [rows] = await db.query(
      `SELECT n.id, n.mensaje, n.creada_en, u.nombre AS nombre_hijo, u.avatar
       FROM notificaciones n
       JOIN usuarios u ON u.id = n.id_origen
       WHERE n.id_destinatario = ? AND n.leida = 0
       ORDER BY n.creada_en DESC`,
      [idPadre]
    );
    return res.json(rows);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Error en el servidor' });
  }
};

// ── PUT /api/tienda/notificaciones/leer ──────────────────
// Marca todas las notificaciones del padre como leídas.
exports.marcarLeidas = async (req, res) => {
  const idPadre = req.usuario.id;
  try {
    await db.query(
      'UPDATE notificaciones SET leida = 1 WHERE id_destinatario = ?', [idPadre]
    );
    return res.json({ ok: true });
  } catch (e) {
    return res.status(500).json({ error: 'Error en el servidor' });
  }
};
