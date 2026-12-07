# Instrucciones obligatorias para agentes (Copilot, Claude, Gemini/AI Studio, Codex u otro)

Antes de terminar cualquier cambio en este repositorio:

1. Registra tu intervención en `BITACORA.md` con
   `node scripts/bitacora.mjs agregar entrada.json`
   (campos: fecha, solicitante, agente, solicitud, estado_previo, intervencion, referencia).
2. Comprueba la cadena: `node scripts/bitacora.mjs verificar`.
3. No edites ni borres entradas existentes: solo se agrega al final.
4. Escribe la solicitud con las palabras del solicitante y la intervención tal como se hizo, incluidos errores o reversiones.
5. El workflow `bitacora.yml` rechaza los PR que cambian archivos sin su entrada o que alteran entradas previas.

Marco del proyecto: usa los símbolos y términos del autor tal como los escribe (Q, Σ, τC, φ, LBCU…), sin renombrarlos, sin agregar reglas probabilísticas, rangos, estimaciones ni ajustes que él no pidió.
