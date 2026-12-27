// Mochila: objetos encontrados en la aventura y accesorios para el avatar.
import * as almacen from './almacen.js';
import { ir } from './nav.js';
import { indice, cargarJSON } from './contenido.js';
import { hablar, sonido } from './audio.js';
import { cargarMundos } from './aventura.js';
import { esc, cabecera, avatarPerfil, temblar } from './ui.js';

const LUGARES = ['cabeza', 'mano'];

export async function pantallaColeccion(cont) {
  const perfil = almacen.perfilActivo();
  if (!perfil) return ir('perfiles');
  const mundos = await cargarMundos();
  const ruta = (await indice()).accesorios;
  const accesorios = ((ruta && (await cargarJSON(ruta)).accesorios) || []).filter((a) => a.id && LUGARES.includes(a.lugar));
  const { objetos, accesorios: ganados, puesto } = perfil.aventura;

  const disponible = (a) => !!ganados[a.id] || (a.estrellas != null && perfil.estrellas >= a.estrellas);
  const llevado = (a) => puesto[a.lugar]?.id === a.id;

  cont.innerHTML = `
    ${cabecera({ titulo: 'Mi mochila', perfil })}
    <section class="mochila">
      <div class="caja probador">
        <div id="probador"></div>
        <strong>${esc(perfil.nombre)}</strong>
        <p class="suave">Toca un accesorio para ponértelo o quitártelo</p>
      </div>
      <div class="mochila-listas">
        <h3>Accesorios</h3>
        <div class="rejilla-accesorios">
          ${accesorios.map((a) => {
            const ok = disponible(a);
            return `
              <button class="accesorio ${ok ? '' : 'bloqueado'}" data-id="${esc(a.id)}" aria-pressed="false">
                <span class="emoji">${esc(a.emoji)}</span>
                <span>${esc(a.nombre)}</span>
                ${ok ? '' : `<span class="suave">${a.estrellas != null ? `⭐ ${perfil.estrellas} / ${a.estrellas}` : '🗺️ Aventura'}</span>`}
              </button>`;
          }).join('')}
        </div>
        ${mundos.filter((m) => m.objetos?.length).map((m) => `
          <h3>${esc(m.emoji)} ${esc(m.nombre)}</h3>
          <div class="rejilla-accesorios">
            ${m.objetos.map((o) => `
              <div class="accesorio objeto ${objetos[o.id] ? '' : 'bloqueado'}">
                <span class="emoji">${objetos[o.id] ? esc(o.emoji) : '❔'}</span>
                <span>${objetos[o.id] ? esc(o.nombre) : '???'}</span>
              </div>`).join('')}
          </div>`).join('')}
      </div>
    </section>`;

  function pintar() {
    cont.querySelector('#probador').innerHTML = avatarPerfil(perfil, 'enorme');
    accesorios.forEach((a) => cont.querySelector(`[data-id="${CSS.escape(a.id)}"]`).setAttribute('aria-pressed', llevado(a)));
  }
  pintar();

  cont.onclick = (e) => {
    const b = e.target.closest('[data-id]');
    if (!b) return;
    const a = accesorios.find((x) => x.id === b.dataset.id);
    if (!disponible(a)) {
      temblar(b);
      hablar(a.estrellas != null ? `Lo conseguirás con ${a.estrellas} estrellas` : 'Se consigue en la aventura');
      return;
    }
    if (llevado(a)) delete puesto[a.lugar];
    else {
      puesto[a.lugar] = { id: a.id, emoji: a.emoji };
      sonido('estrella');
    }
    almacen.guardar();
    pintar();
  };
}
