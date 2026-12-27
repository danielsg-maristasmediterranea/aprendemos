// Dibujos de geometría en SVG y ejercicios de geometría con números al azar.
import { esc, elegir, formatoNumero } from './ui.js';

// ---------- Dibujos ----------

const puntos = (lista) => lista.map((p) => p.map((n) => Math.round(n * 10) / 10).join(',')).join(' ');
const poligono = (lista) => `<polygon points="${puntos(lista)}"/>`;
const texto = (x, y, t) => `<text x="${x}" y="${y}">${esc(t)}</text>`;
const linea = (x1, y1, x2, y2, clase = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${clase}"/>`;

function regular(lados) {
  return poligono(Array.from({ length: lados }, (_, i) => {
    const a = (i / lados) * 2 * Math.PI - Math.PI / 2 + (lados % 2 ? 0 : Math.PI / lados);
    return [100 + 72 * Math.cos(a), 100 + 72 * Math.sin(a)];
  }));
}

function rectangulo({ base = 3, altura = 2, etiquetas } = {}) {
  const k = 130 / Math.max(base, altura);
  const w = Math.max(base * k, 40), h = Math.max(altura * k, 40);
  const x = 100 - w / 2, y = 95 - h / 2;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>` +
    (etiquetas ? texto(100, y + h + 24, etiquetas[0]) + (etiquetas[1] ? texto(x - 22, 101, etiquetas[1]) : '') : '');
}

function triangulo({ etiquetas, altura } = {}) {
  return poligono([[45, 150], [165, 150], [90, 45]]) +
    (altura ? linea(90, 45, 90, 150, 'discontinua') + texto(121, 142, altura) : '') +
    (etiquetas ? texto(105, 176, etiquetas[0]) + (etiquetas[1] ? texto(42, 95, etiquetas[1]) + texto(156, 95, etiquetas[2]) : '') : '');
}

function angulo({ grados = 45 } = {}) {
  const r = (g) => (g * Math.PI) / 180;
  const en = (g, d) => [100 + d * Math.cos(r(g)), 130 - d * Math.sin(r(g))];
  const [x, y] = en(grados, 85), [ax, ay] = en(grados, 32);
  const marca = grados === 90
    ? '<polyline class="sin-relleno" points="100,108 122,108 122,130"/>'
    : `<path class="sin-relleno" d="M132 130 A32 32 0 0 0 ${ax.toFixed(1)} ${ay.toFixed(1)}"/>`;
  return linea(100, 130, 185, 130) + linea(100, 130, x.toFixed(1), y.toFixed(1)) + marca;
}

function plano({ x = 2, y = 3 } = {}) {
  let s = '';
  for (let i = 0; i <= 6; i++) {
    const p = 30 + i * 25;
    s += linea(p, 20, p, 175, i ? 'rejilla' : '') + linea(25, 205 - p, 185, 205 - p, i ? 'rejilla' : '');
    s += `<text class="pequeno" x="${p}" y="192">${i}</text>` + (i ? `<text class="pequeno" x="14" y="${209 - p}">${i}</text>` : '');
  }
  return s + `<circle class="punto" cx="${30 + x * 25}" cy="${175 - y * 25}" r="8"/>`;
}

const FIGURAS = {
  circulo: () => '<circle cx="100" cy="100" r="70"/>',
  ovalo: () => '<ellipse cx="100" cy="100" rx="80" ry="48"/>',
  cuadrado: (f) => rectangulo({ base: 1, altura: 1, etiquetas: f.etiquetas }),
  rectangulo,
  triangulo,
  equilatero: () => regular(3),
  isosceles: () => poligono([[60, 165], [140, 165], [100, 30]]),
  escaleno: () => poligono([[20, 150], [180, 150], [60, 70]]),
  'triangulo-rectangulo': () => poligono([[45, 155], [165, 155], [45, 50]]) + '<polyline class="sin-relleno" points="45,137 63,137 63,155"/>',
  pentagono: () => regular(5),
  hexagono: () => regular(6),
  heptagono: () => regular(7),
  octogono: () => regular(8),
  rombo: () => poligono([[100, 20], [155, 100], [100, 180], [45, 100]]),
  romboide: () => poligono([[60, 60], [180, 60], [140, 140], [20, 140]]),
  trapecio: () => poligono([[65, 60], [135, 60], [175, 145], [25, 145]]),
  angulo,
  plano,
  recta: () => linea(25, 130, 175, 70),
  curva: () => '<path class="sin-relleno" d="M20 110 C60 20 100 190 180 80"/>',
  quebrada: () => '<polyline class="sin-relleno" points="20,130 65,60 105,140 145,60 180,120"/>',
  paralelas: () => linea(20, 80, 180, 60) + linea(20, 140, 180, 120),
  secantes: () => linea(25, 140, 175, 60) + linea(30, 70, 170, 145),
  perpendiculares: () => linea(20, 110, 180, 110) + linea(100, 25, 100, 180) + '<polyline class="sin-relleno" points="100,94 116,94 116,110"/>',
  radio: (f) => '<circle cx="100" cy="100" r="70"/>' + linea(100, 100, 170, 100, 'fuerte') + '<circle class="punto" cx="100" cy="100" r="5"/>' + (f.etiqueta ? texto(135, 90, f.etiqueta) : ''),
  diametro: (f) => '<circle cx="100" cy="100" r="70"/>' + linea(30, 100, 170, 100, 'fuerte') + '<circle class="punto" cx="100" cy="100" r="5"/>' + (f.etiqueta ? texto(100, 88, f.etiqueta) : ''),
  cubo: (f) => '<path d="M40 75 H125 V160 H40 Z M40 75 L75 40 H160 L125 75 Z M125 75 L160 40 V125 L125 160 Z"/>' + (f.etiqueta ? texto(82, 184, f.etiqueta) : ''),
  prisma: (f) => '<path d="M20 90 H140 V155 H20 Z M20 90 L55 55 H175 L140 90 Z M140 90 L175 55 V120 L140 155 Z"/>' +
    (f.etiquetas ? texto(80, 178, f.etiquetas[0]) + texto(180, 150, f.etiquetas[1]) + texto(80, 128, f.etiquetas[2]) : ''),
  esfera: () => '<circle cx="100" cy="100" r="70"/><path class="sin-relleno" d="M30 100 A70 22 0 0 0 170 100"/><path class="sin-relleno discontinua" d="M30 100 A70 22 0 0 1 170 100"/>',
  cilindro: () => '<path d="M45 50 V150 A55 18 0 0 0 155 150 V50"/><ellipse cx="100" cy="50" rx="55" ry="18"/>',
  cono: () => '<path d="M100 25 L40 150 A60 18 0 0 0 160 150 Z"/><path class="sin-relleno discontinua" d="M40 150 A60 18 0 0 1 160 150"/>',
  piramide: () => '<path d="M95 25 L30 140 L110 170 L170 125 Z M95 25 L110 170"/><path class="sin-relleno discontinua" d="M30 140 L90 105 L170 125 M90 105 L95 25"/>'
};

export const existeFigura = (f) => !!FIGURAS[typeof f === 'string' ? f : f?.tipo];

// f: "circulo" o { "tipo": "angulo", "grados": 45 }
export function dibujar(f) {
  const def = typeof f === 'string' ? { tipo: f } : f;
  return `<svg class="figura" viewBox="-10 0 220 200" aria-hidden="true">${FIGURAS[def.tipo](def)}</svg>`;
}

// ---------- Ejercicios con números al azar ----------

const azar = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const redondo = (n) => Math.round(n * 100) / 100;

// Tres respuestas distintas: la buena y dos errores típicos (o números cercanos).
function numeros(bien, errores, unidad = '') {
  const lista = [redondo(bien)];
  for (const e of [...errores, bien + 2, bien + 1, bien + 10].map(redondo)) {
    if (lista.length < 3 && e > 0 && !lista.includes(e)) lista.push(e);
  }
  return lista.map((n) => formatoNumero(n) + unidad);
}

const cm = (n) => `${formatoNumero(n)} cm`;

const GENERADORES = {
  perimetro({ forma = 'rectangulo', lados = 5, min = 2, max = 9 }) {
    const a = azar(min, max);
    if (forma === 'cuadrado') {
      return { pregunta: '¿Cuánto mide el perímetro de este cuadrado?', figura: { tipo: 'cuadrado', etiquetas: [cm(a)] },
        opciones: numeros(a * 4, [a * 2, a * 3], ' cm'), explica: `Los 4 lados miden ${a} cm: 4 × ${a} = ${a * 4} cm.` };
    }
    if (forma === 'triangulo') {
      const b = azar(a, a + 2), c = azar(b, Math.min(a + b - 1, b + 2));
      return { pregunta: '¿Cuánto mide el perímetro de este triángulo?', figura: { tipo: 'triangulo', etiquetas: [cm(c), cm(a), cm(b)] },
        opciones: numeros(a + b + c, [a + c, a + b + c + 2], ' cm'), explica: `Suma los tres lados: ${a} + ${b} + ${c} = ${a + b + c} cm.` };
    }
    if (forma === 'regular') {
      const nombres = { 5: 'pentagono', 6: 'hexagono', 8: 'octogono' };
      const n = nombres[lados] ? lados : 5;
      const nombre = { 5: 'pentágono', 6: 'hexágono', 8: 'octógono' }[n];
      return { pregunta: `Cada lado de este ${nombre} regular mide ${a} cm. ¿Cuál es su perímetro?`, figura: nombres[n],
        opciones: numeros(a * n, [a * (n - 1), a + n], ' cm'), explica: `Tiene ${n} lados iguales: ${n} × ${a} = ${a * n} cm.` };
    }
    const b = azar(a + 1, max + 3);
    return { pregunta: '¿Cuánto mide el perímetro de este rectángulo?', figura: { tipo: 'rectangulo', base: b, altura: a, etiquetas: [cm(b), cm(a)] },
      opciones: numeros(2 * (a + b), [a + b, a * b], ' cm'), explica: `Suma los 4 lados: ${b} + ${a} + ${b} + ${a} = ${2 * (a + b)} cm.` };
  },
  area({ forma = 'rectangulo', min = 2, max = 9 }) {
    const a = azar(min, max);
    if (forma === 'cuadrado') {
      return { pregunta: '¿Cuál es el área de este cuadrado?', figura: { tipo: 'cuadrado', etiquetas: [cm(a)] },
        opciones: numeros(a * a, [a * 4, a * 2], ' cm²'), explica: `Lado por lado: ${a} × ${a} = ${a * a} cm².` };
    }
    if (forma === 'triangulo') {
      const b = azar(min, max) * 2;
      return { pregunta: '¿Cuál es el área de este triángulo?', figura: { tipo: 'triangulo', altura: cm(a), etiquetas: [cm(b)] },
        opciones: numeros((a * b) / 2, [a * b, a + b], ' cm²'), explica: `Base por altura entre 2: ${b} × ${a} ÷ 2 = ${(a * b) / 2} cm².` };
    }
    const b = azar(a + 1, max + 3);
    return { pregunta: '¿Cuál es el área de este rectángulo?', figura: { tipo: 'rectangulo', base: b, altura: a, etiquetas: [cm(b), cm(a)] },
      opciones: numeros(a * b, [2 * (a + b), a + b], ' cm²'), explica: `Base por altura: ${b} × ${a} = ${a * b} cm².` };
  },
  'angulo-triangulo'() {
    const a = azar(3, 8) * 10, b = azar(3, 8) * 10, c = 180 - a - b;
    return { pregunta: `Dos ángulos de un triángulo miden ${a}° y ${b}°. ¿Cuánto mide el tercero?`, figura: 'triangulo',
      opciones: numeros(c, [c + 10, a + b], '°'), explica: `Los tres suman 180°: 180 − ${a} − ${b} = ${c}°.` };
  },
  'angulo-suma'({ total = 90 }) {
    const a = azar(1, total / 5 - 1) * 5;
    const nombre = total === 90 ? 'recto (90°)' : 'llano (180°)';
    return { pregunta: `¿Cuántos grados le faltan a un ángulo de ${a}° para formar un ángulo ${nombre}?`, figura: { tipo: 'angulo', grados: a },
      opciones: numeros(total - a, [total - a + 10, 270 - total - a, total - a + 5], '°'), explica: `${total} − ${a} = ${total - a}°.` };
  },
  radio({ min = 2, max = 12 }) {
    const r = azar(min, max);
    return Math.random() < 0.5
      ? { pregunta: `El radio de este círculo mide ${r} cm. ¿Cuánto mide el diámetro?`, figura: { tipo: 'radio', etiqueta: cm(r) },
          opciones: numeros(r * 2, [r, r * 3], ' cm'), explica: `El diámetro es el doble del radio: 2 × ${r} = ${r * 2} cm.` }
      : { pregunta: `El diámetro de este círculo mide ${r * 2} cm. ¿Cuánto mide el radio?`, figura: { tipo: 'diametro', etiqueta: cm(r * 2) },
          opciones: numeros(r, [r * 4, r * 2], ' cm'), explica: `El radio es la mitad del diámetro: ${r * 2} ÷ 2 = ${r} cm.` };
  },
  circunferencia({ min = 2, max = 10 }) {
    const r = azar(min, max);
    return { pregunta: '¿Cuál es la longitud de esta circunferencia? (π ≈ 3,14)', figura: { tipo: 'radio', etiqueta: cm(r) },
      opciones: numeros(6.28 * r, [3.14 * r, 3.14 * r * r], ' cm'), explica: `2 × 3,14 × ${r} = ${formatoNumero(redondo(6.28 * r))} cm.` };
  },
  'area-circulo'({ min = 2, max = 10 }) {
    const r = azar(min, max);
    return { pregunta: '¿Cuál es el área de este círculo? (π ≈ 3,14)', figura: { tipo: 'radio', etiqueta: cm(r) },
      opciones: numeros(3.14 * r * r, [6.28 * r, 3.14 * r], ' cm²'), explica: `3,14 × ${r} × ${r} = ${formatoNumero(redondo(3.14 * r * r))} cm².` };
  },
  volumen({ forma = 'prisma', min = 2, max = 6 }) {
    const a = azar(min, max);
    if (forma === 'cubo') {
      return { pregunta: '¿Cuál es el volumen de este cubo?', figura: { tipo: 'cubo', etiqueta: cm(a) },
        opciones: numeros(a ** 3, [a * a, a * 12], ' cm³'), explica: `${a} × ${a} × ${a} = ${a ** 3} cm³.` };
    }
    const b = azar(min, max), l = azar(max, max + 4);
    return { pregunta: `Una caja mide ${l} cm de largo, ${b} cm de ancho y ${a} cm de alto. ¿Cuál es su volumen?`, figura: 'prisma',
      opciones: numeros(l * a * b, [l + a + b, l * b], ' cm³'), explica: `Largo × ancho × alto: ${l} × ${b} × ${a} = ${l * a * b} cm³.` };
  },
  coordenadas() {
    const x = azar(1, 6), y = elegir([1, 2, 3, 4, 5, 6].filter((n) => n !== x));
    const p = (a, b) => `(${a}, ${b})`;
    return { pregunta: '¿Cuáles son las coordenadas del punto?', figura: { tipo: 'plano', x, y },
      opciones: [p(x, y), p(y, x), p(x, y === 6 ? 5 : y + 1)], explica: 'Primero se mira el número de abajo y después el de la izquierda.' };
  }
};

export const existeGenerador = (nombre) => Object.hasOwn(GENERADORES, nombre);
export const generarGeometria = (def) => GENERADORES[def.generar](def);
