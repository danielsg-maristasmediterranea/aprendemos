// Inglés: vocabulario con emoji, escuchar, emparejar y pronunciar.
import * as almacen from './almacen.js';
import { ir, alSalir } from './nav.js';
import { indice, cargarJSON } from './contenido.js';
import { hablar, callar, sonido } from './audio.js';
import { registrar, comprobarLogros, celebrarLogros } from './recompensas.js';
import { esc, cabecera, actualizarCabecera, lluviaEstrellas, temblar, preguntar, elegir } from './ui.js';
import * as micro from './microfono.js';

const VOZ_INGLES = 'en-GB';
const PREGUNTAS_POR_RONDA = 10;
const RONDAS_PERFECTAS_PARA_SUBIR = 2;
const ELOGIOS = ['¡Muy bien!', '¡Genial!', '¡Correcto!', '¡Fantástico!', '¡Eso es!'];

const barajar = (lista) => {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const decirIngles = (texto) => hablar(texto, VOZ_INGLES);

// ---------- Carga y validación ----------

async function cargarNivel(nivel) {
  const idx = await indice();
  const disponibles = Object.keys(idx.ingles || {}).map(Number).filter(Boolean).sort((a, b) => a - b);
  if (!disponibles.length) throw new Error('No hay vocabulario de inglés en data/indice.json.');
  const usado = disponibles.filter((n) => n <= nivel).at(-1) ?? disponibles[0];
  const ruta = idx.ingles[usado];
  const datos = await cargarJSON(ruta);
  if (!Array.isArray(datos?.palabras)) throw new Error(`${ruta}: falta la lista "palabras".`);
  const palabras = datos.palabras.filter((p, i) => {
    const ok = p && p.en && p.es && (p.emoji || p.imagen);
    if (!ok) console.warn(`${ruta}: la palabra nº ${i + 1} está incompleta (necesita en, es y emoji o imagen) y se ignora.`);
    return ok;
  });
  if (palabras.length < 4) throw new Error(`${ruta}: hacen falta al menos 4 palabras completas.`);
  return { palabras, nivelUsado: usado, nombre: datos.nombre || '', disponibles };
}

const visual = (p, clase = '') =>
  p.imagen
    ? `<img class="visual ${clase}" src="${esc(p.imagen)}" alt="">`
    : `<span class="visual ${clase}">${esc(p.emoji)}</span>`;

// ---------- Pantalla ----------

export async function pantallaIngles(cont) {
  const perfil = almacen.perfilActivo();
  if (!perfil) return ir('perfiles');
  const { palabras, nivelUsado, nombre, disponibles } = await cargarNivel(perfil.niveles.ingles);
  const ajusteMicro = almacen.ajustes().microfono !== false;
  let microDenegado = false; // si se deniega el permiso, no lo volvemos a pedir en esta sesión
  const conMicro = () => ajusteMicro && !microDenegado;

  alSalir(() => {
    micro.cancelarGrabacion();
    micro.pararEscucha();
  });

  const ronda = { n: 0, aciertos: 0, estrellas: 0, recientes: [] };
  const statsPalabra = (p) => (perfil.ingles.palabras[p.en] ??= { a: 0, f: 0 });

  // Elige palabras: más probabilidad para las que más le cuestan, sin repetir las últimas.
  function elegirPalabras(cuantas) {
    const elegidas = [];
    let candidatas = palabras.filter((p) => !ronda.recientes.includes(p.en));
    if (candidatas.length < cuantas) candidatas = [...palabras];
    for (let k = 0; k < cuantas && candidatas.length; k++) {
      const pesos = candidatas.map((p) => {
        const s = perfil.ingles.palabras[p.en] || { a: 0, f: 0 };
        return (s.f + 1) / (s.a + 1) + (s.a + s.f === 0 ? 0.5 : 0);
      });
      let r = Math.random() * pesos.reduce((x, y) => x + y, 0);
      let i = 0;
      while (r > pesos[i] && i < pesos.length - 1) r -= pesos[i++];
      elegidas.push(candidatas[i]);
      candidatas = candidatas.filter((_, j) => j !== i);
    }
    ronda.recientes = [...ronda.recientes, ...elegidas.map((p) => p.en)].slice(-6);
    return elegidas;
  }

  const opcionesPara = (objetivo, n = 4) =>
    barajar([objetivo, ...barajar(palabras.filter((p) => p.en !== objetivo.en && p.emoji !== objetivo.emoji)).slice(0, n - 1)]);

  function tipoSiguiente() {
    const pesos = nivelUsado <= 1
      ? { oir: 4, ver: 2, emparejar: 2, decir: 2 }
      : { oir: 2, ver: 2, traducir: 2, emparejar: 2, decir: 2 };
    const bolsa = Object.entries(pesos).flatMap(([t, w]) => Array(w).fill(t));
    return elegir(bolsa);
  }

  // ---------- Estructura de la pantalla ----------

  function pintarBase() {
    cont.innerHTML = `
      ${cabecera({ titulo: 'Inglés', perfil })}
      <div class="info-ronda">
        <span class="chip">Nivel ${nivelUsado}${nombre ? ' · ' + esc(nombre) : ''}</span>
        <div class="progreso"><div id="barra" style="width:0%"></div></div>
        <span class="chip" id="contador"></span>
      </div>
      <section class="ingles" id="zona"></section>`;
  }

  const $ = (s) => cont.querySelector(s);
  const zona = () => $('#zona');

  function mensaje(texto, clase = '') {
    const m = $('#mensaje');
    if (!m) return;
    m.textContent = texto;
    m.className = 'mensaje ' + clase;
  }

  function siguiente() {
    if (!activa()) return;
    micro.cancelarGrabacion();
    micro.pararEscucha();
    if (ronda.n >= PREGUNTAS_POR_RONDA) return resumen();
    ronda.n++;
    $('#barra').style.width = ((ronda.n - 1) / PREGUNTAS_POR_RONDA) * 100 + '%';
    $('#contador').textContent = `${ronda.n} / ${PREGUNTAS_POR_RONDA}`;
    const tipo = tipoSiguiente();
    if (tipo === 'emparejar') return ejercicioEmparejar();
    return ejercicioOpciones(tipo);
  }

  // Acierto/fallo comunes. Devuelve las estrellas ganadas.
  function anotar(p, acierto, origen) {
    const s = statsPalabra(p);
    acierto ? s.a++ : s.f++;
    const r = registrar(perfil, 'ingles', acierto);
    if (acierto) {
      ronda.aciertos++;
      ronda.estrellas += r.estrellas;
      lluviaEstrellas(r.estrellas, origen);
      setTimeout(() => actualizarCabecera(perfil, { estrellas: true }), 900);
    } else {
      actualizarCabecera(perfil);
    }
    return r;
  }

  const centro = (nodo) => {
    const c = nodo.getBoundingClientRect();
    return { x: c.left + c.width / 2, y: c.top };
  };

  // ---------- Ejercicios con opciones: oir, ver, traducir, decir ----------

  function ejercicioOpciones(tipo) {
    const [objetivo] = elegirPalabras(1);
    const opciones = opcionesPara(objetivo);
    const estado = { intentos: 0, bloqueado: false };

    const enunciados = {
      oir: 'Escucha y elige el dibujo',
      ver: '¿Cómo se dice en inglés?',
      traducir: '¿Qué significa en español?',
      decir: '¿Cómo se dice en inglés? ¡Dilo en voz alta!'
    };
    const cabeza = {
      oir: `<button class="btn-altavoz" data-accion="repetir" aria-label="Escuchar otra vez">🔊</button>`,
      ver: `<div class="tarjeta-palabra">${visual(objetivo, 'grande')}</div>`,
      traducir: `<div class="tarjeta-palabra"><span class="palabra-en">${esc(objetivo.en)}</span>
                 <button class="btn-redondo" data-accion="repetir" aria-label="Escuchar">🔊</button></div>`,
      decir: `<div class="tarjeta-palabra">${visual(objetivo, 'grande')}</div>`
    }[tipo];
    const textoOpcion = (p) => ({
      oir: visual(p, 'en-opcion'),
      ver: `<span class="texto-opcion">${esc(p.en)}</span>`,
      traducir: `<span class="texto-opcion">${esc(p.es)}</span>`,
      decir: `<span class="texto-opcion">${esc(p.en)}</span>`
    }[tipo]);
    const reconocer = tipo === 'decir' && conMicro() && micro.puedeReconocer();

    zona().innerHTML = `
      <div class="tarjeta-ingles">
        <p class="enunciado">${enunciados[tipo]}</p>
        ${cabeza}
        ${reconocer ? `<div class="zona-micro"><button class="btn btn-grande btn-micro" data-accion="escuchar">🎤 Pulsa y habla</button>
                       <p class="suave">o toca la respuesta</p></div>` : ''}
        <p class="mensaje" id="mensaje"></p>
      </div>
      <div class="opciones-ingles ${tipo === 'oir' ? 'con-dibujos' : ''}">
        ${opciones.map((p, k) => `<button class="opcion-ingles" data-opcion="${k}">${textoOpcion(p)}</button>`).join('')}
      </div>
      <div id="practica"></div>`;

    // Lo que suena al aparecer el ejercicio
    if (tipo === 'oir' || tipo === 'traducir') {
      (perfil.leerEnVoz && tipo === 'oir' ? hablar(enunciados[tipo]) : Promise.resolve()).then(() => activa() && decirIngles(objetivo.en));
    } else if (perfil.leerEnVoz) {
      hablar(enunciados[tipo]);
    }

    const boton = (k) => zona().querySelector(`[data-opcion="${k}"]`);
    const indiceObjetivo = opciones.indexOf(objetivo);

    async function acertar(origen, { porVoz = false } = {}) {
      estado.bloqueado = true;
      boton(indiceObjetivo).classList.add('bien');
      sonido('acierto');
      let r = { logros: [] };
      if (estado.intentos === 0) {
        r = anotar(objetivo, true, origen);
        if (porVoz) {
          perfil.ingles.pronunciadas++;
          almacen.guardar();
          r.logros = [...r.logros, ...comprobarLogros(perfil)];
        }
        mensaje(elegir(ELOGIOS) + (porVoz ? ' ¡Qué bien lo has dicho!' : ''), 'bien');
      } else {
        mensaje('¡Bien! Ahora sí 👍', 'bien');
      }
      await decirIngles(objetivo.en);
      await celebrarLogros(r.logros);
      if (!activa()) return;
      if (tipo === 'decir') return mostrarPractica(objetivo);
      await esperar(500);
      siguiente();
    }

    async function fallar(k) {
      estado.intentos++;
      const b = boton(k);
      b.classList.add('mal');
      b.disabled = true;
      sonido('fallo');
      temblar(b);
      if (estado.intentos === 1) {
        anotar(objetivo, false);
        const quedan = zona().querySelectorAll('.opcion-ingles:not(:disabled)').length;
        if (quedan > 1) {
          mensaje('¡Casi! Prueba otra vez', 'mal');
          if (tipo === 'oir') decirIngles(objetivo.en);
          return;
        }
      }
      estado.bloqueado = true;
      boton(indiceObjetivo).classList.add('solucion');
      mensaje(`Era «${objetivo.en}»: ${objetivo.es}`, 'mal');
      await decirIngles(objetivo.en);
      if (!activa()) return;
      if (tipo === 'decir') return mostrarPractica(objetivo);
      $('#practica').innerHTML = '<button class="btn btn-grande" data-accion="siguiente">Siguiente ➜</button>';
    }

    async function escucharVoz(btn) {
      btn.disabled = true;
      btn.textContent = '👂 Te escucho…';
      mensaje('');
      try {
        const oido = await micro.escuchar({ idioma: 'en-US' });
        if (!activa() || estado.bloqueado) return;
        if (micro.coincide(oido, objetivo.en)) return acertar(centro(btn), { porVoz: true });
        mensaje(`He oído «${oido[0] || '…'}». ¡Prueba otra vez o toca la respuesta!`, 'mal');
      } catch (e) {
        if (!activa()) return;
        const motivo = e.message;
        if (motivo === 'not-allowed' || motivo === 'service-not-allowed') {
          microDenegado = true;
          mensaje('No tengo permiso para usar el micrófono. Toca la respuesta 👇', 'mal');
          btn.closest('.zona-micro')?.remove();
          return;
        }
        if (['no-speech', 'tiempo', 'sin-resultado', 'aborted'].includes(motivo)) {
          mensaje('No te he oído bien. Prueba otra vez o toca la respuesta.', 'mal');
        } else {
          mensaje('El reconocimiento de voz no funciona ahora. Toca la respuesta 👇', 'mal');
          btn.closest('.zona-micro')?.remove();
          return;
        }
      }
      btn.disabled = false;
      btn.textContent = '🎤 Pulsa y habla';
    }

    zona().onclick = (e) => {
      const a = e.target.closest('[data-accion]')?.dataset.accion;
      if (a === 'repetir') return decirIngles(objetivo.en);
      if (a === 'escuchar' && !estado.bloqueado) return escucharVoz(e.target.closest('button'));
      if (a === 'siguiente') return siguiente();
      if (a) return accionPractica(a, objetivo, e.target.closest('button'));
      const op = e.target.closest('[data-opcion]');
      if (!op || estado.bloqueado || op.disabled) return;
      const k = Number(op.dataset.opcion);
      if (k === indiceObjetivo) acertar(centro(op));
      else fallar(k);
    };
  }

  // ---------- Practicar la pronunciación: grabarse y comparar ----------

  let urlGrabacion = null;
  let grabando = null;

  function mostrarPractica(p) {
    urlGrabacion = null;
    const grabar = conMicro() && micro.puedeGrabar();
    $('#practica').innerHTML = `
      <div class="practica">
        <p><strong>Practica la pronunciación de «${esc(p.en)}»</strong></p>
        <div class="fila-botones">
          <button class="btn btn-secundario" data-accion="modelo">🔊 Así se dice</button>
          ${grabar ? `
            <button class="btn btn-peligro" data-accion="grabar">🎙️ Grábate</button>
            <button class="btn btn-verde" data-accion="tu-voz" disabled>▶️ Tu voz</button>` : ''}
        </div>
        ${grabar ? '<p class="suave" id="ayuda-grabar">Graba tu voz y compárala con la pronunciación correcta.</p>' : ''}
        <button class="btn" data-accion="siguiente">Siguiente ➜</button>
      </div>`;
  }

  async function accionPractica(a, p, btn) {
    if (a === 'modelo') return decirIngles(p.en);
    if (a === 'tu-voz') {
      await micro.reproducir(urlGrabacion);
      if (activa()) decirIngles(p.en);
      return;
    }
    if (a !== 'grabar') return;
    if (grabando) {
      // Parar la grabación
      const g = grabando;
      grabando = null;
      btn.textContent = '🎙️ Grábate';
      urlGrabacion = await g.parar();
      return terminarGrabacion(p);
    }
    try {
      grabando = await micro.empezarGrabacion({ maximo: 4000 });
      btn.textContent = '⏹ Parar';
      btn.classList.add('grabando');
      // Si se para sola por tiempo
      grabando.terminado.then((url) => {
        if (!grabando) return;
        grabando = null;
        btn.textContent = '🎙️ Grábate';
        urlGrabacion = url;
        terminarGrabacion(p);
      });
    } catch (e) {
      console.warn(e);
      grabando = null;
      if (e.name === 'NotAllowedError') microDenegado = true;
      zona().querySelector('#ayuda-grabar')?.remove();
      mensaje(e.name === 'NotAllowedError'
        ? 'No hay permiso para usar el micrófono. Puedes activarlo en Ajustes → Safari → Micrófono.'
        : 'No se ha podido grabar en este dispositivo.', 'mal');
      btn.remove();
      zona().querySelector('[data-accion="tu-voz"]')?.remove();
    }
  }

  async function terminarGrabacion(p) {
    zona().querySelector('[data-accion="grabar"]')?.classList.remove('grabando');
    const tuVoz = zona().querySelector('[data-accion="tu-voz"]');
    if (!urlGrabacion || !tuVoz) return;
    tuVoz.disabled = false;
    // Compara: primero su voz, luego la correcta
    await micro.reproducir(urlGrabacion);
    if (activa()) decirIngles(p.en);
  }

  // ---------- Emparejar palabras con dibujos ----------

  function ejercicioEmparejar() {
    const grupo = elegirPalabras(4);
    const izquierda = barajar(grupo);
    const derecha = barajar(grupo);
    let seleccion = null; // { lado, i }
    let errores = 0;
    let hechas = 0;

    zona().innerHTML = `
      <div class="tarjeta-ingles"><p class="enunciado">Une cada palabra con su dibujo</p><p class="mensaje" id="mensaje"></p></div>
      <div class="emparejar">
        <div class="columna">${izquierda.map((p, i) => `<button class="pieza" data-lado="i" data-i="${i}">${esc(p.en)}</button>`).join('')}</div>
        <div class="columna">${derecha.map((p, i) => `<button class="pieza dibujo" data-lado="d" data-i="${i}">${visual(p, 'en-opcion')}</button>`).join('')}</div>
      </div>`;
    if (perfil.leerEnVoz) hablar('Une cada palabra con su dibujo');

    const pieza = (lado, i) => zona().querySelector(`[data-lado="${lado}"][data-i="${i}"]`);

    zona().onclick = async (e) => {
      const b = e.target.closest('.pieza');
      if (!b || b.disabled) return;
      const lado = b.dataset.lado;
      const i = Number(b.dataset.i);
      if (lado === 'i') decirIngles(izquierda[i].en);

      if (!seleccion || seleccion.lado === lado) {
        zona().querySelectorAll('.pieza.elegida').forEach((x) => x.classList.remove('elegida'));
        seleccion = { lado, i };
        b.classList.add('elegida');
        return;
      }
      const iz = lado === 'i' ? i : seleccion.i;
      const de = lado === 'd' ? i : seleccion.i;
      const a = pieza('i', iz), d = pieza('d', de);
      seleccion = null;
      a.classList.remove('elegida');
      d.classList.remove('elegida');

      if (izquierda[iz].en === derecha[de].en) {
        a.classList.add('hecho');
        d.classList.add('hecho');
        a.disabled = d.disabled = true;
        sonido('acierto');
        statsPalabra(izquierda[iz]).a++;
        hechas++;
        if (hechas === grupo.length) {
          let logros = [];
          if (errores === 0) {
            const r = registrar(perfil, 'ingles', true);
            ronda.aciertos++;
            ronda.estrellas += r.estrellas;
            lluviaEstrellas(r.estrellas, centro(d));
            setTimeout(() => actualizarCabecera(perfil, { estrellas: true }), 900);
            logros = r.logros;
            mensaje(`${elegir(ELOGIOS)} ¡Todas a la primera!`, 'bien');
          } else {
            mensaje('¡Conseguido! 👍', 'bien');
          }
          almacen.guardar();
          await esperar(1200);
          await celebrarLogros(logros);
          siguiente();
        }
      } else {
        sonido('fallo');
        temblar(a);
        temblar(d);
        statsPalabra(izquierda[iz]).f++;
        errores++;
        if (errores === 1) {
          registrar(perfil, 'ingles', false);
          actualizarCabecera(perfil);
        }
        almacen.guardar();
        mensaje('¡Esa no es! Prueba otra pareja', 'mal');
      }
    };
  }

  // ---------- Final de ronda ----------

  async function resumen() {
    callar();
    const perfecta = ronda.aciertos === PREGUNTAS_POR_RONDA;
    if (perfecta) {
      perfil.rondasPerfectas++;
      perfil.ingles.perfectasSeguidas++;
    } else {
      perfil.ingles.perfectasSeguidas = 0;
    }
    almacen.guardar();

    const emoji = perfecta ? '🏆' : ronda.aciertos >= 7 ? '🌟' : ronda.aciertos >= 4 ? '👍' : '💪';
    const titulo = perfecta ? 'Perfect!' : ronda.aciertos >= 7 ? 'Very good!' : 'Good job!';
    cont.innerHTML = `
      ${cabecera({ titulo: 'Inglés', perfil })}
      <div class="resumen">
        <div class="grande">${emoji}</div>
        <h1>${titulo}</h1>
        <p style="font-size:1.4rem">Has acertado <strong>${ronda.aciertos}</strong> de ${PREGUNTAS_POR_RONDA} a la primera</p>
        <p style="font-size:1.6rem;font-weight:800">+${ronda.estrellas} ⭐</p>
        <div class="botones">
          <button class="btn btn-secundario" data-fin="menu">🏠 Menú</button>
          <button class="btn" data-fin="otra">🔁 Otra ronda</button>
        </div>
      </div>`;
    sonido(perfecta ? 'logro' : 'acierto');
    decirIngles(titulo);

    const sig = disponibles.find((n) => n > nivelUsado);
    if (perfecta && perfil.ingles.perfectasSeguidas >= RONDAS_PERFECTAS_PARA_SUBIR && sig && perfil.niveles.ingles < almacen.NIVEL_MAX) {
      perfil.niveles.ingles = sig;
      perfil.ingles.perfectasSeguidas = 0;
      perfil.subidas++;
      almacen.guardar();
      await esperar(1200);
      sonido('nivel');
      hablar(`¡Enhorabuena! Has subido al nivel ${sig} de inglés`);
      await preguntar({
        emoji: '🎉',
        titulo: `¡Nivel ${sig} de inglés!`,
        texto: `${RONDAS_PERFECTAS_PARA_SUBIR} rondas perfectas seguidas. ¡Palabras nuevas te esperan!`,
        botones: [{ texto: "Let's go! 🚀", valor: true }]
      });
    }
    await celebrarLogros(comprobarLogros(perfil));
  }

  const manejador = (e) => {
    const fin = e.target.closest('[data-fin]')?.dataset.fin;
    if (fin === 'menu') return ir('menu');
    if (fin === 'otra') return ir('ingles');
  };
  const activa = () => cont.onclick === manejador;
  cont.onclick = manejador;

  pintarBase();
  siguiente();
}
