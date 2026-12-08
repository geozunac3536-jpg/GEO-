// Avisos en el teléfono: ventana irreversible nueva, match positivo sellado (VP) y match de
// falso positivo sellado (FP). La orden de frenado (FRENADA_DISIPADA) no se notifica.
// Solo avisa lo nuevo respecto al último refresco; la primera vez registra lo
// existente sin avisar, para no repetir lo ya conocido.
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { ResultadoZonas } from './tcdsZonas';

const CLAVE = 'geosigma_avisos_v2';
const NOVENTA_DIAS = 90 * 86400000;
const utc = (ms: number) => new Date(ms).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';

function leer(): Record<string, number> | null {
  try {
    const raw = localStorage.getItem(CLAVE);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function guardar(v: Record<string, number>) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(v));
  } catch {
    /* almacenamiento no disponible */
  }
}

let permiso: boolean | null = null;
async function pedirPermiso(): Promise<boolean> {
  if (permiso !== null) return permiso;
  try {
    let p = await LocalNotifications.checkPermissions();
    if (p.display !== 'granted') p = await LocalNotifications.requestPermissions();
    permiso = p.display === 'granted';
  } catch {
    permiso = false;
  }
  return permiso;
}

let siguienteId = Date.now() % 100000;

export async function avisarCambios(res: ResultadoZonas): Promise<void> {
  const previo = leer();
  const ahora = res.actualizadoMs;
  const vistos: Record<string, number> = {};
  if (previo) {
    for (const [k, t] of Object.entries(previo)) if (ahora - t < NOVENTA_DIAS) vistos[k] = t;
  }
  const nuevos: { title: string; body: string }[] = [];
  for (const m of res.marcadores) {
    const estado = m.evaluacionMatch?.estado;
    if (estado === 'MATCH_VERIFICADO') {
      const k = `V|${m.zona}|${m.marcadorMs}|${m.actaMatchSellada?.sha256Match ?? m.proyeccionSellada.sha256Sello}`;
      if (!(k in vistos)) {
        vistos[k] = m.marcadorMs;
        const certeza = m.actaMatchSellada?.certezaMatch ?? m.evaluacionMatch.certezaMatch;
        if (previo)
          nuevos.push({
            title: 'Match positivo sellado',
            body:
              (m.liberacionPosterior
                ? `${m.zona} · M ${m.liberacionPosterior.mag.toFixed(1)} · ${utc(m.liberacionPosterior.tMs)}`
                : `${m.zona} · sello ${m.proyeccionSellada.sha256Sello.slice(0, 12)}`) +
              (certeza !== null ? ` · certeza del match ${(certeza * 100).toFixed(1)}%` : '')
          });
      }
    } else if (estado === 'EXPIRADA_FALSO_POSITIVO') {
      const k = `F|${m.zona}|${m.marcadorMs}`;
      if (!(k in vistos)) {
        vistos[k] = m.marcadorMs;
        if (previo)
          nuevos.push({
            title: 'Match de falso positivo sellado',
            body: `${m.zona} · ventana irreversible vencida sin sismo liberador · venció ${utc(
              m.proyeccionSellada.ventanaVencimientoMs
            )}`
          });
      }
    } else if (estado === 'PENDIENTE_EN_VENTANA' && m.enCurso) {
      const k = `A|${m.zona}|${m.marcadorMs}`;
      if (!(k in vistos)) {
        vistos[k] = m.marcadorMs;
        const ps = m.proyeccionSellada;
        if (previo)
          nuevos.push({
            title: 'Ventana de fragilidad tectónica abierta',
            body:
              `${m.zona} · marcador ${utc(m.marcadorMs)} · ` +
              `${ps.latProj.toFixed(2)}°, ${ps.lonProj.toFixed(2)}° · M_proj ${ps.mProj.toFixed(2)} · ` +
              `vence ${utc(ps.ventanaVencimientoMs)}`
          });
      }
    }
  }
  guardar(vistos);
  if (nuevos.length === 0) return;

  if (Capacitor.isNativePlatform()) {
    if (!(await pedirPermiso())) return;
    try {
      await LocalNotifications.schedule({
        notifications: nuevos.map((n) => ({ id: ++siguienteId, title: n.title, body: n.body }))
      });
    } catch {
      /* APK sin el plugin nativo: se omite el aviso */
    }
    return;
  }
  // Navegador / PWA instalada
  try {
    if (typeof Notification === 'undefined') return;
    if (Notification.permission === 'default') await Notification.requestPermission();
    if (Notification.permission !== 'granted') return;
    nuevos.forEach((n) => new Notification(n.title, { body: n.body }));
  } catch {
    /* notificaciones no disponibles */
  }
}
