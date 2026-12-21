// Menú de materias del perfil activo.
import * as almacen from './almacen.js';
import { ir } from './nav.js';
import { esc } from './ui.js';
import { hablar } from './audio.js';

const SECCIONES = [
  { id: 'mates',   nombre: 'Matemáticas', emoji: '🔢', color: '#7c5cff', lista: true },
  { id: 'lectura', nombre: 'Lectura',     emoji: '📖', color: '#ff6f91', lista: true },
  { id: 'ingles',  nombre: 'Inglés',      emoji: '🇬🇧', color: '#3a86ff', lista: true },
  { id: 'juegos',  nombre: 'Juegos',      emoji: '🎮', color: '#ff9f1c', lista: true }
];

export function pantallaMenu(cont) {
  const p = almacen.perfilActivo();
  if (!p) return ir('perfiles');

  cont.innerHTML = `
    <header class="saludo">
      <span class="avatar medio" style="--color:${esc(p.color)}">${esc(p.avatar)}</span>
      <h1>¡Hola, ${esc(p.nombre)}!</h1>
      <div class="marcadores">
        <span class="marcador">🔥 ${p.racha}</span>
        <span class="marcador">⭐ ${p.estrellas}</span>
      </div>
    </header>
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
      <button class="btn btn-secundario" data-accion="perfiles">👥 Cambiar de jugador</button>
    </div>`;

  cont.onclick = (e) => {
    const s = e.target.closest('[data-seccion]');
    if (s) {
      const sec = SECCIONES.find((x) => x.id === s.dataset.seccion);
      return sec.lista ? ir(sec.id) : ir('pronto', sec);
    }
    const a = e.target.closest('[data-accion]')?.dataset.accion;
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
