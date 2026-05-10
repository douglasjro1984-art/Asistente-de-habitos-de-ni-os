const db = require('../db');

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

module.exports = { getHijos };