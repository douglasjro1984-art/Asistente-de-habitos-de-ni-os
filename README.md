# ✅ TP3 – App de Hábitos Personales

Aplicación web full-stack: Node.js + Express + MySQL.

---

## Stack tecnológico

| Capa       | Tecnología                  |
|------------|-----------------------------|
| Backend    | Node.js 18+ + Express 4     |
| Base datos | MySQL + phpMyAdmin           |
| Auth       | JWT + bcryptjs              |
| Frontend   | HTML + CSS + Vanilla JS     |

---

## Instalación paso a paso

### 1. Descomprimir y entrar a la carpeta
```bash
cd tp3-habitos
```

### 2. Instalar dependencias
```bash
npm install
```

### 3. Crear el archivo `.env`
```bash
copy .env.example .env        # Windows
cp .env.example .env          # Mac / Linux
```

Editá `.env` con tus datos:
```env
PORT=3000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=          ← tu contraseña de MySQL (puede quedar vacío si no tenés)
DB_NAME=habitos_db
JWT_SECRET=cualquier_texto_largo_y_secreto
JWT_EXPIRES_IN=8h
```

### 4. Importar la base de datos en phpMyAdmin
1. Abrí phpMyAdmin → `http://localhost/phpmyadmin`
2. Creá una BD llamada `habitos_db` (collation: `utf8mb4_unicode_ci`)
3. Seleccioná la BD → pestañna **Importar** → elegí `database.sql` → **Continuar**

### 5. Iniciar el servidor
```bash
npm start
```
Deberías ver:
```
✅ MySQL conectado
🚀 http://localhost:3000
```

### 6. Abrir la app
```
http://localhost:3000
```
Registrá un usuario y empezá a agregar hábitos.

---

## Estructura del proyecto

```
tp3-habitos/
├── server.js                    # Punto de entrada
├── database.sql                 # Script completo de la BD
├── .env.example                 # Variables de entorno de ejemplo
├── package.json
├── db/index.js                  # Pool de conexiones MySQL
├── controllers/
│   ├── authController.js        # register + login
│   └── habitosController.js     # CRUD + SP + transacción
├── routes/
│   ├── auth.js
│   └── habitos.js
├── middleware/auth.js            # Verificación JWT
└── public/
    ├── index.html
    ├── style.css
    └── app.js
```

---

## Endpoints de la API

| Método | Ruta                           | Auth | Descripción                        |
|--------|--------------------------------|------|------------------------------------|
| POST   | /api/auth/register             | No   | Registrar usuario                  |
| POST   | /api/auth/login                | No   | Login → devuelve JWT               |
| GET    | /api/habitos                   | ✅   | Mis hábitos (con estado del día)   |
| GET    | /api/habitos/:id               | ✅   | Obtener un hábito                  |
| POST   | /api/habitos                   | ✅   | Crear hábito (transacción)         |
| PUT    | /api/habitos/:id               | ✅   | Editar hábito                      |
| DELETE | /api/habitos/:id               | ✅   | Eliminar hábito (soft delete)      |
| POST   | /api/habitos/completar         | ✅   | Completar hábito (Stored Procedure)|
| GET    | /api/habitos/registros         | ✅   | Historial de completaciones        |
| DELETE | /api/habitos/registros/:id     | ✅   | Deshacer completación (trigger)    |
| GET    | /api/habitos/categorias        | ✅   | Listar categorías                  |

---

## Base de datos

### Tablas
- **usuarios** – Datos de acceso y perfil
- **categorias** – Salud, Mente, Productividad, Bienestar
- **habitos** – Los hábitos de cada usuario (con racha y frecuencia)
- **registros** – Una fila por cada vez que se completa un hábito

### Procedimiento almacenado – `completar_habito`
Se invoca desde `POST /api/habitos/completar`. Recibe el ID del hábito, el ID del usuario y una nota opcional. Verifica que el hábito pertenezca al usuario y que no haya sido completado ya hoy (restricción UNIQUE en la tabla registros también lo garantiza). Si todo está bien, inserta el registro y suma 1 a `racha_actual` en la tabla `habitos`. Encapsula la lógica de negocio en la BD para garantizar consistencia.

### Trigger – `trg_deshacer_racha`
Se dispara automáticamente **AFTER DELETE en la tabla `registros`**. Cuando el usuario deshace una completación del día, el trigger resta 1 a la racha del hábito correspondiente (con `GREATEST` para que nunca quede negativa). El servidor no necesita hacer ese UPDATE manualmente; la BD lo resuelve sola.

### Transacción – creación de hábito
En `POST /api/habitos`, el controller obtiene una conexión dedicada del pool y ejecuta: `BEGIN → validar categoría (si se envió) → INSERT habito → COMMIT`. Si la categoría no existe o hay cualquier otro error, se ejecuta `ROLLBACK` y no se persiste nada. La respuesta HTTP devuelve el error al cliente.

---

## Preguntas Conceptuales

### 1. ¿Qué es un servidor web y cómo funciona el ciclo request-response?
Un servidor web es un programa que escucha en un puerto de red y atiende solicitudes HTTP. El ciclo es: el cliente (navegador) envía un request con método, URL y datos; el servidor lo recibe, ejecuta la lógica (consultar BD, validar token, calcular) y responde con un código de estado HTTP (200, 201, 404, 500…) y un cuerpo, generalmente JSON. En este proyecto, Express maneja ese ciclo definiendo handlers para cada ruta.

### 2. ¿Qué es Express y por qué usarlo en vez de Node.js puro?
Express es un framework minimalista sobre Node.js que abstrae el manejo de HTTP. Sin Express, habría que parsear manualmente la URL, el método, el body y los headers en cada request. Express provee un sistema de rutas declarativo (`router.get`, `router.post`), middlewares encadenables y manejo centralizado de errores. Reduce código repetitivo y hace el proyecto más organizado y mantenible.

### 3. ¿Qué es un JWT y cómo se diferencia de las sesiones en servidor?
JWT (JSON Web Token) es un string firmado con tres partes: header, payload y firma. El servidor lo genera al login y el cliente lo guarda en localStorage. En cada request protegido, el cliente lo envía en el header `Authorization: Bearer <token>`. El servidor solo verifica la firma criptográfica, sin consultar ninguna tabla de sesiones. Esto lo hace **stateless**: escala fácilmente con múltiples instancias porque no hay estado compartido en el servidor.

### 4. ¿Qué ventaja tiene un procedimiento almacenado sobre escribir el SQL desde Node?
El SP encapsula lógica de negocio dentro de la BD. En este proyecto, `completar_habito` verifica duplicados, inserta el registro y actualiza la racha en una sola llamada atómica. Si esa lógica estuviese en Node, múltiples requests simultáneos podrían producir inconsistencias (race conditions). Además, el plan de ejecución del SP se compila una sola vez, lo que mejora el rendimiento en operaciones frecuentes.

### 5. ¿Por qué son importantes las transacciones? Ejemplo de ROLLBACK.
Las transacciones garantizan atomicidad: o todas las operaciones se aplican, o ninguna. En `crear hábito`, se valida la categoría y luego se inserta. Si el INSERT falla (nombre demasiado largo, categoría eliminada entre la validación y la inserción), el ROLLBACK deja la BD exactamente como estaba. Sin transacción, podría insertarse un hábito con datos inconsistentes o quedar un cambio parcial que corrompe la integridad referencial.

### 6. ¿Qué es un trigger? Describe el trigger implementado.
Un trigger es una acción automática que la BD ejecuta ante un evento (INSERT, UPDATE o DELETE) sin que el código del servidor lo invoque. El trigger `trg_deshacer_racha` se dispara **AFTER DELETE en `registros`**: cuando se borra una completación, ejecuta `UPDATE habitos SET racha_actual = GREATEST(racha_actual - 1, 0)`. Esto garantiza que la racha siempre refleje los registros reales, sin importar cómo o desde dónde se eliminen.
