import math
import json
import hashlib
from datetime import datetime, timezone, timedelta

import numpy as np
import pandas as pd
import plotly.graph_objects as go
import requests
import streamlit as st
import streamlit.components.v1 as components

# =========================================================
# CONFIGURACIÓN DE PÁGINA
# =========================================================
st.set_page_config(
    page_title="GeoSigma TCDS · OmniKernel Unified",
    page_icon="🌍",
    layout="wide",
    initial_sidebar_state="expanded",
    menu_items={
        "Get Help": "https://doi.org/10.5281/zenodo.18712553",
        "About": (
            "GeoSigma TCDS · OmniKernel Unified\n"
            "Teoría Cromodinámica Sincrónica — Genaro Carrasco Ozuna\n"
            "ORCID: 0009-0005-6358-9910 · DOI: 10.5281/zenodo.18712553\n"
            "Modelo experimental · visualización y monitoreo"
        ),
    },
)

# =========================================================
# TEMA VISUAL
# =========================================================
THEME_CSS = """
<style>
@import url('https://fonts.googleapis.com/css2?family=Rajdhani:wght@300;400;600;700&family=JetBrains+Mono:wght@300;400;600&family=Inter:wght@300;400;500&display=swap');

:root {
    --g: #00FF88;
    --c: #00D4FF;
    --r: #FF3B30;
    --o: #FF9500;
    --y: #FFD700;
    --bg: #080C10;
    --pn: #0D1520;
    --bd: #1A2A3A;
    --dm: #5F748B;
    --tx: #C8D8E8;
}

html, body, [class*="css"] {
    font-family: 'Inter', sans-serif;
    background-color: var(--bg);
    color: var(--tx);
}

.stApp {
    background:
        radial-gradient(ellipse 80% 40% at 20% 0%, rgba(0,255,136,0.04), transparent 60%),
        radial-gradient(ellipse 60% 50% at 80% 100%, rgba(0,212,255,0.03), transparent 60%),
        var(--bg);
}

[data-testid="stSidebar"] {
    background: linear-gradient(180deg,#0A0F18,#080C10);
    border-right: 1px solid var(--bd);
}

#MainMenu, footer {visibility:hidden;}
header[data-testid="stHeader"] {background:transparent;}
.stDeployButton {display:none;}

.block-container {padding-top: 1.2rem;}

.tcds-header {
    background: linear-gradient(135deg,#0D1520,#0A1218);
    border: 1px solid var(--bd);
    border-left: 3px solid var(--g);
    border-radius: 6px;
    padding: 1.2rem 1.5rem;
    margin-bottom: 1rem;
}
.tcds-header h1 {
    font-family:'Rajdhani',sans-serif;
    font-weight:700;
    font-size:2rem;
    letter-spacing:0.12em;
    color:var(--g);
    margin:0;
    text-transform:uppercase;
}
.tcds-sub {
    font-family:'JetBrains Mono',monospace;
    font-size:0.68rem;
    color:var(--dm);
    letter-spacing:0.08em;
    margin-top:0.25rem;
}
.pill {
    display:inline-block;
    font-family:'JetBrains Mono',monospace;
    font-size:0.62rem;
    font-weight:600;
    letter-spacing:0.1em;
    padding:0.18rem 0.55rem;
    border-radius:3px;
    margin-top:0.65rem;
    margin-right:0.4rem;
}
.pill-green { background:rgba(0,255,136,0.10); border:1px solid var(--g); color:var(--g); }
.pill-blue  { background:rgba(0,212,255,0.08); border:1px solid rgba(0,212,255,0.35); color:var(--c); }
.pill-gray  { background:rgba(26,42,58,0.8); border:1px solid var(--bd); color:#8AA0B8; }

.metric-card {
    background: var(--pn);
    border: 1px solid var(--bd);
    border-radius: 6px;
    padding: 0.95rem 1rem;
    min-height: 122px;
}
.metric-label {
    font-family:'JetBrains Mono',monospace;
    font-size:0.60rem;
    color:var(--dm);
    letter-spacing:0.08em;
    text-transform:uppercase;
}
.metric-value {
    font-family:'Rajdhani',sans-serif;
    font-size:2rem;
    font-weight:700;
    line-height:1.05;
    color:var(--g);
}
.metric-sub {
    font-family:'JetBrains Mono',monospace;
    font-size:0.56rem;
    color:#7D92A8;
    margin-top:0.3rem;
}
.ok { color: var(--g); }
.warn { color: var(--o); }
.alert { color: var(--r); }

.panel {
    background: var(--pn);
    border: 1px solid var(--bd);
    border-radius: 6px;
    padding: 1rem 1.1rem;
    margin-bottom: 0.8rem;
}
.panel-title {
    font-family:'Rajdhani',sans-serif;
    font-size:0.9rem;
    font-weight:700;
    color:var(--c);
    letter-spacing:0.08em;
    text-transform:uppercase;
    border-bottom:1px solid var(--bd);
    padding-bottom:0.35rem;
    margin-bottom:0.7rem;
}
.smallmono {
    font-family:'JetBrains Mono',monospace;
    font-size:0.64rem;
    color:#8AA0B8;
    line-height:1.8;
}
.disclaimer {
    background: rgba(255,149,0,0.05);
    border: 1px solid rgba(255,149,0,0.18);
    border-radius: 6px;
    padding: 0.8rem 0.95rem;
    font-family:'JetBrains Mono',monospace;
    font-size:0.60rem;
    color:#87A0B5;
    line-height:1.8;
}

.stButton > button {
    background:rgba(0,255,136,0.08);
    border:1px solid rgba(0,255,136,0.35);
    color:var(--g);
    font-family:'Rajdhani',sans-serif;
    font-weight:700;
    letter-spacing:0.08em;
    text-transform:uppercase;
    border-radius:4px;
}
.stButton > button:hover {
    color:#fff;
    border-color:var(--g);
}
</style>
"""

st.markdown(THEME_CSS, unsafe_allow_html=True)

# =========================================================
# TEXTOS MULTILINGÜES
# =========================================================
LANGS = {
    "Español (ES)": {
        "subtitle": "Sistema de Dinámica Cortical // OmniKernel Unified",
        "source_mode": "Fuente de datos",
        "live_mode": "Motor en vivo (USGS + NOAA + efemérides)",
        "firebase_mode": "Backend Firebase remoto",
        "status": "ESTADO",
        "operacional": "OPERACIONAL",
        "watch": "WATCH",
        "critical": "CRÍTICO",
        "vft": "VFT — Fragilidad",
        "psi": "Ψ — Ecuación TCDS",
        "bvalue": "b-value G-R",
        "gext": "G_ext",
        "avec": "A_vec",
        "eveto_ok": "✅ Señal validada por E-Veto",
        "eveto_fail": "🔇 Silencio por E-Veto",
        "local_title": "Zona focal · Orizaba-Córdoba-Ixtaczoquitlán",
        "local_ok": "Sin actividad focal detectada en el radio definido.",
        "zones_title": "Zonas activas",
        "zones_empty": "Sin anomalías globales detectadas.",
        "table_cols": {"name": "Zona", "state": "Estado", "score": "Score", "mag": "Mag. máx", "count": "Eventos"},
        "trace": "Trazabilidad forense",
        "emergency": "Números de emergencia",
        "test_idle": "MANTENER PRESIONADO (PRUEBA)",
        "test_active": "¡SISTEMA EN GUARDIA!",
        "refresh": "Actualizar",
        "auto": "Auto-refresh",
        "manual": "Manual",
        "error_data": "No fue posible obtener datos de la fuente seleccionada.",
        "source_live": "motor_en_vivo",
        "source_firebase": "firebase_remoto",
    },
    "English (EN)": {
        "subtitle": "Tectonic Cortical Dynamics System // OmniKernel Unified",
        "source_mode": "Data source",
        "live_mode": "Live engine (USGS + NOAA + ephemerides)",
        "firebase_mode": "Remote Firebase backend",
        "status": "STATUS",
        "operacional": "OPERATIONAL",
        "watch": "WATCH",
        "critical": "CRITICAL",
        "vft": "VFT — Vulnerability",
        "psi": "Ψ — TCDS Equation",
        "bvalue": "b-value G-R",
        "gext": "G_ext",
        "avec": "A_vec",
        "eveto_ok": "✅ Signal validated by E-Veto",
        "eveto_fail": "🔇 Silence by E-Veto",
        "local_title": "Focal zone · Orizaba-Cordoba-Ixtaczoquitlan",
        "local_ok": "No focal activity detected inside the defined radius.",
        "zones_title": "Active zones",
        "zones_empty": "No global anomalies detected.",
        "table_cols": {"name": "Zone", "state": "State", "score": "Score", "mag": "Max mag", "count": "Events"},
        "trace": "Forensic traceability",
        "emergency": "Emergency numbers",
        "test_idle": "PRESS AND HOLD (TEST)",
        "test_active": "SYSTEM ON GUARD!",
        "refresh": "Refresh",
        "auto": "Auto-refresh",
        "manual": "Manual",
        "error_data": "Could not retrieve data from the selected source.",
        "source_live": "live_engine",
        "source_firebase": "remote_firebase",
    },
    "日本語 (JA)": {
        "subtitle": "地殻変動システム // OmniKernel Unified",
        "source_mode": "データソース",
        "live_mode": "ライブ解析 (USGS + NOAA + 天文要素)",
        "firebase_mode": "Firebase リモート",
        "status": "ステータス",
        "operacional": "稼働中",
        "watch": "監視中",
        "critical": "危険",
        "vft": "VFT — 脆弱性",
        "psi": "Ψ — TCDS 式",
        "bvalue": "b-value G-R",
        "gext": "G_ext",
        "avec": "A_vec",
        "eveto_ok": "✅ E-Veto により信号確認済み",
        "eveto_fail": "🔇 E-Veto により沈黙",
        "local_title": "焦点ゾーン · Orizaba-Cordoba-Ixtaczoquitlan",
        "local_ok": "指定半径内で焦点活動は検出されませんでした。",
        "zones_title": "活動中のゾーン",
        "zones_empty": "世界的異常は検出されませんでした。",
        "table_cols": {"name": "地域", "state": "状態", "score": "スコア", "mag": "最大M", "count": "件数"},
        "trace": "フォレンジック追跡性",
        "emergency": "緊急連絡先",
        "test_idle": "長押し (テスト)",
        "test_active": "システム稼働中！",
        "refresh": "更新",
        "auto": "自動更新",
        "manual": "手動",
        "error_data": "選択されたソースからデータを取得できませんでした。",
        "source_live": "live_engine",
        "source_firebase": "firebase_remote",
    },
}

# =========================================================
# CONFIG Y CONSTANTES
# =========================================================
CONFIG = {
    "USGS_DIAS_BVALUE": 60,
    "USGS_DIAS_ALERTAS": 14,
    "MAG_MIN_BVALUE": 2.5,
    "MAG_MIN_ALERTAS": 4.5,
    "TOP_ZONAS": 12,
    "PSI_NUCLEACION": 3.5,
    "PSI_DISIPACION": 1.5,
    "BVALUE_CRITICO": 0.7,
    "VFT_ALERTA": 0.70,
    "VFT_WATCH": 0.45,
    "EPSILON": 1e-4,
    "UMBRAL_EVETO": -0.05,
    "MIN_EVENTOS_BVALUE": 15,
    "ZONA_FOCAL_LAT": 18.85,
    "ZONA_FOCAL_LON": -97.10,
    "ZONA_FOCAL_RADIO_KM": 300,
    "TIMEOUT": 20,
    "FIREBASE_URL": "https://geozigma-964d1-default-rtdb.firebaseio.com/omnikernel_status.json",
}
CONFIG_HASH = hashlib.sha256(json.dumps(CONFIG, sort_keys=True).encode()).hexdigest()

PL = dict(
    paper_bgcolor="#0D1520",
    plot_bgcolor="#0D1520",
    font=dict(family="JetBrains Mono", size=9, color="#6A8090"),
    margin=dict(l=45, r=20, t=35, b=40),
    xaxis=dict(gridcolor="#1A2A3A", showgrid=True, zeroline=False),
    yaxis=dict(gridcolor="#1A2A3A", showgrid=True, zeroline=False),
)

# =========================================================
# UTILIDADES
# =========================================================
def _safe_float(value, default=0.0):
    try:
        if value is None:
            return default
        return float(value)
    except (TypeError, ValueError):
        return default


def _haversine(la1, lo1, la2, lo2):
    R = 6371.0
    dla, dlo = math.radians(la2 - la1), math.radians(lo2 - lo1)
    a = math.sin(dla / 2) ** 2 + math.cos(math.radians(la1)) * math.cos(math.radians(la2)) * math.sin(dlo / 2) ** 2
    return R * 2 * math.asin(math.sqrt(max(0, a)))


def _status_css_class(estado):
    if estado == "CRÍTICO":
        return "alert"
    if estado == "WATCH":
        return "warn"
    return "ok"


def localize_status(estado_raw, t):
    estado = (estado_raw or "OPERACIONAL").upper()
    if "CRIT" in estado or "危" in estado:
        return t["critical"], "CRÍTICO"
    if "WATCH" in estado or "OBSERV" in estado or "監視" in estado:
        return t["watch"], "WATCH"
    return t["operacional"], "OPERACIONAL"

# =========================================================
# FUENTES DE DATOS EN VIVO
# =========================================================
@st.cache_data(ttl=1800, show_spinner=False)
def fetch_usgs(dias, mag_min):
    ahora = datetime.now(timezone.utc)
    inicio = ahora - timedelta(days=dias)
    url = (
        "https://earthquake.usgs.gov/fdsnws/event/1/query"
        f"?format=geojson&starttime={inicio.strftime('%Y-%m-%dT%H:%M:%S')}"
        f"&endtime={ahora.strftime('%Y-%m-%dT%H:%M:%S')}"
        f"&minmagnitude={mag_min}&orderby=time"
    )
    try:
        r = requests.get(url, timeout=CONFIG["TIMEOUT"])
        if r.status_code == 200:
            return r.json().get("features", [])
    except requests.RequestException:
        pass
    return []


@st.cache_data(ttl=600, show_spinner=False)
def fetch_gext():
    res = {"Kp": None, "Dst": None, "P_sw": None, "G_ext": 0.15, "fuente": "fallback"}
    urls = {
        "Kp": "https://services.swpc.noaa.gov/json/planetary_k_index_1m.json",
        "Dst": "https://services.swpc.noaa.gov/json/geospace/geospace_dst_1-hour.json",
        "sw": "https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json",
    }

    try:
        r = requests.get(urls["Kp"], timeout=CONFIG["TIMEOUT"])
        if r.status_code == 200:
            data = r.json()
            vals = [_safe_float(x.get("kp_index"), None) for x in data[-3:]]
            vals = [v for v in vals if v is not None]
            if vals:
                res["Kp"] = round(float(np.mean(vals)), 2)
    except requests.RequestException:
        pass

    try:
        r = requests.get(urls["Dst"], timeout=CONFIG["TIMEOUT"])
        if r.status_code == 200:
            data = r.json()
            vals = [_safe_float(x.get("dst"), None) for x in data[-3:]]
            vals = [v for v in vals if v is not None]
            if vals:
                res["Dst"] = round(float(np.mean(vals)), 2)
    except requests.RequestException:
        pass

    try:
        r = requests.get(urls["sw"], timeout=CONFIG["TIMEOUT"])
        if r.status_code == 200:
            data = r.json()
            ps = []
            for x in data[-5:]:
                pd_ = x.get("proton_density")
                pv = x.get("proton_speed")
                if pd_ is not None and pv is not None:
                    ps.append(float(pd_) * (float(pv) ** 2) * 1.67e-6)
            if ps:
                res["P_sw"] = round(float(np.mean(ps)), 3)
    except requests.RequestException:
        pass

    comps = []
    if res["Kp"] is not None:
        comps.append((min(1.0, res["Kp"] / 9.0), 0.50))
    if res["Dst"] is not None:
        comps.append((min(1.0, abs(res["Dst"]) / 150.0), 0.35))
    if res["P_sw"] is not None:
        comps.append((min(1.0, res["P_sw"] / 25.0), 0.15))

    if comps:
        w = sum(c[1] for c in comps)
        res["G_ext"] = round(max(0.05, sum(v * wt for v, wt in comps) / w), 4)
        res["fuente"] = "NOAA_SWPC"

    return res


@st.cache_data(ttl=3600, show_spinner=False)
def calc_avec():
    ahora = datetime.now(timezone.utc)
    jd = (ahora - datetime(2000, 1, 1, 12, 0, 0, tzinfo=timezone.utc)).total_seconds() / 86400.0
    fase = 2 * math.pi * (jd % 29.53059) / 29.53059
    anom = 2 * math.pi * (jd % 27.5545) / 27.5545
    elon = 2 * math.pi * ((jd % 365.25) - 3.0) / 365.25
    sf = (1.0 - abs(math.cos(fase))) ** 0.5
    sd = 1.0 - 0.5 * (1.0 - math.cos(anom))
    ss = 0.5 * (1.0 + math.cos(elon))
    avec = round(0.45 * sf + 0.25 * sd + 0.30 * ss, 4)
    deg = math.degrees(fase) % 360
    syz = deg < 15 or deg > 345 or 165 < deg < 195
    return {"A_vec": avec, "fase_deg": round(deg, 1), "es_syzygy": syz, "sd": round(sd, 4), "ss": round(ss, 4)}


def calc_hmag(features):
    if not features:
        return {"b_value": 1.0, "H_mag": 0.5, "ICG": 1.0, "n": 0, "conf": "sin_datos"}
    mags = [
        float(f["properties"]["mag"])
        for f in features
        if f.get("properties", {}).get("mag") is not None and float(f["properties"]["mag"]) >= CONFIG["MAG_MIN_BVALUE"]
    ]
    n = len(mags)
    if n < CONFIG["MIN_EVENTOS_BVALUE"]:
        return {"b_value": 1.0, "H_mag": 0.5, "ICG": 1.0, "n": n, "conf": "baja"}
    conf = "alta" if n >= 100 else "media" if n >= 30 else "baja"
    mp = np.mean(mags)
    den = mp - (CONFIG["MAG_MIN_BVALUE"] - 0.05)
    b = max(0.2, min(2.5, math.log10(math.e) / den)) if den > 0 else 1.0
    b = round(b, 4)
    H = round(min(1.0, max(0.05, b)), 4)
    ICG = round(min(1.0, b / CONFIG["BVALUE_CRITICO"]), 4) if b < CONFIG["BVALUE_CRITICO"] else 1.0
    return {"b_value": b, "H_mag": H, "ICG": ICG, "n": n, "conf": conf}


def calc_psi(G, A, H):
    eps = CONFIG["EPSILON"]
    psi = round((G * (1.0 + A)) / (H + eps), 4)
    vft = round(1.0 / (1.0 + math.exp(-0.8 * (psi - 3.0))), 4)
    if vft >= CONFIG["VFT_ALERTA"]:
        estado, nivel = "CRÍTICO", 3
    elif vft >= CONFIG["VFT_WATCH"]:
        estado, nivel = "WATCH", 2
    else:
        estado, nivel = "OPERACIONAL", 1
    return {"psi": psi, "vft": vft, "estado": estado, "nivel": nivel}


def eveto(vft, b, n, syz):
    pn = min(0.95, max(0.01, vft))
    pd = min(0.95, max(0.01, 1.0 - vft)) * 0.7
    pN = max(0.01, 1.0 - pn - pd)
    tot = pn + pd + pN
    probs = [pn / tot, pd / tot, pN / tot]
    H = -sum(p * math.log2(p) for p in probs if p > 0)
    dH = H - math.log2(3)
    pen, bon = [], []
    if n < CONFIG["MIN_EVENTOS_BVALUE"]:
        dH += 0.15
        pen.append("datos_insuf")
    if b == 1.0 and n < 10:
        dH += 0.10
        pen.append("bvalue_fallback")
    if syz:
        dH -= 0.08
        bon.append("syzygy")
    if b < CONFIG["BVALUE_CRITICO"]:
        dH -= 0.05
        bon.append("bvalue_critico")
    return {"ok": dH <= CONFIG["UMBRAL_EVETO"], "dH": round(dH, 6), "H": round(H, 6), "pen": pen, "bon": bon}


def clasificar_zonas(features, G, A):
    if not features:
        return []
    celdas = {}
    for f in features:
        p = f.get("properties", {})
        g = f.get("geometry", {})
        c = g.get("coordinates", [])
        mag = p.get("mag")
        if mag is None or len(c) < 2:
            continue
        mag = float(mag)
        lc = round(float(c[1]) / 5) * 5
        oc = round(float(c[0]) / 5) * 5
        k = (lc, oc)
        if k not in celdas:
            celdas[k] = {"mags": [], "pl": [], "dep": []}
        celdas[k]["mags"].append(mag)
        celdas[k]["pl"].append(p.get("place", ""))
        celdas[k]["dep"].append(float(c[2]) if len(c) > 2 else 0.0)

    zonas = []
    for (lc, oc), d in celdas.items():
        mags = d["mags"]
        n = len(mags)
        if n < 1:
            continue
        mp = np.mean(mags)
        if n >= 5:
            den = mp - (CONFIG["MAG_MIN_ALERTAS"] - 0.05)
            bl = max(0.2, min(2.5, math.log10(math.e) / den)) if den > 0 else 1.0
        else:
            bl = 1.0
        Hl = min(1.0, max(0.05, bl))
        psi = round((G * (1.0 + A)) / (Hl + CONFIG["EPSILON"]), 3)
        sc = round(min(10.0, psi * 1.2), 1)
        if psi >= CONFIG["PSI_NUCLEACION"]:
            st_ = "NUCLEACIÓN"
        elif psi >= CONFIG["PSI_DISIPACION"]:
            st_ = "DISIPACIÓN"
        else:
            st_ = "NORMAL"
        names = [x for x in d["pl"] if x]
        nom = names[-1].split(" of ")[-1].strip() if names else f"Zona {lc:.0f},{oc:.0f}"
        dist = _haversine(lc, oc, CONFIG["ZONA_FOCAL_LAT"], CONFIG["ZONA_FOCAL_LON"])
        zonas.append(
            {
                "name": nom[:60],
                "state": st_,
                "score": sc,
                "psi": psi,
                "b_local": round(bl, 3),
                "mag": round(max(mags), 1),
                "count": n,
                "lat": lc,
                "lon": oc,
                "depth": round(np.mean(d["dep"]), 1),
                "focal": dist <= CONFIG["ZONA_FOCAL_RADIO_KM"],
                "dist_km": round(dist),
            }
        )
    zonas.sort(key=lambda z: (-int(z["focal"]), -z["score"]))
    return zonas[: CONFIG["TOP_ZONAS"]]


def serie_7d(features):
    ahora = datetime.now(timezone.utc)
    serie = []
    for i in range(6, -1, -1):
        fecha = ahora - timedelta(days=i)
        fd = fecha.strftime("%Y-%m-%d")
        ini = datetime(fecha.year, fecha.month, fecha.day, tzinfo=timezone.utc)
        fin = ini + timedelta(days=1)
        mags = []
        for f in features:
            t = datetime.fromtimestamp(f.get("properties", {}).get("time", 0) / 1000, tz=timezone.utc)
            m = f.get("properties", {}).get("mag")
            if ini <= t < fin and m is not None and float(m) >= CONFIG["MAG_MIN_BVALUE"]:
                mags.append(float(m))
        n = len(mags)
        if n >= CONFIG["MIN_EVENTOS_BVALUE"]:
            den = np.mean(mags) - (CONFIG["MAG_MIN_BVALUE"] - 0.05)
            b = max(0.2, min(2.5, math.log10(math.e) / den)) if den > 0 else 1.0
        else:
            b = 1.0
        H = min(1.0, max(0.05, b))
        vft = round(1.0 / (1.0 + math.exp(-0.8 * ((0.15 * 1.3) / (H + CONFIG["EPSILON"]) - 3.0))), 4)
        ICG = round(min(1.0, b / CONFIG["BVALUE_CRITICO"]), 4) if b < CONFIG["BVALUE_CRITICO"] else 1.0
        serie.append({"date": fd, "vft": vft, "b": round(b, 4), "ICG": ICG, "n": n})
    return serie

# =========================================================
# BACKEND FIREBASE
# =========================================================
@st.cache_data(ttl=60, show_spinner=False)
def fetch_firebase(url):
    try:
        r = requests.get(url, timeout=10)
        if r.status_code == 200:
            return r.json()
    except requests.RequestException:
        pass
    return None


def normalize_firebase_payload(data):
    if not data:
        return None

    metricas = data.get("metricas", {})
    ev = data.get("eveto", {})
    mapa = data.get("mapa_global", []) or []
    focal_raw = data.get("zona_focal_tcds", {}).get("zonas_detectadas", []) or []

    estado_raw = data.get("estado_global", "OPERACIONAL")
    vft = _safe_float(metricas.get("vft"), 0.0)
    b_value = _safe_float(metricas.get("b_value"), 1.0)
    gext_val = _safe_float(metricas.get("g_ext"), 0.0)
    avec_val = _safe_float(metricas.get("a_vec"), 0.0)
    psi_val = _safe_float(metricas.get("psi"), 0.0)

    zonas = []
    for z in mapa:
        zonas.append(
            {
                "name": z.get("nombre", z.get("name", "Zona")),
                "state": z.get("estado", z.get("state", "NORMAL")),
                "score": _safe_float(z.get("score_tcds", z.get("score", 0.0)), 0.0),
                "mag": _safe_float(z.get("mag_max", z.get("mag", 0.0)), 0.0),
                "count": int(_safe_float(z.get("eventos", z.get("count", 0)), 0)),
                "psi": _safe_float(z.get("psi", 0.0), 0.0),
                "focal": bool(z.get("focal", False)),
                "lat": _safe_float(z.get("lat", 0.0), 0.0),
                "lon": _safe_float(z.get("lon", 0.0), 0.0),
                "dist_km": _safe_float(z.get("dist_km", 0.0), 0.0),
            }
        )

    focal = []
    for z in focal_raw:
        focal.append(
            {
                "name": z.get("nombre", z.get("name", "Zona focal")),
                "state": z.get("estado", z.get("state", "WATCH")),
                "score": _safe_float(z.get("score_tcds", z.get("score", 0.0)), 0.0),
                "mag": _safe_float(z.get("mag_max", z.get("mag", 0.0)), 0.0),
                "count": int(_safe_float(z.get("eventos", z.get("count", 0)), 0)),
                "psi": _safe_float(z.get("psi", 0.0), 0.0),
                "focal": True,
                "dist_km": _safe_float(z.get("dist_km", 0.0), 0.0),
            }
        )

    serie = data.get("serie_7d", []) or []
    serie_norm = []
    for s in serie:
        serie_norm.append(
            {
                "date": s.get("fecha", s.get("date", "")),
                "vft": _safe_float(s.get("vft", 0.0), 0.0),
                "b": _safe_float(s.get("b_value", s.get("b", 1.0)), 1.0),
                "ICG": _safe_float(s.get("icg", s.get("ICG", 1.0)), 1.0),
                "n": int(_safe_float(s.get("n_eventos", s.get("n", 0)), 0)),
            }
        )

    if not serie_norm:
        today = datetime.now(timezone.utc).date()
        for i in range(6, -1, -1):
            d = today - timedelta(days=i)
            serie_norm.append({"date": d.isoformat(), "vft": vft, "b": b_value, "ICG": 1.0, "n": 0})

    return {
        "source_label": "firebase",
        "estado": estado_raw,
        "nivel": 3 if "CRIT" in estado_raw.upper() else 2 if "WATCH" in estado_raw.upper() else 1,
        "vft": vft,
        "psi": psi_val,
        "b_value": b_value,
        "gext": {"G_ext": gext_val, "Kp": data.get("kp"), "Dst": data.get("dst"), "P_sw": data.get("p_sw"), "fuente": "Firebase"},
        "avec": {"A_vec": avec_val, "fase_deg": _safe_float(metricas.get("fase_deg", 0.0), 0.0), "es_syzygy": bool(metricas.get("syzygy", False)), "sd": _safe_float(metricas.get("dist_lunar", 0.0), 0.0), "ss": _safe_float(metricas.get("factor_solar", 0.0), 0.0)},
        "hmag": {"b_value": b_value, "H_mag": _safe_float(metricas.get("h_mag", 0.5), 0.5), "ICG": _safe_float(metricas.get("icg", 1.0), 1.0), "n": int(_safe_float(metricas.get("n_eventos", 0), 0)), "conf": data.get("confianza", "remota")},
        "eveto": {"ok": bool(ev.get("veredicto_aprobado", False)), "dH": _safe_float(ev.get("delta_h", 0.0), 0.0), "H": _safe_float(ev.get("h_actual", 0.0), 0.0), "pen": ev.get("penalizaciones", []), "bon": ev.get("bonificaciones", [])},
        "zonas": zonas,
        "focal": focal,
        "serie": serie_norm,
    }

# =========================================================
# ENSAMBLAJE DE DATOS
# =========================================================
def build_live_payload():
    fl = fetch_usgs(CONFIG["USGS_DIAS_BVALUE"], CONFIG["MAG_MIN_BVALUE"])
    fa = fetch_usgs(CONFIG["USGS_DIAS_ALERTAS"], CONFIG["MAG_MIN_ALERTAS"])
    if not fl and not fa:
        return None

    gext = fetch_gext()
    avec = calc_avec()
    hmag = calc_hmag(fl)
    psi_r = calc_psi(gext["G_ext"], avec["A_vec"], hmag["H_mag"])
    ev_r = eveto(psi_r["vft"], hmag["b_value"], hmag["n"], avec["es_syzygy"])
    zonas = clasificar_zonas(fa, gext["G_ext"], avec["A_vec"])
    serie = serie_7d(fl)
    focal = [z for z in zonas if z["focal"]]

    return {
        "source_label": "live",
        "estado": psi_r["estado"],
        "nivel": psi_r["nivel"],
        "vft": psi_r["vft"],
        "psi": psi_r["psi"],
        "b_value": hmag["b_value"],
        "gext": gext,
        "avec": avec,
        "hmag": hmag,
        "eveto": ev_r,
        "zonas": zonas,
        "focal": focal,
        "serie": serie,
    }

# =========================================================
# GRÁFICAS
# =========================================================
def fig_gauge(psi, vft):
    nivel = "CRÍTICO" if vft >= CONFIG["VFT_ALERTA"] else "WATCH" if vft >= CONFIG["VFT_WATCH"] else "OPERACIONAL"
    col = "#FF3B30" if nivel == "CRÍTICO" else "#FF9500" if nivel == "WATCH" else "#00FF88"
    fig = go.Figure(
        go.Indicator(
            mode="gauge+number",
            value=vft,
            title={"text": "VFT — Fragilidad Tectónica", "font": {"family": "Rajdhani", "size": 13, "color": "#C8D8E8"}},
            number={"font": {"family": "Rajdhani", "size": 30, "color": col}, "valueformat": ".4f"},
            gauge={
                "axis": {"range": [0, 1], "tickwidth": 1, "tickcolor": "#1A2A3A", "tickfont": {"family": "JetBrains Mono", "size": 8}},
                "bar": {"color": col, "thickness": 0.22},
                "bgcolor": "#0D1520",
                "bordercolor": "#1A2A3A",
                "steps": [
                    {"range": [0, 0.45], "color": "rgba(0,212,255,0.07)"},
                    {"range": [0.45, 0.70], "color": "rgba(255,149,0,0.07)"},
                    {"range": [0.70, 1.0], "color": "rgba(255,59,48,0.07)"},
                ],
                "threshold": {"line": {"color": "#FF3B30", "width": 2}, "thickness": 0.72, "value": CONFIG["VFT_ALERTA"]},
            },
        )
    )
    fig.update_layout(
        paper_bgcolor="#0D1520",
        font=dict(color="#C8D8E8"),
        margin=dict(l=25, r=25, t=55, b=20),
        height=235,
        annotations=[
            dict(
                text=f"Ψ = {psi:.4f} &nbsp;|&nbsp; {nivel}",
                x=0.5,
                y=0.1,
                showarrow=False,
                font=dict(family="JetBrains Mono", size=10, color="#00D4FF"),
                xref="paper",
                yref="paper",
            )
        ],
    )
    return fig


def fig_serie(serie):
    fechas = [s["date"] for s in serie]
    vfts = [s["vft"] for s in serie]
    bvals = [s["b"] for s in serie]
    fig = go.Figure()
    fig.add_hrect(y0=CONFIG["VFT_ALERTA"], y1=1.08, fillcolor="rgba(255,59,48,0.05)", line_width=0)
    fig.add_hrect(y0=CONFIG["VFT_WATCH"], y1=CONFIG["VFT_ALERTA"], fillcolor="rgba(255,149,0,0.04)", line_width=0)
    fig.add_trace(go.Scatter(x=fechas, y=vfts, name="VFT", line=dict(color="#00FF88", width=2.2), fill="tozeroy", fillcolor="rgba(0,255,136,0.04)", mode="lines+markers", marker=dict(size=5, color="#00FF88")))
    fig.add_trace(go.Scatter(x=fechas, y=bvals, name="b-value", line=dict(color="#00D4FF", width=1.5, dash="dot"), mode="lines+markers", marker=dict(size=4, color="#00D4FF"), yaxis="y2"))
    fig.update_layout(
        **PL,
        title=dict(text="Evolución 7 días — VFT & b-value", font=dict(family="Rajdhani", size=12, color="#C8D8E8")),
        yaxis=dict(**PL["yaxis"], range=[0, 1.05], title="VFT"),
        yaxis2=dict(overlaying="y", side="right", title="b-value", gridcolor="transparent", range=[0, 2.0], tickfont=dict(color="#00D4FF", size=8)),
        legend=dict(bgcolor="rgba(0,0,0,0)", bordercolor="#1A2A3A", font=dict(family="JetBrains Mono", size=9)),
        height=225,
    )
    return fig


def fig_map(zonas):
    if not zonas:
        return go.Figure()
    cm = {"NUCLEACIÓN": "#FF3B30", "DISIPACIÓN": "#FF9500", "NORMAL": "#00D4FF"}
    fig = go.Figure()
    for estado in ["NUCLEACIÓN", "DISIPACIÓN", "NORMAL"]:
        zs = [z for z in zonas if z["state"] == estado]
        if not zs:
            continue
        fig.add_trace(
            go.Scattergeo(
                lat=[z["lat"] for z in zs],
                lon=[z["lon"] for z in zs],
                mode="markers",
                name=estado,
                marker=dict(
                    size=[max(8, min(26, z["score"] * 2.4)) for z in zs],
                    color=cm[estado],
                    opacity=0.82,
                    symbol=["star" if z.get("focal") else "circle" for z in zs],
                    line=dict(color="rgba(255,255,255,0.15)", width=0.5),
                ),
                text=[f"{z['name']}<br>Estado: {z['state']}<br>Ψ={z.get('psi',0)}<br>Score={z['score']}<br>Mw={z['mag']}" for z in zs],
                hovertemplate="%{text}<extra></extra>",
            )
        )
    fig.add_trace(
        go.Scattergeo(
            lat=[CONFIG["ZONA_FOCAL_LAT"]],
            lon=[CONFIG["ZONA_FOCAL_LON"]],
            mode="markers+text",
            name="Focal TCDS",
            text=["Orizaba·Córdoba"],
            textposition="top right",
            textfont=dict(color="#FFD700", size=8, family="JetBrains Mono"),
            marker=dict(size=12, color="rgba(0,0,0,0)", line=dict(color="#FFD700", width=1.8), symbol="circle-open"),
            hoverinfo="skip",
        )
    )
    fig.update_geos(projection_type="natural earth", showcoastlines=True, coastlinecolor="#1A3A4A", showland=True, landcolor="#0A1218", showocean=True, oceancolor="#060C14", showcountries=True, countrycolor="#0F2030", showframe=False, bgcolor="#0D1520")
    fig.update_layout(**PL, title=dict(text="Mapa global de riesgo TCDS", font=dict(family="Rajdhani", size=12, color="#C8D8E8")), legend=dict(bgcolor="rgba(13,21,32,0.85)", bordercolor="#1A2A3A", font=dict(family="JetBrains Mono", size=9), x=0.01, y=0.01), height=430, geo=dict(bgcolor="#0D1520"))
    return fig


def fig_gext(gext):
    labs, vals, cols = [], [], []
    if gext.get("Kp") is not None:
        labs.append("Kp")
        vals.append(round(min(1.0, _safe_float(gext["Kp"]) / 9.0), 3))
        cols.append("#FF9500")
    if gext.get("Dst") is not None:
        labs.append("Dst")
        vals.append(round(min(1.0, abs(_safe_float(gext["Dst"])) / 150.0), 3))
        cols.append("#FF3B30")
    if gext.get("P_sw") is not None:
        labs.append("P_sw")
        vals.append(round(min(1.0, _safe_float(gext["P_sw"]) / 25.0), 3))
        cols.append("#00D4FF")
    if not labs:
        return go.Figure()
    fig = go.Figure(go.Bar(x=labs, y=vals, marker_color=cols, marker_line_width=0, text=[f"{v:.3f}" for v in vals], textposition="outside", textfont=dict(family="JetBrains Mono", size=9, color="#C8D8E8")))
    fig.update_layout(**PL, title=dict(text="G_ext — componentes", font=dict(family="Rajdhani", size=11, color="#C8D8E8")), yaxis=dict(**PL["yaxis"], range=[0, 1.25], title="Norm [0-1]"), height=205, showlegend=False)
    return fig

# =========================================================
# COMPONENTES HTML
# =========================================================
def render_header(t, status_text, status_key, source_label, ts, sid):
    color = "#FF3B30" if status_key == "CRÍTICO" else "#FF9500" if status_key == "WATCH" else "#00FF88"
    st.markdown(
        f"""
        <div class="tcds-header">
            <h1>GeoSigma TCDS</h1>
            <div class="tcds-sub">OMNIKERNEL UNIFIED · DOI 10.5281/zenodo.18712553 · ORCID 0009-0005-6358-9910</div>
            <div class="tcds-sub">{t['subtitle']}</div>
            <span class="pill pill-green" style="border-color:{color};color:{color}">● {t['status']}: {status_text}</span>
            <span class="pill pill-blue">SOURCE: {source_label}</span>
            <span class="pill pill-gray">SESSION #{sid}</span>
            <span class="pill pill-gray">{ts}</span>
        </div>
        """,
        unsafe_allow_html=True,
    )


def render_metric(label, value, sub, level="ok"):
    st.markdown(
        f"""
        <div class="metric-card">
            <div class="metric-label">{label}</div>
            <div class="metric-value {level}">{value}</div>
            <div class="metric-sub">{sub}</div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def render_eveto_panel(t, ev):
    ok = ev["ok"]
    title = t["eveto_ok"] if ok else t["eveto_fail"]
    color = "#00FF88" if ok else "#FF3B30"
    pen = ", ".join(ev.get("pen", [])) or "—"
    bon = ", ".join(ev.get("bon", [])) or "—"
    st.markdown(
        f"""
        <div class="panel">
            <div class="panel-title">E-Veto</div>
            <div style="font-family:Rajdhani,sans-serif;font-size:1.05rem;font-weight:700;color:{color};">{title}</div>
            <div class="smallmono" style="margin-top:0.5rem;">
                ΔH = <span style="color:{color};">{ev.get('dH', 0):+.6f}</span><br>
                H = {ev.get('H', 0):.6f}<br>
                Penalizaciones: <span style="color:#FF9500;">{pen}</span><br>
                Bonificaciones: <span style="color:#00FF88;">{bon}</span><br>
                SILENCIO &gt; FALSA ALARMA &gt; FALSO NEGATIVO
            </div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def render_traceability(t, sid, ts, source_label):
    st.markdown(
        f"""
        <div class="smallmono">
            session_id: {sid}<br>
            config_hash: {CONFIG_HASH}<br>
            timestamp_utc: {ts}<br>
            source_mode: {source_label}<br>
            doi: 10.5281/zenodo.18712553
        </div>
        """,
        unsafe_allow_html=True,
    )


def render_emergency_block(t):
    with st.expander(f"🆘 {t['emergency']}"):
        st.markdown(
            """
            - 🌎 **América:** 911
            - 🇪🇺 **Europa:** 112
            - 🇯🇵 **Japón:** 119
            - 🇲🇽 **México / Protección Civil:** 800-713-4147
            """
        )

        html_boton = f"""
        <div style="display:flex;justify-content:center;margin-top:10px;">
            <button id="sosBtn" style="
                background-color:#ff4b4b;color:white;border:none;padding:15px 30px;
                font-size:16px;font-weight:bold;border-radius:8px;cursor:pointer;width:100%;
                box-shadow:0px 4px 6px rgba(0,0,0,0.3);touch-action:manipulation;
                -webkit-user-select:none;user-select:none;">
                {t['test_idle']}
            </button>
        </div>
        <script>
            const btn = document.getElementById('sosBtn');
            let audioCtx;
            let oscillator;
            function startAlarm(e) {{
                e.preventDefault();
                btn.style.backgroundColor = '#cc0000';
                btn.innerText = "{t['test_active']}";
                if (navigator.vibrate) navigator.vibrate([300, 100, 300, 100, 300]);
                if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
                oscillator = audioCtx.createOscillator();
                oscillator.type = 'square';
                oscillator.frequency.setValueAtTime(800, audioCtx.currentTime);
                oscillator.connect(audioCtx.destination);
                oscillator.start();
            }}
            function stopAlarm(e) {{
                e.preventDefault();
                btn.style.backgroundColor = '#ff4b4b';
                btn.innerText = "{t['test_idle']}";
                if (navigator.vibrate) navigator.vibrate(0);
                if (oscillator) {{
                    oscillator.stop();
                    oscillator.disconnect();
                    oscillator = null;
                }}
            }}
            btn.addEventListener('pointerdown', startAlarm);
            btn.addEventListener('pointerup', stopAlarm);
            btn.addEventListener('pointerleave', stopAlarm);
            btn.addEventListener('contextmenu', e => e.preventDefault());
        </script>
        """
        components.html(html_boton, height=110)

# =========================================================
# APP PRINCIPAL
# =========================================================
def main():
    idioma = st.selectbox("🌐 Idioma / Language / 言語", list(LANGS.keys()), index=0)
    t = LANGS[idioma]

    ts_now = datetime.now(timezone.utc)
    ts_str = ts_now.strftime("%Y-%m-%d %H:%M:%S UTC")
    sid = hashlib.sha256(f"{ts_now.isoformat()}_GeoSigma_TCDS_Unified".encode()).hexdigest()[:12]

    with st.sidebar:
        st.markdown("<div style='font-family:Rajdhani,sans-serif;font-size:1.2rem;font-weight:700;color:#00FF88;letter-spacing:0.12em;'>GEOSIGMA</div>", unsafe_allow_html=True)
        st.markdown("<div class='smallmono'>OmniKernel Unified</div>", unsafe_allow_html=True)
        source_mode = st.radio(t["source_mode"], [t["live_mode"], t["firebase_mode"]], index=0)
        if st.button(f"⟳ {t['refresh']}"):
            st.cache_data.clear()
            st.rerun()
        intervalo = st.selectbox(t["auto"], [t["manual"], "5 min", "15 min", "30 min"], index=0)
        if intervalo != t["manual"]:
            mins = int(intervalo.split()[0])
            st.markdown(f"<script>setTimeout(()=>location.reload(),{mins*60000})</script>", unsafe_allow_html=True)
        st.markdown("---")
        st.markdown(f"<div class='smallmono'>config_hash:<br>{CONFIG_HASH[:32]}...</div>", unsafe_allow_html=True)

    source_label = t["source_live"] if source_mode == t["live_mode"] else t["source_firebase"]

    with st.spinner("Cargando datos..."):
        if source_mode == t["live_mode"]:
            payload = build_live_payload()
        else:
            raw = fetch_firebase(CONFIG["FIREBASE_URL"])
            payload = normalize_firebase_payload(raw)

    if not payload:
        st.error(t["error_data"])
        return

    status_text, status_key = localize_status(payload["estado"], t)
    render_header(t, status_text, status_key, source_label, ts_str, sid)

    c1, c2, c3, c4, c5 = st.columns(5)
    vft = payload["vft"]
    psi = payload["psi"]
    b_value = payload["b_value"]
    G = payload["gext"].get("G_ext", 0.0)
    A = payload["avec"].get("A_vec", 0.0)

    with c1:
        render_metric(t["vft"], f"{vft:.4f}", f"alert ≥ {CONFIG['VFT_ALERTA']}", "alert" if vft >= CONFIG["VFT_ALERTA"] else "warn" if vft >= CONFIG["VFT_WATCH"] else "ok")
    with c2:
        render_metric(t["psi"], f"{psi:.4f}", "G·(1+A)/(H+ε)", "alert" if psi >= CONFIG["PSI_NUCLEACION"] else "warn" if psi >= CONFIG["PSI_DISIPACION"] else "ok")
    with c3:
        render_metric(t["bvalue"], f"{b_value:.4f}", f"crit < {CONFIG['BVALUE_CRITICO']}", "alert" if b_value < CONFIG["BVALUE_CRITICO"] else "ok")
    with c4:
        render_metric(t["gext"], f"{G:.4f}", payload["gext"].get("fuente", "—"), "warn" if G > 0.4 else "ok")
    with c5:
        syz = payload["avec"].get("es_syzygy", False)
        render_metric(t["avec"], f"{A:.4f}", f"{payload['avec'].get('fase_deg', 0):.1f}° · {'SYZYGY' if syz else 'normal'}", "warn" if syz else "ok")

    st.markdown("<div style='height:0.5rem'></div>", unsafe_allow_html=True)

    left, right = st.columns([1, 2])
    with left:
        st.plotly_chart(fig_gauge(psi, vft), use_container_width=True, config={"displayModeBar": False})
    with right:
        st.plotly_chart(fig_serie(payload["serie"]), use_container_width=True, config={"displayModeBar": False})

    if any(z.get("lat") or z.get("lon") for z in payload["zonas"]):
        st.plotly_chart(fig_map(payload["zonas"]), use_container_width=True, config={"displayModeBar": False})

    e1, e2 = st.columns([3, 2])
    with e1:
        render_eveto_panel(t, payload["eveto"])
    with e2:
        fg = fig_gext(payload["gext"])
        if fg.data:
            st.plotly_chart(fg, use_container_width=True, config={"displayModeBar": False})
        else:
            st.markdown("<div class='panel'><div class='panel-title'>G_ext</div><div class='smallmono'>Sin desglose disponible en esta fuente.</div></div>", unsafe_allow_html=True)

    z1, z2 = st.columns([3, 2])
    with z1:
        st.markdown(f"<div class='panel'><div class='panel-title'>{t['zones_title']}</div>", unsafe_allow_html=True)
        if payload["zonas"]:
            df = pd.DataFrame(payload["zonas"])[["name", "state", "score", "mag", "count"]]
            df = df.rename(columns=t["table_cols"])
            st.dataframe(df, use_container_width=True, hide_index=True)
        else:
            st.write(t["zones_empty"])
        st.markdown("</div>", unsafe_allow_html=True)
    with z2:
        st.markdown(f"<div class='panel'><div class='panel-title'>{t['local_title']}</div>", unsafe_allow_html=True)
        if payload["focal"]:
            for z in payload["focal"][:5]:
                st.markdown(f"<div class='smallmono'><span style='color:#FFD700;'>{z['name']}</span><br>Estado: {z['state']} · Score: {z['score']} · Mw: {z['mag']} · Dist: {z.get('dist_km', '—')} km</div><hr style='border-color:#1A2A3A'>", unsafe_allow_html=True)
        else:
            st.success(t["local_ok"])
        st.markdown("</div>", unsafe_allow_html=True)

    st.markdown("<div class='panel'><div class='panel-title'>Serie 7D</div>", unsafe_allow_html=True)
    serie_df = pd.DataFrame(payload["serie"])
    serie_df = serie_df.rename(columns={"date": "Fecha", "vft": "VFT", "b": "b-value", "ICG": "ICG", "n": "n"})
    st.dataframe(serie_df, use_container_width=True, hide_index=True)
    st.markdown("</div>", unsafe_allow_html=True)

    with st.expander(f"🔐 {t['trace']}"):
        render_traceability(t, sid, ts_str, source_label)

    render_emergency_block(t)

    st.markdown(
        """
        <div class="disclaimer">
            ⚠ Este panel unifica dos enfoques: cálculo en vivo y lectura remota de backend.
            Es una visualización experimental de apoyo. No constituye predicción sísmica oficial,
            ni sustituye fuentes institucionales de emergencia o protección civil. Para despliegue en
            Streamlit Community Cloud, usa GitHub + requirements.txt + configuración opcional del repo.
        </div>
        """,
        unsafe_allow_html=True,
    )


if __name__ == "__main__":
    main()
