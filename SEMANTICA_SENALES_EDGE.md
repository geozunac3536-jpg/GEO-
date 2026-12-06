# Semántica de señales — GeoSigma / GEO- — Pestaña Edge v5

Tono: serio, verificable, sin alarma, sin burla.
No se asegura dato prospectivo. Tampoco se baja a tope para que no se tome en serio.

## 1. Qué es cada señal

| Señal en la app | Qué significa, en palabras | Qué NO significa |
|---|---|---|
| CLASE_II SILENCIO_EPISTÉMICO | Estado por defecto. No se cumplieron las 4 compuertas. Se guarda silencio antes que dar una falsa alarma. | No significa "todo normal", no significa "seguro", no significa "no va a pasar nada". |
| CLASE_I SEÑAL_ACTIVA | Las 4 compuertas pasaron con los datos cargados: LI, ΔH, κ, Re. | No es una predicción. No es fecha, no es lugar, no es magnitud futura. Falta contraste prospectivo sellado. |
| CLASE_III APAGADO_TÉCNICO | Sin datos suficientes para calcular. Fallo explícito. | No es silencio. No se inventa serie, no se usa fallback sintético. |
| Θ1 LI | Locking Index, LI ≥ 0.50 para pasar. | No es probabilidad. |
| Θ2 ΔH | ΔH neto, umbral por dominio: financiero ≤ -0.20, sísmico ≥ +0.20. | No es entropía sola. Es ΔH_raw + φ_total, declarado en el motor Edge v5, no deducido. |
| Θ3 κ | K-Rate, κ_Σ > 0 para pasar. | No es velocidad. Es dΣ/dt. |
| Θ4 Re | Re_TCDS = Q·Σ/φ, Re > 1 para pasar. | No es Reynolds de fluidos. Es análogo, con Q no acotado y Σ = LI. |
| VFT | Fragilidad, 1 / (1+exp(-0.8·(Ψ-3))). | No es riesgo. Es una función de Ψ, con 0.8 y 3.0 declarados. |
| Ψ | Fragilidad coherencial, Ψ = 1 - LI. | No es magnitud. |
| b-value | Gutenberg-Richter, por media de magnitudes. | No es predicción. Es descripción del catálogo cargado. |

## 2. Palabras que se quitan de esta pestaña

ALARMA, CRÍTICO, RIESGO, FRAGILIDAD_ALTA, Nivel IV, Umbral Crítico.
Se reemplazan por: Superada / No superada, Silencio / Señal activa / Apagado.

## 3. Palabras que se mantienen, con seriedad

Veredicto, compuerta, sello SHA-256, Merkle, trazabilidad, silencio epistémico.
Se mantienen porque son verificables, no porque sean alarmantes.

## 4. Qué falta para asegurar prospectiva

- Triángulo generador, Δt_nodo, minuto cero sellado, Merkle por pares sobre clases, cutoff ciego, puerta N ≥ 27, contraste después del sello con conteos enteros.
- Sin eso, la pestaña Edge es monitor + E-Veto, no veredicto prospectivo.

## 5. Cómo añadir la pestaña, a mano

1. Copiar `EdgeTab.tsx` a `src/components/EdgeTab.tsx` en el repo.
2. En `src/App.tsx`, añadir una pestaña "Edge v5" junto a las demás, que renderice `<EdgeTab veredicto={edgeVeredicto} />`.
3. `edgeVeredicto` debe venir del motor Edge v5, con los datos reales cargados, no de un ejemplo sintético.
4. No cambiar `omnikernel.ts` ni `fragilidad.ts` para añadir esta pestaña.
5. Correr `npm run lint` antes de subir.
