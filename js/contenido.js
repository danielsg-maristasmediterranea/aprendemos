// Carga los archivos JSON de contenido y avisa con claridad si alguno tiene un error.

const cache = new Map();

export function cargarJSON(ruta) {
  if (cache.has(ruta)) return cache.get(ruta);
  const promesa = (async () => {
    let respuesta;
    try {
      respuesta = await fetch(ruta);
    } catch (e) {
      throw new Error(`No se pudo descargar ${ruta}. ¿Hay conexión?`);
    }
    if (!respuesta.ok) throw new Error(`No se encuentra el archivo ${ruta} (error ${respuesta.status}).`);
    const texto = await respuesta.text();
    try {
      return JSON.parse(texto);
    } catch (e) {
      throw new Error(`El archivo ${ruta} tiene un error de formato.\n${e.message}\n\nRevisa comas, comillas y corchetes (puedes pegarlo en jsonlint.com).`);
    }
  })();
  cache.set(ruta, promesa);
  promesa.catch(() => cache.delete(ruta));
  return promesa;
}

export const indice = () => cargarJSON('data/indice.json');
