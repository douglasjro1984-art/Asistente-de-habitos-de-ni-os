require('dotenv').config();

const express = require('express');
const path    = require('path');
const app     = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth',    require('./routes/auth'));
app.use('/api/habitos', require('./routes/habitos'));
app.use('/api/tienda', require('./routes/tienda'));

// ELIMINA CUALQUIER LÍNEA QUE DIGA app.use('/api/usuarios', ...)

// Cualquier otra ruta devuelve el frontend
app.get('*', (_req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'index.html'))
);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 http://localhost:${PORT}`));