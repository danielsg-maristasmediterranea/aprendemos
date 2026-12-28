/* =========================================================
   Service worker de Aprendemos

   CADA VEZ QUE CAMBIES CÓDIGO (html, css, js, iconos) sube
   el número de VERSION. Los iPads verán el sw.js nuevo,
   descargarán todo otra vez y se recargarán solos en la
   pantalla de perfiles (nunca en mitad de un ejercicio).

   Los JSON de /data se piden primero a la red, así que si
   solo cambias ejercicios no hace falta tocar la versión.

   Si añades un archivo nuevo, añádelo también a ARCHIVOS.
   ========================================================= */

const VERSION = '1.9.0';
const PREFIJO = 'aprendemos-';
const CACHE = PREFIJO + VERSION;

const ARCHIVOS = [
  './',
  'index.html',
  'manifest.json',
  'css/estilos.css',
  'js/app.js',
  'js/nav.js',
  'js/almacen.js',
  'js/contenido.js',
  'js/audio.js',
  'js/ui.js',
  'js/recompensas.js',
  'js/actualizaciones.js',
  'js/perfiles.js',
  'js/menu.js',
  'js/matematicas.js',
  'js/lectura.js',
  'js/ingles.js',
  'js/microfono.js',
  'js/juegos.js',
  'js/aventura.js',
  'js/coleccion.js',
  'js/padres.js',
  'js/preguntas.js',
  'js/figuras.js',
  'data/indice.json',
  'data/logros.json',
  'data/aventura/castillo.json',
  'data/aventura/selva.json',
  'data/aventura/mar.json',
  'data/aventura/volcan.json',
  'data/aventura/espacio.json',
  'data/aventura/accesorios.json',
  'data/matematicas/niveles.json',
  'data/geometria/nivel-1.json',
  'data/geometria/nivel-2.json',
  'data/geometria/nivel-3.json',
  'data/geometria/nivel-4.json',
  'data/geometria/nivel-5.json',
  'data/geometria/nivel-6.json',
  'data/lengua/nivel-1.json',
  'data/lengua/nivel-2.json',
  'data/lengua/nivel-3.json',
  'data/lengua/nivel-4.json',
  'data/lengua/nivel-5.json',
  'data/lengua/nivel-6.json',
  'data/ciencias/nivel-1.json',
  'data/ciencias/nivel-2.json',
  'data/ciencias/nivel-3.json',
  'data/ciencias/nivel-4.json',
  'data/ciencias/nivel-5.json',
  'data/ciencias/nivel-6.json',
  'data/lectura/nivel-1.json',
  'data/lectura/nivel-2.json',
  'data/lectura/nivel-3.json',
  'data/lectura/nivel-4.json',
  'data/lectura/nivel-5.json',
  'data/lectura/nivel-6.json',
  'data/ingles/nivel-1.json',
  'data/ingles/nivel-2.json',
  'data/ingles/nivel-3.json',
  'data/ingles/nivel-4.json',
  'data/ingles/nivel-5.json',
  'data/ingles/nivel-6.json',
  'iconos/icono-192.png',
  'iconos/icono-512.png',
  'iconos/icono-maskable-512.png',
  'iconos/apple-touch-icon.png'
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CACHE).then((cache) =>
      // cache: 'reload' evita que se cuele una copia vieja de la caché HTTP
      cache.addAll(ARCHIVOS.map((url) => new Request(url, { cache: 'reload' })))
    )
  );
  // No llamamos a skipWaiting aquí: la app decide cuándo activar la versión nueva.
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil((async () => {
    const claves = await caches.keys();
    await Promise.all(
      claves.filter((k) => k.startsWith(PREFIJO) && k !== CACHE).map((k) => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('message', (evento) => {
  const datos = evento.data || {};
  if (datos.tipo === 'activar') self.skipWaiting();
  if (datos.tipo === 'version' && evento.ports[0]) evento.ports[0].postMessage(VERSION);
});

self.addEventListener('fetch', (evento) => {
  const peticion = evento.request;
  if (peticion.method !== 'GET') return;
  const url = new URL(peticion.url);
  if (url.origin !== self.location.origin) return;

  // Contenido editable: red primero, caché si no hay conexión.
  if (url.pathname.includes('/data/') && url.pathname.endsWith('.json')) {
    evento.respondWith(redPrimero(peticion));
    return;
  }

  // Todo lo demás: caché primero (la app funciona sin conexión).
  evento.respondWith((async () => {
    const enCache = await caches.match(peticion, { ignoreSearch: true });
    if (enCache) return enCache;
    if (peticion.mode === 'navigate') {
      const indice = await caches.match(new URL('index.html', self.registration.scope).href);
      if (indice) return indice;
    }
    return fetch(peticion);
  })());
});

async function redPrimero(peticion) {
  const cache = await caches.open(CACHE);
  try {
    const respuesta = await conLimite(fetch(peticion, { cache: 'no-cache' }), 4000);
    if (respuesta.ok) cache.put(peticion, respuesta.clone());
    return respuesta;
  } catch (error) {
    const guardada = await cache.match(peticion, { ignoreSearch: true });
    if (guardada) return guardada;
    throw error;
  }
}

function conLimite(promesa, ms) {
  return new Promise((resolver, rechazar) => {
    const t = setTimeout(() => rechazar(new Error('Tiempo agotado')), ms);
    promesa.then((r) => { clearTimeout(t); resolver(r); }, (e) => { clearTimeout(t); rechazar(e); });
  });
}
