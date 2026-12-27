// Zona de padres: PIN, progreso, perfiles, niveles y ajustes.
import * as almacen from './almacen.js';
import { ir } from './nav.js';
import { esc, cabecera, teclado, confirmar, aviso, temblar, preguntar } from './ui.js';
import { AVATARES, COLORES } from './perfiles.js';
import { versionApp } from './actualizaciones.js';
import { sonido } from './audio.js';

const NOMBRES_MATERIA = {
  mates: 'Matemáticas', geometria: 'Geometría', lengua: 'Lengua', lectura: 'Lectura', ingles: 'Inglés', ciencias: 'Ciencias', juegos: 'Juegos'
};
const EMOJI_MATERIA = { mates: '🔢', geometria: '📐', lengua: '✏️', lectura: '📖', ingles: '🇬🇧', ciencias: '🔬' };

export function pantallaPadres(cont, params = {}) {
  // "desbloqueado" solo se pasa desde dentro de esta zona, tras meter el PIN.
  if (params.desbloqueado) {
    if (params.vista === 'editar') return vistaEditar(cont, params.id);
    return vistaPanel(cont);
  }
  if (params.vista === 'puerta') return vistaPuerta(cont);
  return vistaPin(cont, almacen.pin() ? 'entrar' : 'crear');
}

const abrir = (vista, extra = {}) => ir('padres', { desbloqueado: true, vista, ...extra });

// ---------- PIN ----------

function vistaPin(cont, modo, primero = '') {
  const textos = {
    crear: ['Crea un PIN de 4 cifras', 'Lo pediremos para entrar en la zona de padres.'],
    confirmar: ['Repite el PIN', 'Para comprobar que lo has escrito bien.'],
    entrar: ['Introduce el PIN', 'Solo para adultos 😉'],
    cambiar: ['Escribe el PIN nuevo', 'Tendrás que repetirlo.']
  };
  let pin = '';
  cont.innerHTML = `
    ${cabecera({ titulo: 'Zona de padres', volver: 'perfiles' })}
    <div class="centro">
      <div style="font-size:3.5rem">🔒</div>
      <h2>${textos[modo][0]}</h2>
      <p class="suave">${textos[modo][1]}</p>
      <div class="pin-puntos">${'<span></span>'.repeat(4)}</div>
      ${teclado({ ok: false })}
      ${modo === 'entrar' ? '<button class="btn btn-secundario btn-pequeno" data-accion="olvide">¿Has olvidado el PIN?</button>' : ''}
    </div>`;

  const puntos = cont.querySelectorAll('.pin-puntos span');
  const pintar = () => puntos.forEach((s, i) => s.classList.toggle('lleno', i < pin.length));

  cont.onclick = (e) => {
    if (e.target.closest('[data-accion="olvide"]')) return ir('padres', { vista: 'puerta' });
    const t = e.target.closest('[data-tecla]')?.dataset.tecla;
    if (!t) return;
    if (t === 'borrar') pin = pin.slice(0, -1);
    else if (pin.length < 4) pin += t;
    pintar();
    if (pin.length === 4) setTimeout(() => evaluar(pin), 150);
  };

  function evaluar(valor) {
    if (modo === 'entrar') {
      if (valor === almacen.pin()) return abrir('panel');
      sonido('fallo');
      temblar(cont.querySelector('.pin-puntos'));
      pin = '';
      pintar();
    } else if (modo === 'crear' || modo === 'cambiar') {
      vistaPin(cont, 'confirmar', valor);
    } else if (modo === 'confirmar') {
      if (valor === primero) {
        almacen.cambiarPin(valor);
        aviso('PIN guardado ✔');
        abrir('panel');
      } else {
        aviso('Los PIN no coinciden. Prueba otra vez.');
        vistaPin(cont, 'crear');
      }
    }
  }
}

// Si se olvida el PIN: una multiplicación difícil para comprobar que es un adulto.
function vistaPuerta(cont) {
  const a = 23 + Math.floor(Math.random() * 70);
  const b = 23 + Math.floor(Math.random() * 70);
  let valor = '';
  cont.innerHTML = `
    ${cabecera({ titulo: 'Recuperar el PIN', volver: 'perfiles' })}
    <div class="centro">
      <p>Para crear un PIN nuevo, resuelve esta operación:</p>
      <h2 style="font-size:2.6rem">${a} × ${b} = <span id="puerta">?</span></h2>
      ${teclado()}
    </div>`;
  cont.onclick = (e) => {
    const t = e.target.closest('[data-tecla]')?.dataset.tecla;
    if (!t) return;
    if (t === 'borrar') valor = valor.slice(0, -1);
    else if (t === 'ok') {
      if (Number(valor) === a * b) return vistaPin(cont, 'crear');
      sonido('fallo');
      temblar(cont.querySelector('h2'));
      valor = '';
    } else if (valor.length < 5) valor += t;
    cont.querySelector('#puerta').textContent = valor || '?';
  };
}

// ---------- Panel principal ----------

function ultimosDias(n) {
  const dias = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    dias.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  }
  return dias;
}

function porcentaje(a, f) {
  return a + f ? Math.round((a / (a + f)) * 100) + '%' : '—';
}

function resumenSemana(p, materia) {
  let a = 0, f = 0;
  for (const d of ultimosDias(7)) {
    const r = p.dias[d]?.[materia];
    if (r) { a += r.a; f += r.f; }
  }
  return { a, f };
}

async function vistaPanel(cont) {
  const lista = almacen.perfiles();
  cont.innerHTML = `
    ${cabecera({ titulo: 'Zona de padres', volver: 'perfiles' })}
    <div class="panel">
      <section class="caja">
        <h3>👥 Perfiles</h3>
        ${lista.length ? lista.map((p) => `
          <div class="fila" style="border-bottom:1px solid #eee;padding-bottom:12px">
            <span class="avatar mini" style="--color:${esc(p.color)}">${esc(p.avatar)}</span>
            <div class="crece">
              <strong>${esc(p.nombre)}</strong> · <span class="suave">${esc(almacen.cursoNombre(p.curso))}</span><br>
              <span class="suave">
                ⭐ ${p.estrellas} · 🔥 mejor racha ${p.rachaMax} ·
                Niveles: ${almacen.MATERIAS_CON_NIVEL.map((m) => `${EMOJI_MATERIA[m]} ${p.niveles[m]}`).join(' ')}
              </span><br>
              <span class="suave">Últimos 7 días: ${almacen.MATERIAS.map((m) => {
                const s = resumenSemana(p, m);
                return `${NOMBRES_MATERIA[m]} ${s.a + s.f ? `${s.a}/${s.a + s.f}` : '—'}`;
              }).join(' · ')}</span>
            </div>
            <button class="btn btn-pequeno" data-editar="${esc(p.id)}">Ver y editar</button>
          </div>`).join('') : '<p class="suave">Aún no hay perfiles.</p>'}
        <div><button class="btn btn-verde" data-accion="nuevo">➕ Añadir perfil</button></div>
      </section>

      <section class="caja">
        <h3>⚙️ Ajustes</h3>
        <div class="interruptor">
          <button aria-pressed="${almacen.ajustes().sonido}" data-accion="sonido" aria-label="Efectos de sonido"></button>
          Efectos de sonido
        </div>
        <div class="interruptor">
          <button aria-pressed="${almacen.ajustes().microfono !== false}" data-accion="microfono" aria-label="Micrófono en inglés"></button>
          Micrófono en inglés (grabarse y reconocimiento de voz)
        </div>
        <div class="fila">
          <button class="btn btn-secundario btn-pequeno" data-accion="pin">🔑 Cambiar el PIN</button>
        </div>
      </section>

      <section class="caja">
        <h3>ℹ️ Datos</h3>
        <p class="suave">Versión de la app: <strong id="version">…</strong></p>
        <p class="suave">Todo el progreso se guarda solo en este iPad. Instala la app en la pantalla de inicio para que Safari no lo borre.</p>
        <div class="fila">
          <button class="btn btn-peligro btn-pequeno" data-accion="borrar-todo">🗑 Borrar todos los datos</button>
        </div>
      </section>
    </div>`;

  versionApp().then((v) => {
    const el = cont.querySelector('#version');
    if (el) el.textContent = v;
  });

  cont.onclick = async (e) => {
    const editar = e.target.closest('[data-editar]');
    if (editar) return abrir('editar', { id: editar.dataset.editar });
    const boton = e.target.closest('[data-accion]');
    const a = boton?.dataset.accion;
    if (a === 'nuevo') abrir('editar', { id: null });
    if (a === 'pin') vistaPin(cont, 'cambiar');
    if (a === 'sonido') {
      const nuevo = !almacen.ajustes().sonido;
      almacen.cambiarAjuste('sonido', nuevo);
      boton.setAttribute('aria-pressed', nuevo);
    }
    if (a === 'microfono') {
      const nuevo = almacen.ajustes().microfono === false;
      almacen.cambiarAjuste('microfono', nuevo);
      boton.setAttribute('aria-pressed', nuevo);
    }
    if (a === 'borrar-todo') {
      const ok = await confirmar('Se borrarán TODOS los perfiles, su progreso y el PIN. No se puede deshacer.', { si: 'Borrar todo', peligro: true });
      if (ok) {
        almacen.borrarTodo();
        aviso('Datos borrados');
        ir('perfiles');
      }
    }
  };
}

// ---------- Crear / editar perfil ----------

function vistaEditar(cont, id) {
  const existente = id ? almacen.perfil(id) : null;
  const usados = almacen.perfiles().map((p) => p.color);
  const b = existente
    ? {
        nombre: existente.nombre, avatar: existente.avatar, color: existente.color,
        curso: existente.curso, niveles: { ...existente.niveles }, leerEnVoz: !!existente.leerEnVoz
      }
    : {
        nombre: '', avatar: AVATARES[Math.floor(Math.random() * AVATARES.length)],
        color: COLORES.find((c) => !usados.includes(c)) || COLORES[0],
        curso: 1, niveles: Object.fromEntries(almacen.MATERIAS_CON_NIVEL.map((m) => [m, 1])), leerEnVoz: true
      };

  cont.innerHTML = `
    ${cabecera({ titulo: existente ? `Perfil de ${existente.nombre}` : 'Nuevo perfil', volver: 'padres', volverParams: { desbloqueado: true } })}
    <div class="panel">
      <section class="caja">
        <div class="fila">
          <span class="avatar" id="vista-avatar" style="--color:${esc(b.color)}">${esc(b.avatar)}</span>
          <label class="campo crece">Nombre
            <input id="nombre" maxlength="20" autocomplete="off" autocapitalize="words" value="${esc(b.nombre)}" placeholder="Nombre del niño o niña">
          </label>
        </div>
        <div class="campo">Avatar
          <div class="selector" id="avatares">
            ${AVATARES.map((a) => `<button data-avatar="${a}" class="${a === b.avatar ? 'activo' : ''}">${a}</button>`).join('')}
          </div>
        </div>
        <div class="campo">Color
          <div class="selector" id="colores">
            ${COLORES.map((c) => `<button data-color="${c}" style="background:${c}" class="${c === b.color ? 'activo' : ''}" aria-label="Color ${c}"></button>`).join('')}
          </div>
        </div>
        <label class="campo">Curso
          <select id="curso">
            ${almacen.CURSOS.map((c) => `<option value="${c.id}" ${c.id === Number(b.curso) ? 'selected' : ''}>${c.nombre}</option>`).join('')}
          </select>
        </label>
      </section>

      <section class="caja">
        <h3>🎚 Nivel por materia</h3>
        <p class="suave">El nivel 1 equivale más o menos a 1º de Primaria y el 6 a 6º. En matemáticas sube solo cuando lo domina; aquí puedes ajustarlo cuando quieras.</p>
        ${almacen.MATERIAS_CON_NIVEL.map((m) => `
          <div class="fila">
            <span class="crece"><strong>${NOMBRES_MATERIA[m]}</strong></span>
            <div class="paso-nivel">
              <button class="btn-redondo" data-nivel="${m}" data-delta="-1" aria-label="Bajar nivel">➖</button>
              <span class="valor" id="nivel-${m}">${b.niveles[m]}</span>
              <button class="btn-redondo" data-nivel="${m}" data-delta="1" aria-label="Subir nivel">➕</button>
            </div>
          </div>`).join('')}
        <div class="interruptor">
          <button aria-pressed="${b.leerEnVoz}" data-accion="voz" aria-label="Leer en voz alta"></button>
          Leer los enunciados en voz alta automáticamente
        </div>
      </section>

      ${existente ? tablaProgreso(existente) : ''}

      <div class="fila" style="justify-content:center">
        <button class="btn btn-secundario" data-accion="volver" data-destino="padres" data-params='{"desbloqueado":true}'>Cancelar</button>
        <button class="btn btn-verde" data-accion="guardar">💾 Guardar</button>
      </div>

      ${existente ? `
        <section class="caja">
          <h3>⚠️ Zona peligrosa</h3>
          <div class="fila">
            <button class="btn btn-secundario btn-pequeno" data-accion="reiniciar">↺ Reiniciar progreso</button>
            <button class="btn btn-peligro btn-pequeno" data-accion="borrar">🗑 Borrar perfil</button>
          </div>
        </section>` : ''}
    </div>`;

  const $ = (s) => cont.querySelector(s);
  const pintarNiveles = () => almacen.MATERIAS_CON_NIVEL.forEach((m) => ($(`#nivel-${m}`).textContent = b.niveles[m]));

  $('#curso').addEventListener('change', (e) => {
    b.curso = Number(e.target.value);
    const n = almacen.nivelDeCurso(b.curso);
    almacen.MATERIAS_CON_NIVEL.forEach((m) => (b.niveles[m] = n));
    pintarNiveles();
    if (!existente) {
      b.leerEnVoz = b.curso <= 2;
      cont.querySelector('[data-accion="voz"]').setAttribute('aria-pressed', b.leerEnVoz);
    }
    aviso(`Niveles ajustados a ${n}`);
  });

  cont.onclick = async (e) => {
    const av = e.target.closest('[data-avatar]');
    if (av) {
      b.avatar = av.dataset.avatar;
      cont.querySelectorAll('[data-avatar]').forEach((x) => x.classList.toggle('activo', x === av));
      $('#vista-avatar').textContent = b.avatar;
      return;
    }
    const co = e.target.closest('[data-color]');
    if (co) {
      b.color = co.dataset.color;
      cont.querySelectorAll('[data-color]').forEach((x) => x.classList.toggle('activo', x === co));
      $('#vista-avatar').style.setProperty('--color', b.color);
      return;
    }
    const nv = e.target.closest('[data-nivel]');
    if (nv) {
      const m = nv.dataset.nivel;
      b.niveles[m] = Math.min(almacen.NIVEL_MAX, Math.max(1, b.niveles[m] + Number(nv.dataset.delta)));
      pintarNiveles();
      return;
    }
    const boton = e.target.closest('[data-accion]');
    const a = boton?.dataset.accion;
    if (a === 'voz') {
      b.leerEnVoz = !b.leerEnVoz;
      boton.setAttribute('aria-pressed', b.leerEnVoz);
    }
    if (a === 'guardar') {
      b.nombre = $('#nombre').value.trim();
      if (!b.nombre) {
        aviso('Escribe un nombre');
        $('#nombre').focus();
        return;
      }
      if (existente) {
        const cambios = { ...b };
        // si cambia el nivel de mates, empieza por el primer paso del nivel nuevo
        if (b.niveles.mates !== existente.niveles.mates) cambios.mates = { paso: 0, seguidos: 0, fallosSeguidos: 0 };
        almacen.actualizarPerfil(existente.id, cambios);
      } else {
        const nuevo = almacen.crearPerfil(b);
        almacen.actualizarPerfil(nuevo.id, { niveles: b.niveles, leerEnVoz: b.leerEnVoz });
      }
      aviso('Guardado ✔');
      abrir('panel');
    }
    if (a === 'reiniciar') {
      const ok = await confirmar(`Se borrarán las estrellas, logros, rachas y estadísticas de ${existente.nombre}. El nombre y el avatar se mantienen.`, { si: 'Reiniciar', peligro: true });
      if (ok) {
        almacen.reiniciarProgreso(existente.id);
        aviso('Progreso reiniciado');
        abrir('editar', { id: existente.id });
      }
    }
    if (a === 'borrar') {
      const ok = await confirmar(`¿Borrar el perfil de ${existente.nombre} y todo su progreso? No se puede deshacer.`, { si: 'Borrar perfil', peligro: true });
      if (ok) {
        almacen.borrarPerfil(existente.id);
        aviso('Perfil borrado');
        abrir('panel');
      }
    }
  };
}

function tablaProgreso(p) {
  const dias = ultimosDias(7);
  const celda = (r) => (r ? `<span style="color:#13804e">✓${r.a}</span> <span style="color:#d33">✗${r.f}</span>` : '—');
  return `
    <section class="caja">
      <h3>📊 Progreso</h3>
      <table class="tabla">
        <tr><th>Materia</th><th>Aciertos</th><th>Fallos</th><th>% total</th><th>% 7 días</th></tr>
        ${almacen.MATERIAS.map((m) => {
          const s = p.stats[m] || { aciertos: 0, fallos: 0 };
          const w = resumenSemana(p, m);
          return `<tr><td>${NOMBRES_MATERIA[m]}</td><td>${s.aciertos}</td><td>${s.fallos}</td>
                  <td>${porcentaje(s.aciertos, s.fallos)}</td><td>${porcentaje(w.a, w.f)}</td></tr>`;
        }).join('')}
      </table>
      <p class="suave">⭐ ${p.estrellas} estrellas · 🔥 mejor racha ${p.rachaMax} · 💯 ${p.rondasPerfectas} rondas perfectas · 📖 ${Object.keys(p.lectura.leidos).length} textos leídos · ⏱️ récord ${p.juegos.record} · 🐉 ${p.jefes} jefes · 🗺️ ${Object.values(p.aventura.mundos).reduce((s, m) => s + Object.keys(m.hechas || {}).length, 0)} paradas de aventura · 📅 ${p.diasJugados} días · 🏆 ${Object.keys(p.logros).length} logros</p>
      ${palabrasDificiles(p)}
      <h3>Últimos 7 días</h3>
      <div style="overflow-x:auto">
        <table class="tabla">
          <tr><th>Día</th>${almacen.MATERIAS.map((m) => `<th>${NOMBRES_MATERIA[m]}</th>`).join('')}</tr>
          ${dias.reverse().map((d) => {
            const [y, mo, da] = d.split('-').map(Number);
            const etiqueta = new Date(y, mo - 1, da).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
            return `<tr><td>${etiqueta}</td>${almacen.MATERIAS.map((m) => `<td>${celda(p.dias[d]?.[m])}</td>`).join('')}</tr>`;
          }).join('')}
        </table>
      </div>
    </section>`;
}

function palabrasDificiles(p) {
  const lista = Object.entries(p.ingles.palabras || {})
    .filter(([, s]) => s.f > 0)
    .sort((a, b) => (b[1].f - b[1].a) - (a[1].f - a[1].a))
    .slice(0, 8);
  const habladas = p.ingles.pronunciadas || 0;
  return `
    <p class="suave">🇬🇧 Palabras de inglés que más le cuestan:
      ${lista.length ? lista.map(([w, s]) => `<strong>${esc(w)}</strong> (✗${s.f} ✓${s.a})`).join(', ') : 'ninguna todavía'}.
      Palabras reconocidas por voz: ${habladas}.</p>`;
}
