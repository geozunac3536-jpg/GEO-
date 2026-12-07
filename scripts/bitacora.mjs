// Bitácora de intervenciones · cadena SHA-256
//
//   node scripts/bitacora.mjs verificar
//   node scripts/bitacora.mjs agregar entrada.json
//
// entrada.json:
//   { "fecha": "2026-12-06 20:45 UTC-6", "solicitante": "...", "agente": "...",
//     "solicitud": "...", "estado_previo": "...", "intervencion": "...", "referencia": "..." }
//
// Cada entrada se sella con: hash = SHA-256 del bloque desde su línea "## "
// hasta su línea "- Hash previo:" inclusive (saltos de línea \n, UTF-8).
// "Hash previo" es el hash de la entrada anterior (64 ceros en la primera).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const ARCHIVO = new URL('../BITACORA.md', import.meta.url);
const CERO = '0'.repeat(64);
const CAMPOS = [
  ['solicitante', 'Solicitante'],
  ['agente', 'Agente'],
  ['solicitud', 'Solicitud'],
  ['estado_previo', 'Estado previo'],
  ['intervencion', 'Intervención entregada'],
  ['referencia', 'Referencia']
];

const sha = (t) => createHash('sha256').update(t, 'utf8').digest('hex');
const plano = (v) => String(v ?? '').replace(/\r?\n+/g, ' ').trim();

function leer() {
  const txt = readFileSync(ARCHIVO, 'utf8').replace(/\r\n/g, '\n');
  const ini = txt.indexOf('\n## ');
  const cabecera = ini >= 0 ? txt.slice(0, ini + 1) : txt;
  const cuerpo = ini >= 0 ? txt.slice(ini + 1) : '';
  const bloques = cuerpo ? cuerpo.split(/\n(?=## )/) : [];
  return { cabecera, bloques: bloques.map((b) => b.replace(/\n+$/, '')) };
}

function sellar(bloqueSinHash) {
  return sha(bloqueSinHash);
}

function verificar() {
  const { bloques } = leer();
  let previo = CERO;
  let n = 0;
  for (const b of bloques) {
    n++;
    const lineas = b.split('\n');
    const iPrev = lineas.findIndex((l) => l.startsWith('- Hash previo: '));
    const iHash = lineas.findIndex((l) => l.startsWith('- Hash: '));
    if (iPrev < 0 || iHash !== iPrev + 1) throw new Error(`Entrada ${n}: faltan líneas de hash`);
    const hp = lineas[iPrev].slice('- Hash previo: '.length).trim();
    const h = lineas[iHash].slice('- Hash: '.length).trim();
    if (hp !== previo) throw new Error(`Entrada ${n}: hash previo no coincide con la entrada anterior`);
    const calc = sellar(lineas.slice(0, iPrev + 1).join('\n'));
    if (calc !== h) throw new Error(`Entrada ${n}: el contenido fue alterado (hash esperado ${calc})`);
    previo = h;
  }
  return { entradas: n, ultimo: previo };
}

function agregar(ruta) {
  const e = JSON.parse(readFileSync(ruta, 'utf8'));
  const { ultimo, entradas } = verificar();
  const num = String(entradas + 1).padStart(4, '0');
  const lineas = [`## ${num} · ${plano(e.fecha)}`];
  for (const [k, etiqueta] of CAMPOS) lineas.push(`- ${etiqueta}: ${plano(e[k])}`);
  lineas.push(`- Hash previo: ${ultimo}`);
  const h = sellar(lineas.join('\n'));
  lineas.push(`- Hash: ${h}`);
  const txt = readFileSync(ARCHIVO, 'utf8').replace(/\r\n/g, '\n').replace(/\n+$/, '');
  writeFileSync(ARCHIVO, `${txt}\n\n${lineas.join('\n')}\n`);
  console.log(`Entrada ${num} agregada · ${h}`);
}

const [cmd, arg] = process.argv.slice(2);
try {
  if (cmd === 'verificar') {
    const r = verificar();
    console.log(`Bitácora íntegra · ${r.entradas} entradas · último hash ${r.ultimo}`);
  } else if (cmd === 'agregar' && arg) {
    agregar(arg);
  } else {
    console.log('Uso: node scripts/bitacora.mjs verificar | agregar entrada.json');
    process.exit(2);
  }
} catch (err) {
  console.error(`BITÁCORA INVÁLIDA: ${err.message}`);
  process.exit(1);
}
