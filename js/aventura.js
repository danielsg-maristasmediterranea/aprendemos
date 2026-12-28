// Modo Aventura: mundos con un camino de paradas que se abren superando retos.
import * as almacen from './almacen.js';
import { ir, alSalir } from './nav.js';
import { indice, cargarJSON } from './contenido.js';
import { hablar, callar, sonido } from './audio.js';
import { registrar, comprobarLogros, celebrarLogros } from './recompensas.js';
import { crearFuente, htmlPregunta, jefeFinal } from './juegos.js';
import * as micro from './microfono.js';
import {
  esc, cabecera, actualizarCabecera, lluviaEstrellas, temblar, preguntar, elegir, formatoNumero, teclado, avatarPerfil
} from './ui.js';

const PREMIO_PARADA = 3;       // estrellas extra la primera vez que se supera una parada
const AYUDA_PARA_CONTAR = 2;   // con esta ayuda, acertar al segundo intento también hace avanzar
const ELOGIOS = ['¡Muy bien!', '¡Genial!', '¡Eso es!', '¡Bravo!', '¡Fantástico!'];
const TIPOS = ['puerta', 'guardian', 'puente', 'pergamino', 'cofre', 'jefe'];
// De qué se puede preguntar en un puente o en el jefe, con el campo «materias»
const MATERIAS_RETO = ['mates', 'ingles', 'geometria', 'lengua', 'ciencias'];
// Piezas que se van completando en cada tipo de reto: [pendiente, conseguida]
const PIEZAS = { puerta: ['🔒', '🔓'], guardian: ['💭', '💬'], puente: ['🕳️', '🪵'], pergamino: ['📜', '✨'] };

// Sitios del decorado en el mapa, en %: entre las filas de paradas y en los bordes
const ADORNOS = [[7, 52], [30, 50], [52, 53], [78, 49], [92, 53], [18, 8], [62, 7], [20, 94]];
const ADORNOS_VERTICAL = [[34, 37], [62, 35], [92, 40], [8, 70], [36, 69], [64, 67], [18, 8], [62, 7]];

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const barajar = (lista) => lista.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

// ---------- Contenido y progreso ----------

function validarMundo(m, ruta) {
  if (!m?.id || !Array.isArray(m.paradas) || !m.paradas.length) throw new Error(`${ruta}: faltan "id" o "paradas".`);
  const ids = new Set();
  for (const p of m.paradas) {
    if (!p.id || ids.has(p.id)) throw new Error(`${ruta}: hay una parada sin "id" o con el id repetido (${p.id || p.nombre || '?'}).`);
    ids.add(p.id);
    if (!TIPOS.includes(p.tipo)) throw new Error(`${ruta}: la parada "${p.id}" tiene un tipo desconocido (${p.tipo}). Puede ser: ${TIPOS.join(', ')}.`);
    const rara = (p.materias || []).find((x) => !MATERIAS_RETO.includes(x));
    if (rara) throw new Error(`${ruta}: la parada "${p.id}" tiene una materia desconocida (${rara}). Puede ser: ${MATERIAS_RETO.join(', ')}.`);
    if (p.tipo === 'pergamino') {
      const grupos = Object.values(p.pistas || {});
      const bien = grupos.length && grupos.every((g) => Array.isArray(g) && g.length &&
        g.every((x) => x.texto && x.pregunta && Array.isArray(x.opciones) && x.opciones.length >= 2));
      if (!bien) throw new Error(`${ruta}: la parada "${p.id}" necesita "pistas" con texto, pregunta y al menos 2 opciones.`);
    }
  }
  return m;
}

export async function cargarMundos() {
  const rutas = (await indice()).aventura || [];
  return Promise.all(rutas.map(async (r) => validarMundo(await cargarJSON(r), r)));
}

const leerProgreso = (perfil, mundo) => perfil.aventura.mundos[mundo.id] || { hechas: {} };
function progreso(perfil, mundo) {
  return (perfil.aventura.mundos[mundo.id] ??= { visto: false, hechas: {}, terminado: null, derrotas: 0 });
}
// Índice de la primera parada sin superar (o paradas.length si están todas).
function indiceActual(perfil, mundo) {
  const { hechas } = leerProgreso(perfil, mundo);
  const i = mundo.paradas.findIndex((p) => !hechas[p.id]);
  return i < 0 ? mundo.paradas.length : i;
}
const superado = (perfil, mundo) => indiceActual(perfil, mundo) >= mundo.paradas.length;
const abierto = (perfil, mundos, i) => i === 0 || superado(perfil, mundos[i - 1]);

// Para el botón del menú. Si el contenido falla, el menú sigue funcionando sin él.
export async function resumenAventura(perfil) {
  try {
    const mundos = await cargarMundos();
    if (!mundos.length) return null;
    const m = mundos.find((x) => !superado(perfil, x)) || mundos.at(-1);
    const i = indiceActual(perfil, m);
    const n = m.paradas.length;
    return {
      nombre: m.nombre, emoji: m.emoji, porcentaje: (i / n) * 100,
      texto: i >= n ? '¡Completada! Puedes volver a jugar' : i === 0 ? '¡Empieza la aventura!' : `Siguiente: ${m.paradas[i].nombre}`
    };
  } catch (e) {
    console.warn('Aventura no disponible:', e.message);
    return null;
  }
}

// Apunta la parada como superada y entrega su premio. Se guarda antes de cualquier animación.
async function superar(perfil, mundo, parada) {
  const pr = progreso(perfil, mundo);
  if (pr.hechas[parada.id]) return { nueva: false, estrellas: 0, premio: null };
  const fecha = new Date().toISOString();
  pr.hechas[parada.id] = fecha;
  if (superado(perfil, mundo)) pr.terminado = fecha;
  perfil.estrellas += PREMIO_PARADA;
  const { objeto, accesorio } = parada.premio || {};
  if (objeto) perfil.aventura.objetos[objeto] = fecha;
  if (accesorio) perfil.aventura.accesorios[accesorio] = fecha;
  almacen.guardar();

  let premio = null;
  if (objeto) premio = (mundo.objetos || []).find((o) => o.id === objeto);
  if (accesorio) {
    try {
      premio = (await cargarJSON((await indice()).accesorios)).accesorios.find((a) => a.id === accesorio);
    } catch (e) { console.warn(e); }
  }
  if (!premio && parada.premio) console.warn(`Aventura: el premio de "${parada.id}" no existe.`);
  return { nueva: true, estrellas: PREMIO_PARADA, premio: premio && { ...premio, esAccesorio: !!accesorio } };
}

async function contar(paginas = [], ultimo = '¡Vamos! 🚀') {
  for (const [i, pag] of paginas.entries()) {
    hablar(pag.texto);
    await preguntar({ emoji: esc(pag.emoji || ''), texto: pag.texto, botones: [{ texto: i === paginas.length - 1 ? ultimo : 'Seguir ➜', valor: true }] });
  }
  callar();
}

// ---------- Pantalla ----------

export async function pantallaAventura(cont, params = {}) {
  const perfil = almacen.perfilActivo();
  if (!perfil) return ir('perfiles');
  const mundos = await cargarMundos();
  if (!mundos.length) throw new Error('No hay ningún mundo en "aventura" dentro de data/indice.json.');
  if (!params.mundo && mundos.length > 1) return elegirMundo(cont, perfil, mundos);

  const mundo = mundos.find((m) => m.id === params.mundo) || mundos[0];
  const i = mundo.paradas.findIndex((p) => p.id === params.parada);
  if (i >= 0 && i <= indiceActual(perfil, mundo)) return entrar(cont, perfil, mundo, mundo.paradas[i], params);
  return mapa(cont, perfil, mundo, { llegada: params.llegada, volver: mundos.length > 1 ? 'aventura' : 'menu' });
}

function elegirMundo(cont, perfil, mundos) {
  cont.innerHTML = `
    ${cabecera({ titulo: 'Elige un mundo', perfil })}
    <div class="rejilla-mundos">
      ${mundos.map((m, i) => {
        const ok = abierto(perfil, mundos, i);
        return `
          <button class="mundo ${ok ? '' : 'cerrado'}" data-tema="${esc(m.tema || '')}" data-mundo="${esc(m.id)}" ${ok ? '' : 'disabled'}>
            <span class="emoji">${ok ? esc(m.emoji) : '🔒'}</span>
            <strong>${esc(m.nombre)}</strong>
            <span>${ok ? `${indiceActual(perfil, m)} de ${m.paradas.length}` : 'Completa el mundo anterior'}</span>
          </button>`;
      }).join('')}
    </div>`;
  cont.onclick = (e) => {
    const b = e.target.closest('[data-mundo]');
    if (b) ir('aventura', { mundo: b.dataset.mundo });
  };
}

// ---------- Mapa ----------

// Camino en zigzag. Devuelve posiciones en % para que valga a cualquier tamaño.
function posiciones(n, vertical) {
  const columnas = vertical ? 3 : 5;
  const filas = Math.ceil(n / columnas);
  return Array.from({ length: n }, (_, i) => {
    const fila = Math.floor(i / columnas);
    const enFila = fila === filas - 1 ? n - fila * columnas : columnas;
    const c = i % columnas;
    const paso = (c + 0.5) / enFila;
    const x = fila % 2 ? 1 - paso : paso;
    const onda = (c % 2 ? -1 : 1) * (vertical ? 2 : 5);
    return { x: x * 100, y: ((filas - 1 - fila + 0.55) / filas) * 100 + onda };
  });
}

async function mapa(cont, perfil, mundo, { llegada, volver }) {
  const n = mundo.paradas.length;
  const actual = indiceActual(perfil, mundo);
  const orientacion = window.matchMedia('(orientation: portrait)');
  // Si acaba de superar una parada, el avatar empieza en ella y camina hasta la siguiente.
  const desde = mundo.paradas.findIndex((p) => p.id === llegada);
  let sitio = desde >= 0 ? desde : Math.min(actual, n - 1);

  function pintar() {
    const pos = posiciones(n, orientacion.matches);
    const sitios = orientacion.matches ? ADORNOS_VERTICAL : ADORNOS;
    const linea = (hasta) => pos.slice(0, hasta).map((p) => `${p.x},${p.y}`).join(' ');
    cont.innerHTML = `
      ${cabecera({ titulo: `${mundo.emoji} ${mundo.nombre}`, volver, perfil })}
      <section class="mapa" data-tema="${esc(mundo.tema || '')}" style="--luz:${actual / n}">
        <div class="mapa-luz"></div>
        ${(mundo.decorado || []).slice(0, sitios.length).map((x, i) => `
          <span class="adorno" style="left:${sitios[i][0]}%;top:${sitios[i][1]}%" aria-hidden="true">${esc(x)}</span>`).join('')}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline class="camino" points="${linea(n)}"/>
          <polyline class="camino hecho" points="${linea(Math.min(actual + 1, n))}"/>
        </svg>
        ${mundo.paradas.map((p, i) => {
          const estado = i < actual ? 'hecha' : i === actual ? 'actual' : 'cerrada';
          return `
            <button class="nodo ${estado}" style="left:${pos[i].x}%;top:${pos[i].y}%" data-parada="${i}"
              aria-label="${esc(p.nombre)}${estado === 'cerrada' ? ' (cerrada)' : estado === 'hecha' ? ' (superada)' : ''}">
              <span class="nodo-emoji">${estado === 'cerrada' ? '🔒' : esc(p.emoji)}</span>
              ${estado === 'hecha' ? '<span class="nodo-ok">✔</span>' : ''}
              <span class="nodo-nombre">${estado === 'cerrada' ? '???' : esc(p.nombre)}</span>
            </button>`;
        }).join('')}
        <div class="caminante" style="left:${pos[sitio].x}%;top:${pos[sitio].y}%">${avatarPerfil(perfil, 'mini')}</div>
      </section>`;
  }

  const manejador = (e) => {
    const b = e.target.closest('[data-parada]');
    if (!b) return;
    const i = Number(b.dataset.parada);
    if (i > actual) {
      temblar(b.querySelector('.nodo-emoji'));
      sonido('fallo');
      if (perfil.leerEnVoz) hablar('Todavía está cerrada');
      return;
    }
    ir('aventura', { mundo: mundo.id, parada: mundo.paradas[i].id });
  };
  const activa = () => cont.onclick === manejador;
  cont.onclick = manejador;
  pintar();
  orientacion.addEventListener('change', pintar);
  alSalir(() => orientacion.removeEventListener('change', pintar));

  const pr = progreso(perfil, mundo);
  if (!pr.visto) {
    await contar(mundo.intro);
    if (!activa()) return;
    pr.visto = true;
    almacen.guardar();
  }
  const destino = Math.min(actual, n - 1);
  if (sitio !== destino) {
    await esperar(400);
    if (!activa()) return;
    sitio = destino;
    const pos = posiciones(n, orientacion.matches)[destino];
    const c = cont.querySelector('.caminante');
    c.style.left = pos.x + '%';
    c.style.top = pos.y + '%';
    sonido('nivel');
  }
}

// ---------- Entrada a una parada ----------

function entrar(cont, perfil, mundo, parada, params) {
  const irAlMapa = { pantalla: 'aventura', params: { mundo: mundo.id }, texto: '🗺️ Mapa' };
  if (params.jugar && parada.tipo === 'jefe') return batalla(cont, perfil, mundo, parada, irAlMapa);
  if (params.jugar && parada.tipo !== 'cofre') return reto(cont, perfil, mundo, parada, irAlMapa);

  const cofre = parada.tipo === 'cofre';
  const abiertoYa = cofre && leerProgreso(perfil, mundo).hechas[parada.id];
  const historia = abiertoYa ? 'Este cofre ya está vacío. ¡Mira tu premio en la mochila!' : parada.historia || '';
  cont.innerHTML = `
    ${cabecera({ titulo: parada.nombre, volver: 'aventura', volverParams: irAlMapa.params, perfil })}
    <div class="resumen">
      <div class="grande ${cofre && !abiertoYa ? 'cofre' : ''}">${esc(parada.emoji)}</div>
      <h1>${esc(parada.nombre)}</h1>
      <p style="font-size:1.4rem">${esc(historia)}</p>
      <div class="botones">
        <button class="btn btn-secundario" data-accion="oir">🔊 Escuchar</button>
        ${abiertoYa
          ? '<button class="btn" data-accion="mochila">🎒 Mi mochila</button>'
          : `<button class="btn btn-grande" data-accion="jugar">${cofre ? '¡Abrir!' : '¡Vamos! 🚀'}</button>`}
      </div>
    </div>`;
  if (perfil.leerEnVoz) hablar(historia);
  let abriendo = false;
  cont.onclick = (e) => {
    const a = e.target.closest('[data-accion]')?.dataset.accion;
    if (a === 'oir') hablar(historia);
    if (a === 'mochila') ir('coleccion');
    if (a === 'jugar') {
      if (!cofre) return ir('aventura', { mundo: mundo.id, parada: parada.id, jugar: true });
      if (abriendo) return;
      abriendo = true;
      callar();
      terminar(cont, perfil, mundo, parada, { estrellas: 0, logros: [] });
    }
  };
}

// Final común de todas las paradas: premio, logros y vuelta al mapa.
async function terminar(cont, perfil, mundo, parada, { estrellas, logros }) {
  const manejador = cont.onclick;
  const activa = () => cont.onclick === manejador;
  const antes = superado(perfil, mundo);
  const r = await superar(perfil, mundo, parada);
  if (!activa()) return;
  actualizarCabecera(perfil, { estrellas: true });
  sonido('logro');
  if (r.estrellas) lluviaEstrellas(r.estrellas);

  const exito = parada.exito || '';
  if (parada.tipo !== 'cofre') {
    const total = estrellas + r.estrellas;
    hablar(`¡Lo has conseguido! ${exito}`);
    await preguntar({
      emoji: '🎉', titulo: '¡Lo has conseguido!', texto: `${exito} +${total} ⭐`.trim(),
      botones: [{ texto: 'Seguir ➜', valor: true }]
    });
    if (!activa()) return;
  }
  if (r.premio) {
    sonido('logro');
    hablar(`¡Has conseguido: ${r.premio.nombre}!`);
    await preguntar({
      emoji: esc(r.premio.emoji), titulo: `¡${r.premio.nombre}!`,
      texto: r.premio.esAccesorio ? 'Es para tu avatar: mira en la mochila 🎒' : '¡A la mochila! 🎒',
      botones: [{ texto: '¡Qué bien!', valor: true }]
    });
    if (!activa()) return;
  }
  if (!antes && superado(perfil, mundo)) {
    await contar(mundo.final, '¡Fin! 🎉');
    if (!activa()) return;
    const mundos = await cargarMundos();
    const otro = mundos[mundos.findIndex((m) => m.id === mundo.id) + 1];
    if (otro) await contar([{ emoji: otro.emoji, texto: `¡Se ha abierto un mundo nuevo: ${otro.nombre}!` }], '¡Bien! 🎉');
    if (!activa()) return;
  }
  await celebrarLogros([...logros, ...comprobarLogros(perfil)]);
  if (activa()) ir('aventura', { mundo: mundo.id, llegada: r.nueva ? parada.id : undefined });
}

function batalla(cont, perfil, mundo, parada, irAlMapa) {
  const pr = progreso(perfil, mundo);
  const derrotas = pr.derrotas || 0;
  return jefeFinal(cont, perfil, {
    titulo: parada.nombre,
    jefe: { emoji: esc(parada.emoji), nombre: parada.jefe || parada.nombre },
    vidaMax: parada.vida || 8,
    corazonesMax: Math.min(3 + derrotas, 6), // cada derrota da un corazón más
    dificil: false,
    materias: parada.materias,
    volver: irAlMapa,
    repetir: { parada: parada.id, jugar: true },
    alPerder: () => { pr.derrotas = derrotas + 1; },
    alGanar: async (r) => {
      pr.derrotas = 0;
      const manejador = cont.onclick;
      await esperar(1300);
      if (cont.onclick === manejador) await terminar(cont, perfil, mundo, parada, r);
    }
  });
}

// ---------- Retos ----------

function crearPistas(perfil, parada) {
  const niveles = Object.keys(parada.pistas).map(Number).sort((a, b) => a - b);
  let mazo = [];
  return ({ ayuda = 0 } = {}) => {
    // Con ayuda, pistas del grupo anterior (más fáciles)
    let g = Math.max(0, niveles.findLastIndex((n) => n <= perfil.niveles.lectura));
    if (ayuda >= AYUDA_PARA_CONTAR) g = Math.max(0, g - 1);
    const grupo = parada.pistas[niveles[g]];
    mazo = mazo.filter((p) => grupo.includes(p));
    if (!mazo.length) mazo = barajar(grupo);
    const p = mazo.pop();
    const opciones = barajar(p.opciones.map((texto, k) => ({ html: esc(texto), texto, correcta: k === 0 })));
    return {
      materia: 'lectura',
      html: `<div class="pista-texto">${p.texto.split(/\n\s*\n/).map((x) => `<p>${esc(x).replace(/\n/g, '<br>')}</p>`).join('')}</div><p class="enunciado">${esc(p.pregunta)}</p>`,
      voz: () => hablar(`${p.texto} ${p.pregunta} ${opciones.map((o) => o.texto).join(', ')}.`, 'es-ES', { velocidad: 0.9 }),
      opciones, solucion: p.opciones[0], pista: p.pista || 'Vuelve a leer el texto despacio.'
    };
  };
}

async function reto(cont, perfil, mundo, parada, irAlMapa) {
  const { tipo } = parada;
  const meta = parada.aciertos || 3;
  const materia = { puerta: 'mates', guardian: 'ingles' }[tipo];
  const fuente = tipo === 'pergamino' ? crearPistas(perfil, parada) : await crearFuente(perfil, { materias: tipo === 'puente' ? parada.materias : null });
  const conTeclado = tipo === 'puerta';
  const e = { hechos: 0, ayuda: 0, intentos: 0, entrada: '', q: null, bloqueado: true, estrellas: 0, logros: [] };
  let sinMicro = almacen.ajustes().microfono === false || !micro.puedeReconocer();
  alSalir(() => micro.pararEscucha());

  cont.innerHTML = `
    ${cabecera({ titulo: parada.nombre, volver: 'aventura', volverParams: irAlMapa.params, perfil })}
    <section class="arena reto reto-${tipo}">
      <div class="jefe-caja">
        <div class="jefe" id="escena">${esc(parada.emoji)}</div>
        <div class="piezas" id="piezas"></div>
      </div>
      <div class="juego-zona" id="zona"></div>
    </section>`;
  const $ = (s) => cont.querySelector(s);

  function pintarPiezas(nueva = -1) {
    const [no, si] = parada.piezas?.length === 2 ? parada.piezas : PIEZAS[tipo];
    $('#piezas').innerHTML = Array.from({ length: meta }, (_, i) =>
      `<span class="${i < e.hechos ? 'puesta' : ''} ${i === nueva ? 'recien' : ''}">${esc(i < e.hechos ? si : no)}</span>`).join('');
  }

  function mensaje(texto, clase = '') {
    const m = $('#mensaje');
    m.textContent = texto;
    m.className = 'mensaje ' + clase;
  }

  function nueva() {
    if (!activa()) return;
    e.q = fuente({ materia, ayuda: e.ayuda });
    e.intentos = 0;
    e.entrada = '';
    e.bloqueado = false;
    $('#zona').innerHTML = htmlPregunta(e.q);
    if (conTeclado) {
      $('.opciones-juego').outerHTML = teclado();
      $('.vacio-hueco').id = 'hueco';
    }
    $('.tarjeta-juego').insertAdjacentHTML('beforeend', `
      ${tipo === 'guardian' && e.q.decible && !sinMicro ? '<button class="btn btn-micro" data-accion="hablar">🎤 Dilo en inglés</button>' : ''}
      <p class="mensaje" id="mensaje"></p><div id="siguiente"></div>`);
    if (perfil.leerEnVoz) e.q.voz();
  }

  function pintarEntrada(clase = '') {
    const h = $('#hueco');
    h.textContent = e.entrada ? formatoNumero(e.entrada) : '?';
    h.className = `hueco ${e.entrada ? '' : 'vacio-hueco'} ${clase}`;
  }

  // Apunta el acierto o fallo de vocabulario para la lista de palabras difíciles.
  function apuntarPalabra(bien) {
    if (!e.q.palabra) return;
    const s = (perfil.ingles.palabras[e.q.palabra.en] ??= { a: 0, f: 0 });
    bien ? s.a++ : s.f++;
  }

  async function acierto(nodo) {
    e.bloqueado = true;
    micro.pararEscucha();
    sonido('acierto');
    const primera = e.intentos === 0;
    if (primera) {
      apuntarPalabra(true);
      const r = registrar(perfil, e.q.materia, true);
      e.estrellas += r.estrellas;
      e.logros.push(...r.logros);
      const c = nodo.getBoundingClientRect();
      lluviaEstrellas(r.estrellas, { x: c.left + c.width / 2, y: c.top });
      actualizarCabecera(perfil, { estrellas: true });
    }
    const avanza = primera || e.ayuda >= AYUDA_PARA_CONTAR;
    if (primera) e.ayuda = Math.max(0, e.ayuda - 1);
    if (avanza) {
      e.hechos++;
      pintarPiezas(e.hechos - 1);
      const s = $('#escena');
      s.classList.remove('contento');
      void s.offsetWidth;
      s.classList.add('contento');
    }
    const texto = avanza ? elegir(ELOGIOS) : '¡Ahora sí! Probemos con otra';
    mensaje(texto, 'bien');
    if (e.q.alAcertar) e.q.alAcertar();
    else if (perfil.leerEnVoz) hablar(texto);
    await esperar(1300);
    if (!activa()) return;
    if (e.hechos >= meta) return terminar(cont, perfil, mundo, parada, e);
    nueva();
  }

  function fallo(nodo) {
    e.intentos++;
    sonido('fallo');
    temblar(nodo);
    if (e.intentos === 1) {
      apuntarPalabra(false);
      registrar(perfil, e.q.materia, false);
      actualizarCabecera(perfil);
      e.ayuda++;
      mensaje(`💡 ${e.q.pista}`, 'pista');
      if (perfil.leerEnVoz) hablar(e.q.pista);
      return;
    }
    e.bloqueado = true;
    const solucion = `${e.q.solucion}${e.q.explica ? `. ${e.q.explica}` : ''}`;
    mensaje(`Era: ${solucion}`, 'mal');
    if (e.q.palabra) e.q.alAcertar?.();
    else if (perfil.leerEnVoz) hablar(`La respuesta era ${solucion}`);
    $('#siguiente').innerHTML = '<button class="btn" data-accion="siguiente">Probar otra ➜</button>';
  }

  function pulsarTecla(t) {
    if (t === 'borrar') e.entrada = e.entrada.slice(0, -1);
    else if (t === 'ok') {
      if (!e.entrada) return;
      if (Number(e.entrada) === e.q.operacion.respuesta) {
        pintarEntrada('bien');
        return acierto($('#hueco'));
      }
      fallo($('.tarjeta-juego .operacion'));
      e.entrada = e.bloqueado ? String(e.q.operacion.respuesta) : '';
      return pintarEntrada(e.bloqueado ? 'solucion' : '');
    } else if (e.entrada.length <= String(e.q.operacion.respuesta).length) e.entrada = String(Number(e.entrada + t));
    pintarEntrada();
  }

  function pulsarOpcion(k, boton) {
    if (e.q.opciones[k].correcta) {
      boton.classList.add('bien');
      return acierto(boton);
    }
    boton.classList.add('mal');
    boton.disabled = true;
    fallo(boton);
    if (e.bloqueado) e.q.opciones.forEach((o, i) => o.correcta && $(`[data-opcion="${i}"]`).classList.add('solucion'));
  }

  // Decirlo en voz alta es opcional: no reconocer la voz nunca cuenta como fallo.
  async function decirlo(btn) {
    const q = e.q;
    btn.disabled = true;
    btn.textContent = '👂 Te escucho…';
    try {
      const oido = await micro.escuchar({ idioma: 'en-US' });
      if (!activa() || e.bloqueado || e.q !== q) return;
      if (micro.coincide(oido, q.palabra.en)) {
        perfil.ingles.pronunciadas++;
        q.opciones.forEach((o, i) => o.correcta && $(`[data-opcion="${i}"]`).classList.add('bien'));
        return acierto(btn);
      }
      mensaje(`He oído «${oido[0] || '…'}». Prueba otra vez o toca la respuesta.`);
    } catch (err) {
      if (!activa() || e.bloqueado || e.q !== q) return;
      if (!['no-speech', 'tiempo', 'sin-resultado', 'aborted'].includes(err.message)) {
        sinMicro = true;
        btn.remove();
        return mensaje('El micrófono no funciona ahora. Toca la respuesta 👇');
      }
      mensaje('No te he oído bien. Prueba otra vez o toca la respuesta.');
    }
    btn.disabled = false;
    btn.textContent = '🎤 Dilo en inglés';
  }

  const manejador = (ev) => {
    const btn = ev.target.closest('[data-accion]');
    const a = btn?.dataset.accion;
    if (a === 'leer') return e.q?.voz();
    if (a === 'siguiente') return nueva();
    if (e.bloqueado) return;
    if (a === 'hablar') return decirlo(btn);
    const t = ev.target.closest('[data-tecla]');
    if (t) return pulsarTecla(t.dataset.tecla);
    const op = ev.target.closest('[data-opcion]');
    if (op && !op.disabled) pulsarOpcion(Number(op.dataset.opcion), op);
  };
  const activa = () => cont.onclick === manejador;
  cont.onclick = manejador;
  pintarPiezas();
  nueva();
}
