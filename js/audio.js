// Voz (speechSynthesis) y efectos de sonido sintetizados con Web Audio (sin archivos de audio).
import * as almacen from './almacen.js';

let ctx = null;
let voces = [];
const hayVoz = 'speechSynthesis' in window;

function cargarVoces() {
  if (hayVoz) voces = speechSynthesis.getVoices();
}
if (hayVoz) {
  cargarVoces();
  speechSynthesis.addEventListener?.('voiceschanged', cargarVoces);
}

// iOS solo deja sonar audio después de que el usuario toque la pantalla.
// Se llama desde el botón "Empezar".
export function desbloquear() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC && !ctx) ctx = new AC();
  if (ctx) {
    ctx.resume?.();
    // un sonido silencioso termina de "despertar" el audio en iOS
    const b = ctx.createBuffer(1, 1, 22050);
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.connect(ctx.destination);
    s.start(0);
  }
  if (hayVoz) {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    speechSynthesis.speak(u);
    cargarVoces();
  }
}

// Si iOS suspende el audio al volver de segundo plano, lo reanudamos al tocar.
document.addEventListener('pointerdown', () => {
  if (ctx && ctx.state !== 'running') ctx.resume?.();
}, { passive: true });

const normal = (lang) => lang.toLowerCase().replace('_', '-');

function elegirVoz(idioma) {
  if (!voces.length) cargarVoces();
  const exacto = normal(idioma);
  const base = exacto.slice(0, 2);
  const candidatas = voces.filter((v) => normal(v.lang).startsWith(base));
  return (
    candidatas.find((v) => normal(v.lang) === exacto && v.localService) ||
    candidatas.find((v) => normal(v.lang) === exacto) ||
    candidatas.find((v) => v.localService) ||
    candidatas[0] ||
    null
  );
}

export function puedeHablar() {
  return hayVoz;
}

export function callar() {
  if (hayVoz) speechSynthesis.cancel();
}

// Lee un texto en voz alta. Devuelve una promesa que se cumple al terminar.
export function hablar(texto, idioma = 'es-ES', { velocidad } = {}) {
  if (!hayVoz || !texto) return Promise.resolve();
  speechSynthesis.cancel();
  return new Promise((resolver) => {
    const u = new SpeechSynthesisUtterance(texto);
    u.lang = idioma;
    const voz = elegirVoz(idioma);
    if (voz) u.voice = voz;
    u.rate = velocidad ?? (idioma.startsWith('en') ? 0.8 : 0.95);
    const fin = () => { clearTimeout(t); resolver(); };
    u.onend = fin;
    u.onerror = fin;
    // por si Safari no avisa del final
    const t = setTimeout(resolver, 1500 + texto.length * 120);
    // pequeña pausa: en iOS hablar justo después de cancel() a veces no suena
    setTimeout(() => speechSynthesis.speak(u), 60);
  });
}

// ---------- Efectos ----------

function tono(frecuencia, inicio, duracion, { tipo = 'sine', volumen = 0.25, hasta } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = tipo;
  const t0 = ctx.currentTime + inicio;
  o.frequency.setValueAtTime(frecuencia, t0);
  if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, t0 + duracion);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(volumen, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duracion);
  o.connect(g).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + duracion + 0.05);
}

const EFECTOS = {
  pulsar: () => tono(520, 0, 0.06, { tipo: 'triangle', volumen: 0.08 }),
  acierto: () => {
    tono(660, 0, 0.15, { tipo: 'triangle' });
    tono(990, 0.11, 0.28, { tipo: 'triangle' });
  },
  fallo: () => {
    tono(300, 0, 0.18, { tipo: 'square', volumen: 0.06, hasta: 220 });
    tono(220, 0.16, 0.3, { tipo: 'square', volumen: 0.06, hasta: 160 });
  },
  estrella: () => tono(1200, 0, 0.18, { tipo: 'sine', volumen: 0.12, hasta: 1800 }),
  logro: () => [523, 659, 784, 1047].forEach((f, i) => tono(f, i * 0.1, 0.35, { tipo: 'triangle', volumen: 0.2 })),
  nivel: () => {
    [523, 659, 784].forEach((f, i) => tono(f, i * 0.12, 0.2, { tipo: 'square', volumen: 0.08 }));
    tono(1047, 0.36, 0.6, { tipo: 'square', volumen: 0.1 });
  }
};

export function sonido(nombre) {
  if (!ctx || !almacen.ajustes().sonido) return;
  try {
    EFECTOS[nombre]?.();
  } catch (e) {
    console.warn('Sonido', e);
  }
}
