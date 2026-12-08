# Bitácora de intervenciones · GeoSigma / GEO-

Registro obligatorio de cada intervención sobre este repositorio, hecha por una persona o por cualquier modelo de IA (Claude, Copilot, Gemini/AI Studio u otro).

**Reglas**

1. Toda intervención que cambie archivos del repositorio agrega UNA entrada al final de este archivo, en el mismo commit o PR.
2. La entrada se agrega solo con `node scripts/bitacora.mjs agregar entrada.json`; nunca se edita a mano una entrada existente.
3. Campos: fecha, solicitante, agente, solicitud (lo que pidió el solicitante), estado previo (cómo estaba antes), intervención entregada (qué se cambió y cómo), referencia (PR, commit).
4. Cada entrada lleva el hash SHA-256 de la anterior y el suyo propio. Cambiar o borrar cualquier entrada rompe la cadena.
5. `node scripts/bitacora.mjs verificar` comprueba la cadena. El workflow `bitacora.yml` la verifica en cada push y PR, y rechaza un PR que cambie archivos sin agregar su entrada.

**Sello**: hash = SHA-256 (UTF-8) del bloque de la entrada, desde su línea de título hasta su línea "Hash previo" inclusive, con saltos de línea \n. La primera entrada usa 64 ceros como hash previo.

Las intervenciones anteriores al PR #3 (2026-12-04) no quedaron registradas aquí.

## 0001 · 2026-12-04 09:54 UTC-6
- Solicitante: Genaro Carrasco Ozuna
- Agente: Claude (Anthropic) · Claude Opus 5.5
- Solicitud: Que la app nativa se actualice sola con cada commit de AI Studio, sin reinstalar.
- Estado previo: El APK empaquetaba el código; cada cambio exigía descargar e instalar otro APK. El workflow de GitHub Pages fallaba porque Pages no estaba activado.
- Intervención entregada: El APK carga la app desde GitHub Pages (server.url) con pantalla sin conexión; el aviso de APK nuevo solo aparece en el APK empaquetado antiguo; android.yml recompila solo si cambia la parte nativa; se quitó enablement de deploy-pages.yml.
- Referencia: PR #3 · merge a07d962
- Hash previo: 0000000000000000000000000000000000000000000000000000000000000000
- Hash: 6427d13ecddc8f36f3f30c1548f7f9a074322c196c9743cd3c373bc1262e26f7

## 0002 · 2026-12-04 12:22 UTC-6
- Solicitante: Genaro Carrasco Ozuna
- Agente: Claude (Anthropic) · Claude Opus 5.5
- Solicitud: Ventana prospectiva por cuadrante con prerregistro y control de verdaderos/falsos positivos.
- Estado previo: Prerregistros borrados 48 h después del cierre; match por celda de 5° o 320 km.
- Intervención entregada: Campo de fragilidad por ciclo USGS, sello FNV-1a, p0 y ganancia, radio 350 km, bitácora permanente. (Retirado después en #7 por usar reglas probabilísticas no solicitadas.)
- Referencia: PR #4 · merge e08dc87
- Hash previo: 6427d13ecddc8f36f3f30c1548f7f9a074322c196c9743cd3c373bc1262e26f7
- Hash: 1b20203a36edf0c393e757538290b83d8ed416be49b58027a8c48ddccb35fb46

## 0003 · 2026-12-06 13:23 UTC-6
- Solicitante: Genaro Carrasco Ozuna
- Agente: Claude (Anthropic) · Claude Opus 5.5
- Solicitud: Quitar de la app toda regla probabilística o heurística no solicitada; registros USGS sin etiquetas; cálculos TCDS visibles.
- Estado previo: Fecha probable, minuto cero, rangos, magnitud proyectada, p0, porcentajes, panel de métricas heurísticas, tabla de riesgo y aviso de alerta en la app.
- Intervención entregada: Panel izquierdo de registros USGS en orden de actualización; panel TCDS con valores del marco y pipeline H–LI a 80 dígitos; retiro de todo lo prospectivo heurístico.
- Referencia: PR #7 · merge 3ad7e8f
- Hash previo: 1b20203a36edf0c393e757538290b83d8ed416be49b58027a8c48ddccb35fb46
- Hash: 7195bcecc6a5cd2fc730f9849256f9d6121bc61f8b53b01e10c1c77d955878f4

## 0004 · 2026-12-06 13:46 UTC-6
- Solicitante: Genaro Carrasco Ozuna
- Agente: Claude (Anthropic) · Claude Opus 5.5
- Solicitud: φ es variable en [0,1]; no usar el valor 1.618 ni la variante con sombrero.
- Estado previo: El panel fijaba φ = (1+√5)/2 y sus derivados.
- Intervención entregada: Panel solo con la LBCU, sus rangos y despejes (τC = φ/(Q·Σ)), regla del cero antes de dividir.
- Referencia: PR #8 · merge e57f04f
- Hash previo: 7195bcecc6a5cd2fc730f9849256f9d6121bc61f8b53b01e10c1c77d955878f4
- Hash: 363fc4258f69a4f35f4d2241a80386264d80409d52dbf9d647873fcb20d32e65

## 0005 · 2026-12-06 14:15 UTC-6
- Solicitante: Genaro Carrasco Ozuna
- Agente: Claude (Anthropic) · Claude Opus 5.5
- Solicitud: Usar USGS 30 d y 7 d (QuakeML, CSV, GeoJSON) como serie temporal con refresco y cálculo determinista por zona; después: conservar todos los registros de todas las fuentes.
- Estado previo: Sin cálculo por zona.
- Intervención entregada: Motor por celda de 5°: Σ = 1 − H_norm desde la última liberación (M ≥ 4.5), τC = ΔΣ, marcador de 3 nodos; todos los registros de todas las fuentes, un nodo por instante (dt = 0 entre registros del mismo tiempo).
- Referencia: PR #9 · merge ca4f7e5
- Hash previo: 363fc4258f69a4f35f4d2241a80386264d80409d52dbf9d647873fcb20d32e65
- Hash: abf2fa60584cc1144cedebb451754537d5dbb8bb73fd46d4811933dc7a896f17

## 0006 · 2026-12-06 14:32 UTC-6
- Solicitante: Genaro Carrasco Ozuna
- Agente: Claude (Anthropic) · Claude Opus 5.5
- Solicitud: Ventana de fragilidad tectónica, verdadero positivo, registro de 3 meses y serie de arranque en JSON.
- Estado previo: Solo feeds de 30 y 7 días.
- Intervención entregada: Serie de arranque USGS 90 d (GeoJSON + CSV + QuakeML) generada en cada despliegue y a diario; panel con ventanas y verdaderos positivos; borde de celdas en el globo.
- Referencia: PR #10 · merge 410379b
- Hash previo: abf2fa60584cc1144cedebb451754537d5dbb8bb73fd46d4811933dc7a896f17
- Hash: 25d1c0860e4617f8975ff01ec417bebe2750dd5870d0b179df326b3a9bc08683

## 0007 · 2026-12-06 14:47 UTC-6
- Solicitante: Genaro Carrasco Ozuna
- Agente: Claude (Anthropic) · Claude Opus 5.5
- Solicitud: Globo protagonista con solo las ventanas, sin eventos pasados.
- Estado previo: El globo mostraba los eventos USGS como marcadores.
- Intervención entregada: Sin marcadores de eventos; ventanas con borde y relleno por estado; costas y halo más nítidos; fallas y anillo focal atenuados.
- Referencia: PR #11 · merge b66a814
- Hash previo: 25d1c0860e4617f8975ff01ec417bebe2750dd5870d0b179df326b3a9bc08683
- Hash: 2ddb40db881b58782000935cd539d8b837efc4f7efcb849ab2a795e9de56ab55

## 0008 · 2026-12-06 14:49 UTC-6
- Solicitante: Genaro Carrasco Ozuna
- Agente: Claude (Anthropic) · Claude Opus 5.5
- Solicitud: Registrar clima espacial y efemérides en toda la ventana sin influir en el cálculo.
- Estado previo: NOAA se descargaba solo para el Ψ heurístico retirado.
- Intervención entregada: Registro Kp (GFZ + NOAA), Dst y viento solar (NOAA) y efemérides (días desde J2000 mod períodos), mostrado en cada ventana sin entrar al cálculo.
- Referencia: PR #12 · merge 331b1c9
- Hash previo: 2ddb40db881b58782000935cd539d8b837efc4f7efcb849ab2a795e9de56ab55
- Hash: 21f0fdd90e9eddb6e2381dfdc96f8563cac666f8e952fe1cd8473ee4f938d1ba

## 0009 · 2026-12-06 14:58 UTC-6
- Solicitante: Genaro Carrasco Ozuna
- Agente: Claude (Anthropic) · Claude Opus 5.5
- Solicitud: Avisos en el teléfono.
- Estado previo: Sin notificaciones.
- Intervención entregada: Notificaciones locales de ventana abierta y verdadero positivo; permiso POST_NOTIFICATIONS; android.yml a Node 24.
- Referencia: PR #13 · merge 6d0ec6a
- Hash previo: 21f0fdd90e9eddb6e2381dfdc96f8563cac666f8e952fe1cd8473ee4f938d1ba
- Hash: b61267c2d9a7c60bdba4979a73db4183975f9e413bd21894f228952988b5f909

## 0010 · 2026-12-06 19:28 UTC-6
- Solicitante: Genaro Carrasco Ozuna
- Agente: Claude (Anthropic) · Claude Opus 5.5
- Solicitud: Cotejar verdaderos positivos con su ventana y mostrar su duración.
- Estado previo: Cualquier M ≥ 4.5 posterior al marcador contaba como verdadero positivo.
- Intervención entregada: Verdadero positivo restringido a la ventana antes de su freno; duración de cada ventana. NOTA: el cierre de la ventana por freno resultó contrario a la premisa y se corrige en la entrada 0013.
- Referencia: PR #14 · merge 59b4fef
- Hash previo: b61267c2d9a7c60bdba4979a73db4183975f9e413bd21894f228952988b5f909
- Hash: 38ef46a650e39e49c8723fa036fc601c0392e7078a73eb71a9acf7a99b7a9c28

## 0011 · 2026-12-06 20:21 UTC-6
- Solicitante: Genaro Carrasco Ozuna
- Agente: Claude (Anthropic) · Claude Opus 5.5
- Solicitud: Refrescar USGS cada 10 minutos, sin mover otra cosa.
- Estado previo: Registros cada 30 min y zonas cada 15 min.
- Intervención entregada: Ambos refrescos a 10 min.
- Referencia: PR #15 · merge e5fbe7c
- Hash previo: 38ef46a650e39e49c8723fa036fc601c0392e7078a73eb71a9acf7a99b7a9c28
- Hash: e80c87b6604c6496c4fa79fd43c97e8d45320396a99d5e534cd89e4b47365809

## 0012 · 2026-12-06 20:30 UTC-6
- Solicitante: Genaro Carrasco Ozuna
- Agente: Claude (Anthropic) · Claude Opus 5.5
- Solicitud: Verificar que no se deforme nada: las ventanas abiertas desaparecieron.
- Estado previo: Al recalcular sobre la ventana móvil de 90 días y con las revisiones de USGS, 26 de 226 ventanas dejaban de existir.
- Intervención entregada: Anclaje de la acumulación en la primera liberación de cada zona; registro sellado de 90 días en el dispositivo con estado que solo avanza; origen prospectivo/retrospectivo.
- Referencia: PR #16 · merge 6d85002
- Hash previo: e80c87b6604c6496c4fa79fd43c97e8d45320396a99d5e534cd89e4b47365809
- Hash: 89109ff45541a36e7a33d20ba8213e6b46c3e33fc31cef211dc5b72e9677ab76

## 0013 · 2026-12-06 20:45 UTC-6
- Solicitante: Genaro Carrasco Ozuna
- Agente: Claude (Anthropic) · Claude Opus 5.5
- Solicitud: La ventana abierta es irreversible: el freno no la cierra; cola de ventanas por orden de apertura sin superponerse; en proceso hasta el marcador; verdadero positivo cuando la realidad lo confirme; bitácora obligatoria con hash para todo agente.
- Estado previo: El freno cerraba la ventana (PR #14) y solo contaba como verdadero positivo un M ≥ 4.5 antes del freno; sin bitácora.
- Intervención entregada: El freno queda como dato de la ventana; la ventana sigue en cola hasta su primera liberación en la zona (verdadero positivo) o hasta 90 días (sin confirmación); lista en proceso (1–2 nodos); cola en orden de apertura; BITACORA.md con cadena SHA-256, scripts/bitacora.mjs, workflow bitacora.yml e instrucciones para agentes.
- Referencia: PR #17
- Hash previo: 89109ff45541a36e7a33d20ba8213e6b46c3e33fc31cef211dc5b72e9677ab76
- Hash: d296ae407a31fbe705269890d750527052101a55e979f021ad1c3e3c9cca5a78

## 0014 · 2026-12-06 21:20 UTC-6
- Solicitante: Genaro Carrasco Ozuna
- Agente: Claude (Anthropic) · Claude Opus 5.5
- Solicitud: Cada ventana activa con coordenada, nombre claro y magnitud desde el último refresco; la ventana es irreversible: se sella y se agrega su efeméride espacial como dato en cada refresco de su seguimiento; sin vigencia arbitraria (no hasta 2027); el minuto de apertura se sostiene con los refrescos siguientes; contar los falsos negativos (sismo sin ventana previa = falla de selectividad); cada refresco da el resultado global. No dejar nada mal puesto.
- Estado previo: Ventanas con vencimiento de 90 días ('sin confirmación'); sin nombre de lugar ni magnitud en la ficha; el clima solo se mostraba en el instante del marcador; un corrimiento de minutos por revisión de USGS podía crear una ventana duplicada; no se contaban falsos negativos.
- Intervención entregada: Ventana sellada sin vencimiento: abierta hasta su liberación; la ventana se identifica por zona y tramo inicio→marcador, así un corrimiento por revisión no la duplica ni la mueve; ficha con nombre del lugar (último registro USGS de la ventana), coordenadas de la celda y M máxima registrada en la ventana hasta el último refresco (no hay fórmula de magnitud esperada en el marco; no se agregó ninguna); seguimiento por refresco con nodos, Σ, τC, M máxima, Kp, Dst, viento solar y efemérides (refrescos idénticos se cuentan, no se repiten); falsos negativos = M ≥ 4.5 evaluable sin ventana sellada abierta antes en su zona; resumen global en cada refresco: abiertas, verdaderos positivos, falsos negativos, en proceso. Con datos reales: 43 abiertas, 60 verdaderos positivos, 1 698 falsos negativos de 1 719 liberaciones evaluables, 16 en proceso.
- Referencia: PR #18
- Hash previo: d296ae407a31fbe705269890d750527052101a55e979f021ad1c3e3c9cca5a78
- Hash: 3eb7599d01fd56c8b12d17209501a3fd1fae24a6d4317676900c956daed7f179

## 0015 · 2026-12-08 11:20 UTC-6
- Solicitante: Genaro Carrasco Ozuna
- Agente: Claude (Anthropic) · Claude Opus 5.5
- Solicitud: Dejar funcionando en toda la aplicación un ÚNICO motor prospectivo puro TCDS: src/tcdsZonas.ts (solo lectura). Cerrar tres fugas de contabilidad en ZonasTcds.tsx, App.tsx y avisos.ts respecto a los 4 estados reales de EvaluacionMatchTCDS['estado'], y el doble motor en App.tsx (evaluateProspectiveRisk y prospectiveQuadrants llamando a computeProspectiveProjection). Sin ventana sellada activa el estado es SILENCIO_EPISTEMICO. Antes (mismo PR): ajustes de UI a proyeccionSellada/evaluacionMatch 'sin tocar ninguna otra cosa'.
- Estado previo: src/tcdsZonas.ts sustituido por el autor con proyeccionSellada y evaluacionMatch (4 estados). Primer commit del PR #19 (9e4fd62) ajustó ZonasTcds.tsx y App.tsx sin entrada de bitácora, por instrucción expresa de no tocar otros archivos; en ese commit el globo y la lista VP aún contaban liberacionPosterior como VP (incluía LIBERACION_FUERA_DE_HORIZONTE). avisos.ts notificaba 'Verdadero positivo' por liberacionPosterior. App.tsx seguía calculando evaluateProspectiveRisk y prospectiveQuadrants con computeProspectiveProjection (omnikernel.ts).
- Intervención entregada: ZonasTcds.tsx: falsosPositivos sincronizado desde el registro sellado completo; clasificación excluyente cola/vp/fueraDeHorizonte/fp por evaluacionMatch.estado; contadores Abiertas, Match VP (prosp.), Fuera de radio, Expiradas FP, Falsos negativos, En proceso; sección propia para LIBERACION_FUERA_DE_HORIZONTE. avisos.ts: VP solo con MATCH_VERIFICADO; aviso de apertura con latProj, lonProj, M_proj y vencimiento UTC. App.tsx: retirado el import y todas las llamadas de computeProspectiveProjection; evaluateProspectiveRisk y prospectiveQuadrants leen solo zonas por celda5Grados(lat, lng).clave (ventana sellada → sus datos; enProceso → 'En proceso (n/3 nodos)'; nada → SILENCIO_EPISTEMICO); bitácora prospectiva y exportJSON sin fechas, rangos ni tiers heurísticos (cuadrantes_tcds y zonas_tcds); globo: vp solo MATCH_VERIFICADO, freno/abierta solo enCurso, expiradas y fuera de horizonte no se dibujan. src/tcdsZonas.ts y omnikernel.ts sin cambios.
- Referencia: PR #19
- Hash previo: 3eb7599d01fd56c8b12d17209501a3fd1fae24a6d4317676900c956daed7f179
- Hash: e40a7f30e3950fee68899589eaaff64a29a9d431896523b1d025300fb3d4f803

## 0016 · 2026-12-08 11:40 UTC-6
- Solicitante: Genaro Carrasco Ozuna
- Agente: Claude (Anthropic) · Claude Opus 5.5
- Solicitud: Remate quirúrgico antes de fusionar el PR #19: corregir la leyenda de duración en Marcador (liberación / cerrada por vencimiento / abierta desde hace solo si enCurso); eliminar cuadrantes_tcds y el cálculo muerto prospectiveQuadrants, la cola muerta preregQueue (estado, efectos y tipos con fechaProbable) y la caída silenciosa a mockData (b_value: 0.98): sin datos reales, estado explícito sin datos / error de conexión; exportJSON conserva únicamente zonas_tcds como bloque prospectivo.
- Estado previo: Tras la entrada 0015, las tarjetas expiradas (EXPIRADA_FALSO_POSITIVO) decían 'Abierta desde hace…'; App.tsx conservaba prospectiveQuadrants exportado como cuadrantes_tcds, preregQueue con matchedQuadrantMap/matchedList/certeza/findZoneMatch, campo de fragilidad y reloj sin consumidor, bitacora_prospectiva_deltas (prospectiveLog) exportado, y al fallar la red cargaba mockData ficticio.
- Intervención entregada: ZonasTcds.tsx: leyenda por caso: con liberacionPosterior 'Abierta X hasta su liberación'; EXPIRADA_FALSO_POSITIVO 'Cerrada por vencimiento tras X · venció <UTC>'; solo con enCurso 'Abierta desde hace X'; otro caso sin leyenda de duración. App.tsx: eliminados prospectiveQuadrants, estadoProspectivoCelda/evaluateProspectiveRisk, preregQueue y sus derivados (matchedQuadrantMap, matchedList, certeza, findZoneMatch), campo de fragilidad, clockTickMs, formatCountdownToZero, prospectiveLog/zoneDeltas/prevSnapshotsRef y su efecto, sus tipos e imports (fragilidad, ProspectiveLiveMatch, haversineKm, tipos de tcdsZonas); exportJSON sin cuadrantes_tcds, matches_prospectivos_en_vivo, cola_preregistros_prospectivos ni bitacora_prospectiva_deltas: el único bloque prospectivo es zonas_tcds; eliminado mockData y su uso en el catch; sin datos reales se muestra 'Sin datos reales cargados' con el error de conexión. src/tcdsZonas.ts sin cambios.
- Referencia: PR #19
- Hash previo: e40a7f30e3950fee68899589eaaff64a29a9d431896523b1d025300fb3d4f803
- Hash: 318656225395938c9664c46d38eb18a475bdd54842f617bc1f76b4ddc65c01b1

## 0017 · 2026-12-08 12:55 UTC-6
- Solicitante: Genaro Carrasco Ozuna
- Agente: Claude (Anthropic) · Claude Opus 5.5
- Solicitud: MODO DE EDICIÓN QUIRÚRGICA ESTRICTA — MOTOR V2 CON FRONTERA DESLIZANTE Y ACTAS DE MATCH SELLADAS CON CLIMA ESPACIAL. src/tcdsZonas.ts v2 es de solo lectura; editar únicamente ZonasTcds.tsx, avisos.ts, App.tsx y BITACORA.md: registro v2 con poda deslizante, veredicto global sellado por refresh, 5 estados de evaluacionMatch (incluida FRENADA_DISIPADA, no FP), actas de match sellado con clima espacial, avisos v2 sin notificar frenado, globo con 'abierta' solo PENDIENTE_EN_VENTANA y 'vp' solo MATCH_VERIFICADO, exportJSON con zonas_tcds íntegro.
- Estado previo: src/tcdsZonas.ts sustituido por el autor por la v2 (commit bffbc2e en main, sin entrada de bitácora propia): frontera móvil de 90 d con anclaDia30Ms, estado FRENADA_DISIPADA, actaMatchSellada con climaEspacialEnResolucion, VeredictoRefreshTCDS encadenado por SHA-256, falsosNegativos = []. La UI seguía con el registro v1, 4 estados, lista de falsos negativos y ClimaRegistro duplicado en ZonasTcds.tsx.
- Intervención entregada: ZonasTcds.tsx: re-exporta ClimaRegistro desde tcdsZonas; claves geosigma_registro_ventanas_v2, geosigma_inicio_monitoreo_v2 y geosigma_veredictos_refresh_v2 (últimos 50); leerRegistro exige proyeccionSellada, evaluacionMatch y ordenEntropico; calcularZonas con eventosCrudos; fusionarRegistro con el clima como cuarto argumento; emitirVeredictoRefresh solo sin veredicto previo, con avance de ultimoEventoUsgsMs o con cambio de estado/acta en el registro; ResultadoZonas con frontera, ancla, inicio, veredictoGlobal, matchesSellados, frenadasDisipadas, falsosPositivos y falsosNegativos: []; bloque de veredicto global, 6 contadores, sección de orden de frenado en lugar de falsos negativos; tarjeta con etiquetas v2, acta sellada (tipo, resolución, sha256Match/prerregistro, certeza y conformidades, clima espacial sellado) y frenado con disipación externa. avisos.ts: clave v2; avisa apertura, match positivo con certeza y match de falso positivo; nunca FRENADA_DISIPADA. App.tsx: globo solo PENDIENTE_EN_VENTANA ('abierta') y MATCH_VERIFICADO ('vp'); exportJSON con zonas_tcds: zonasTcds.res íntegro. Prueba local con public/serie_usgs.json (21 141 registros): 142 ventanas = 4 + 129 + 3 + 3 + 3 por estado, 6 actas.
- Referencia: PR rama motor-v2-actas
- Hash previo: 318656225395938c9664c46d38eb18a475bdd54842f617bc1f76b4ddc65c01b1
- Hash: 4f01bb5e3d2eb0b7f73e0686dedfed191813d748afba269d43e45d2de4451aaf

## 0018 · 2026-12-08 13:40 UTC-6
- Solicitante: Genaro Carrasco Ozuna
- Agente: Claude (Anthropic) · Claude Opus 5.5
- Solicitud: Incluir la capa de cotejo transversal por nodo (src/tcdsNodos.ts, de solo lectura) MUY POR ENCIMA de todo en la vista TCDS y en el JSON exportado, sin alterar cálculo, estado, contadores, actas ni avisos de las ventanas regionales v2; la interfaz no recalcula: renderiza lo que entrega procesarRefreshCotejoNodos(). Crear CotejoNodosTcds.tsx y editar mínimamente ZonasTcds.tsx (solo useZonasTcds), TcdsPanel.tsx, App.tsx y BITACORA.md.
- Estado previo: El autor subió src/tcdsNodos.ts en el commit 751064f de main (sin entrada de bitácora propia). Ese archivo no compila con tsc --noEmit: línea 217, 'let magTecho = REGLA.MAG_LIBERACION' toma el tipo literal 4.5 (REGLA es 'as const') y luego recibe e.mag (error TS2322). El error ya está en main antes de esta intervención.
- Intervención entregada: ZonasTcds.tsx (solo useZonasTcds): leerEstadoNodos/guardarEstadoNodos en 'geosigma_cotejo_nodos_v1' (valida version === 1), estado cotejoNodos, y con eventos.length > 0 procesarRefreshCotejoNodos(leerEstadoNodos(), eventos, now) con el mismo arreglo y la misma marca del refresh, sin segunda descarga; el hook devuelve { res, cargando, clima, cotejoNodos }. Nuevo CotejoNodosTcds.tsx: veredicto transversal, tiro global G → G + 1 y su última resolución, marcador en vivo por nodo y dos desplegables (historial de tiros resueltos; tiros activos con onLocate a latProj/lonProj). TcdsPanel.tsx: prop cotejoNodos y CotejoNodosTcds arriba de ZonasTcds. App.tsx: cotejoNodos al panel y cotejo_transversal_nodos en exportJSON justo encima de zonas_tcds. No se tocaron tcdsZonas.ts, tcdsNodos.ts, avisos.ts ni Globe3D.tsx; por eso tsc --noEmit sigue con el error TS2322 de tcdsNodos.ts:217 (vite build pasa). Prueba local con public/serie_usgs.json en dos cortes: ciclo 2, 22 tiros nodales evaluados (13 match, 9 FP por desvío), tiro global VALIDADO_UN_TIRO.
- Referencia: PR rama cotejo-nodos
- Hash previo: 4f01bb5e3d2eb0b7f73e0686dedfed191813d748afba269d43e45d2de4451aaf
- Hash: 87f39fd08630cc49890aeaa593ddc75ab1417a59343ba9df2ed0c5164e6b0cca
