# Aprendemos ⭐

App educativa para practicar en casa con el iPad: matemáticas, geometría, lengua, comprensión lectora, inglés, ciencias, minijuegos y un modo Aventura.

- HTML, CSS y JavaScript sin frameworks ni compilación.
- Funciona sin conexión una vez instalada (PWA).
- El progreso se guarda **solo en el iPad** (localStorage). No hay servidor, cuentas ni analíticas.
- Los ejercicios están en archivos JSON dentro de `data/` y puedes editarlos sin tocar el código.

## Estado

| Parte | Estado |
|---|---|
| Perfiles, zona de padres con PIN | ✅ |
| Matemáticas adaptativas (6 niveles) | ✅ |
| Estrellas, rachas y logros | ✅ |
| Voz en español, efectos de sonido | ✅ |
| PWA sin conexión y actualizaciones automáticas | ✅ |
| Comprensión lectora (6 niveles, 16 textos por nivel) | ✅ |
| Inglés (6 niveles, 24 palabras por nivel, micrófono) | ✅ |
| Geometría, Lengua y Ciencias (6 niveles, 17–24 ejercicios por nivel) | ✅ |
| Juegos (contrarreloj y jefe final) | ✅ |
| Modo Aventura (5 mundos: el castillo dormido, la selva silenciosa, el mar apagado, el volcán helado y la galaxia perdida) y mochila | ✅ |

---

## 1. Probarla en el ordenador

Necesitas un servidor web local, porque abrir `index.html` con doble clic no funciona: los navegadores no dejan cargar los módulos JS ni los JSON desde un archivo local. En un Mac basta con Python, que ya viene instalado:

```bash
cd "ruta/a/App educativa"
python3 -m http.server 8000
```

Abre **http://localhost:8000** en Safari o Chrome. Para pararlo, pulsa `Ctrl + C` en la terminal.

> Para simular un iPad en Chrome, abre las herramientas de desarrollo (`Cmd + Opción + I`), pulsa el icono de móvil/tableta y elige *iPad Air*. Desde la pestaña *Application* puedes borrar el localStorage y el service worker.

## 2. Probarla en el iPad desde la misma wifi

1. Arranca el servidor como en el paso anterior.
2. Averigua la IP del Mac: `ipconfig getifaddr en0` (te dará algo como `192.168.1.33`).
3. En el iPad, abre Safari y entra en **http://192.168.1.33:8000** (con tu IP).
4. Si no carga, comprueba que el Mac no tiene el cortafuegos bloqueando a Python (*Ajustes del Sistema → Red → Cortafuegos*).

⚠️ **Limitación importante.** Por seguridad, Safari solo permite el **micrófono**, el **modo sin conexión** (service worker) y la instalación completa como app en páginas **HTTPS**. Por la wifi de casa (`http://192.168…`) podrás probar todo lo demás: ejercicios, voz, sonidos, perfiles y logros. El micrófono y el modo sin conexión se prueban ya publicada en GitHub Pages, que usa HTTPS.

## 3. Publicarla en GitHub Pages

1. Crea un repositorio **público** en GitHub, por ejemplo `aprendemos`. Con la cuenta gratuita, Pages solo funciona en repositorios públicos.
2. Sube todos los archivos de esta carpeta a la rama `main`, de una de estas dos formas:
   - **Desde la web:** en el repositorio, *Add file → Upload files*, arrastra todo el contenido de la carpeta (no la carpeta en sí) y pulsa *Commit changes*.
   - **Con git:**
     ```bash
     git init
     git add .
     git commit -m "Primera versión"
     git branch -M main
     git remote add origin https://github.com/TU_USUARIO/aprendemos.git
     git push -u origin main
     ```
3. En GitHub ve a **Settings → Pages**.
4. En *Build and deployment → Source* elige **Deploy from a branch**.
5. En *Branch* elige **main** y la carpeta **/ (root)**. Pulsa **Save**.
6. En uno o dos minutos la app estará en `https://TU_USUARIO.github.io/aprendemos/`.

> 🔒 **Privacidad.** El repositorio es público, pero **no contiene ningún dato de tus hijos**. Los nombres, avatares y progreso se crean desde la app y se quedan en el iPad.

## 4. Instalarla en el iPad

1. Abre en **Safari** la dirección de GitHub Pages. Tiene que ser Safari: otros navegadores de iPad no permiten instalarla.
2. Pulsa el botón **Compartir** (el cuadrado con la flecha hacia arriba) y luego **Añadir a pantalla de inicio**.
3. Abre la app desde el icono nuevo **una vez con conexión**. A partir de ahí funciona sin internet.
4. La primera vez, pulsa **🔒 Padres**, crea un **PIN de 4 cifras** y añade los perfiles de cada niño: nombre, avatar, color y curso.

**Consejos:**
- **Instálala siempre en la pantalla de inicio.** Si solo se usa como web en Safari, iOS puede borrar los datos guardados de una web que no se abre en 7 días.
- **Voces más naturales.** En el iPad ve a *Ajustes → Accesibilidad → Contenido leído → Voces* y descarga una voz de **Español (España)** y otra de **Inglés**. Las versiones "mejoradas" suenan mucho mejor. La app elige automáticamente la que tengas instalada.
- **Si no se oye nada:** comprueba que el iPad no está en silencio y que el volumen está alto. iOS solo deja sonar audio después de tocar la pantalla; para eso está el botón **Empezar**.
- **Para que no salgan de la app**, puedes activar *Ajustes → Accesibilidad → Acceso guiado*.

## 5. Actualizar la app

Cuando cambies **código** (archivos `.html`, `.css`, `.js` o iconos):

1. Abre `sw.js` y sube el número de versión: `const VERSION = '1.0.1';`
2. Si has añadido un archivo nuevo, añádelo también a la lista `ARCHIVOS` de `sw.js`.
3. Sube los cambios a GitHub.

El iPad detecta la versión nueva al abrir la app o al volver a ella, la descarga en segundo plano y **se recarga sola en la pantalla de "¿Quién va a jugar?"**, nunca en mitad de un ejercicio. No hace falta borrar nada. Puedes comprobar la versión instalada en la zona de padres (*Datos → Versión de la app*).

Si solo cambias **ejercicios** (archivos de `data/`), no hace falta tocar la versión: la app siempre intenta descargar los JSON más recientes y, si no hay conexión, usa la última copia guardada.

> GitHub Pages guarda en caché los archivos unos 10 minutos, así que un cambio puede tardar ese tiempo en llegar al iPad.

## 6. Añadir o cambiar ejercicios

Todos los contenidos están en `data/`. Son archivos de texto en formato JSON. Ábrelos con cualquier editor; también puedes editarlos directamente en la web de GitHub con el lápiz ✏️.

**Reglas del formato JSON**, que es donde suelen estar los errores:
- Los textos van entre comillas dobles `"así"`.
- Entre elementos va una coma, pero **no después del último**.
- Cada `{` necesita su `}` y cada `[` su `]`.
- Si algo falla, la app muestra el nombre del archivo y el error. Puedes pegar el archivo en [jsonlint.com](https://jsonlint.com) para encontrar el fallo.
- Los campos que empiezan por `_` (como `_ayuda`) son comentarios y la app los ignora.

### Matemáticas — `data/matematicas/niveles.json`

Las operaciones se generan al azar, así que aquí no se escriben ejercicios sino **reglas**. Cada nivel (1 a 6, que equivalen más o menos a 1º–6º de Primaria) tiene varios **pasos** de dificultad creciente:

```json
{
  "nivel": 2,
  "nombre": "Hasta 100 y primeras tablas",
  "pasos": [
    { "operaciones": ["+", "-"], "min": 2, "max": 50, "sinLlevadas": true },
    { "operaciones": ["×"], "tablas": [2, 5, 10] },
    { "operaciones": ["+", "-", "×"], "min": 5, "max": 100, "tablas": [2, 3, 4, 5, 10], "huecos": true }
  ]
}
```

| Campo | Para | Significado |
|---|---|---|
| `operaciones` | todas | Lista con `"+"`, `"-"`, `"×"` y/o `"÷"` |
| `min`, `max` | + y − | Número más pequeño que aparece y número/resultado más grande |
| `sinLlevadas` | + y − | `true` → sumas sin llevar y restas sin pedir prestado |
| `tablas` | × y ÷ | Números por los que se multiplica o divide |
| `factor` | × | `[mínimo, máximo]` del otro número. Por defecto `[1, 10]` |
| `cociente` | ÷ | `[mínimo, máximo]` del resultado. Las divisiones siempre son exactas. Por defecto `[1, 10]` |
| `huecos` | todas | `true` → a veces falta un número: `7 + ? = 12` |

**Cómo se adapta:** con 5 aciertos seguidos (`aciertosParaSubir`) pasa al paso siguiente. Con 2 fallos seguidos (`fallosParaBajar`) vuelve al anterior. Al dominar el último paso sube de nivel solo, y lo celebra. Las rondas son de 10 preguntas (`preguntasPorRonda`). Desde la zona de padres puedes cambiar el nivel en cualquier momento.

### Juegos

Los juegos no tienen archivo propio: mezclan preguntas de **matemáticas** (del nivel y la dificultad que tiene el niño) y de **inglés** (de su nivel de inglés), así que se actualizan solos cuando cambias esos JSON.

- **⏱️ Contrarreloj.** Hay que acertar todas las que se pueda en 60 segundos. Cada fallo resta 3 segundos y se guarda el récord. Da 1 estrella por cada 3 aciertos, para que no compense jugar solo a esto.
- **🐉 Jefe final.** Un monstruo con 10 puntos de vida, distinto según el nivel de matemáticas. Cada acierto le quita 1 y cada 3 aciertos seguidos hay un golpe crítico que quita 2. El niño tiene 3 corazones y cada fallo le quita uno. Usa la dificultad más alta que ya ha alcanzado. Vencerlo da 5 estrellas extra.

Para cambiar la duración, la vida del jefe, los corazones o los premios, edita las constantes del principio de `js/juegos.js` y sube la `VERSION` de `sw.js`.

### Aventura — `data/aventura/castillo.json`, `selva.json`, `mar.json`, `volcan.json` y `espacio.json`

Cada mundo es un archivo con su historia y un camino de **paradas** que se abren en orden. La historia es igual para todos, pero las preguntas de cada materia salen del nivel de cada niño, y las pistas de lectura, de su nivel de lectura.

| `tipo` | Reto |
|---|---|
| `puerta` | Operaciones con teclado; cada acierto abre un candado |
| `pergamino` | Leer una pista y deducir la respuesta |
| `guardian` | Vocabulario en inglés, tocando la respuesta o diciéndola en voz alta |
| `puente` | Mezcla de mates e inglés, o de las `materias` que elijas; cada acierto pone una tabla |
| `cofre` | Un premio, sin preguntas |
| `jefe` | Batalla con mates e inglés, o con las `materias` que elijas; `vida` son sus puntos de vida |

```json
{ "id": "puente", "tipo": "puente", "nombre": "El puente roto", "emoji": "🌉", "aciertos": 5,
  "historia": "Al puente le faltan cinco tablas.", "exito": "¡Puente arreglado!",
  "premio": { "objeto": "llave-plata" } }
```

- `aciertos`: preguntas que hay que superar.
- `materias` (opcional, en `puente` y `jefe`): de qué se pregunta, por ejemplo `["ciencias", "lengua"]`. Puede ser `mates`, `ingles`, `geometria`, `lengua` y `ciencias`. Las preguntas de `ordenar` no salen en la aventura.
- `piezas` (opcional): los dos emojis del progreso, pendiente y conseguido, por ejemplo `["🥚", "🐣"]`.
- `premio` (opcional): `{ "objeto": id }`, de la lista `objetos` del mismo archivo, o `{ "accesorio": id }`, de `data/aventura/accesorios.json`.
- `pistas` (solo en `pergamino`): grupos según el nivel de lectura. El grupo `"1"` sirve para los niveles 1 y 2, el `"3"` para 3 y 4, y el `"5"` para 5 y 6. Cada pista tiene `texto`, `pregunta`, `opciones` (**la primera es la correcta**) y `pista`, la ayuda que sale al fallar. Pon al menos una más de las que pide `aciertos`.
- No cambies los `id` después de publicarlos, porque con ellos se guarda el progreso.

**Si el niño falla:** sale una pista y puede volver a intentarlo. Solo cuentan los aciertos a la primera, pero si sigue fallando las preguntas se hacen más fáciles y también cuenta el segundo intento. Con el jefe, cada derrota da un corazón más, hasta 6. Nunca se pierde lo avanzado, y las paradas superadas se pueden repetir. La aventura no cambia el nivel de las materias.

**Paisaje del mundo** (opcional): `decorado` es una lista de hasta 8 emojis para el mapa. `tema` elige los colores: `"selva"`, `"mar"`, `"volcan"`, `"espacio"`, o nada para el cielo nocturno del castillo. Un tema nuevo se define en `css/estilos.css`.

**Para añadir un mundo:** copia `castillo.json` con otro nombre, cambia su `id` y añádelo a la lista `aventura` de `data/indice.json` y a `ARCHIVOS` en `sw.js`. Sube la `VERSION`. Con más de un mundo aparece una pantalla para elegir, y cada mundo se abre al completar el anterior. El repositorio es público: no pongas nombres reales de los niños en las historias.

**Accesorios del avatar** (`data/aventura/accesorios.json`): `lugar` es `cabeza` o `mano`. Los que tienen `estrellas` se consiguen al llegar a ese total, sin gastarlas; los demás son premios de la aventura.

### Logros — `data/logros.json`

```json
{ "id": "racha-10", "nombre": "¡Imparable!", "emoji": "🚀", "tipo": "racha", "valor": 10, "descripcion": "Acierta 10 seguidas." }
```

- `id`: identificador único. No lo cambies después de publicarlo, o se perderá el logro de quien ya lo tenga.
- `tipo`: puede ser
  - `racha`: mejor racha.
  - `estrellas`: estrellas totales.
  - `aciertos`: aciertos totales; con `"materia": "mates"` (o `geometria`, `lengua`, `lectura`, `ingles`, `ciencias`, `juegos`), solo los de esa materia.
  - `nivel`: nivel alcanzado; también admite `materia`.
  - `dias`: días distintos jugados.
  - `rondasPerfectas`: rondas sin fallos.
  - `jefe`: jefes finales derrotados.
  - `textos`: textos de lectura distintos terminados.
  - `subidas`: veces que ha subido de nivel jugando.
  - `pronunciadas`: palabras de inglés reconocidas por voz.
  - `record`: mejor marca en la contrarreloj.
  - `paradas`: paradas de la aventura superadas.
  - `mundos`: mundos de la aventura completados.
- `valor`: número que hay que alcanzar.

### Comprensión lectora — `data/lectura/nivel-N.json`

Hay un archivo por nivel (`nivel-1.json` … `nivel-6.json`):

```json
{
  "nivel": 2,
  "textos": [
    {
      "id": "l2-017",
      "titulo": "La excursión al río",
      "emoji": "🏞️",
      "texto": "El sábado, Marta y su abuelo fueron al río...\n\nAllí vieron una garza...",
      "preguntas": [
        { "pregunta": "¿Con quién fue Marta al río?", "opciones": ["Con su abuelo", "Con su madre", "Con su clase"] },
        { "pregunta": "¿Qué animal vieron?", "opciones": ["Una garza", "Un zorro", "Una rana"] }
      ]
    }
  ]
}
```

- **La primera opción es siempre la correcta.** La app baraja las opciones al mostrarlas, así que no tienes que preocuparte del orden.
- `id`: único en toda la app. Usa el patrón `l<nivel>-<número>`, por ejemplo `l2-017`. La app lo usa para saber qué textos ha leído cada niño.
- `texto`: para separar párrafos escribe `\n\n`.
- `emoji` es opcional y se muestra junto al título.
- Puedes poner de 2 a 5 opciones y tantas preguntas como quieras por texto.

**Cómo funciona:** la app elige primero los textos que el niño no ha leído. Cuando los ha leído todos, repite el que leyó hace más tiempo. Puede releer el texto mientras contesta y escucharlo con 🔊. Si acierta todas las preguntas a la primera en 4 textos seguidos, sube de nivel de lectura.

**Para añadir un nivel nuevo** (por ejemplo, un `nivel-7.json`): añádelo en `data/indice.json` y en la lista `ARCHIVOS` de `sw.js`, y sube la `VERSION`.

### Geometría, Lengua y Ciencias — `data/<materia>/nivel-N.json`

Las tres usan el mismo formato (`data/geometria/`, `data/lengua/` y `data/ciencias/`), con una pregunta por línea:

```json
{
  "nivel": 2,
  "nombre": "Palabras y ortografía",
  "preguntas": [
    { "pregunta": "¿Qué palabra está bien escrita?", "opciones": ["campo", "canpo", "camppo"], "explica": "Antes de p y b se escribe m." },
    { "pregunta": "¿Qué fabrican las abejas?", "emoji": "🐝", "opciones": ["Miel", "Leche", "Lana"] },
    { "pregunta": "Ordena la frase", "ordenar": ["Mi", "hermana", "tiene", "una", "bicicleta"] }
  ]
}
```

- `opciones`: **la primera es siempre la correcta**; la app las baraja. Lo mejor es poner 3.
- `ordenar`: en lugar de `opciones`, la lista ya en el orden correcto. La app la desordena.
- `emoji`, `figura` y `explica` son opcionales. `explica` se muestra cuando el niño falla dos veces.
- `figura`: un dibujo. También puede ser una opción: `"opciones": [{ "figura": "cubo" }, { "figura": "cono" }]`.
  - Figuras planas: `circulo`, `ovalo`, `cuadrado`, `rectangulo`, `triangulo`, `equilatero`, `isosceles`, `escaleno`, `triangulo-rectangulo`, `pentagono`, `hexagono`, `heptagono`, `octogono`, `rombo`, `romboide`, `trapecio`.
  - Líneas y círculo: `recta`, `curva`, `quebrada`, `paralelas`, `secantes`, `perpendiculares`, `radio`, `diametro`.
  - Cuerpos: `cubo`, `prisma`, `esfera`, `cilindro`, `cono`, `piramide`.
  - Con datos: `{ "tipo": "angulo", "grados": 60 }` y `{ "tipo": "plano", "x": 2, "y": 5 }`.

**Ejercicios con números al azar (geometría).** Una línea con `generar` crea números distintos cada vez:

```json
{ "generar": "perimetro", "forma": "rectangulo", "min": 2, "max": 9 }
```

| `generar` | Opciones |
|---|---|
| `perimetro` | `forma`: `cuadrado`, `rectangulo`, `triangulo` o `regular` (con `lados`: 5, 6 u 8); `min`, `max` |
| `area` | `forma`: `cuadrado`, `rectangulo` o `triangulo`; `min`, `max` |
| `volumen` | `forma`: `cubo` o `prisma`; `min`, `max` |
| `radio`, `circunferencia`, `area-circulo` | `min`, `max` |
| `angulo-suma` | `total`: 90 o 180 |
| `angulo-triangulo`, `coordenadas` | ninguna |

**Cómo funciona:** cada ronda tiene 10 preguntas y salen más a menudo las nuevas y las que ha fallado. Con 2 rondas perfectas seguidas sube de nivel.

### Inglés — `data/ingles/nivel-N.json`

```json
{
  "nivel": 1,
  "nombre": "Animales, frutas y colores",
  "palabras": [
    {"en": "cat", "es": "gato", "emoji": "🐱"},
    {"en": "ice cream", "es": "helado", "emoji": "🍦"},
    {"en": "giraffe", "es": "jirafa", "imagen": "img/jirafa.png"}
  ]
}
```

- `en`: la palabra en inglés, que es lo que se pronuncia y lo que se espera oír por el micrófono. Puede ser una expresión corta, como `ride a bike`.
- `es`: su significado en español.
- `emoji`, o `imagen` si no hay emoji adecuado. Para usar una imagen, crea una carpeta `img/`, guarda ahí el archivo, añádelo a `ARCHIVOS` en `sw.js` para que funcione sin conexión, y sube la `VERSION`.
- Cada nivel necesita al menos 4 palabras. Las 24 que trae cada nivel funcionan bien.
- En un mismo nivel no repitas palabra ni emoji, porque dos opciones podrían ser la misma.

**Ejercicios.** Cada ronda tiene 10 ejercicios mezclados:
- 🔊 **Escucha y elige** el dibujo.
- 🖼️ **¿Cómo se dice en inglés?** Se ve el dibujo y se elige la palabra.
- 🔤 **¿Qué significa?** Se ve la palabra en inglés y se elige su significado en español (a partir del nivel 2).
- 🔗 **Une** cuatro palabras con sus dibujos.
- 🎤 **Dilo en voz alta.** Se ve el dibujo y se dice la palabra; la app la reconoce si puede y, si no, se toca la respuesta. Después se puede **grabar la voz** y escucharla junto a la pronunciación correcta.

La app saca más a menudo las palabras que más le cuestan. Con 2 rondas perfectas seguidas sube de nivel. En la zona de padres verás qué palabras le cuestan más.

**Micrófono en el iPad:**
- Solo funciona con la app publicada en HTTPS (GitHub Pages), no por la wifi de casa.
- La primera vez Safari pide permiso. Si se deniega, se puede volver a activar en *Ajustes → Apps → Safari → Micrófono* (en versiones anteriores de iOS, *Ajustes → Safari → Micrófono*).
- El reconocimiento de voz de Safari a veces no funciona, sobre todo con la app instalada en la pantalla de inicio. Si falla, el ejercicio sigue pudiéndose hacer tocando la respuesta, y grabarse y escucharse sigue funcionando.
- La grabación no se guarda ni se envía a ningún sitio: se queda en la memoria del iPad mientras dura el ejercicio. El reconocimiento de voz es de Apple; Safari puede procesarlo en el propio iPad o en los servidores de Apple.
- Si preferís no usar el micrófono, se puede desactivar en la zona de padres (*Ajustes → Micrófono en inglés*).
- **Voz en inglés:** la app prefiere una voz británica (`en-GB`). Para que suene mejor, descarga una voz *English (UK)* mejorada en *Ajustes → Accesibilidad → Contenido leído → Voces*.

---

## Zona de padres

Se abre con el botón **🔒 Padres** de la pantalla de perfiles. Desde ahí puedes:
- Ver el progreso de cada niño: aciertos y fallos por materia, porcentaje de los últimos 7 días, estrellas, rachas y logros.
- Crear, editar y borrar perfiles: nombre, avatar, color y curso.
- Ajustar el nivel de cada materia y activar o desactivar la lectura automática en voz alta.
- Reiniciar el progreso de un niño, o borrar todos los datos.
- Activar o desactivar los efectos de sonido y el micrófono, y cambiar el PIN.

**¿Has olvidado el PIN?** Pulsa *¿Has olvidado el PIN?* y resuelve una multiplicación de dos cifras para crear uno nuevo. El PIN es una barrera para los niños, no una protección de seguridad.

## Estructura

```
index.html            Página única
manifest.json         Datos de la PWA (nombre, iconos, colores)
sw.js                 Service worker: modo sin conexión y actualizaciones (VERSION)
css/estilos.css       Estilos
js/app.js             Arranque y botón "Empezar"
js/nav.js             Cambio entre pantallas
js/almacen.js         Guardado en localStorage
js/contenido.js       Carga de los JSON
js/audio.js           Voz y efectos de sonido
js/ui.js              Piezas de interfaz (teclado, modales, avisos)
js/recompensas.js     Estrellas, rachas y logros
js/actualizaciones.js Registro del service worker
js/perfiles.js        Pantalla "¿Quién va a jugar?"
js/menu.js            Menú de materias
js/matematicas.js     Sección de matemáticas
js/lectura.js         Sección de comprensión lectora
js/ingles.js          Sección de inglés
js/microfono.js       Grabación y reconocimiento de voz
js/preguntas.js       Secciones de geometría, lengua y ciencias
js/figuras.js         Dibujos de geometría y ejercicios con números al azar
js/juegos.js          Contrarreloj y jefe final
js/aventura.js        Mapa, retos y premios del modo Aventura
js/coleccion.js       Mochila: objetos y accesorios del avatar
js/padres.js          Zona de padres
data/                 Contenido editable (JSON)
iconos/               Iconos de la app
```
