// Piezas de interfaz reutilizables: cabecera, teclado, modales, avisos y animaciones.
import { sonido } from './audio.js';

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const formatoNumero = (n) => Number(n).toLocaleString('es-ES');

export function aplicarColor(color) {
  document.documentElement.style.setProperty('--acento', color || '#7c5cff');
}

// Avatar del perfil con los accesorios que lleva puestos.
export function avatarPerfil(p, clase = '') {
  const { cabeza, mano } = p.aventura?.puesto || {};
  return `<span class="avatar ${clase}" style="--color:${esc(p.color)}">${esc(p.avatar)}${
    cabeza ? `<span class="acc-cabeza">${esc(cabeza.emoji)}</span>` : ''}${
    mano ? `<span class="acc-mano">${esc(mano.emoji)}</span>` : ''}</span>`;
}

// Cabecera con botón de volver y marcadores del perfil.
export function cabecera({ titulo, volver = 'menu', volverParams = null, perfil }) {
  return `
    <header class="cabecera">
      <button class="btn-redondo" data-accion="volver" data-destino="${esc(volver)}" ${volverParams ? `data-params='${esc(JSON.stringify(volverParams))}'` : ''} aria-label="Volver">⬅️</button>
      <h2>${esc(titulo)}</h2>
      ${perfil ? `
        <div class="marcadores">
          <span class="marcador" id="cab-racha" title="Racha">🔥 ${perfil.racha}</span>
          <span class="marcador" id="cab-estrellas" title="Estrellas">⭐ ${perfil.estrellas}</span>
        </div>` : '<span style="width:72px"></span>'}
    </header>`;
}

export function actualizarCabecera(perfil, { estrellas = false } = {}) {
  const e = document.getElementById('cab-estrellas');
  const r = document.getElementById('cab-racha');
  if (r) r.textContent = `🔥 ${perfil.racha}`;
  if (e) {
    e.textContent = `⭐ ${perfil.estrellas}`;
    if (estrellas) {
      e.classList.remove('salto');
      void e.offsetWidth;
      e.classList.add('salto');
    }
  }
}

export function teclado({ ok = true } = {}) {
  const t = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-tecla="${n}">${n}</button>`).join('');
  return `
    <div class="teclado">
      ${t}
      <button class="borrar" data-tecla="borrar" aria-label="Borrar">⌫</button>
      <button data-tecla="0">0</button>
      ${ok ? '<button class="ok" data-tecla="ok" aria-label="Comprobar">✓</button>' : '<span></span>'}
    </div>`;
}

// ---------- Modales ----------

const capa = () => document.getElementById('capa-modal');

export function modal(html, { alCerrar } = {}) {
  const fondo = document.createElement('div');
  fondo.className = 'fondo-modal';
  fondo.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  capa().appendChild(fondo);
  const cerrar = (valor) => {
    fondo.remove();
    alCerrar?.(valor);
  };
  return { nodo: fondo.firstElementChild, cerrar };
}

// Modal con botones; devuelve una promesa con el valor del botón pulsado.
export function preguntar({ emoji = '', titulo = '', texto = '', botones = [{ texto: 'Vale', valor: true }] }) {
  return new Promise((resolver) => {
    const { nodo, cerrar } = modal(`
      ${emoji ? `<div class="grande">${emoji}</div>` : ''}
      ${titulo ? `<h2>${esc(titulo)}</h2>` : ''}
      ${texto ? `<p>${esc(texto)}</p>` : ''}
      <div class="botones">
        ${botones.map((b, i) => `<button class="btn ${b.clase || ''}" data-i="${i}">${esc(b.texto)}</button>`).join('')}
      </div>`, { alCerrar: resolver });
    nodo.addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]');
      if (b) cerrar(botones[Number(b.dataset.i)].valor);
    });
  });
}

export function confirmar(texto, { si = 'Sí', no = 'Cancelar', peligro = false, emoji = '⚠️' } = {}) {
  return preguntar({
    emoji,
    texto,
    botones: [
      { texto: no, valor: false, clase: 'btn-secundario' },
      { texto: si, valor: true, clase: peligro ? 'btn-peligro' : '' }
    ]
  });
}

// ---------- Avisos y animaciones ----------

export function aviso(texto) {
  const a = document.createElement('div');
  a.className = 'aviso';
  a.textContent = texto;
  document.getElementById('capa-avisos').appendChild(a);
  setTimeout(() => a.remove(), 2700);
}

export function lluviaEstrellas(cuantas = 1, origen) {
  const destino = document.getElementById('cab-estrellas')?.getBoundingClientRect();
  const x0 = origen?.x ?? window.innerWidth / 2;
  const y0 = origen?.y ?? window.innerHeight / 2;
  for (let i = 0; i < cuantas; i++) {
    setTimeout(() => {
      const s = document.createElement('div');
      s.className = 'estrella-volando';
      s.textContent = '⭐';
      s.style.left = x0 + 'px';
      s.style.top = y0 + 'px';
      const dx = destino ? destino.left + destino.width / 2 - x0 : (Math.random() - 0.5) * 300;
      const dy = destino ? destino.top + destino.height / 2 - y0 : -200;
      s.style.setProperty('--dx', dx + 'px');
      s.style.setProperty('--dy', dy + 'px');
      document.body.appendChild(s);
      sonido('estrella');
      setTimeout(() => s.remove(), 1200);
    }, i * 220);
  }
}

export function temblar(nodo) {
  if (!nodo) return;
  nodo.classList.remove('temblor');
  void nodo.offsetWidth;
  nodo.classList.add('temblor');
}

export const elegir = (lista) => lista[Math.floor(Math.random() * lista.length)];
