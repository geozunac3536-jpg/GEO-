// =====================================================================
// Pestaña adicional: Motor Edge v5 — GeoSigma / GEO-
// Archivo nuevo, para corregir a mano en el repo.
// Ruta sugerida: src/components/EdgeTab.tsx
// No modifica App.tsx, omnikernel.ts ni fragilidad.ts.
// Solo añade una pestaña, con tono neutro y serio, sin alarma.
//
// Semántica organizada, sin prospectiva asegurada:
//   CLASE_II SILENCIO_EPISTÉMICO  -> estado por defecto, no es "normal" ni "seguro"
//   CLASE_I SEÑAL_ACTIVA          -> las 4 compuertas pasaron, no es una predicción
//   CLASE_III APAGADO_TÉCNICO     -> sin datos, no es silencio, es fallo explícito
//   Θ1 LI, Θ2 ΔH, Θ3 κ, Θ4 Re      -> cada compuerta se muestra, con su valor y su umbral
// Nada de ALARMA / CRÍTICO / RIESGO / FRAGILIDAD_ALTA en esta pestaña.
// El tono es: serio, verificable, sin alarma, sin burla.
// =====================================================================
import React from 'react';

export type EdgeClase = 'CLASE_I:SEÑAL_ACTIVA' | 'CLASE_II:SILENCIO_EPISTÉMICO' | 'CLASE_III:APAGADO_TÉCNICO';

export interface EdgeCompuerta {
  id: 'Θ1_LI' | 'Θ2_DH' | 'Θ3_kappa' | 'Θ4_Re';
  nombre: string;
  valor: number;
  umbral: string;
  pasa: boolean;
}

export interface EdgeVeredicto {
  clase: EdgeClase;
  li: number;
  re: number;
  dhNeto: number;
  kappa: number;
  psi: number;
  regimen: string;
  razones: string[];
  compuertas: EdgeCompuerta[];
  sha256: string;
  timestamp: string;
}

const TITULO: Record<EdgeClase, string> = {
  'CLASE_I:SEÑAL_ACTIVA': 'Señal activa — 4 compuertas superadas',
  'CLASE_II:SILENCIO_EPISTÉMICO': 'Silencio epistémico — estado por defecto',
  'CLASE_III:APAGADO_TÉCNICO': 'Apagado técnico — sin datos suficientes',
};

const NOTA: Record<EdgeClase, string> = {
  'CLASE_I:SEÑAL_ACTIVA':
    'Esto no es una predicción. Es que, con los datos cargados, las 4 compuertas pasaron. Falta contraste prospectivo sellado para afirmar más.',
  'CLASE_II:SILENCIO_EPISTÉMICO':
    'Esto no es "todo normal" ni "seguro". Es que no se cumplieron las 4 compuertas, y por jerarquía se guarda silencio antes que dar una falsa alarma.',
  'CLASE_III:APAGADO_TÉCNICO':
    'Esto no es silencio. Es que no hay datos para calcular. No se inventa una serie, no se usa un fallback sintético.',
};

export const EdgeTab: React.FC<{ veredicto: EdgeVeredicto | null }> = ({ veredicto }) => {
  if (!veredicto) {
    return (
      <div style={{ padding: 16 }}>
        <h2>Motor Edge v5</h2>
        <p>Sin veredicto cargado. Carga una serie real para calcular.</p>
      </div>
    );
  }
  return (
    <div style={{ padding: 16 }}>
      <h2>Motor Edge v5</h2>
      <p><strong>{TITULO[veredicto.clase]}</strong></p>
      <p>{NOTA[veredicto.clase]}</p>
      <table>
        <thead><tr><th>Compuerta</th><th>Valor</th><th>Umbral</th><th>Estado</th></tr></thead>
        <tbody>
          {veredicto.compuertas.map((c) => (
            <tr key={c.id}>
              <td>{c.id} — {c.nombre}</td>
              <td>{c.valor.toFixed(4)}</td>
              <td>{c.umbral}</td>
              <td>{c.pasa ? 'Superada' : 'No superada'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>LI {veredicto.li.toFixed(4)} · Re {veredicto.re.toFixed(4)} · ΔH {veredicto.dhNeto.toFixed(4)} · κ {veredicto.kappa.toFixed(6)} · Ψ {veredicto.psi.toFixed(4)} · Régimen {veredicto.regimen}</p>
      {veredicto.razones.length > 0 && (
        <div>
          <p>Razones de silencio:</p>
          <ul>{veredicto.razones.map((r, i) => <li key={i}>{r}</li>)}</ul>
        </div>
      )}
      <p style={{ fontSize: 12 }}>SHA-256 {veredicto.sha256.slice(0, 32)}… · {veredicto.timestamp}</p>
      <p style={{ fontSize: 12 }}>Sin datos prospectivos asegurados. Este veredicto es sobre la serie cargada, no sobre el futuro.</p>
    </div>
  );
};
export default EdgeTab;
