// Punto de entrada: pantalla "Empezar", registro de pantallas y service worker.
import * as almacen from './almacen.js';
import { desbloquear, sonido } from './audio.js';
import { registrarPantallas, ir, pantallaActual } from './nav.js';
import { registrarSW, aplicarSiPendiente, cuandoHayaVersionNueva } from './actualizaciones.js';
import { cargarLogros, pantallaLogros } from './recompensas.js';
import { pantallaPerfiles } from './perfiles.js';
import { pantallaMenu, pantallaPronto } from './menu.js';
import { pantallaMates } from './matematicas.js';
import { pantallaLectura } from './lectura.js';
import { pantallaIngles } from './ingles.js';
import { pantallaJuegos } from './juegos.js';
import { pantallaAventura } from './aventura.js';
import { pantallaColeccion } from './coleccion.js';
import { pantallaPreguntas } from './preguntas.js';
import { pantallaPadres } from './padres.js';

// Pantallas donde es seguro recargar para aplicar una versión nueva.
const PANTALLAS_SEGURAS = ['inicio', 'perfiles'];

function pantallaInicio(cont) {
  cont.innerHTML = `
    <img class="logo" src="iconos/icono-512.png" alt="">
    <h1>Aprendemos</h1>
    <p class="subtitulo">Aprende jugando</p>
    <button class="btn btn-grande" data-accion="empezar">▶ Empezar</button>`;
  cont.onclick = (e) => {
    if (!e.target.closest('[data-accion="empezar"]')) return;
    // Este toque es el que permite a iOS reproducir sonido y voz.
    desbloquear();
    sonido('acierto');
    ir('perfiles');
  };
}

registrarPantallas(
  {
    inicio: pantallaInicio,
    perfiles: pantallaPerfiles,
    menu: pantallaMenu,
    mates: pantallaMates,
    lectura: pantallaLectura,
    ingles: pantallaIngles,
    geometria: pantallaPreguntas('geometria'),
    lengua: pantallaPreguntas('lengua'),
    ciencias: pantallaPreguntas('ciencias'),
    juegos: pantallaJuegos,
    aventura: pantallaAventura,
    coleccion: pantallaColeccion,
    logros: pantallaLogros,
    padres: pantallaPadres,
    pronto: pantallaPronto
  },
  {
    alCambiarPantalla: (nombre) => {
      if (PANTALLAS_SEGURAS.includes(nombre)) aplicarSiPendiente();
    }
  }
);

cuandoHayaVersionNueva(() => {
  if (PANTALLAS_SEGURAS.includes(pantallaActual())) aplicarSiPendiente();
});

// Pequeño clic al pulsar cualquier botón
document.addEventListener('click', (e) => {
  if (e.target.closest('.btn, .btn-redondo, .materia, .banner-aventura, .nodo, .mundo, .accesorio, .tarjeta-perfil, .selector button')) sonido('pulsar');
});

almacen.pedirPersistencia();
cargarLogros();
registrarSW();
ir('inicio');
