const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const db     = require('../db');

async function register(req, res) {
  const { nombre, email, password, rol, avatar, id_padre } = req.body;
  
  if (!nombre || !email || !password)
    return res.status(400).json({ error: 'Todos los campos son obligatorios' });

  try {
    const [existe] = await db.query('SELECT id FROM usuarios WHERE email = ?', [email]);
    if (existe.length) return res.status(409).json({ error: 'El email ya está registrado' });

    const hash = await bcrypt.hash(password, 10);
    const rolFinal = rol || 'hijo';
    const avatarFinal = avatar || '😊';
    
    let padreId = null;
    if (rolFinal === 'hijo' && id_padre) {
      const [padre] = await db.query('SELECT id FROM usuarios WHERE id = ? AND rol = "padre"', [id_padre]);
      if (padre.length) padreId = id_padre;
    }
    
    const [r] = await db.query(
      'INSERT INTO usuarios (nombre, email, password_hash, rol, avatar, id_padre, puntos, nivel) VALUES (?,?,?,?,?,?,0,1)',
      [nombre, email, hash, rolFinal, avatarFinal, padreId]
    );
    
    // DEVOLVER EL ID CREADO
    res.status(201).json({ mensaje: 'Usuario creado', id: r.insertId });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al registrar' });
  }
}

async function login(req, res) {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ error: 'Email y contraseña requeridos' });

  try {
    const [rows] = await db.query('SELECT * FROM usuarios WHERE email = ?', [email]);
    if (!rows.length) return res.status(401).json({ error: 'Credenciales incorrectas' });

    const u = rows[0];
    if (!(await bcrypt.compare(password, u.password_hash)))
      return res.status(401).json({ error: 'Credenciales incorrectas' });

    const token = jwt.sign(
      { id: u.id, nombre: u.nombre, email: u.email, rol: u.rol },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );
    
    res.json({ 
      token, 
      usuario: { 
        id: u.id, 
        nombre: u.nombre, 
        email: u.email, 
        rol: u.rol,
        avatar: u.avatar,
        puntos: u.puntos,
        nivel: u.nivel,
        id_padre: u.id_padre
      } 
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al iniciar sesión' });
  }
}

module.exports = { register, login };