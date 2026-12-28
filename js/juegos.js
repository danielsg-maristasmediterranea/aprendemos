// Juegos: contrarreloj y jefe final, con preguntas mezcladas de matemáticas e inglés.
import * as almacen from './almacen.js';
import { ir, alSalir } from './nav.js';
import { indice, cargarJSON } from './contenido.js';
import { hablar, callar, sonido } from './audio.js';
import { registrar, comprobarLogros, celebrarLogros } from './recompensas.js';
import { generar, textoVoz } from './matematicas.js';
import { crearPreguntas } from './preguntas.js';
import { esc, cabecera, actualizarCabecera, lluviaEstrellas, temblar, preguntar, elegir, formatoNumero } from './ui.js';

const DURACION_CONTRARRELOJ = 60; // segundos
const PENALIZACION = 3;           // segundos que resta un fallo
const VIDA_JEFE = 10;
const CORAZONES = 3;
const PREMIO_JEFE = 5;            // estrellas extra por vencer al jefe
const ACIERTOS_POR_ESTRELLA = 3;  // en la contrarreloj, para que no se acumulen estrellas demasiado rápido
const SIGNO = { '+': '+', '-': '−', '×': '×', '÷': '÷' };

// Un jefe distinto según el nivel de matemáticas
const JEFES = [
  { emoji: '🐌', nombre: 'el Caracol Gruñón' },
  { emoji: '👾', nombre: 'el Marcianito Travieso' },
  { emoji: '🦖', nombre: 'el T-Rex Calculador' },
  { emoji: '🐙', nombre: 'el Pulpo de las Mil Preguntas' },
  { emoji: '🤖', nombre: 'el Robot Supercerebro' },
  { emoji: '🐉', nombre: 'el Dragón de los Números' }
];

const barajar = (lista) => {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
// «a» + «el Dragón» → «al Dragón»
const aJefe = (nombre) => (nombre.startsWith('el ') ? 'al ' + nombre.slice(3) : 'a ' + nombre);

// ---------- Generador de preguntas mixtas ----------

// materias: de qué se pregunta. Si falta, mates e inglés.
export async function crearFuente(perfil, { dificil = false, materias = null } = {}) {
  const cfg = await cargarJSON('data/matematicas/niveles.json');
  const nivelMates = cfg.niveles.find((l) => l.nivel === perfil.niveles.mates) || cfg.niveles.filter((l) => l.nivel <= perfil.niveles.mates).at(-1) || cfg.niveles[0];
  // En el jefe final, los pasos más difíciles que ya ha alcanzado
  const pasoMax = Math.min(perfil.mates.paso, nivelMates.pasos.length - 1);

  let palabras = [];
  try {
    const idx = await indice();
    const disp = Object.keys(idx.ingles || {}).map(Number).sort((a, b) => a - b);
    const n = disp.filter((x) => x <= perfil.niveles.ingles).at(-1) ?? disp[0];
    if (n) palabras = ((await cargarJSON(idx.ingles[n])).palabras || []).filter((p) => p.en && p.es && (p.emoji || p.imagen));
  } catch (e) {
    console.warn('Juegos sin inglés:', e.message);
  }

  // Pasos hasta el suyo, precedidos por los del nivel anterior: con «ayuda» se retrocede en esta lista.
  const anteriores = cfg.niveles.filter((l) => l.nivel < nivelMates.nivel).at(-1)?.pasos || [];

  function preguntaMates(ayuda = 0) {
    const escalera = [...anteriores, ...nivelMates.pasos.slice(0, pasoMax + 1)];
    const paso = ayuda ? escalera[Math.max(0, escalera.length - 1 - ayuda * 2)]
      : dificil ? nivelMates.pasos[pasoMax] : elegir(nivelMates.pasos.slice(0, pasoMax + 1));
    const p = generar(paso);
    const r = p.respuesta;
    const cand = new Set();
    for (const d of barajar([1, -1, 2, -2, 10, -10, 3, -3, 5, -5, 100, -100])) {
      if (cand.size >= 3) break;
      const v = r + d;
      if (v >= 0 && v !== r && (Math.abs(d) < 100 || r >= 100)) cand.add(v);
    }
    const parte = (k) => (k === p.oculto ? '<span class="hueco vacio-hueco">?</span>' : `<span>${formatoNumero(p[k])}</span>`);
    return {
      materia: 'mates',
      operacion: p,
      pista: pistaMates(p),
      html: `<div class="operacion pequena" style="--letras:${[p.a, p.b, p.c].map((n) => formatoNumero(n).length).reduce((x, y) => x + y)}">${parte('a')}<span class="signo">${SIGNO[p.op]}</span>${parte('b')}<span class="signo">=</span>${parte('c')}</div>`,
      voz: () => hablar(textoVoz(p)),
      opciones: barajar([{ html: formatoNumero(r), correcta: true }, ...[...cand].map((v) => ({ html: formatoNumero(v), correcta: false }))]),
      solucion: formatoNumero(r)
    };
  }

  let recientes = [];
  function preguntaIngles(ayuda = 0) {
    const objetivo = elegir(palabras.filter((p) => !recientes.includes(p.en)));
    recientes = [...recientes, objetivo.en].slice(-Math.min(5, palabras.length - 1));
    const otras = barajar(palabras.filter((p) => p.en !== objetivo.en && p.emoji !== objetivo.emoji)).slice(0, ayuda ? 2 : 3);
    const visual = (p) => (p.imagen ? `<img class="visual en-opcion" src="${esc(p.imagen)}" alt="">` : `<span class="visual en-opcion">${esc(p.emoji)}</span>`);
    const modo = elegir(['dibujo', 'significado']);
    if (modo === 'dibujo') {
      return {
        materia: 'ingles',
        palabra: objetivo,
        decible: true,
        pista: `Empieza por «${objetivo.en[0]}»`,
        html: `<p class="enunciado">¿Cómo se dice en inglés?</p><span class="visual grande-juego">${objetivo.imagen ? `<img src="${esc(objetivo.imagen)}" alt="">` : esc(objetivo.emoji)}</span>`,
        voz: () => hablar('¿Cómo se dice en inglés?'),
        opciones: barajar([objetivo, ...otras]).map((p) => ({ html: esc(p.en), correcta: p === objetivo })),
        solucion: objetivo.en,
        alAcertar: () => hablar(objetivo.en, 'en-GB')
      };
    }
    return {
      materia: 'ingles',
      palabra: objetivo,
      pista: perfil.niveles.ingles <= 1 || !objetivo.emoji ? `Empieza por «${objetivo.es[0]}»` : `Es esto: ${objetivo.emoji}`,
      html: `<p class="enunciado">¿Qué significa?</p><span class="palabra-en">${esc(objetivo.en)}</span>`,
      voz: () => hablar(objetivo.en, 'en-GB'),
      opciones: barajar([objetivo, ...otras]).map((p) => ({ html: perfil.niveles.ingles <= 1 ? visual(p) : esc(p.es), correcta: p === objetivo })),
      solucion: perfil.niveles.ingles <= 1 ? objetivo.emoji : objetivo.es,
      alAcertar: () => hablar(objetivo.en, 'en-GB')
    };
  }

  if (materias?.length) {
    const dar = {};
    await Promise.all(materias.map(async (m) => {
      if (m === 'mates') dar[m] = preguntaMates;
      else if (m === 'ingles') { if (palabras.length >= 4) dar[m] = preguntaIngles; }
      else {
        try {
          dar[m] = await crearPreguntas(m, perfil.niveles[m]);
        } catch (e) {
          console.warn(`Aventura sin ${m}:`, e.message);
        }
      }
    }));
    if (!Object.keys(dar).length) dar.mates = preguntaMates;
    // Salen todas las materias antes de repetir ninguna
    let turno = [];
    return ({ ayuda = 0 } = {}) => {
      if (!turno.length) turno = barajar(Object.keys(dar));
      return dar[turno.pop()](ayuda);
    };
  }

  // materia: 'mates', 'ingles' o nada (mezcla). ayuda: 0 = normal; cuanto mayor, más fácil.
  return ({ materia, ayuda = 0 } = {}) => {
    const ingles = palabras.length >= 4 && (materia ? materia === 'ingles' : Math.random() < 0.5);
    return ingles ? preguntaIngles(ayuda) : preguntaMates(ayuda);
  };
}

function pistaMates({ a, b, c, op, oculto }) {
  const n = formatoNumero;
  if (oculto === 'c') {
    if (op === '+') return `Empieza en ${n(Math.max(a, b))} y suma ${n(Math.min(a, b))}`;
    if (op === '-') return `¿Cuánto falta para ir de ${n(b)} a ${n(a)}?`;
    if (op === '×') return `Son ${n(a)} grupos de ${n(b)}`;
    return `¿Qué número por ${n(b)} da ${n(a)}?`;
  }
  if (op === '+') return `¿Cuánto falta para ir de ${n(oculto === 'a' ? b : a)} a ${n(c)}?`;
  if (op === '-') return oculto === 'a' ? `Suma ${n(c)} y ${n(b)}` : `¿Cuánto falta para ir de ${n(c)} a ${n(a)}?`;
  if (op === '×') return `¿Cuántas veces cabe ${n(oculto === 'a' ? b : a)} en ${n(c)}?`;
  return oculto === 'a' ? `Multiplica ${n(c)} por ${n(b)}` : `¿Cuántas veces cabe ${n(c)} en ${n(a)}?`;
}

export function htmlPregunta(q) {
  return `
    <div class="tarjeta-juego">
      <button class="btn-redondo leer" data-accion="leer" aria-label="Leer en voz alta">🔊</button>
      ${q.html}
    </div>
    <div class="opciones-ingles opciones-juego ${q.conFiguras ? 'con-figuras' : ''} ${q.enLista ? 'en-lista' : ''}">
      ${q.opciones.map((o, k) => `<button class="opcion-ingles" data-opcion="${k}" ${q.conFiguras ? `aria-label="Dibujo ${k + 1}"` : ''}>${o.html}</button>`).join('')}
    </div>`;
}

// ---------- Menú de juegos ----------

export async function pantallaJuegos(cont, params = {}) {
  const perfil = almacen.perfilActivo();
  if (!perfil) return ir('perfiles');
  if (params.juego === 'contrarreloj') return contrarreloj(cont, perfil);
  if (params.juego === 'jefe') return jefeFinal(cont, perfil);

  const jefe = JEFES[Math.min(perfil.niveles.mates, JEFES.length) - 1];
  cont.innerHTML = `
    ${cabecera({ titulo: 'Juegos', perfil })}
    <div class="rejilla-juegos">
      <button class="juego" style="--c:#ff9f1c" data-juego="contrarreloj">
        <span class="emoji">⏱️</span>
        <span class="nombre-juego">Contrarreloj</span>
        <span class="desc-juego">¿Cuántas aciertas en ${DURACION_CONTRARRELOJ} segundos?</span>
        <span class="chip">🏅 Récord: ${perfil.juegos.record}</span>
      </button>
      <button class="juego" style="--c:#e84393" data-juego="jefe">
        <span class="emoji">${jefe.emoji}</span>
        <span class="nombre-juego">Jefe final</span>
        <span class="desc-juego">Derrota ${esc(aJefe(jefe.nombre))} acertando sus preguntas</span>
        <span class="chip">🏆 Jefes vencidos: ${perfil.jefes}</span>
      </button>
    </div>`;
  cont.onclick = (e) => {
    const j = e.target.closest('[data-juego]');
    if (j) ir('juegos', { juego: j.dataset.juego });
  };
}

// ---------- Contrarreloj ----------

async function contrarreloj(cont, perfil) {
  const siguientePregunta = await crearFuente(perfil);
  const estado = { puntos: 0, combo: 0, estrellas: 0, restante: DURACION_CONTRARRELOJ * 1000, jugando: false, q: null, bloqueado: false, logros: [] };
  let reloj = null;
  alSalir(() => clearInterval(reloj));

  cont.innerHTML = `
    ${cabecera({ titulo: 'Contrarreloj', volver: 'juegos', perfil })}
    <div class="marcador-juego">
      <span class="tiempo" id="tiempo">⏱️ ${DURACION_CONTRARRELOJ}</span>
      <span class="chip grande" id="puntos">✅ 0</span>
      <span class="chip grande oculto" id="combo"></span>
    </div>
    <div class="barra-tiempo"><div id="barra-tiempo"></div></div>
    <section class="juego-zona" id="zona">
      <div class="vacio" style="margin:auto">
        <div style="font-size:5rem">⏱️</div>
        <h2>¡Preparados!</h2>
        <p>Responde todas las que puedas en ${DURACION_CONTRARRELOJ} segundos. Cada fallo resta ${PENALIZACION} segundos.</p>
        <p class="suave">Tu récord: ${perfil.juegos.record}</p>
        <button class="btn btn-grande" data-accion="empezar-juego">¡Ya!</button>
      </div>
    </section>`;
  const $ = (s) => cont.querySelector(s);

  function pintarReloj() {
    const s = Math.max(0, Math.ceil(estado.restante / 1000));
    $('#tiempo').textContent = `⏱️ ${s}`;
    $('#tiempo').classList.toggle('poco', s <= 10);
    $('#barra-tiempo').style.width = (estado.restante / (DURACION_CONTRARRELOJ * 1000)) * 100 + '%';
  }

  function empezar() {
    estado.jugando = true;
    sonido('nivel');
    let ultimo = performance.now();
    reloj = setInterval(() => {
      if (!activa()) return clearInterval(reloj);
      const ahora = performance.now();
      estado.restante -= ahora - ultimo;
      ultimo = ahora;
      pintarReloj();
      if (estado.restante <= 0) terminar();
    }, 100);
    nueva();
  }

  function nueva() {
    if (!estado.jugando) return;
    estado.q = siguientePregunta();
    estado.bloqueado = false;
    $('#zona').innerHTML = htmlPregunta(estado.q);
  }

  async function responder(k, boton) {
    if (estado.bloqueado || !estado.jugando) return;
    const o = estado.q.opciones[k];
    estado.bloqueado = true;
    if (o.correcta) {
      boton.classList.add('bien');
      sonido('acierto');
      estado.puntos++;
      estado.combo++;
      const r = registrar(perfil, 'juegos', true, { conEstrellas: false });
      estado.logros.push(...r.logros);
      estado.q.alAcertar?.();
      $('#puntos').textContent = `✅ ${estado.puntos}`;
      temblar($('#puntos'));
      const combo = $('#combo');
      combo.classList.toggle('oculto', estado.combo < 3);
      combo.textContent = `🔥 x${estado.combo}`;
      await esperar(350);
    } else {
      boton.classList.add('mal');
      estado.q.opciones.forEach((x, i) => x.correcta && $(`[data-opcion="${i}"]`).classList.add('solucion'));
      sonido('fallo');
      temblar($('#zona'));
      estado.combo = 0;
      $('#combo').classList.add('oculto');
      estado.restante -= PENALIZACION * 1000;
      registrar(perfil, 'juegos', false);
      await esperar(700);
    }
    actualizarCabecera(perfil);
    if (activa()) nueva();
  }

  async function terminar() {
    if (!estado.jugando) return;
    estado.jugando = false;
    clearInterval(reloj);
    callar();
    perfil.juegos.partidas++;
    estado.estrellas = Math.floor(estado.puntos / ACIERTOS_POR_ESTRELLA);
    perfil.estrellas += estado.estrellas;
    const anterior = perfil.juegos.record;
    const nuevoRecord = estado.puntos > anterior;
    if (nuevoRecord) perfil.juegos.record = estado.puntos;
    almacen.guardar();
    $('#combo').classList.add('oculto');
    $('#zona').innerHTML = `
      <div class="resumen">
        <div class="grande">${nuevoRecord ? '🏅' : '⏱️'}</div>
        <h1>${nuevoRecord ? '¡Nuevo récord!' : '¡Tiempo!'}</h1>
        <p style="font-size:1.5rem">Has acertado <strong>${estado.puntos}</strong></p>
        <p class="suave">${nuevoRecord ? (anterior ? `Tu récord anterior era ${anterior}` : '¡Tu primer récord!') : `Tu récord es ${anterior}`}</p>
        <p style="font-size:1.6rem;font-weight:800">+${estado.estrellas} ⭐</p>
        <p class="suave">1 estrella por cada ${ACIERTOS_POR_ESTRELLA} aciertos</p>
        <div class="botones">
          <button class="btn btn-secundario" data-fin="juegos">🎮 Juegos</button>
          <button class="btn" data-fin="otra">🔁 Otra vez</button>
        </div>
      </div>`;
    sonido(nuevoRecord ? 'logro' : 'nivel');
    actualizarCabecera(perfil, { estrellas: true });
    if (estado.estrellas) lluviaEstrellas(Math.min(estado.estrellas, 5));
    hablar(nuevoRecord ? `¡Nuevo récord! Has acertado ${estado.puntos}` : `¡Tiempo! Has acertado ${estado.puntos}`);
    await celebrarLogros([...estado.logros, ...comprobarLogros(perfil)]);
  }

  const manejador = (e) => {
    const fin = e.target.closest('[data-fin]')?.dataset.fin;
    if (fin === 'juegos') return ir('juegos');
    if (fin === 'otra') return ir('juegos', { juego: 'contrarreloj' });
    const a = e.target.closest('[data-accion]')?.dataset.accion;
    if (a === 'empezar-juego') return empezar();
    if (a === 'leer') return estado.q?.voz();
    const op = e.target.closest('[data-opcion]');
    if (op) responder(Number(op.dataset.opcion), op);
  };
  const activa = () => cont.onclick === manejador;
  cont.onclick = manejador;
}

// ---------- Jefe final ----------

// La aventura lo reutiliza con su propio jefe: «volver» es la pantalla de salida, «alGanar» se llama
// en lugar del resumen de victoria y «alPerder» se avisa antes de ofrecer la revancha.
export async function jefeFinal(cont, perfil, {
  titulo = 'Jefe final',
  jefe = JEFES[Math.min(perfil.niveles.mates, JEFES.length) - 1],
  vidaMax = VIDA_JEFE,
  corazonesMax = CORAZONES,
  dificil = true,
  materias = null,
  volver = { pantalla: 'juegos', params: {}, texto: '🎮 Juegos' },
  repetir = { juego: 'jefe' },
  alGanar = null,
  alPerder = null
} = {}) {
  const siguientePregunta = await crearFuente(perfil, { dificil, materias });
  const estado = { vida: vidaMax, corazones: corazonesMax, combo: 0, estrellas: 0, q: null, bloqueado: false, fin: false, logros: [] };

  cont.innerHTML = `
    ${cabecera({ titulo, volver: volver.pantalla, volverParams: volver.params, perfil })}
    <section class="arena">
      <div class="jefe-caja">
        <div class="jefe" id="jefe">${jefe.emoji}</div>
        <div class="nombre-jefe">${esc(jefe.nombre)}</div>
        <div class="vida-jefe"><div id="vida" style="width:100%"></div></div>
        <div class="corazones" id="corazones">${'❤️'.repeat(corazonesMax)}</div>
      </div>
      <div class="juego-zona" id="zona"></div>
    </section>`;
  const $ = (s) => cont.querySelector(s);

  function pintarEstado() {
    $('#vida').style.width = (estado.vida / vidaMax) * 100 + '%';
    $('#corazones').textContent = '❤️'.repeat(estado.corazones) + '🤍'.repeat(corazonesMax - estado.corazones);
  }

  function nueva() {
    if (estado.fin || !activa()) return;
    estado.q = siguientePregunta();
    estado.bloqueado = false;
    $('#zona').innerHTML = htmlPregunta(estado.q);
    if (perfil.leerEnVoz) estado.q.voz();
  }

  function flotante(texto, clase) {
    const f = document.createElement('div');
    f.className = 'golpe-flotante ' + clase;
    f.textContent = texto;
    $('.jefe-caja').appendChild(f);
    setTimeout(() => f.remove(), 1000);
  }

  async function responder(k, boton) {
    if (estado.bloqueado || estado.fin) return;
    estado.bloqueado = true;
    const o = estado.q.opciones[k];
    const j = $('#jefe');
    if (o.correcta) {
      boton.classList.add('bien');
      estado.combo++;
      const critico = estado.combo >= 3 && estado.combo % 3 === 0;
      const dano = critico ? 2 : 1;
      estado.vida = Math.max(0, estado.vida - dano);
      sonido('acierto');
      const r = registrar(perfil, 'juegos', true);
      estado.estrellas += r.estrellas;
      estado.logros.push(...r.logros);
      j.classList.remove('golpeado');
      void j.offsetWidth;
      j.classList.add('golpeado');
      flotante(critico ? '¡CRÍTICO! −2' : '−1', 'al-jefe');
      estado.q.alAcertar?.();
      pintarEstado();
      actualizarCabecera(perfil, { estrellas: true });
      await esperar(700);
      if (estado.vida === 0) return victoria();
    } else {
      boton.classList.add('mal');
      estado.q.opciones.forEach((x, i) => x.correcta && $(`[data-opcion="${i}"]`).classList.add('solucion'));
      estado.combo = 0;
      estado.corazones--;
      sonido('fallo');
      registrar(perfil, 'juegos', false);
      document.body.classList.remove('herido');
      void document.body.offsetWidth;
      document.body.classList.add('herido');
      flotante('💔', 'a-ti');
      pintarEstado();
      actualizarCabecera(perfil);
      if (perfil.leerEnVoz) hablar(`La respuesta era ${estado.q.solucion}`);
      await esperar(1400);
      if (estado.corazones === 0) return derrota();
    }
    nueva();
  }

  async function victoria() {
    estado.fin = true;
    perfil.jefes++;
    perfil.estrellas += PREMIO_JEFE;
    almacen.guardar();
    actualizarCabecera(perfil, { estrellas: true });
    $('#jefe').classList.add('vencido');
    sonido('logro');
    hablar(`¡Has derrotado ${aJefe(jefe.nombre)}!`);
    if (alGanar) return alGanar({ estrellas: estado.estrellas + PREMIO_JEFE, logros: estado.logros });
    $('#zona').innerHTML = `
      <div class="resumen">
        <div class="grande">🏆</div>
        <h1>¡Victoria!</h1>
        <p style="font-size:1.3rem">Has derrotado ${esc(aJefe(jefe.nombre))}</p>
        <p style="font-size:1.6rem;font-weight:800">+${estado.estrellas + PREMIO_JEFE} ⭐</p>
        <div class="botones">
          <button class="btn btn-secundario" data-fin="juegos">🎮 Juegos</button>
          <button class="btn" data-fin="otra">⚔️ Otra batalla</button>
        </div>
      </div>`;
    lluviaEstrellas(PREMIO_JEFE);
    await celebrarLogros([...estado.logros, ...comprobarLogros(perfil)]);
  }

  async function derrota() {
    estado.fin = true;
    alPerder?.();
    almacen.guardar();
    sonido('fallo');
    hablar('¡Casi lo consigues! Inténtalo otra vez');
    $('#zona').innerHTML = `
      <div class="resumen">
        <div class="grande">💪</div>
        <h1>¡Casi!</h1>
        <p style="font-size:1.3rem">${esc(aJefe(jefe.nombre)).replace(/^a/, 'A')} le quedaban ${estado.vida} de vida</p>
        ${alPerder ? '<p style="font-size:1.2rem">La próxima vez tendrás más ayuda.</p>' : ''}
        <p style="font-size:1.6rem;font-weight:800">+${estado.estrellas} ⭐</p>
        <div class="botones">
          <button class="btn btn-secundario" data-fin="juegos">${esc(volver.texto)}</button>
          <button class="btn" data-fin="otra">⚔️ Revancha</button>
        </div>
      </div>`;
    await celebrarLogros([...estado.logros, ...comprobarLogros(perfil)]);
  }

  const manejador = (e) => {
    const fin = e.target.closest('[data-fin]')?.dataset.fin;
    if (fin === 'juegos') return ir(volver.pantalla, volver.params);
    if (fin === 'otra') return ir(volver.pantalla, { ...volver.params, ...repetir });
    if (e.target.closest('[data-accion="leer"]')) return estado.q?.voz();
    const op = e.target.closest('[data-opcion]');
    if (op) responder(Number(op.dataset.opcion), op);
  };
  const activa = () => cont.onclick === manejador;
  cont.onclick = manejador;

  hablar(`¡Cuidado! Aparece ${jefe.nombre}. Acierta para quitarle vida.`);
  nueva();
}
