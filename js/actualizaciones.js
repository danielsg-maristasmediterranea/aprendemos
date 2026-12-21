// Registro del service worker y aplicación de versiones nuevas en un momento seguro.

let registro = null;
let pendiente = false;
let alHaberVersionNueva = () => {};

export function cuandoHayaVersionNueva(fn) {
  alHaberVersionNueva = fn;
}

export async function registrarSW() {
  if (!('serviceWorker' in navigator)) return;
  // Sin HTTPS (por ejemplo, http://192.168.x.x) Safari no permite service workers.
  if (!window.isSecureContext) return;

  const habiaControlador = !!navigator.serviceWorker.controller;
  let recargando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // La primera instalación no necesita recargar.
    if (!habiaControlador || recargando) return;
    recargando = true;
    location.reload();
  });

  try {
    registro = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  } catch (e) {
    console.warn('No se pudo registrar el service worker', e);
    return;
  }

  const marcar = () => {
    if (registro.waiting && navigator.serviceWorker.controller) {
      pendiente = true;
      alHaberVersionNueva();
    }
  };
  marcar();
  registro.addEventListener('updatefound', () => {
    const nuevo = registro.installing;
    nuevo?.addEventListener('statechange', () => {
      if (nuevo.state === 'installed') marcar();
    });
  });

  // Una app instalada en el iPad casi nunca se cierra: buscamos versión nueva al volver a ella.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') registro.update().catch(() => {});
  });
}

// Activa la versión nueva (la página se recarga sola). Solo se llama desde pantallas seguras.
export function aplicarSiPendiente() {
  if (pendiente && registro?.waiting) {
    registro.waiting.postMessage({ tipo: 'activar' });
    return true;
  }
  return false;
}

export function versionApp() {
  return new Promise((resolver) => {
    const sw = navigator.serviceWorker?.controller;
    if (!sw) return resolver('sin modo offline (abre la app por HTTPS)');
    const canal = new MessageChannel();
    const t = setTimeout(() => resolver('desconocida'), 1500);
    canal.port1.onmessage = (e) => { clearTimeout(t); resolver(e.data); };
    sw.postMessage({ tipo: 'version' }, [canal.port2]);
  });
}
