// Secciones de preguntas: Geometría, Lengua y Ciencias. Comparten pantalla; solo cambia el contenido.
import * as almacen from './almacen.js';
import { ir } from './nav.js';
import { indice, cargarJSON } from './contenido.js';
import { hablar, sonido } from './audio.js';
import { registrar, comprobarLogros, celebrarLogros } from './recompensas.js';
import { dibujar, existeFigura, existeGenerador, generarGeometria } from './figuras.js';
import { esc, cabecera, actualizarCabecera, lluviaEstrellas, temblar, preguntar, elegir } from './ui.js';

const TOTAL = 10;                 // preguntas por ronda
const PERFECTAS_PARA_SUBIR = 2;   // rondas perfectas seguidas para subir de nivel
const VECES_GENERADA = 2;         // veces que un ejercicio con números al azar puede salir en una ronda
const NOMBRES = { geometria: 'Geometría', lengua: 'Lengua', ciencias: 'Ciencias' };
const ELOGIOS = ['¡Muy bien!', '¡Correcto!', '¡Genial!', '¡Eso es!', '¡Bravo!'];

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const barajar = (lista) => lista.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

// ---------- Contenido ----------

const opcionValida = (o) => (typeof o === 'string' && o !== '') || (o?.figura && existeFigura(o.figura));

function valida(p) {
  if (!p) return false;
  if (p.generar) return existeGenerador(p.generar);
  if (!p.pregunta || (p.figura && !existeFigura(p.figura))) return false;
  if (p.ordenar) return Array.isArray(p.ordenar) && p.ordenar.length >= 2;
  return Array.isArray(p.opciones) && p.opciones.length >= 2 && p.opciones.every(opcionValida);
}

async function cargarNivel(materia, nivel) {
  const rutas = (await indice())[materia] || {};
  const disponibles = Object.keys(rutas).map(Number).filter(Boolean).sort((a, b) => a - b);
  if (!disponibles.length) throw new Error(`No hay preguntas de ${materia} en data/indice.json.`);
  const usado = disponibles.filter((n) => n <= nivel).at(-1) ?? disponibles[0];
  const ruta = rutas[usado];
  const datos = await cargarJSON(ruta);
  if (!Array.isArray(datos?.preguntas)) throw new Error(`${ruta}: falta la lista "preguntas".`);
  const buenas = datos.preguntas.filter((p, i) => {
    const ok = valida(p);
    if (!ok) console.warn(`${ruta}: la pregunta nº ${i + 1} (${p?.pregunta || p?.generar || 'sin texto'}) está incompleta y se ignora.`);
    return ok;
  });
  if (!buenas.length) throw new Error(`${ruta}: no hay ninguna pregunta completa.`);
  return { preguntas: buenas, nombre: datos.nombre || '', nivelUsado: usado, disponibles };
}

// Clave corta para recordar aciertos y fallos sin guardar el texto entero.
function clave(p) {
  const t = p.generar ? JSON.stringify(p) : p.pregunta + JSON.stringify(p.figura || p.emoji || '') + JSON.stringify(p.opciones?.[0] ?? p.ordenar);
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

// Salen más a menudo las que no ha visto o las que falla.
function elegirRonda(preguntas, memoria) {
  const bolsa = preguntas.flatMap((p) => Array(p.generar ? VECES_GENERADA : 1).fill(p));
  const ronda = [];
  while (ronda.length < TOTAL && bolsa.length) {
    const pesos = bolsa.map((p) => {
      const s = memoria[clave(p)];
      return p.generar ? 1 : s ? (s.f + 1) / (s.a + 1) : 2;
    });
    let r = Math.random() * pesos.reduce((x, y) => x + y, 0);
    let i = 0;
    while (i < bolsa.length - 1 && (r -= pesos[i]) > 0) i++;
    ronda.push(bolsa.splice(i, 1)[0]);
  }
  return barajar(ronda);
}

// ---------- Preguntas sueltas para la aventura ----------

// Devuelve una función que da preguntas de opciones con el formato de juegos.js.
// Con ayuda (2 o más), salen del nivel anterior.
export async function crearPreguntas(materia, nivel) {
  const deOpciones = (n) => n.preguntas.filter((p) => !p.ordenar);
  const actual = await cargarNivel(materia, nivel);
  const anterior = actual.disponibles.filter((n) => n < actual.nivelUsado).at(-1);
  const grupos = [deOpciones(actual)];
  if (anterior) grupos.push(deOpciones(await cargarNivel(materia, anterior)));
  const mazos = grupos.map(() => []);
  return (ayuda = 0) => {
    const g = ayuda >= 2 ? grupos.length - 1 : 0;
    if (!mazos[g].length) mazos[g] = barajar(grupos[g]);
    const def = mazos[g].pop();
    const p = def.generar ? generarGeometria(def) : def;
    const opciones = barajar(p.opciones.map((o, k) => ({
      html: o.figura ? dibujar(o.figura) : esc(o), texto: o.figura ? '' : o, correcta: k === 0
    })));
    const visual = p.figura ? dibujar(p.figura) : p.emoji ? `<span class="visual grande-juego">${esc(p.emoji)}</span>` : '';
    const leibles = opciones.map((o) => o.texto).filter(Boolean);
    return {
      materia, opciones,
      enLista: true, // una respuesta por fila: los textos pueden ser largos
      conFiguras: opciones.some((o) => !o.texto),
      html: `${visual}<p class="enunciado">${esc(p.pregunta)}</p>`,
      voz: () => hablar(`${p.pregunta}${leibles.length ? ` ${leibles.slice(0, -1).join(', ')} o ${leibles.at(-1)}.` : ''}`),
      pista: 'Vuelve a leer la pregunta y piensa en las que quedan.',
      solucion: p.opciones[0].figura ? 'la marcada en naranja' : p.opciones[0],
      explica: p.explica
    };
  };
}

// ---------- Pantalla ----------

export const pantallaPreguntas = (materia) => (cont) => pantalla(cont, materia);

async function pantalla(cont, materia) {
  const perfil = almacen.perfilActivo();
  if (!perfil) return ir('perfiles');
  const { preguntas, nombre, nivelUsado, disponibles } = await cargarNivel(materia, perfil.niveles[materia]);
  const memoria = (perfil.preguntas[materia] ??= { vistas: {}, perfectasSeguidas: 0 });
  const ronda = elegirRonda(preguntas, memoria.vistas);
  const e = { i: -1, q: null, def: null, intentos: 0, bloqueado: true, aciertos: 0, estrellas: 0, logros: [], puestas: [] };
  const $ = (s) => cont.querySelector(s);

  cont.innerHTML = `
    ${cabecera({ titulo: NOMBRES[materia] || materia, perfil })}
    <div class="info-ronda">
      <span class="chip">Nivel ${nivelUsado}${nombre ? ` · ${esc(nombre)}` : ''}</span>
      <div class="progreso"><div id="barra" style="width:0%"></div></div>
      <span class="chip" id="cuenta"></span>
    </div>
    <section class="juego-zona preguntas" id="zona"></section>`;

  function voz() {
    const { pregunta, opciones, ordenar } = e.q;
    const leibles = ordenar ? [] : opciones.filter((o) => o.texto).map((o) => o.texto);
    hablar(`${pregunta}${leibles.length ? ` ${leibles.slice(0, -1).join(', ')} o ${leibles.at(-1)}.` : ''}`);
  }

  function mensaje(texto, clase = '') {
    const m = $('#mensaje');
    m.textContent = texto;
    m.className = 'mensaje ' + clase;
  }

  function nueva() {
    if (!activa()) return;
    e.i++;
    if (e.i >= ronda.length) return terminar();
    e.def = ronda[e.i];
    const p = e.def.generar ? generarGeometria(e.def) : e.def;
    e.q = { ...p, opciones: p.ordenar ? null : barajar(p.opciones.map((o, k) => ({ texto: typeof o === 'string' ? o : '', figura: o.figura, correcta: k === 0 }))) };
    e.intentos = 0;
    e.puestas = [];
    e.bloqueado = false;
    $('#barra').style.width = (e.i / ronda.length) * 100 + '%';
    $('#cuenta').textContent = `${e.i + 1} / ${ronda.length}`;

    const visual = p.figura ? dibujar(p.figura) : p.emoji ? `<span class="visual grande-juego">${esc(p.emoji)}</span>` : '';
    const conFiguras = !p.ordenar && e.q.opciones.some((o) => o.figura);
    $('#zona').innerHTML = `
      <div class="tarjeta-juego">
        <button class="btn-redondo leer" data-accion="leer" aria-label="Leer en voz alta">🔊</button>
        ${visual}
        <p class="enunciado">${esc(p.pregunta)}</p>
        <p class="mensaje" id="mensaje"></p>
        <div id="siguiente"></div>
      </div>
      ${p.ordenar ? '<div class="ordenar" id="ordenar"></div>' : `
        <div class="opciones-ingles opciones-juego ${conFiguras ? 'con-figuras' : ''}">
          ${e.q.opciones.map((o, k) => `<button class="opcion-ingles" data-opcion="${k}" ${o.figura ? `aria-label="Dibujo ${k + 1}"` : ''}>${o.figura ? dibujar(o.figura) : esc(o.texto)}</button>`).join('')}
        </div>`}`;
    if (p.ordenar) {
      // Que nunca salgan ya ordenadas
      const orden = p.ordenar.map((_, i) => i);
      do e.piezas = barajar(orden); while (e.piezas.every((v, i) => p.ordenar[v] === p.ordenar[i]));
      pintarOrden();
    }
    if (perfil.leerEnVoz) voz();
  }

  function pintarOrden(clase = '') {
    const { ordenar } = e.q;
    $('#ordenar').innerHTML = `
      <div class="huecos-orden ${clase}">
        ${ordenar.map((_, i) => (e.puestas[i] === undefined
          ? `<span class="hueco-orden">${i + 1}</span>`
          : `<button class="pieza-orden" data-quitar="${i}">${esc(ordenar[e.puestas[i]])}</button>`)).join('')}
      </div>
      <div class="piezas-orden">
        ${e.piezas.map((v) => `<button class="pieza-orden" data-poner="${v}" ${e.puestas.includes(v) ? 'disabled' : ''}>${esc(ordenar[v])}</button>`).join('')}
      </div>`;
  }

  async function acierto(nodo) {
    e.bloqueado = true;
    sonido('acierto');
    let logros = [];
    if (e.intentos === 0) {
      apuntar(true);
      const r = registrar(perfil, materia, true);
      logros = r.logros;
      e.aciertos++;
      e.estrellas += r.estrellas;
      const c = nodo.getBoundingClientRect();
      lluviaEstrellas(r.estrellas, { x: c.left + c.width / 2, y: c.top });
      actualizarCabecera(perfil, { estrellas: true });
      const elogio = elegir(ELOGIOS);
      mensaje(elogio, 'bien');
      if (perfil.leerEnVoz) hablar(elogio);
    } else mensaje('¡Bien! Ahora sí 👍', 'bien');
    await esperar(1100);
    if (!activa()) return;
    await celebrarLogros(logros);
    nueva();
  }

  // Devuelve true si ya hay que enseñar la solución.
  function fallo(nodo, quedan) {
    e.intentos++;
    sonido('fallo');
    temblar(nodo);
    if (e.intentos === 1) {
      apuntar(false);
      registrar(perfil, materia, false);
      actualizarCabecera(perfil);
      if (quedan) {
        mensaje('¡Casi! Prueba otra vez', 'mal');
        if (perfil.leerEnVoz) hablar('¡Casi! Prueba otra vez');
        return false;
      }
    }
    e.bloqueado = true;
    const buena = e.q.ordenar ? '' : e.q.opciones.find((o) => o.correcta).texto;
    const texto = e.q.explica || (buena ? `La respuesta es: ${buena}` : 'Fíjate en la solución');
    mensaje(`💡 ${texto}`, 'pista');
    if (perfil.leerEnVoz) hablar(texto);
    $('#siguiente').innerHTML = '<button class="btn" data-accion="siguiente">Siguiente ➜</button>';
    return true;
  }

  function apuntar(bien) {
    if (e.def.generar) return;
    const s = (memoria.vistas[clave(e.def)] ??= { a: 0, f: 0 });
    bien ? s.a++ : s.f++;
  }

  function pulsarOpcion(k, boton) {
    if (e.q.opciones[k].correcta) {
      boton.classList.add('bien');
      return acierto(boton);
    }
    boton.classList.add('mal');
    boton.disabled = true;
    if (fallo(boton, e.q.opciones.length > 2)) {
      e.q.opciones.forEach((o, i) => o.correcta && $(`[data-opcion="${i}"]`).classList.add('solucion'));
    }
  }

  function poner(v) {
    const { ordenar } = e.q;
    let i = 0;
    while (e.puestas[i] !== undefined) i++;
    e.puestas[i] = v;
    sonido('pulsar');
    pintarOrden();
    if (ordenar.some((_, k) => e.puestas[k] === undefined)) return;
    // Se comparan los textos: si hay dos piezas iguales, da igual cuál vaya antes
    if (ordenar.every((t, k) => ordenar[e.puestas[k]] === t)) {
      pintarOrden('bien');
      return acierto($('.huecos-orden'));
    }
    if (fallo($('#ordenar'), true)) {
      e.puestas = ordenar.map((_, k) => k);
      return pintarOrden('solucion');
    }
    // Se quedan puestas las que ya estaban en su sitio
    e.puestas = e.puestas.map((x, k) => (ordenar[x] === ordenar[k] ? x : undefined));
    pintarOrden();
  }

  async function terminar() {
    const total = ronda.length;
    const perfecta = e.aciertos === total;
    if (perfecta) {
      perfil.rondasPerfectas++;
      memoria.perfectasSeguidas++;
    } else memoria.perfectasSeguidas = 0;
    const siguienteNivel = disponibles.find((n) => n > nivelUsado);
    const sube = perfecta && memoria.perfectasSeguidas >= PERFECTAS_PARA_SUBIR && siguienteNivel;
    if (sube) {
      perfil.niveles[materia] = siguienteNivel;
      perfil.subidas++;
      memoria.perfectasSeguidas = 0;
    }
    almacen.guardar();

    const bien = e.aciertos >= total / 2;
    const titulo = perfecta ? '¡Ronda perfecta!' : bien ? '¡Muy bien!' : '¡Buen trabajo!';
    cont.innerHTML = `
      ${cabecera({ titulo: NOMBRES[materia] || materia, perfil })}
      <div class="resumen">
        <div class="grande">${perfecta ? '🏆' : bien ? '🌟' : '💪'}</div>
        <h1>${titulo}</h1>
        <p style="font-size:1.4rem">Has acertado <strong>${e.aciertos}</strong> de ${total} a la primera</p>
        <p style="font-size:1.6rem;font-weight:800">+${e.estrellas} ⭐</p>
        <div class="botones">
          <button class="btn btn-secundario" data-fin="menu">🏠 Menú</button>
          <button class="btn" data-fin="otra">🔁 Otra ronda</button>
        </div>
      </div>`;
    sonido(perfecta ? 'logro' : 'acierto');
    hablar(`${titulo} Has acertado ${e.aciertos} de ${total}.`);
    if (sube) {
      await esperar(1200);
      if (!activa()) return;
      sonido('nivel');
      hablar(`¡Enhorabuena! Has subido al nivel ${siguienteNivel}`);
      await preguntar({
        emoji: '🎉', titulo: `¡Nivel ${siguienteNivel} de ${NOMBRES[materia] || materia}!`,
        texto: `Has hecho ${PERFECTAS_PARA_SUBIR} rondas perfectas seguidas.`,
        botones: [{ texto: '¡Vamos! 🚀', valor: true }]
      });
    }
    await celebrarLogros(comprobarLogros(perfil));
  }

  const manejador = (ev) => {
    const fin = ev.target.closest('[data-fin]')?.dataset.fin;
    if (fin) return ir(fin === 'menu' ? 'menu' : materia);
    const a = ev.target.closest('[data-accion]')?.dataset.accion;
    if (a === 'leer') return voz();
    if (a === 'siguiente') return nueva();
    if (e.bloqueado) return;
    const op = ev.target.closest('[data-opcion]');
    if (op) return op.disabled ? undefined : pulsarOpcion(Number(op.dataset.opcion), op);
    const pon = ev.target.closest('[data-poner]');
    if (pon && !pon.disabled) return poner(Number(pon.dataset.poner));
    const quita = ev.target.closest('[data-quitar]');
    if (quita) {
      e.puestas[Number(quita.dataset.quitar)] = undefined;
      pintarOrden();
    }
  };
  const activa = () => cont.onclick === manejador;
  cont.onclick = manejador;
  nueva();
}
