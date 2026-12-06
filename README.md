# GeoSigma — Global Tectonic Monitor

## Qué es
Monitor en vivo de actividad tectónica global. Ingiere USGS (GeoJSON/CSV/QuakeML/Atom, 30 días),
NOAA SWPC y efemérides, muestra un globo 3D, zonas focales y un campo de fragilidad por celda 5°×5°.
PWA con React 19 + Vite + TypeScript, despliegue en GitHub Pages, APK Capacitor como cascarón.

## Qué NO es
- No es un veredicto prospectivo sellado OMNIKERNEL v11/v12.
- No calcula Δt_nodo, no tiene triángulo generador, no tiene Merkle por pares, no tiene cutoff ciego.
- No usa MiniSEED ni forma de onda real. El sismograma de la app es SINTÉTICO.
- No usa probabilidad ni estadística. `p0` y `certaintyStats` fueron eliminados.
- La magnitud proyectada es la magnitud máxima pasada ± delta, no una magnitud futura deducida.

## Cómo correr
```bash
npm install
npm run dev
npm run build
```

## Cómo verificar
- `npm run lint` debe pasar con `tsc --noEmit`.
- Abrir la app, comprobar que los datos vienen de earthquake.usgs.gov, no de un archivo local.
- Comprobar que el sello, si existe, es SHA-256 real, no un fallback.

## Umbrales declarados (origen pendiente de documentar por el autor)
PSI_NUCLEACION 3.5, PSI_DISIPACION 1.5, VFT_ALERTA 0.70, VFT_WATCH 0.45,
BVALUE_CRITICO 0.7, ZONA_FOCAL 18.85, -97.10, radio 300 km.
