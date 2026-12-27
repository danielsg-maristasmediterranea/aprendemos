// Guarda todo el progreso en localStorage, en el propio iPad.

const CLAVE = 'aprendemos:v1';
export const MATERIAS = ['mates', 'geometria', 'lengua', 'lectura', 'ingles', 'ciencias', 'juegos'];
export const MATERIAS_CON_NIVEL = MATERIAS.filter((m) => m !== 'juegos');
export const NIVEL_MAX = 6;
const DIAS_GUARDADOS = 90;

export const CURSOS = [
  { id: 0, nombre: 'Infantil (5 años)', nivel: 1 },
  { id: 1, nombre: '1º de Primaria', nivel: 1 },
  { id: 2, nombre: '2º de Primaria', nivel: 2 },
  { id: 3, nombre: '3º de Primaria', nivel: 3 },
  { id: 4, nombre: '4º de Primaria', nivel: 4 },
  { id: 5, nombre: '5º de Primaria', nivel: 5 },
  { id: 6, nombre: '6º de Primaria', nivel: 6 }
];

let estado = cargar();

function vacio() {
  return { version: 1, pin: null, ajustes: { sonido: true, microfono: true }, perfiles: [], activo: null };
}

function cargar() {
  try {
    const texto = localStorage.getItem(CLAVE);
    if (!texto) return vacio();
    const datos = JSON.parse(texto);
    const base = vacio();
    return {
      ...base,
      ...datos,
      ajustes: { ...base.ajustes, ...(datos.ajustes || {}) },
      perfiles: (datos.perfiles || []).map(normalizarPerfil)
    };
  } catch (e) {
    console.error('No se pudo leer el progreso guardado', e);
    return vacio();
  }
}

export function guardar() {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(estado));
  } catch (e) {
    console.error('No se pudo guardar el progreso', e);
  }
}

// Pide al navegador que no borre los datos (Safari puede borrarlos si la web no está instalada).
export function pedirPersistencia() {
  navigator.storage?.persist?.().catch(() => {});
}

function nivelDeCurso(curso) {
  return (CURSOS.find((c) => c.id === Number(curso)) || CURSOS[1]).nivel;
}

function progresoVacio(curso) {
  const nivel = nivelDeCurso(curso);
  return {
    niveles: Object.fromEntries(MATERIAS_CON_NIVEL.map((m) => [m, nivel])),
    mates: { paso: 0, seguidos: 0, fallosSeguidos: 0 },
    lectura: { leidos: {}, perfectosSeguidos: 0 },
    ingles: { palabras: {}, perfectasSeguidas: 0, pronunciadas: 0 },
    // geometría, lengua y ciencias: { [materia]: { vistas: { [clave]: { a, f } }, perfectasSeguidas } }
    preguntas: {},
    juegos: { record: 0, partidas: 0 },
    // mundos: { [id]: { visto, hechas: { [parada]: fecha }, terminado, derrotas } }; puesto: { cabeza, mano }
    aventura: { mundos: {}, objetos: {}, accesorios: {}, puesto: {} },
    estrellas: 0,
    racha: 0,
    rachaMax: 0,
    rondasPerfectas: 0,
    subidas: 0,
    jefes: 0,
    diasJugados: 0,
    logros: {},
    stats: Object.fromEntries(MATERIAS.map((m) => [m, { aciertos: 0, fallos: 0 }])),
    dias: {}
  };
}

function normalizarPerfil(p) {
  const base = progresoVacio(p.curso ?? 1);
  return {
    ...base,
    ...p,
    niveles: { ...base.niveles, ...(p.niveles || {}) },
    mates: { ...base.mates, ...(p.mates || {}) },
    lectura: { ...base.lectura, ...(p.lectura || {}), leidos: { ...(p.lectura?.leidos || {}) } },
    juegos: { ...base.juegos, ...(p.juegos || {}) },
    aventura: { ...base.aventura, ...(p.aventura || {}) },
    ingles: { ...base.ingles, ...(p.ingles || {}), palabras: { ...(p.ingles?.palabras || {}) } },
    stats: { ...base.stats, ...(p.stats || {}) },
    logros: p.logros || {},
    dias: p.dias || {}
  };
}

// ---------- Consultas ----------

export const perfiles = () => estado.perfiles;
export const perfil = (id) => estado.perfiles.find((p) => p.id === id) || null;
export const perfilActivo = () => perfil(estado.activo);
export const ajustes = () => estado.ajustes;
export const pin = () => estado.pin;
export const cursoNombre = (id) => (CURSOS.find((c) => c.id === Number(id)) || {}).nombre || '';

// ---------- Cambios ----------

export function activar(id) {
  estado.activo = id;
  guardar();
}

export function crearPerfil({ nombre, avatar, color, curso }) {
  const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const nuevo = normalizarPerfil({
    id, nombre, avatar, color,
    curso: Number(curso),
    leerEnVoz: Number(curso) <= 2,
    creado: new Date().toISOString()
  });
  estado.perfiles.push(nuevo);
  guardar();
  return nuevo;
}

export function actualizarPerfil(id, cambios) {
  const p = perfil(id);
  if (!p) return;
  Object.assign(p, cambios);
  guardar();
}

export function reiniciarProgreso(id) {
  const p = perfil(id);
  if (!p) return;
  const { nombre, avatar, color, curso, leerEnVoz, creado } = p;
  const i = estado.perfiles.indexOf(p);
  estado.perfiles[i] = normalizarPerfil({ id, nombre, avatar, color, curso, leerEnVoz, creado, ...progresoVacio(curso) });
  guardar();
}

export function borrarPerfil(id) {
  estado.perfiles = estado.perfiles.filter((p) => p.id !== id);
  if (estado.activo === id) estado.activo = null;
  guardar();
}

export function cambiarPin(nuevo) {
  estado.pin = nuevo;
  guardar();
}

export function cambiarAjuste(clave, valor) {
  estado.ajustes[clave] = valor;
  guardar();
}

export function borrarTodo() {
  localStorage.removeItem(CLAVE);
  estado = vacio();
}

export { nivelDeCurso };

// ---------- Registro diario ----------

export function hoy() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function registroDelDia(p, materia) {
  const dia = hoy();
  if (!p.dias[dia]) {
    p.dias[dia] = {};
    p.diasJugados += 1;
    podarDias(p);
  }
  if (!p.dias[dia][materia]) p.dias[dia][materia] = { a: 0, f: 0 };
  return p.dias[dia][materia];
}

function podarDias(p) {
  const claves = Object.keys(p.dias).sort();
  while (claves.length > DIAS_GUARDADOS) delete p.dias[claves.shift()];
}
