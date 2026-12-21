// Navegación entre pantallas. Cada pantalla es una función (contenedor, parámetros).
import { callar } from './audio.js';
import { esc, aplicarColor } from './ui.js';
import * as almacen from './almacen.js';

const pantallas = {};
let actual = null;
let alCambiar = () => {};
let limpiezas = [];

// Una pantalla puede pedir que se ejecute algo al salir de ella (p. ej. apagar el micrófono).
export function alSalir(fn) {
  limpiezas.push(fn);
}

export function registrarPantallas(mapa, { alCambiarPantalla } = {}) {
  Object.assign(pantallas, mapa);
  if (alCambiarPantalla) alCambiar = alCambiarPantalla;
}

export const pantallaActual = () => actual;

export async function ir(nombre, params = {}) {
  const raiz = document.getElementById('app');
  callar();
  limpiezas.forEach((fn) => { try { fn(); } catch (e) { console.warn(e); } });
  limpiezas = [];
  document.getElementById('capa-modal').innerHTML = '';
  actual = nombre;
  raiz.onclick = null;
  raiz.innerHTML = '';
  raiz.className = 'pantalla-' + nombre;
  // reinicia la animación de entrada
  raiz.style.animation = 'none';
  void raiz.offsetWidth;
  raiz.style.animation = '';
  window.scrollTo(0, 0);

  const perfil = almacen.perfilActivo();
  aplicarColor(['inicio', 'perfiles', 'padres'].includes(nombre) ? null : perfil?.color);

  // Botón de volver estándar en todas las pantallas
  raiz.addEventListener('click', volverPorDefecto);

  try {
    await pantallas[nombre](raiz, params);
  } catch (e) {
    console.error(e);
    mostrarError(raiz, e);
  }
  alCambiar(nombre);
}

function volverPorDefecto(e) {
  const b = e.target.closest('[data-accion="volver"]');
  if (b) {
    e.stopPropagation();
    ir(b.dataset.destino || 'menu', b.dataset.params ? JSON.parse(b.dataset.params) : {});
  }
}

function mostrarError(raiz, e) {
  raiz.innerHTML = `
    <div class="caja error-caja">
      <div style="font-size:4rem">🙈</div>
      <h2>¡Uy! Algo no ha ido bien</h2>
      <p>Avisa a papá o mamá y enséñales este mensaje:</p>
      <pre>${esc(e?.message || e)}</pre>
      <button class="btn" data-accion="volver" data-destino="menu">Volver al menú</button>
    </div>`;
}
