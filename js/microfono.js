// Micrófono: grabar la voz del niño (MediaRecorder) y reconocimiento de voz opcional.
// Todo es opcional: si algo no está disponible, los ejercicios se hacen tocando.
import { callar } from './audio.js';

const Reconocimiento = window.SpeechRecognition || window.webkitSpeechRecognition;

export const puedeGrabar = () =>
  !!(window.isSecureContext && navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

export const puedeReconocer = () => !!(window.isSecureContext && Reconocimiento);

function tipoAudio() {
  // Safari (iPad) graba en mp4/aac; Chrome y Firefox en webm/opus.
  const tipos = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'];
  return tipos.find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
}

// ---------- Grabación ----------

let grabacionActual = null;

// Empieza a grabar. Devuelve un objeto con parar() → Promise<url del audio>.
// Se para sola a los `maximo` milisegundos.
export async function empezarGrabacion({ maximo = 4000 } = {}) {
  if (!puedeGrabar()) throw new Error('Este navegador no permite grabar.');
  cancelarGrabacion();
  callar();
  const flujo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const tipo = tipoAudio();
  const grabadora = new MediaRecorder(flujo, tipo ? { mimeType: tipo } : undefined);
  const trozos = [];
  grabadora.ondataavailable = (e) => e.data.size && trozos.push(e.data);

  let resolver;
  const terminado = new Promise((r) => (resolver = r));
  grabadora.onstop = () => {
    flujo.getTracks().forEach((t) => t.stop()); // apaga el micrófono (y el punto naranja de iOS)
    const blob = new Blob(trozos, { type: grabadora.mimeType || tipo || 'audio/mp4' });
    resolver(trozos.length ? URL.createObjectURL(blob) : null);
  };
  grabadora.start();
  const temporizador = setTimeout(() => grabadora.state === 'recording' && grabadora.stop(), maximo);

  grabacionActual = {
    parar() {
      clearTimeout(temporizador);
      if (grabadora.state === 'recording') grabadora.stop();
      return terminado;
    },
    terminado
  };
  return grabacionActual;
}

export function cancelarGrabacion() {
  if (grabacionActual) {
    grabacionActual.parar();
    grabacionActual = null;
  }
}

let reproductor = null;
export function reproducir(url) {
  if (!url) return Promise.resolve();
  callar();
  reproductor?.pause();
  reproductor = new Audio(url);
  return new Promise((r) => {
    reproductor.onended = r;
    reproductor.onerror = r;
    reproductor.play().catch(r);
  });
}

// ---------- Reconocimiento de voz ----------

let reconocedor = null;

// Escucha una vez y devuelve las posibles frases reconocidas (en minúsculas).
export function escuchar({ idioma = 'en-US', limite = 7000 } = {}) {
  if (!puedeReconocer()) return Promise.reject(new Error('no-disponible'));
  pararEscucha();
  callar();
  return new Promise((resolver, rechazar) => {
    const r = new Reconocimiento();
    reconocedor = r;
    r.lang = idioma;
    r.continuous = false;
    r.interimResults = false;
    r.maxAlternatives = 5;
    let hecho = false;
    const fin = (fn, valor) => {
      if (hecho) return;
      hecho = true;
      clearTimeout(t);
      try { r.abort(); } catch {}
      reconocedor = null;
      fn(valor);
    };
    const t = setTimeout(() => fin(rechazar, new Error('tiempo')), limite);
    r.onresult = (e) => {
      const alternativas = [];
      for (const resultado of e.results) for (const alt of resultado) alternativas.push(alt.transcript.toLowerCase().trim());
      fin(resolver, alternativas);
    };
    r.onerror = (e) => fin(rechazar, new Error(e.error || 'error'));
    r.onend = () => fin(rechazar, new Error('sin-resultado'));
    try {
      r.start();
    } catch (e) {
      fin(rechazar, e);
    }
  });
}

export function pararEscucha() {
  try { reconocedor?.abort(); } catch {}
  reconocedor = null;
}

// ---------- Comparar lo que ha dicho con la palabra ----------

const limpiar = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

function distancia(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

// Generoso: acepta la palabra dentro de una frase ("a cat") y pequeños errores en palabras largas.
export function coincide(alternativas, objetivo) {
  const meta = limpiar(objetivo);
  const sinGuion = meta.replace(/ /g, '');
  return alternativas.some((alt) => {
    const a = limpiar(alt);
    if (!a) return false;
    if (a === meta || a.replace(/ /g, '') === sinGuion) return true;
    if (` ${a} `.includes(` ${meta} `)) return true;
    const tolerancia = meta.length >= 7 ? 2 : meta.length >= 5 ? 1 : 0;
    return tolerancia > 0 && (distancia(a, meta) <= tolerancia || a.split(' ').some((w) => distancia(w, meta) <= tolerancia));
  });
}
