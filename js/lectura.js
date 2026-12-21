// Comprensión lectora: un texto corto y sus preguntas de opción múltiple.
import * as almacen from './almacen.js';
import { ir } from './nav.js';
import { indice, cargarJSON } from './contenido.js';
import { hablar, callar, sonido } from './audio.js';
import { registrar, comprobarLogros, celebrarLogros } from './recompensas.js';
import { esc, cabecera, actualizarCabecera, lluviaEstrellas, temblar, preguntar, elegir } from './ui.js';

const ELOGIOS = ['¡Muy bien!', '¡Correcto!', '¡Genial!', '¡Lo has encontrado!', '¡Eso es!', '¡Buena lectura!'];
const TEXTOS_PERFECTOS_PARA_SUBIR = 4; // textos seguidos sin fallos para subir de nivel
const LETRAS = ['A', 'B', 'C', 'D', 'E'];
const TAM_TEXTO = { 1: 1.55, 2: 1.45, 3: 1.35, 4: 1.25, 5: 1.2, 6: 1.15 };

const barajar = (lista) => {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ---------- Carga y validación ----------

async function cargarNivel(nivel) {
  const idx = await indice();
  const disponibles = Object.keys(idx.lectura || {}).map(Number).filter(Boolean).sort((a, b) => a - b);
  if (!disponibles.length) throw new Error('No hay textos de lectura en data/indice.json.');
  const usado = disponibles.filter((n) => n <= nivel).at(-1) ?? disponibles[0];
  const ruta = idx.lectura[usado];
  const datos = await cargarJSON(ruta);
  return { textos: validar(datos, ruta), nivelUsado: usado, disponibles };
}

function validar(datos, ruta) {
  if (!Array.isArray(datos?.textos)) throw new Error(`${ruta}: falta la lista "textos".`);
  const buenos = datos.textos.filter((t, i) => {
    const ok = t && t.id && t.texto && Array.isArray(t.preguntas) && t.preguntas.length &&
      t.preguntas.every((p) => p.pregunta && Array.isArray(p.opciones) && p.opciones.length >= 2);
    if (!ok) console.warn(`${ruta}: el texto nº ${i + 1} (${t?.id || 'sin id'}) está incompleto y se ignora.`);
    return ok;
  });
  if (!buenos.length) throw new Error(`${ruta}: no hay ningún texto completo (cada uno necesita id, texto y preguntas con opciones).`);
  return buenos;
}

// Primero textos no leídos; si ya los ha leído todos, el que leyó hace más tiempo.
function elegirTexto(perfil, textos) {
  const leidos = perfil.lectura.leidos;
  const nuevos = textos.filter((t) => !leidos[t.id]);
  if (nuevos.length) return elegir(nuevos);
  return [...textos].sort((a, b) => (leidos[a.id].fecha < leidos[b.id].fecha ? -1 : 1))[0];
}

const parrafos = (texto) =>
  String(texto).split(/\n\s*\n/).map((p) => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');

// ---------- Pantalla ----------

export async function pantallaLectura(cont) {
  const perfil = almacen.perfilActivo();
  if (!perfil) return ir('perfiles');
  const { textos, nivelUsado, disponibles } = await cargarNivel(perfil.niveles.lectura);
  const t = elegirTexto(perfil, textos);

  const estado = { fase: 'leer', i: 0, aciertos: 0, estrellas: 0, intentos: 0, opciones: [], bloqueado: false };

  cont.innerHTML = `
    ${cabecera({ titulo: 'Lectura', perfil })}
    <section class="lectura fase-leer" style="--tam-texto:${TAM_TEXTO[nivelUsado] || 1.3}rem">
      <article class="texto-lectura">
        <div class="titulo-texto"><span class="emoji-texto">${esc(t.emoji || '📖')}</span><h2>${esc(t.titulo || '')}</h2></div>
        ${parrafos(t.texto)}
      </article>
      <aside class="panel-lectura" id="panel"></aside>
    </section>`;

  const $ = (s) => cont.querySelector(s);
  const seccion = $('.lectura');
  const panel = $('#panel');

  function pintarLeer() {
    panel.innerHTML = `
      <span class="chip">Nivel ${nivelUsado} · ${t.preguntas.length} preguntas</span>
      <p class="instruccion">Lee el texto con atención. Después responderás unas preguntas.</p>
      <button class="btn btn-secundario" data-accion="escuchar">🔊 Escuchar el texto</button>
      <button class="btn btn-grande" data-accion="listo">¡Ya lo he leído! ➜</button>`;
  }

  function textoPregunta(p, opciones) {
    const lista = opciones.map((o) => o.texto);
    return `${p.pregunta} ${lista.slice(0, -1).join(', ')} o ${lista.at(-1)}.`;
  }

  function pintarPregunta() {
    const p = t.preguntas[estado.i];
    estado.opciones = barajar(p.opciones.map((texto, k) => ({ texto, correcta: k === 0 })));
    estado.intentos = 0;
    estado.bloqueado = false;
    panel.innerHTML = `
      <div class="fila-pregunta">
        <span class="chip">Pregunta ${estado.i + 1} de ${t.preguntas.length}</span>
        <button class="btn-redondo" data-accion="leer-pregunta" aria-label="Leer la pregunta">🔊</button>
      </div>
      <h2 class="pregunta">${esc(p.pregunta)}</h2>
      <div class="opciones">
        ${estado.opciones.map((o, k) => `
          <button class="opcion" data-opcion="${k}">
            <span class="letra">${LETRAS[k]}</span><span>${esc(o.texto)}</span>
          </button>`).join('')}
      </div>
      <p class="mensaje" id="mensaje"></p>
      <div id="siguiente"></div>`;
    if (perfil.leerEnVoz) hablar(textoPregunta(p, estado.opciones));
  }

  function mensaje(texto, clase = '') {
    const m = $('#mensaje');
    m.textContent = texto;
    m.className = 'mensaje ' + clase;
  }

  async function responder(k) {
    if (estado.bloqueado) return;
    const boton = panel.querySelector(`[data-opcion="${k}"]`);
    if (boton.disabled) return;
    const o = estado.opciones[k];

    if (o.correcta) {
      estado.bloqueado = true;
      boton.classList.add('bien');
      sonido('acierto');
      if (estado.intentos === 0) {
        const r = registrar(perfil, 'lectura', true);
        estado.aciertos++;
        estado.estrellas += r.estrellas;
        const caja = boton.getBoundingClientRect();
        lluviaEstrellas(r.estrellas, { x: caja.left + caja.width / 2, y: caja.top });
        setTimeout(() => actualizarCabecera(perfil, { estrellas: true }), 900);
        const elogio = elegir(ELOGIOS);
        mensaje(elogio + (r.estrellas > 1 ? ' ¡Estrella extra por la racha!' : ''), 'bien');
        if (perfil.leerEnVoz) hablar(elogio);
        await esperar(1000);
        await celebrarLogros(r.logros);
      } else {
        mensaje('¡Bien! Ahora sí 👍', 'bien');
        await esperar(1000);
      }
      if (activa()) siguiente();
      return;
    }

    // Respuesta incorrecta
    estado.intentos++;
    boton.classList.add('mal');
    boton.disabled = true;
    sonido('fallo');
    temblar(boton);
    if (estado.intentos === 1) {
      registrar(perfil, 'lectura', false);
      actualizarCabecera(perfil);
      const quedan = panel.querySelectorAll('.opcion:not(:disabled)').length;
      if (quedan > 1) {
        mensaje('¡Casi! Busca la respuesta en el texto', 'mal');
        if (perfil.leerEnVoz) hablar('¡Casi! Busca la respuesta en el texto');
        return;
      }
    }
    // Segundo fallo (o solo quedaba una): enseñamos la correcta
    estado.bloqueado = true;
    const k2 = estado.opciones.findIndex((x) => x.correcta);
    panel.querySelector(`[data-opcion="${k2}"]`).classList.add('solucion');
    mensaje('Esta era la respuesta correcta', 'mal');
    if (perfil.leerEnVoz) hablar(`La respuesta correcta era: ${estado.opciones[k2].texto}`);
    $('#siguiente').innerHTML = '<button class="btn btn-grande" data-accion="siguiente">Siguiente ➜</button>';
  }

  function siguiente() {
    estado.i++;
    if (estado.i < t.preguntas.length) return pintarPregunta();
    terminar();
  }

  async function terminar() {
    callar();
    const total = t.preguntas.length;
    const perfecto = estado.aciertos === total;
    perfil.lectura.leidos[t.id] = { fecha: new Date().toISOString(), aciertos: estado.aciertos, total };
    if (perfecto) {
      perfil.rondasPerfectas++;
      perfil.lectura.perfectosSeguidos++;
    } else {
      perfil.lectura.perfectosSeguidos = 0;
    }
    almacen.guardar();

    const emoji = perfecto ? '🏆' : estado.aciertos >= total / 2 ? '🌟' : '💪';
    const titulo = perfecto ? '¡Lo has entendido todo!' : estado.aciertos >= total / 2 ? '¡Muy bien!' : '¡Buen trabajo!';
    cont.innerHTML = `
      ${cabecera({ titulo: 'Lectura', perfil })}
      <div class="resumen">
        <div class="grande">${emoji}</div>
        <h1>${titulo}</h1>
        <p style="font-size:1.3rem">«${esc(t.titulo || '')}»</p>
        <p style="font-size:1.4rem">Has acertado <strong>${estado.aciertos}</strong> de ${total} a la primera</p>
        <p style="font-size:1.6rem;font-weight:800">+${estado.estrellas} ⭐</p>
        <div class="botones">
          <button class="btn btn-secundario" data-fin="menu">🏠 Menú</button>
          <button class="btn" data-fin="otro">📖 Otro texto</button>
        </div>
      </div>`;
    sonido(perfecto ? 'logro' : 'acierto');
    hablar(`${titulo} Has acertado ${estado.aciertos} de ${total}.`);

    // Subida de nivel tras varios textos perfectos seguidos
    const siguienteNivel = disponibles.find((n) => n > nivelUsado);
    if (perfecto && perfil.lectura.perfectosSeguidos >= TEXTOS_PERFECTOS_PARA_SUBIR && siguienteNivel
        && perfil.niveles.lectura < almacen.NIVEL_MAX) {
      perfil.niveles.lectura = siguienteNivel;
      perfil.subidas++;
      perfil.lectura.perfectosSeguidos = 0;
      almacen.guardar();
      await esperar(1200);
      sonido('nivel');
      hablar(`¡Enhorabuena! Has subido al nivel ${siguienteNivel} de lectura`);
      await preguntar({
        emoji: '🎉',
        titulo: `¡Nivel ${siguienteNivel} de lectura!`,
        texto: `Has entendido ${TEXTOS_PERFECTOS_PARA_SUBIR} textos seguidos sin fallos. ¡Ahora textos un poco más largos!`,
        botones: [{ texto: '¡Vamos! 🚀', valor: true }]
      });
    }
    await celebrarLogros(comprobarLogros(perfil));
  }

  const manejador = (e) => {
    const fin = e.target.closest('[data-fin]')?.dataset.fin;
    if (fin === 'menu') return ir('menu');
    if (fin === 'otro') return ir('lectura');
    const op = e.target.closest('[data-opcion]');
    if (op) return responder(Number(op.dataset.opcion));
    const a = e.target.closest('[data-accion]')?.dataset.accion;
    if (a === 'escuchar') {
      if (window.speechSynthesis?.speaking) return callar();
      return hablar(`${t.titulo || ''}. ${t.texto}`, 'es-ES', { velocidad: 0.9 });
    }
    if (a === 'listo') {
      callar();
      estado.fase = 'preguntas';
      seccion.classList.replace('fase-leer', 'fase-preguntas');
      return pintarPregunta();
    }
    if (a === 'leer-pregunta') return hablar(textoPregunta(t.preguntas[estado.i], estado.opciones));
    if (a === 'siguiente') return siguiente();
  };
  const activa = () => cont.onclick === manejador;
  cont.onclick = manejador;

  pintarLeer();
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
