// ═══════════════════════════════════════════════════
//  HábitosApp – app.js 
// ═══════════════════════════════════════════════════
let puntosHijoActual = 0;
let nombreHijoActual = '';
// ── Helpers fetch ────────────────────────────────────
function getToken()   { return localStorage.getItem('token'); }
function getUsuario() { return JSON.parse(localStorage.getItem('usuario') || 'null'); }
function esPadre() { 
  const u = getUsuario(); 
  return u?.rol === 'padre' || u?.rol === 'admin'; 
}
async function api(path, opts = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = 'Bearer ' + token;
  const res  = await fetch(path, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) { clearSession(); ir('login'); throw new Error('Sesión expirada'); }
  if (!res.ok) throw new Error(data.error || 'Error en el servidor');
  return data;
}

// ── Rangos ───────────────────────────────────────────
function obtenerRango(puntos) {
  if (puntos < 100)  return { nombre: 'NOOB',   color: '#ADADB5' };
  if (puntos < 500)  return { nombre: 'PRO',    color: '#00A2FF' };
  if (puntos < 1000) return { nombre: 'HACKER', color: '#00E676' };
  return                    { nombre: 'LEGEND', color: '#FF3D00' };
}

// ── Voz ──────────────────────────────────────────────
const asistenteVoz = {
  reproducirEfecto(tipo) {
    const sonidos = {
      coin:    'https://www.myinstants.com/media/sounds/roblox-coin-sound.mp3',
      levelup: 'https://www.myinstants.com/media/sounds/roblox-level-up-sound.mp3'
    };
    const audio = new Audio(sonidos[tipo]);
    audio.volume = 0.5;
    audio.play().catch(() => {});
  },
  reproducir(texto) {
    window.speechSynthesis.cancel();
    const msg = new SpeechSynthesisUtterance(texto);
    msg.lang = 'es-AR'; msg.pitch = 1.4; msg.rate = 1.1;
    window.speechSynthesis.speak(msg);
  },
  async leerHabitos() {
    try {
      const habitos = await api('/api/habitos');
      const u = getUsuario();
      if (esPadre()) {
        const total = habitos.length;
        const hechas = habitos.filter(h => Number(h.completado_hoy) === 1).length;
        this.reproducir(`Hola padre ${u?.nombre}. Tus hijos tienen ${total} misiones. ${hechas} completadas hoy. ¡Seguí de cerca su progreso!`);
      } else {
        const pendientes = habitos.filter(h => Number(h.completado_hoy) === 0);
        let msg = `¡Hola ${u?.nombre}! Tenés ${u?.puntos || 0} puntos. `;
        msg += pendientes.length
          ? `Misiones pendientes: ${pendientes.map(h => h.nombre).join(', ')}. ¡Vamos!`
          : '¡No tenés misiones pendientes. Sos una leyenda!';
        this.reproducir(msg);
      }
    } catch(e) { console.error(e); }
  }
};

// ── UI helpers ───────────────────────────────────────
function showErr(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg; el.className = 'alert';
  setTimeout(() => el.className = 'alert hidden', 5000);
}
function showOk(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg; el.className = 'alert ok';
  setTimeout(() => el.className = 'alert ok hidden', 4000);
}
function clearSession() {
  localStorage.removeItem('token');
  localStorage.removeItem('usuario');
}
function actualizarPuntosUI(puntos) {
  const display = document.getElementById('display-puntos');
  if (!display) return;
  if (esPadre()) {
    // El padre ve los puntos del hijo, no los propios
    const rango = obtenerRango(puntosHijoActual);
    display.innerHTML = puntosHijoActual > 0
      ? `<span style="color:${rango.color}">👤 ${nombreHijoActual}: ⭐ ${puntosHijoActual} pts (${rango.nombre})</span>`
      : `<span style="color:#aaa">👤 Seleccioná un hijo</span>`;
  } else {
    const rango = obtenerRango(puntos);
    display.innerHTML = `<span style="color:${rango.color}">⭐ ${puntos || 0} pts (${rango.nombre})</span>`;
    display.classList.remove('animate-points');
    void display.offsetWidth;
    display.classList.add('animate-points');
  }
}
function lanzarCelebracion() {
  asistenteVoz.reproducirEfecto('levelup');
  document.body.style.backgroundColor = '#2ecc71';
  setTimeout(() => document.body.style.backgroundColor = '', 1000);
}

// ── Emoji Picker ─────────────────────────────────────
const EMOJIS = [
  '😊','😎','🤩','🥳','😜','🐱','🐶','🐸','🦊','🐼',
  '🦁','🐯','🦄','🐲','🚀','⚡','🌟','🔥','🎮','🎯'
];

function initEmojiPicker() {
  const grid = document.getElementById('emoji-grid');
  if (!grid) return;
  grid.innerHTML = EMOJIS.map(e =>
    `<button type="button" class="emoji-opt" data-emoji="${e}">${e}</button>`
  ).join('');

  grid.querySelectorAll('.emoji-opt').forEach(btn => {
    btn.addEventListener('click', () => {
      grid.querySelectorAll('.emoji-opt').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      document.getElementById('r-avatar').value = btn.dataset.emoji;
    });
  });
  grid.querySelector('.emoji-opt')?.click();
}

// Mostrar/ocultar campos según rol (AMBOS pueden elegir avatar)
function toggleEmojiPicker() {
  const rol = document.getElementById('r-rol')?.value;
  const bloqueEmoji = document.getElementById('bloque-emoji');
  const bloqueCodigo = document.getElementById('bloque-codigo-padre');
  
  // Ambos (padre e hijo) pueden elegir avatar
  if (bloqueEmoji) bloqueEmoji.style.display = 'block';
  if (bloqueCodigo) bloqueCodigo.style.display = rol === 'hijo' ? 'block' : 'none';
}

// ── Navegación ───────────────────────────────────────
function ir(vista) {
  if (vista === 'nuevo' && !esPadre()) { ir('habitos'); return; }

  document.querySelectorAll('section.page, section.center-wrap').forEach(s => s.classList.add('hidden'));
  document.getElementById('navbar').classList.add('hidden');

  const section = document.getElementById('v-' + vista);
  if (section) section.classList.remove('hidden');

  // Voz al abrir login
  if (vista === 'login') {
    setTimeout(() => {
      asistenteVoz.reproducir('¡Hola! Bienvenido a tu asistente de hábitos. Iniciá sesión para continuar.');
    }, 500);
  }

  if (vista !== 'login' && vista !== 'registro') {
    const navbar = document.getElementById('navbar');
    navbar.classList.remove('hidden');

    const u = getUsuario();

    const navavatar = document.getElementById('nav-avatar');
    if (navavatar) navavatar.textContent = u?.avatar || '';

    const rolBadge = document.getElementById('rol-usuario');
    if (rolBadge) rolBadge.textContent = u?.rol?.toUpperCase() || '';

    const padreInfo = document.getElementById('padre-id-info');
    if (padreInfo && u?.rol === 'padre') {
      padreInfo.textContent = `📋 ID: ${u.id}`;
      padreInfo.classList.remove('hidden');
    } else if (padreInfo) {
      padreInfo.classList.add('hidden');
    }

    const btnNuevo = document.getElementById('nav-nuevo');
    if (btnNuevo) btnNuevo.style.display = (esPadre() || u?.rol === 'admin') ? 'inline-block' : 'none';

    actualizarPuntosUI(u?.puntos || 0);
  }

  if (vista === 'nuevo') {
    resetForm();
    cargarCategoriasEnForm();
    if (esPadre()) {
      document.getElementById('grupo-asignacion')?.classList.remove('hidden');
      cargarHijosVinculados();
    }
  } else if (vista === 'habitos') {
    cargarHabitos();
  } else if (vista === 'historial') {
    cargarHistorial();
  } else if (vista === 'tienda') {
    cargarTienda(); // ← fix: era asignarEventosTienda (no existía)
  }

}

// ── AUTH ─────────────────────────────────────────────
async function login() {
  try {
    const d = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email:    document.getElementById('l-email').value.trim(),
        password: document.getElementById('l-password').value
      })
    });
    localStorage.setItem('token',   d.token);
    localStorage.setItem('usuario', JSON.stringify(d.usuario));
    const u = d.usuario;
    const saludo = u.rol === 'padre'
      ? `¡Hola Padre ${u.nombre}! Bienvenido a tu asistente de hábitos. Podés ver y asignar misiones a tus hijos.`
      : `¡Hola ${u.nombre}! Bienvenido de vuelta. Revisá tus misiones y seguí sumando puntos. ¡Vamos!`;
    setTimeout(() => asistenteVoz.reproducir(saludo), 400);
    ir('habitos');
  } catch(e) { showErr('err-login', e.message); }
}

async function registrar() {
  try {
    const nombre     = document.getElementById('r-nombre').value.trim();
    const email      = document.getElementById('r-email').value.trim();
    const password   = document.getElementById('r-password').value;
    const rol        = document.getElementById('r-rol').value;
    const avatar     = document.getElementById('r-avatar').value || '😊';
    const idPadre    = document.getElementById('r-codigo-padre')?.value || null;

    if (!nombre || !email || !password) throw new Error('Completá todos los datos');

    const body = { nombre, email, password, rol, avatar };
    if (rol === 'hijo' && idPadre && idPadre !== '') {
      body.id_padre = parseInt(idPadre);
    }

    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    
    // Mostrar mensaje con ID si es padre
    if (rol === 'padre') {
      showOk('ok-reg', `✅ ¡Cuenta creada! Tu ID es ${data.id}. ¡Compartilo con tus hijos!`);
    } else {
      showOk('ok-reg', '✅ ¡Cuenta creada! Ya podés entrar.');
    }
    
    setTimeout(() => ir('login'), 2000);
  } catch(e) { showErr('err-reg', e.message); }
}

function logout() { clearSession(); ir('login'); }

// ── HÁBITOS ──────────────────────────────────────────
let hijoSeleccionado = null;

async function cargarHabitos() {
  const el = document.getElementById('lista-habitos');
  if (!el) return;

  const fechaEl = document.getElementById('fecha-hoy');
  if (fechaEl) fechaEl.textContent = new Date().toLocaleDateString('es-AR', { weekday:'long', day:'numeric', month:'long' });

  try {
    const habitos = await api('/api/habitos');
    const padre   = esPadre();
    const usuario = getUsuario();

    if (!habitos.length) {
      el.innerHTML = '<p class="empty muted">No hay misiones asignadas aún.</p>';
      // Si es padre, mostrar mensaje sin puntos
      if (padre) {
        actualizarPuntosUI(0);
      }
      return;
    }

    // Si es padre y hay hábitos, guardar puntos del primer hijo
    if (padre && habitos.length > 0 && habitos[0].puntos_hijo !== undefined) {
      puntosHijoActual = habitos[0].puntos_hijo;
      nombreHijoActual = habitos[0].asignado_a || 'Hijo';
      
      // Mostrar puntos del hijo en el navbar
      const display = document.getElementById('display-puntos');
      if (display) {
        const rango = obtenerRango(puntosHijoActual);
        display.innerHTML = `<span style="color:${rango.color}">👤 ${nombreHijoActual}: ⭐ ${puntosHijoActual} pts (${rango.nombre})</span>`;
      }
    } else if (!padre) {
      // Si es hijo, mostrar sus propios puntos
      actualizarPuntosUI(usuario?.puntos || 0);
    }

    el.innerHTML = habitos.map(h => {
      const hecho = Number(h.completado_hoy) === 1;
      const pts   = h.puntos_recompensa || 10;

      return `
      <div class="hcard ${hecho ? 'done' : ''}">
        <div class="hcard-top">
          <span class="hcard-icon">${h.icono || '📌'}</span>
          <div>
            <h3>${h.nombre}</h3>
            ${padre && h.asignado_a ? `<small class="muted">👤 ${h.asignado_a}</small>` : ''}
          </div>
        </div>
        <p class="desc">${h.descripcion || ''}</p>
        <div class="hcard-footer">
          <span class="pts-badge">⭐ +${pts} pts</span>
          <div class="actions">
            ${padre
              ? /* El padre solo edita/borra, nunca completa */`
                <button class="btn-sm btn-edit" data-id="${h.id}">✏️ Editar</button>
                <button class="btn-sm btn-del"  data-id="${h.id}">🗑️ Borrar</button>`
              : /* El hijo completa */hecho
                ? `<button class="btn-sm btn-done" disabled>✔ Completado</button>`
                : `<button class="btn-sm btn-complete" data-id="${h.id}">✅ ¡Listo!</button>`
            }
          </div>
        </div>
      </div>`;
    }).join('');

    asignarEventosTarjetas();
  } catch(e) { showErr('err-habitos', e.message); }
}

async function cargarSelectorHijos() {
  try {
    const hijos = await api('/api/habitos/hijos');
    const sel = document.getElementById('selector-hijo');
    if (sel && hijos.length > 0) {
      sel.innerHTML = '<option value="">-- Seleccionar hijo --</option>' + 
        hijos.map(h => `<option value="${h.id}">${h.avatar || '👤'} ${h.nombre} (${h.puntos} pts)</option>`).join('');
      sel.classList.remove('hidden');
      sel.addEventListener('change', () => cargarHabitosPorHijo(sel.value));
    }
  } catch(e) { console.error(e); }
}

async function cargarHabitosPorHijo(idHijo) {
  if (!idHijo) return;
  try {
    const habitos = await api(`/api/habitos?hijo=${idHijo}`);
    // Mostrar hábitos del hijo seleccionado
    // Actualizar puntos en navbar
  } catch(e) { console.error(e); }
}
function asignarEventosTarjetas() {
  document.querySelectorAll('.btn-complete').forEach(btn =>
    btn.addEventListener('click', () => completar(btn.dataset.id))
  );
  document.querySelectorAll('.btn-edit').forEach(btn =>
    btn.addEventListener('click', () => editarHabito(btn.dataset.id))
  );
  document.querySelectorAll('.btn-del').forEach(btn =>
    btn.addEventListener('click', () => eliminarHabito(btn.dataset.id))
  );
}

async function completar(idHabito) {
  try {
    const r = await api('/api/habitos/completar', {
      method: 'POST',
      body: JSON.stringify({ id_habito: idHabito })
    });

    let u = getUsuario() || {};
    const nivelAnterior = u.nivel || 1;
    u.puntos = r.puntos_totales;
    u.nivel  = r.nuevo_nivel;
    localStorage.setItem('usuario', JSON.stringify(u));

    // Si es padre, actualizar puntos del hijo guardados
    if (esPadre()) {
      puntosHijoActual = r.puntos_totales;
      const display = document.getElementById('display-puntos');
      if (display) {
        const rango = obtenerRango(puntosHijoActual);
        display.innerHTML = `<span style="color:${rango.color}">👤 ${nombreHijoActual}: ⭐ ${puntosHijoActual} pts (${rango.nombre})</span>`;
      }
    }

    asistenteVoz.reproducirEfecto('coin');
    if (u.nivel > nivelAnterior) {
      lanzarCelebracion();
      asistenteVoz.reproducir(`¡BRUTAL! Subiste al nivel ${u.nivel}.`);
    } else {
      asistenteVoz.reproducir('¡Misión cumplida! Sigue adelante por mas misiones animo.');
    }

    actualizarPuntosUI(u.puntos);
    cargarHabitos();
  } catch(e) { alert('❌ ' + e.message); }
}

async function eliminarHabito(id) {
  if (!confirm('¿Eliminar esta misión?')) return;
  try { await api('/api/habitos/' + id, { method: 'DELETE' }); cargarHabitos(); }
  catch(e) { alert('Error: ' + e.message); }
}

async function editarHabito(id) {
  try {
    await cargarCategoriasEnForm();
    const h = await api('/api/habitos/' + id);
    document.getElementById('form-titulo').textContent   = 'Editar Hábito';
    document.getElementById('f-id').value                = h.id;
    document.getElementById('f-nombre').value            = h.nombre;
    document.getElementById('f-descripcion').value       = h.descripcion || '';
    document.getElementById('f-frecuencia').value        = h.frecuencia;
    document.getElementById('f-puntos').value            = h.puntos_recompensa || 10;
    document.getElementById('f-hora-inicio').value       = h.hora_inicio?.substring(0, 5) || '08:00';
    document.getElementById('f-hora-limite').value       = h.hora_limite?.substring(0, 5)  || '23:59';
    if (h.id_categoria) document.getElementById('f-categoria').value = h.id_categoria;
    ir('nuevo');
  } catch(e) { alert('Error: ' + e.message); }
}

async function guardarHabito() {
  const id     = document.getElementById('f-id').value;
  const u      = getUsuario();
  const body   = {
    nombre:              document.getElementById('f-nombre').value.trim(),
    descripcion:         document.getElementById('f-descripcion').value.trim(),
    frecuencia:          document.getElementById('f-frecuencia').value,
    id_categoria:        document.getElementById('f-categoria').value || null,
    puntos_recompensa:   parseInt(document.getElementById('f-puntos').value) || 10,
    hora_inicio:         document.getElementById('f-hora-inicio').value,
    hora_limite:         document.getElementById('f-hora-limite').value,
    id_usuario_objetivo: esPadre()
      ? document.getElementById('f-hijo-asignado').value
      : u.id
  };
  if (!body.nombre) { showErr('err-form', 'El nombre es obligatorio'); return; }
  try {
    await api(id ? `/api/habitos/${id}` : '/api/habitos', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(body)
    });
    ir('habitos');
  } catch(e) { showErr('err-form', e.message); }
}

function resetForm() {
  document.getElementById('form-titulo').textContent = 'Nuevo Hábito';
  ['f-id','f-nombre','f-descripcion'].forEach(id => {
    const el = document.getElementById(id); if (el) el.value = '';
  });
  document.getElementById('f-frecuencia').value  = 'diario';
  document.getElementById('f-puntos').value      = '10';
  document.getElementById('f-hora-inicio').value = '08:00';
  document.getElementById('f-hora-limite').value = '23:59';
}

async function cargarCategoriasEnForm() {
  try {
    const cats = await api('/api/habitos/categorias');
    const sel  = document.getElementById('f-categoria');
    if (sel) sel.innerHTML = '<option value="">Sin categoría</option>'
      + cats.map(c => `<option value="${c.id}">${c.icono} ${c.nombre}</option>`).join('');
  } catch {}
}

async function cargarHijosVinculados() {
  try {
    const hijos = await api('/api/habitos/hijos');
    const sel   = document.getElementById('f-hijo-asignado');
    if (sel) sel.innerHTML = hijos.length
      ? hijos.map(h => `<option value="${h.id}">${h.avatar || '🧒'} ${h.nombre}</option>`).join('')
      : '<option value="">— Sin hijos vinculados —</option>';
  } catch(e) { console.error('Error cargando hijos:', e); }
}

// ── HISTORIAL ────────────────────────────────────────
async function cargarHistorial() {
  const el = document.getElementById('lista-historial');
  if (!el) return;
  el.innerHTML = '<p class="empty muted">Cargando…</p>';
  try {
    const regs = await api('/api/habitos/registros');
    const usuario = getUsuario();
    const esPadre = usuario?.rol === 'padre';
    
    if (!regs.length) { 
      el.innerHTML = '<p class="empty">Aún no hay registros de misiones completadas.</p>'; 
      return; 
    }
    
    el.innerHTML = regs.map(r => `
      <div class="rcard">
        <p class="fecha">📅 ${new Date(r.fecha).toLocaleDateString('es-AR')}</p>
        <h4>${r.icono || '📌'} ${r.habito}</h4>
        <p class="nota">+${r.puntos_recompensa || 10} puntos</p>
        ${esPadre ? `<p class="nota">👤 Hijo: ${r.nombre_hijo}</p>` : ''}
        ${esPadre ? `<button class="btn-sm btn-del-registro" data-id="${r.id}" data-usuario="${r.id_hijo}" style="background:#ff4444; color:white; margin-top:8px;">🗑️ Borrar</button>` : ''}
      </div>
    `).join('');
    
    if (esPadre) {
      document.querySelectorAll('.btn-del-registro').forEach(btn => {
        btn.addEventListener('click', () => eliminarRegistro(btn.dataset.id, btn.dataset.usuario));
      });
    }
    
  } catch(e) { 
    el.innerHTML = `<p class="empty" style="color:red">${e.message}</p>`; 
  }
}

async function eliminarRegistro(idRegistro, idUsuario) {
  const nombreHijo = prompt('¿Motivo de la eliminación? (Ej: "No completó la tarea")', 'Tarea no completada');
  if (!confirm('¿Eliminar este registro? Se RESTARÁN los puntos al hijo.')) return;
  
  try {
    const r = await api(`/api/habitos/registros/${idRegistro}`, { 
      method: 'DELETE',
      body: JSON.stringify({ motivo: nombreHijo })
    });
    
    alert(`✅ Registro eliminado. Se restaron ${r.puntos_restados} puntos a ${r.nombre_hijo}.`);
    
    // Si el hijo es el usuario actual, actualizar sus puntos
    const usuario = getUsuario();
    if (usuario.id == idUsuario) {
      usuario.puntos = r.puntos_restantes;
      localStorage.setItem('usuario', JSON.stringify(usuario));
      actualizarPuntosUI(usuario.puntos);
    }
    
    cargarHistorial();
    cargarHabitos();
  } catch(e) { 
    alert('Error: ' + e.message); 
  }
}

// ── TIENDA ───────────────────────────────────────────
// Premios en memoria (en producción vendrían de la API)
let premiosDisponibles = JSON.parse(localStorage.getItem('premios') || 'null') || [
  { id: 1, nombre: "🎬 Película",           precio: 100 },
  { id: 2, nombre: "🎮 1 Hora Videojuegos", precio: 200 },
  { id: 3, nombre: "🍕 Cena Especial",      precio: 300 },
  { id: 4, nombre: "🎁 Sorpresa Misteriosa",precio: 500 },
  { id: 5, nombre: "🚀 Paseo al Parque",    precio: 800 }
];

function guardarPremios() {
  localStorage.setItem('premios', JSON.stringify(premiosDisponibles));
}

async function comprarItem(nombre, precio) {
  const u = getUsuario();
  if ((u?.puntos || 0) < precio) {
    const msg = `No tenés suficientes puntos. Necesitás ${precio} y tenés ${u?.puntos || 0}. Completá más misiones.`;
    asistenteVoz.reproducir(msg);
    alert(`❌ ${msg}`);
    return;
  }
  if (!confirm(`¿Canjear ${precio} pts por: ${nombre}?`)) return;
  try {
    const r = await api('/api/tienda/comprar', {
      method: 'POST',
      body: JSON.stringify({ item: nombre, precio })
    });
    u.puntos = r.puntos_restantes;
    localStorage.setItem('usuario', JSON.stringify(u));
    actualizarPuntosUI(u.puntos);
    const msgExito = `¡Felicidades! Canjeaste ${nombre}. Te quedan ${u.puntos} puntos.`;
    asistenteVoz.reproducir(msgExito);
    alert(`✅ ${msgExito}`);
    cargarTienda();
  } catch(e) {
    asistenteVoz.reproducir('Error al canjear: ' + e.message);
    alert('❌ ' + e.message);
  }
}

function cargarTienda() {
  const grid = document.querySelector('#v-tienda .tienda-grid');
  if (!grid) return;

  if (esPadre()) {
    // ── VISTA PADRE: gestionar premios ──
    grid.innerHTML = `
      <div class="admin-premios" style="grid-column:1/-1;">
        <h3 style="margin-bottom:1rem;">🎁 Gestionar Premios</h3>
        <div style="display:flex;gap:.6rem;flex-wrap:wrap;margin-bottom:1rem;">
          <input id="nuevo-premio-nombre" type="text" placeholder="Nombre del premio" style="flex:1;min-width:160px;border:2px solid #000;padding:8px;border-radius:8px;font-family:'Luckiest Guy',cursive;">
          <input id="nuevo-premio-precio" type="number" placeholder="Puntos" min="1" style="width:100px;border:2px solid #000;padding:8px;border-radius:8px;font-family:'Luckiest Guy',cursive;">
          <button onclick="agregarPremio()" class="btn-primary" style="width:auto;padding:.5rem 1rem;">➕ Agregar</button>
        </div>
        <div id="lista-premios-admin" style="display:flex;flex-direction:column;gap:.5rem;"></div>
      </div>`;
    renderListaPremiosAdmin();
    asistenteVoz.reproducir(`Modo administrador. Tenés ${premiosDisponibles.length} premios configurados. Podés agregar o eliminar premios para tus hijos.`);
  } else {
    // ── VISTA HIJO: comprar premios ──
    const u = getUsuario();
    const puntos = u?.puntos || 0;
    grid.innerHTML = premiosDisponibles.map(p => `
      <div class="item-roblox">
        <div style="font-size:48px;">${p.nombre.split(' ')[0]}</div>
        <h4>${p.nombre}</h4>
        <p>⭐ ${p.precio} pts</p>
        ${puntos >= p.precio
          ? `<button class="btn-comprar" data-item="${p.nombre}" data-precio="${p.precio}">🛒 COMPRAR</button>`
          : `<button class="btn-comprar" disabled style="opacity:.5;cursor:default;">❌ Faltan ${p.precio - puntos} pts</button>`}
      </div>`).join('');

    document.querySelectorAll('.btn-comprar:not([disabled])').forEach(btn => {
      btn.addEventListener('click', () => comprarItem(btn.dataset.item, parseInt(btn.dataset.precio)));
    });

    const disponibles = premiosDisponibles.filter(p => puntos >= p.precio);
    let mensaje = `Bienvenido a la tienda. Tenés ${puntos} puntos. `;
    mensaje += disponibles.length
      ? `Podés comprar: ${disponibles.map(p => p.nombre).join(', ')}.`
      : `Aún no tenés puntos suficientes. Completá misiones para ganar puntos.`;
    asistenteVoz.reproducir(mensaje);
  }
}

function renderListaPremiosAdmin() {
  const lista = document.getElementById('lista-premios-admin');
  if (!lista) return;
  lista.innerHTML = premiosDisponibles.map(p => `
    <div style="display:flex;align-items:center;gap:.6rem;background:#f9f9f9;padding:.5rem .8rem;border:2px solid #000;border-radius:8px;">
      <span style="flex:1;font-family:'Luckiest Guy',cursive;">${p.nombre}</span>
      <span class="pts-badge">⭐ ${p.precio} pts</span>
      <button onclick="eliminarPremio(${p.id})" class="btn-sm btn-del">🗑️</button>
    </div>`).join('');
}

function agregarPremio() {
  const nombre = document.getElementById('nuevo-premio-nombre').value.trim();
  const precio = parseInt(document.getElementById('nuevo-premio-precio').value);
  if (!nombre || !precio || precio < 1) { alert('Completá nombre y puntos válidos'); return; }
  premiosDisponibles.push({ id: Date.now(), nombre, precio });
  guardarPremios();
  document.getElementById('nuevo-premio-nombre').value = '';
  document.getElementById('nuevo-premio-precio').value = '';
  renderListaPremiosAdmin();
  asistenteVoz.reproducir(`Premio ${nombre} agregado por ${precio} puntos.`);
}

function eliminarPremio(id) {
  if (!confirm('¿Eliminar este premio?')) return;
  premiosDisponibles = premiosDisponibles.filter(p => p.id !== id);
  guardarPremios();
  renderListaPremiosAdmin();
}

// ── INIT ─────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {

  document.getElementById('nav-tienda')?.addEventListener('click',    () => ir('tienda'));
  document.getElementById('nav-habitos')?.addEventListener('click',   () => ir('habitos'));
  document.getElementById('nav-historial')?.addEventListener('click', () => ir('historial'));
  document.getElementById('nav-nuevo')?.addEventListener('click',     () => ir('nuevo'));
  document.getElementById('nav-salir')?.addEventListener('click',     logout);

  document.getElementById('btn-guardar')?.addEventListener('click',   guardarHabito);
  document.getElementById('btn-cancelar')?.addEventListener('click',  () => ir('habitos'));

  document.getElementById('btn-voz')?.addEventListener('click', () => asistenteVoz.leerHabitos());

  document.getElementById('btn-login-submit')?.addEventListener('click',     login);
  document.getElementById('btn-registrar-submit')?.addEventListener('click', registrar);

  document.getElementById('r-rol')?.addEventListener('change', toggleEmojiPicker);
  
  document.querySelectorAll('a').forEach(link => {
    if (link.textContent.toLowerCase().includes('registrarse'))
      link.addEventListener('click', e => { e.preventDefault(); ir('registro'); });
    if (link.textContent.toLowerCase().includes('entrar'))
      link.addEventListener('click', e => { e.preventDefault(); ir('login'); });
  });

  initEmojiPicker();
  toggleEmojiPicker();

  if (getToken()) ir('habitos'); else ir('login');
});