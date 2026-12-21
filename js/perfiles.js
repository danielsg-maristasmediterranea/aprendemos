// Pantalla para elegir quién va a jugar.
import * as almacen from './almacen.js';
import { ir } from './nav.js';
import { esc } from './ui.js';
import { hablar } from './audio.js';

export const AVATARES = ['🦁', '🐯', '🐼', '🦊', '🐸', '🐵', '🦄', '🐙', '🐢', '🐬', '🦖', '🐱', '🐶', '🐰', '🐧', '🦉', '🚀', '⚽', '🎨', '🌈'];
export const COLORES = ['#7c5cff', '#ff6f91', '#ff9f1c', '#2ec27e', '#3a86ff', '#e84393', '#00b4d8', '#f4a300'];

export function pantallaPerfiles(cont) {
  const lista = almacen.perfiles();

  cont.innerHTML = `
    <h1>¿Quién va a jugar?</h1>
    ${lista.length ? `
      <div class="rejilla-perfiles">
        ${lista.map((p) => `
          <button class="tarjeta-perfil" style="--color:${esc(p.color)}" data-perfil="${esc(p.id)}">
            <span class="avatar" style="--color:${esc(p.color)}">${esc(p.avatar)}</span>
            <span class="nombre">${esc(p.nombre)}</span>
            <span class="estrellas">⭐ ${p.estrellas}</span>
          </button>`).join('')}
      </div>` : `
      <div class="vacio" style="margin:auto">
        <div style="font-size:4rem">👋</div>
        <h2>¡Hola!</h2>
        <p>Todavía no hay ningún perfil. Un adulto tiene que crearlos en la zona de padres.</p>
        <button class="btn" data-accion="padres">👨‍👩‍👧 Crear perfiles</button>
      </div>`}
    <div class="esquina-padres">
      <button class="btn btn-secundario btn-pequeno" data-accion="padres">🔒 Padres</button>
    </div>`;

  cont.onclick = (e) => {
    const tarjeta = e.target.closest('[data-perfil]');
    if (tarjeta) {
      const p = almacen.perfil(tarjeta.dataset.perfil);
      almacen.activar(p.id);
      hablar(`¡Hola, ${p.nombre}!`);
      ir('menu');
      return;
    }
    if (e.target.closest('[data-accion="padres"]')) ir('padres');
  };
}
