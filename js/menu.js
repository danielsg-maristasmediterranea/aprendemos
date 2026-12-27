// Menú de materias del perfil activo.
import * as almacen from './almacen.js';
import { ir } from './nav.js';
import { esc, avatarPerfil } from './ui.js';
import { resumenAventura } from './aventura.js';
import { hablar } from './audio.js';

const SECCIONES = [
  { id: 'mates',     nombre: 'Matemáticas', emoji: '🔢', color: '#7c5cff', lista: true },
  { id: 'geometria', nombre: 'Geometría',   emoji: '📐', color: '#0089a8', lista: true },
  { id: 'lengua',    nombre: 'Lengua',      emoji: '✏️', color: '#e84393', lista: true },
  { id: 'lectura',   nombre: 'Lectura',     emoji: '📖', color: '#ff6f91', lista: true },
  { id: 'ingles',    nombre: 'Inglés',      emoji: '🇬🇧', color: '#3a86ff', lista: true },
  { id: 'ciencias',  nombre: 'Ciencias',    emoji: '🔬', color: '#1f9d63', lista: true },
  { id: 'juegos',    nombre: 'Juegos',      emoji: '🎮', color: '#ff9f1c', lista: true }
];

export function pantallaMenu(cont) {
  const p = almacen.perfilActivo();
  if (!p) return ir('perfiles');

  cont.innerHTML = `
    <header class="saludo">
      ${avatarPerfil(p, 'medio')}
      <h1>¡Hola, ${esc(p.nombre)}!</h1>
      <div class="marcadores">
        <span class="marcador">🔥 ${p.racha}</span>
        <span class="marcador">⭐ ${p.estrellas}</span>
      </div>
    </header>
    <div id="aventura" class="sitio-aventura"></div>
    <nav class="rejilla-materias">
      ${SECCIONES.map((s) => `
        <button class="materia" style="--c:${s.color}" data-seccion="${s.id}">
          ${s.lista ? '' : '<span class="pronto">Muy pronto</span>'}
          <span class="emoji">${s.emoji}</span>
          <span>${s.nombre}</span>
          ${p.niveles[s.id] ? `<span class="nivel">Nivel ${p.niveles[s.id]}</span>` : ''}
        </button>`).join('')}
    </nav>
    <div class="barra-inferior">
      <button class="btn btn-secundario" data-accion="logros">🏆 Mis logros</button>
      <button class="btn btn-secundario" data-accion="coleccion">🎒 Mi mochila</button>
      <button class="btn btn-secundario" data-accion="perfiles">👥 Cambiar de jugador</button>
    </div>`;

  // El menú aparece al momento; el botón de la aventura, en cuanto se lee su contenido.
  const sitio = cont.querySelector('#aventura');
  resumenAventura(p).then((av) => {
    if (!av) return sitio.remove();
    sitio.innerHTML = `
      <button class="banner-aventura" data-accion="aventura">
        <span class="emoji">${esc(av.emoji)}</span>
        <span class="banner-texto">
          <strong>Aventura: ${esc(av.nombre)}</strong>
          <span>${esc(av.texto)}</span>
          <span class="banner-barra"><span style="width:${av.porcentaje}%"></span></span>
        </span>
        <span class="banner-ir">▶</span>
      </button>`;
  });

  cont.onclick = (e) => {
    const s = e.target.closest('[data-seccion]');
    if (s) {
      const sec = SECCIONES.find((x) => x.id === s.dataset.seccion);
      return sec.lista ? ir(sec.id) : ir('pronto', sec);
    }
    const a = e.target.closest('[data-accion]')?.dataset.accion;
    if (a === 'aventura') ir('aventura');
    if (a === 'coleccion') ir('coleccion');
    if (a === 'logros') ir('logros');
    if (a === 'perfiles') ir('perfiles');
  };
}

export function pantallaPronto(cont, sec) {
  cont.innerHTML = `
    <header class="cabecera">
      <button class="btn-redondo" data-accion="volver" data-destino="menu" aria-label="Volver">⬅️</button>
      <h2>${esc(sec.nombre || '')}</h2>
      <span style="width:72px"></span>
    </header>
    <div class="vacio" style="margin:auto">
      <div style="font-size:5rem">${sec.emoji || '🚧'}</div>
      <h2>¡Muy pronto!</h2>
      <p>Estamos preparando esta sección. Mientras tanto, ¡practica matemáticas!</p>
      <button class="btn" data-ir="mates">🔢 Ir a Matemáticas</button>
    </div>`;
  hablar('¡Muy pronto! Estamos preparando esta sección.');
  cont.onclick = (e) => {
    if (e.target.closest('[data-ir]')) ir('mates');
  };
}
