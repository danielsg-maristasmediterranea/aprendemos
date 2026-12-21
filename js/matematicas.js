// Matemáticas: operaciones aleatorias que se adaptan al nivel del niño.
import * as almacen from './almacen.js';
import { ir } from './nav.js';
import { cargarJSON } from './contenido.js';
import { hablar, sonido } from './audio.js';
import { registrar, comprobarLogros, celebrarLogros } from './recompensas.js';
import { esc, cabecera, teclado, actualizarCabecera, lluviaEstrellas, temblar, aviso, preguntar, formatoNumero, elegir } from './ui.js';

const RUTA = 'data/matematicas/niveles.json';
const PALABRA = { '+': 'más', '-': 'menos', '×': 'por', '÷': 'entre' };
const SIGNO = { '+': '+', '-': '−', '×': '×', '÷': '÷' };
const ELOGIOS = ['¡Muy bien!', '¡Genial!', '¡Correcto!', '¡Fenomenal!', '¡Eso es!', '¡Bravo!', '¡Perfecto!'];
const MAX_CIFRAS = 7;

const azar = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

// ---------- Generador ----------

function cifras(n) {
  return String(n).split('').reverse().map(Number);
}

function sinLlevar(a, b, op) {
  const x = cifras(a), y = cifras(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const da = x[i] || 0, db = y[i] || 0;
    if (op === '+' && da + db > 9) return false;
    if (op === '-' && da < db) return false;
  }
  return true;
}

function intento(paso) {
  const op = elegir(paso.operaciones || ['+']);
  const min = paso.min ?? 1;
  const max = paso.max ?? 10;
  const tablas = paso.tablas?.length ? paso.tablas : [2, 3, 4, 5, 6, 7, 8, 9, 10];
  let a, b, c;

  if (op === '+') {
    if (max - min < min) return null;
    a = azar(min, max - min);
    b = azar(min, max - a);
    c = a + b;
  } else if (op === '-') {
    a = azar(Math.max(min, 1), max);
    b = azar(Math.min(min, a), a);
    c = a - b;
    if (c === 0 && Math.random() < 0.8) return null; // pocas restas que den 0
  } else if (op === '×') {
    const [f1, f2] = paso.factor || [1, 10];
    a = azar(f1, f2);
    b = elegir(tablas);
    if (!paso.factor && Math.random() < 0.5) [a, b] = [b, a]; // tablas en los dos sentidos
    c = a * b;
  } else if (op === '÷') {
    const [q1, q2] = paso.cociente || [1, 10];
    b = elegir(tablas);
    c = azar(q1, q2);
    a = b * c;
  } else {
    return null;
  }

  if (paso.sinLlevadas && (op === '+' || op === '-') && !sinLlevar(a, b, op)) return null;

  // ¿Qué número falta?
  let oculto = 'c';
  if (paso.huecos && Math.random() < 0.5) oculto = Math.random() < 0.65 ? 'b' : 'a';
  const valores = { a, b, c };
  const respuesta = valores[oculto];
  if (String(respuesta).length > MAX_CIFRAS) return null;
  return { a, b, c, op, oculto, respuesta };
}

export function generar(paso) {
  for (let i = 0; i < 300; i++) {
    const p = intento(paso);
    if (p) return p;
  }
  console.warn('No se pudo generar una operación con este paso; revisa niveles.json', paso);
  return { a: 2, b: 3, c: 5, op: '+', oculto: 'c', respuesta: 5 };
}

export function textoVoz(p) {
  const pal = PALABRA[p.op];
  if (p.oculto === 'c') return `¿Cuánto es ${p.a} ${pal} ${p.b}?`;
  if (p.oculto === 'a') return `¿Qué número ${pal} ${p.b} es igual a ${p.c}?`;
  return `${p.a} ${pal} ¿qué número? es igual a ${p.c}`;
}

function htmlOperacion(p) {
  const parte = (k) => k === p.oculto
    ? `<span class="hueco vacio-hueco" id="hueco">?</span>`
    : `<span>${formatoNumero(p[k])}</span>`;
  return `${parte('a')}<span class="signo">${SIGNO[p.op]}</span>${parte('b')}<span class="signo">=</span>${parte('c')}`;
}

function validar(cfg) {
  if (!Array.isArray(cfg?.niveles) || !cfg.niveles.length) throw new Error(`${RUTA}: falta la lista "niveles".`);
  for (const n of cfg.niveles) {
    if (!Array.isArray(n.pasos) || !n.pasos.length) throw new Error(`${RUTA}: el nivel ${n.nivel} no tiene "pasos".`);
  }
}

// ---------- Pantalla ----------

export async function pantallaMates(cont) {
  const perfil = almacen.perfilActivo();
  if (!perfil) return ir('perfiles');
  const cfg = await cargarJSON(RUTA);
  validar(cfg);

  const TOTAL = cfg.preguntasPorRonda ?? 10;
  const SUBIR = cfg.aciertosParaSubir ?? 5;
  const BAJAR = cfg.fallosParaBajar ?? 2;
  const ronda = { n: 0, aciertos: 0, estrellas: 0 };
  let p = null;
  let entrada = '';
  let intentos = 0;
  let bloqueado = false;

  const nivelActual = () => {
    const n = perfil.niveles.mates;
    return cfg.niveles.find((l) => l.nivel === n)
      || cfg.niveles.filter((l) => l.nivel <= n).at(-1)
      || cfg.niveles[0];
  };

  const activa = () => cont.onclick === manejador; // ¿seguimos en esta ronda?

  function nueva() {
    if (!activa()) return;
    if (ronda.n >= TOTAL) return resumen();
    ronda.n++;
    const def = nivelActual();
    if (perfil.mates.paso >= def.pasos.length) perfil.mates.paso = def.pasos.length - 1;
    p = generar(def.pasos[perfil.mates.paso]);
    entrada = '';
    intentos = 0;
    bloqueado = false;
    pintar(def);
    if (perfil.leerEnVoz) hablar(textoVoz(p));
  }

  function pintar(def) {
    const pasos = def.pasos.length;
    cont.innerHTML = `
      ${cabecera({ titulo: 'Matemáticas', perfil })}
      <section class="mates">
        <div class="info-ronda">
          <span class="chip">Nivel ${def.nivel} · ${esc(def.nombre || '')}</span>
          <span class="dificultad" title="Dificultad">
            ${Array.from({ length: pasos }, (_, i) => `<span class="${i <= perfil.mates.paso ? 'lleno' : ''}"></span>`).join('')}
          </span>
          <div class="progreso"><div style="width:${((ronda.n - 1) / TOTAL) * 100}%"></div></div>
          <span class="chip">${ronda.n} / ${TOTAL}</span>
        </div>
        <div class="pizarra">
          <button class="btn-redondo leer" data-accion="leer" aria-label="Leer en voz alta">🔊</button>
          <div class="operacion" id="operacion">${htmlOperacion(p)}</div>
          <p class="mensaje" id="mensaje"></p>
        </div>
        ${teclado()}
      </section>`;
  }

  const $ = (s) => cont.querySelector(s);

  function mostrarEntrada(clase = '') {
    const h = $('#hueco');
    h.textContent = entrada ? formatoNumero(entrada) : '?';
    h.className = 'hueco ' + (entrada ? '' : 'vacio-hueco ') + clase;
  }

  function mensaje(texto, clase = '') {
    const m = $('#mensaje');
    m.textContent = texto;
    m.className = 'mensaje ' + clase;
  }

  async function comprobar() {
    if (bloqueado || entrada === '') return;
    const valor = Number(entrada);

    if (valor === p.respuesta) {
      bloqueado = true;
      mostrarEntrada('bien');
      sonido('acierto');
      if (intentos === 0) {
        const r = registrar(perfil, 'mates', true);
        ronda.aciertos++;
        ronda.estrellas += r.estrellas;
        const caja = $('#hueco').getBoundingClientRect();
        lluviaEstrellas(r.estrellas, { x: caja.left + caja.width / 2, y: caja.top });
        setTimeout(() => actualizarCabecera(perfil, { estrellas: true }), 900);
        const elogio = elegir(ELOGIOS) + (r.estrellas > 1 ? ' ¡Estrella extra por la racha!' : '');
        mensaje(elogio, 'bien');
        if (perfil.leerEnVoz) hablar(elegir(ELOGIOS));
        await esperar(900);
        await adaptar(true);
        await celebrarLogros(r.logros);
      } else {
        mensaje('¡Bien! Ahora sí 👍', 'bien');
        await esperar(900);
      }
      setTimeout(nueva, 400);
      return;
    }

    // Respuesta incorrecta
    intentos++;
    sonido('fallo');
    temblar($('#operacion'));
    if (intentos === 1) {
      registrar(perfil, 'mates', false);
      actualizarCabecera(perfil);
      await adaptar(false);
      mostrarEntrada('mal');
      mensaje('¡Casi! Inténtalo otra vez', 'mal');
      if (perfil.leerEnVoz) hablar('¡Casi! Inténtalo otra vez');
      setTimeout(() => {
        if (bloqueado || !activa()) return;
        entrada = '';
        mostrarEntrada();
      }, 700);
    } else {
      bloqueado = true;
      entrada = String(p.respuesta);
      mostrarEntrada('solucion');
      mensaje(`La respuesta era ${formatoNumero(p.respuesta)}`, 'mal');
      if (perfil.leerEnVoz) hablar(`La respuesta era ${p.respuesta}`);
      const teclas = $('.teclado');
      teclas.innerHTML = '<button class="siguiente" data-tecla="siguiente">Siguiente ➜</button>';
    }
  }

  async function adaptar(acierto) {
    const m = perfil.mates;
    if (acierto) {
      m.fallosSeguidos = 0;
      m.seguidos++;
      if (m.seguidos >= SUBIR) {
        m.seguidos = 0;
        const def = nivelActual();
        if (m.paso < def.pasos.length - 1) {
          m.paso++;
          aviso('💪 ¡Un poco más difícil!');
        } else {
          const siguiente = cfg.niveles.find((l) => l.nivel > def.nivel);
          if (siguiente) {
            perfil.niveles.mates = siguiente.nivel;
            perfil.subidas++;
            m.paso = 0;
            almacen.guardar();
            sonido('nivel');
            hablar(`¡Enhorabuena! Has subido al nivel ${siguiente.nivel}`);
            await preguntar({
              emoji: '🎉',
              titulo: `¡Nivel ${siguiente.nivel}!`,
              texto: `Has dominado el nivel ${def.nivel}. Ahora: ${siguiente.nombre || ''}`,
              botones: [{ texto: '¡Vamos! 🚀', valor: true }]
            });
            await celebrarLogros(comprobarLogros(perfil));
          }
        }
      }
    } else {
      m.seguidos = 0;
      m.fallosSeguidos++;
      if (m.fallosSeguidos >= BAJAR) {
        m.fallosSeguidos = 0;
        if (m.paso > 0) m.paso--;
      }
    }
    almacen.guardar();
  }

  async function resumen() {
    const perfecta = ronda.aciertos === TOTAL;
    if (perfecta) {
      perfil.rondasPerfectas++;
      almacen.guardar();
    }
    const emoji = perfecta ? '🏆' : ronda.aciertos >= TOTAL * 0.7 ? '🌟' : ronda.aciertos >= TOTAL * 0.4 ? '👍' : '💪';
    const titulo = perfecta ? '¡Ronda perfecta!' : ronda.aciertos >= TOTAL * 0.7 ? '¡Muy bien!' : '¡Buen trabajo!';
    cont.innerHTML = `
      ${cabecera({ titulo: 'Matemáticas', perfil })}
      <div class="resumen">
        <div class="grande">${emoji}</div>
        <h1>${titulo}</h1>
        <p style="font-size:1.4rem">Has acertado <strong>${ronda.aciertos}</strong> de ${TOTAL} a la primera</p>
        <p style="font-size:1.6rem;font-weight:800">+${ronda.estrellas} ⭐</p>
        <div class="botones">
          <button class="btn btn-secundario" data-fin="menu">🏠 Menú</button>
          <button class="btn" data-fin="otra">🔁 Otra ronda</button>
        </div>
      </div>`;
    sonido(perfecta ? 'logro' : 'acierto');
    hablar(`${titulo} Has acertado ${ronda.aciertos} de ${TOTAL}.`);
    await celebrarLogros(comprobarLogros(perfil));
  }

  const manejador = (e) => {
    const fin = e.target.closest('[data-fin]')?.dataset.fin;
    if (fin === 'menu') return ir('menu');
    if (fin === 'otra') return ir('mates');
    if (e.target.closest('[data-accion="leer"]')) return hablar(textoVoz(p));
    const t = e.target.closest('[data-tecla]')?.dataset.tecla;
    if (!t) return;
    if (t === 'siguiente') return nueva();
    if (bloqueado) return;
    if (t === 'ok') return comprobar();
    if (t === 'borrar') entrada = entrada.slice(0, -1);
    else if (entrada.length < MAX_CIFRAS) entrada = (entrada === '0' ? '' : entrada) + t;
    mostrarEntrada();
  };
  cont.onclick = manejador;

  nueva();
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
