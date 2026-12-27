// Estrellas, rachas y logros. También la pantalla de logros del perfil.
import * as almacen from './almacen.js';
import { cargarJSON } from './contenido.js';
import { sonido, hablar } from './audio.js';
import { esc, cabecera, preguntar } from './ui.js';

let definiciones = [];

export async function cargarLogros() {
  try {
    const datos = await cargarJSON('data/logros.json');
    definiciones = datos.logros || [];
  } catch (e) {
    console.error(e);
    definiciones = [];
  }
  return definiciones;
}

// Cada acierto da 1 estrella; cada 5 seguidos, 1 más de premio.
export function registrar(perfil, materia, acierto, { conEstrellas = true } = {}) {
  const dia = almacen.registroDelDia(perfil, materia);
  const stats = perfil.stats[materia] || (perfil.stats[materia] = { aciertos: 0, fallos: 0 });
  let estrellas = 0;
  if (acierto) {
    stats.aciertos++;
    dia.a++;
    perfil.racha++;
    perfil.rachaMax = Math.max(perfil.rachaMax, perfil.racha);
    if (conEstrellas) {
      estrellas = 1 + (perfil.racha % 5 === 0 ? 1 : 0);
      perfil.estrellas += estrellas;
    }
  } else {
    stats.fallos++;
    dia.f++;
    perfil.racha = 0;
  }
  almacen.guardar();
  return { estrellas, logros: comprobarLogros(perfil) };
}

export function valorLogro(perfil, def) {
  const m = def.materia;
  switch (def.tipo) {
    case 'racha': return perfil.rachaMax;
    case 'estrellas': return perfil.estrellas;
    case 'aciertos':
      return m ? (perfil.stats[m]?.aciertos || 0)
               : Object.values(perfil.stats).reduce((s, x) => s + (x.aciertos || 0), 0);
    case 'nivel':
      return m ? (perfil.niveles[m] || 0) : Math.max(...Object.values(perfil.niveles));
    case 'dias': return perfil.diasJugados;
    case 'textos': return Object.keys(perfil.lectura?.leidos || {}).length;
    case 'rondasPerfectas': return perfil.rondasPerfectas;
    case 'jefe': return perfil.jefes;
    case 'subidas': return perfil.subidas;
    case 'record': return perfil.juegos?.record || 0;
    case 'paradas':
      return Object.values(perfil.aventura.mundos).reduce((s, m) => s + Object.keys(m.hechas || {}).length, 0);
    case 'mundos': return Object.values(perfil.aventura.mundos).filter((m) => m.terminado).length;
    case 'pronunciadas': return perfil.ingles?.pronunciadas || 0;
    default:
      console.warn('Tipo de logro desconocido:', def.tipo);
      return 0;
  }
}

// Devuelve los logros recién conseguidos (y los guarda).
export function comprobarLogros(perfil) {
  const nuevos = [];
  for (const def of definiciones) {
    if (perfil.logros[def.id]) continue;
    if (valorLogro(perfil, def) >= def.valor) {
      perfil.logros[def.id] = new Date().toISOString();
      nuevos.push(def);
    }
  }
  if (nuevos.length) almacen.guardar();
  return nuevos;
}

// Enseña los logros nuevos uno detrás de otro.
export async function celebrarLogros(lista = []) {
  for (const def of lista) {
    sonido('logro');
    hablar(`¡Nuevo logro! ${def.nombre}`);
    await preguntar({
      emoji: def.emoji,
      titulo: `¡Nuevo logro: ${def.nombre}!`,
      texto: def.descripcion || '',
      botones: [{ texto: '¡Genial! 🎉', valor: true }]
    });
  }
}

// ---------- Pantalla de logros ----------

export async function pantallaLogros(cont) {
  const perfil = almacen.perfilActivo();
  if (!definiciones.length) await cargarLogros();
  const conseguidos = definiciones.filter((d) => perfil.logros[d.id]).length;

  cont.innerHTML = `
    ${cabecera({ titulo: 'Mis logros', perfil })}
    <p style="text-align:center;font-weight:800;font-size:1.2rem">
      Has conseguido ${conseguidos} de ${definiciones.length} · Mejor racha: 🔥 ${perfil.rachaMax}
    </p>
    <div class="rejilla-logros">
      ${definiciones.map((d) => {
        const fecha = perfil.logros[d.id];
        const valor = Math.min(valorLogro(perfil, d), d.valor);
        return `
          <div class="logro ${fecha ? '' : 'bloqueado'}">
            <div class="emoji">${d.emoji}</div>
            <div class="nombre">${esc(d.nombre)}</div>
            <div class="desc">${esc(d.descripcion || '')}</div>
            ${fecha
              ? `<div class="fecha">✔ ${new Date(fecha).toLocaleDateString('es-ES')}</div>`
              : `<div class="barra"><div style="width:${(valor / d.valor) * 100}%"></div></div>
                 <div class="desc">${valor} / ${d.valor}</div>`}
          </div>`;
      }).join('')}
    </div>`;
}
