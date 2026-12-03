"""Día 18 · NULL — Entre capitales: los trenes que no existen. Lámina con estilo de señalética ferroviaria."""
import itertools, numpy as np, pandas as pd, networkx as nx, matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.font_manager import FontProperties
from matplotlib.patches import Circle, FancyBboxPatch, Rectangle

FD = "/usr/share/fonts/opentype/inter/"
F = {k: FontProperties(fname=FD + v) for k, v in {"black": "Inter-Black.otf", "xb": "Inter-ExtraBold.otf", "bold": "Inter-Bold.otf",
                                                  "semi": "Inter-SemiBold.otf", "med": "Inter-Medium.otf", "reg": "Inter-Regular.otf"}.items()}
BG, PLATE, INK, WHITE, MUTE, RULE = "#16191E", "#0D0F12", "#E9ECEF", "#FFFFFF", "#8A939E", "#2A2F37"
AMBER, AMBER_D, AV, CONV, NULLC = "#FFB000", "#5A4100", "#F0503C", "#3D8EE0", "#1F2329"

CODES = {"Madrid": "MAD", "A Coruña": "ACO", "Albacete": "ALB", "Alicante": "ALC", "Almería": "ALM", "Ávila": "AVI", "Badajoz": "BAD",
         "Barcelona": "BCN", "Bilbao": "BIO", "Burgos": "BUR", "Cáceres": "CAC", "Cádiz": "CAD", "Castellón": "CAS", "Ciudad Real": "CRE",
         "Córdoba": "COR", "Cuenca": "CUE", "Girona": "GRO", "Granada": "GRA", "Guadalajara": "GUA", "Huelva": "HUV", "Huesca": "HSC",
         "Jaén": "JAE", "León": "LEO", "Lleida": "LLE", "Logroño": "LOG", "Lugo": "LUG", "Málaga": "MLG", "Murcia": "MUR", "Ourense": "OUR",
         "Oviedo": "OVI", "Palencia": "PAL", "Pamplona": "PAM", "Pontevedra": "PON", "Salamanca": "SAL", "San Sebastián": "SSE",
         "Santander": "SDR", "Segovia": "SEG", "Sevilla": "SEV", "Soria": "SOR", "Tarragona": "TAR", "Teruel": "TER", "Toledo": "TOL",
         "Valencia": "VLC", "Valladolid": "VLL", "Vitoria": "VIT", "Zamora": "ZAM", "Zaragoza": "ZAZ"}
CAPS = list(CODES)
cap = pd.read_csv("capitales_v2.csv").set_index("capital")
LL = {c: (cap.loc[c, "lat"], cap.loc[c, "lon"]) for c in CAPS if c != "Madrid"}
LL["Madrid"] = (40.4168, -3.7038)

# --- pares con tren directo (miércoles 9/12/2026) ---
EXCL = "Jaén"  # Córdoba–Jaén cortado por obras: tramo en autobús
pairs = {}
for it in open("pares_raw.txt").read().strip().split(";"):
    a, b, m, n, p = it.split("|")
    if EXCL in (a, b):
        continue
    pairs[frozenset((a, b))] = (int(m), int(n), p)
NP = len(pairs); TOT = len(CAPS) * (len(CAPS) - 1) // 2
deg = {c: sum(c in k for k in pairs) for c in CAPS}
print(NP, TOT, sorted(deg.items(), key=lambda x: -x[1])[:6], sorted(deg.items(), key=lambda x: x[1])[:8])

# --- red física simplificada (capitales consecutivas en algún tren) ---
ADJ = "Cáceres|Madrid|1;Badajoz|Cáceres|1;San Sebastián|Vitoria|1;Bilbao|Logroño|1;Logroño|Zaragoza|1;Lleida|Zaragoza|2;Lleida|Tarragona|2;Barcelona|Tarragona|2;Castellón|Valencia|2;Castellón|Tarragona|2;Pamplona|Zaragoza|1;Pamplona|San Sebastián|1;Lugo|Ourense|1;Madrid|Pamplona|1;Guadalajara|Pamplona|1;Guadalajara|Madrid|2;Ourense|Pontevedra|2;León|Ourense|1;León|Palencia|2;Burgos|Palencia|1;Burgos|Vitoria|1;Pamplona|Vitoria|1;Salamanca|Valladolid|1;Burgos|Valladolid|2;Albacete|Córdoba|1;Albacete|Valencia|1;Logroño|Madrid|1;Alicante|Valencia|2;Barcelona|Girona|2;Alicante|Murcia|2;Córdoba|Sevilla|2;Ciudad Real|Córdoba|2;Ciudad Real|Madrid|2;Córdoba|Málaga|2;Córdoba|Granada|2;Córdoba|Madrid|2;Madrid|Málaga|2;Cádiz|Sevilla|1;Almería|Granada|1;Madrid|Sevilla|2;Cádiz|Madrid|1;Córdoba|Huelva|1;Huelva|Sevilla|1;Barcelona|Zaragoza|2;Madrid|Zaragoza|2;Barcelona|Madrid|2;Guadalajara|Zaragoza|2;Madrid|Tarragona|2;Tarragona|Zaragoza|2;Huesca|Zaragoza|2;Ciudad Real|Zaragoza|2;Ciudad Real|Cuenca|2;Cuenca|Valencia|2;Madrid|Valladolid|2;León|Oviedo|2;León|Valladolid|2;Palencia|Santander|1;Palencia|Valladolid|2;Segovia|Valladolid|2;Madrid|Segovia|2;Cuenca|Madrid|2;Albacete|Cuenca|2;Albacete|Alicante|2;Ourense|Zamora|2;Madrid|Zamora|2;A Coruña|Ourense|2;Bilbao|Burgos|1;Segovia|Zamora|2;Madrid|Ourense|2;Burgos|Logroño|1;Salamanca|Segovia|1;Madrid|Valencia|2;Albacete|Madrid|2;Madrid|Murcia|2;Madrid|Toledo|2;Granada|Málaga|2;A Coruña|Pontevedra|1;Albacete|Murcia|1;A Coruña|Lugo|1;Córdoba|Jaén|1;Málaga|Sevilla|1;Barcelona|Lleida|2;Madrid|Ávila|1;Valladolid|Ávila|1;Guadalajara|Soria|1;Cáceres|Sevilla|1;Jaén|Madrid|1;Albacete|Ciudad Real|1;Valladolid|Zamora|1;Badajoz|Ciudad Real|1;Teruel|Zaragoza|1;Teruel|Valencia|1;Salamanca|Ávila|1;Madrid|Soria|1;Oviedo|Santander|1;Bilbao|Santander|1;Bilbao|León|1"
def km(a, b):
    (la1, lo1), (la2, lo2) = LL[a], LL[b]
    return np.hypot((lo2 - lo1) * 85.0, (la2 - la1) * 111.0)
Gp = nx.Graph()
for it in ADJ.split(";"):
    a, b, h = it.split("|")
    if EXCL in (a, b):
        continue
    Gp.add_edge(a, b, w=km(a, b), hs=int(h))
for a, b in sorted(Gp.edges, key=lambda e: -Gp.edges[e]["w"]):  # quita los saltos exprés si hay un camino por otras capitales
    d = Gp.edges[a, b]
    Gp.remove_edge(a, b)
    try:
        alt = nx.shortest_path_length(Gp, a, b, weight="w")
    except nx.NetworkXNoPath:
        alt = 9e9
    if alt > 1.55 * d["w"]:
        Gp.add_edge(a, b, **d)
    else:  # la alta velocidad hereda el camino alternativo
        if d["hs"] == 2:
            pth = nx.shortest_path(Gp, a, b, weight="w")
            for u, v in zip(pth, pth[1:]):
                pass
print("aristas", Gp.number_of_edges())

# --- posiciones esquemáticas en rejilla ---
GRID = {}
for c in CAPS:
    la, lo = LL[c]
    GRID[c] = [round((lo + 3.7) * 0.85 / 0.55), round((la - 40.4) / 0.55)]
GRID.update({  # ajustes a mano para separar estaciones y alinear corredores
    "Madrid": [0, 0], "Guadalajara": [1, 0], "Toledo": [-1, -2], "Segovia": [-1, 1], "Ávila": [-2, 0], "Valladolid": [-2, 3], "Palencia": [-2, 4],
    "Zamora": [-4, 3], "Salamanca": [-4, 1], "León": [-3, 5], "Burgos": [0, 4], "Soria": [2, 2], "Cuenca": [3, -1], "Ciudad Real": [0, -4],
    "Albacete": [4, -3], "Valencia": [7, -2], "Castellón": [8, 0], "Teruel": [6, 1], "Zaragoza": [5, 3], "Huesca": [6, 5], "Lleida": [8, 3],
    "Tarragona": [10, 2], "Barcelona": [12, 3], "Girona": [13, 5], "Alicante": [7, -5], "Murcia": [5, -6], "Córdoba": [-2, -6],
    "Sevilla": [-4, -7], "Huelva": [-6, -7], "Cádiz": [-4, -9], "Málaga": [-2, -9], "Granada": [0, -8], "Almería": [2, -9],
    "Cáceres": [-5, -1], "Badajoz": [-7, -2], "Ourense": [-7, 5], "Pontevedra": [-9, 6], "A Coruña": [-8, 8], "Lugo": [-6, 7],
    "Oviedo": [-3, 8], "Santander": [-1, 8], "Bilbao": [1, 7], "Vitoria": [2, 6], "San Sebastián": [3, 8], "Pamplona": [4, 6],
    "Logroño": [2, 5], "Jaén": [0.6, -6.2]})

import geopandas as gpd
from shapely import affinity, contains_xy
_X = np.array([[LL[c][1], LL[c][0], 1] for c in CAPS]); _Y = np.array([GRID[c] for c in CAPS], float)
AFF, *_ = np.linalg.lstsq(_X, _Y, rcond=None)  # x', y' = [lon, lat, 1] @ AFF
_w = gpd.read_file("countries.geojson")
def to_grid(geom):
    return affinity.affine_transform(geom, [AFF[0, 0], AFF[1, 0], AFF[0, 1], AFF[1, 1], AFF[2, 0], AFF[2, 1]])
SIL = {k: to_grid(_w[_w.ADMIN == k].union_all()) for k in ["Spain", "Portugal", "France", "Morocco", "Andorra"]}
CELL = 0.5

def route(a, b):
    (x1, y1), (x2, y2) = GRID[a], GRID[b]
    dx, dy = x2 - x1, y2 - y1
    s = min(abs(dx), abs(dy))
    mx, my = x1 + np.sign(dx) * s, y1 + np.sign(dy) * s  # primero diagonal, luego recto
    return [(x1, y1), (mx, my), (x2, y2)]

# ---------- figura ----------
W, H = 8, 10
fig = plt.figure(figsize=(W, H), dpi=300, facecolor=BG)
L, R = 0.055, 0.945
def T(x, y, s, f, size, c=INK, **kw):
    return fig.text(x, y, s, fontproperties=f, fontsize=size, color=c, **kw)

# Cartel de andén
fig.add_artist(Rectangle((0, 0.905), 1, 0.095, transform=fig.transFigure, color=PLATE, zorder=0))
fig.add_artist(Rectangle((0, 0.900), 1, 0.005, transform=fig.transFigure, color=AMBER, zorder=0))
fig.add_artist(FancyBboxPatch((L + 0.001, 0.952 - 0.0256), 0.064, 0.0512, boxstyle="round,pad=0,rounding_size=0.011", transform=fig.transFigure, facecolor=AMBER, edgecolor="none", zorder=1))
T(L + 0.033, 0.951, "18", F["black"], 22, PLATE, ha="center", va="center", zorder=2)
T(L + 0.085, 0.962, "NULL", F["black"], 30, WHITE, va="center")
T(L + 0.087, 0.928, "Trenes que no existen", F["med"], 10, MUTE, va="center")
T(R, 0.962, "#30DayMapChallenge", F["semi"], 9, WHITE, ha="right", va="center")
T(R, 0.938, "Día 18 · 2026", F["reg"], 8.5, MUTE, ha="right", va="center")

# Titular
T(L, 0.872, "De 1.081 parejas de capitales,", F["xb"], 21, WHITE, va="top")
T(L, 0.836, f"solo {NP} tienen tren directo", F["xb"], 21, AMBER, va="top")
T(L, 0.797, f"Las otras {TOT - NP} ({(TOT - NP) / TOT:.0%}) son NULL: para ir de una a otra hay que cambiar de tren.".replace("%", " %"),
  F["med"], 9.6, INK, va="top")
T(L, 0.778, "47 capitales peninsulares · trenes de Renfe de alta velocidad, larga y media distancia · miércoles 9/12/2026",
  F["reg"], 7.6, MUTE, va="top")

# Plano esquemático
ax = fig.add_axes([0.03, 0.455, 0.94, 0.31], facecolor=BG)
ax.set_aspect("equal"); ax.set_axis_off()
gx_, gy_ = np.meshgrid(np.arange(-13, 17, CELL), np.arange(-12, 12, CELL))
for k, colr in [("France", "#1A1D22"), ("Morocco", "#1A1D22"), ("Andorra", "#1A1D22"), ("Portugal", "#22272E"), ("Spain", "#2C323B")]:
    inside = contains_xy(SIL[k], gx_, gy_)
    for x_, y_ in zip(gx_[inside], gy_[inside]):
        ax.add_patch(FancyBboxPatch((x_ - CELL * 0.42, y_ - CELL * 0.42), CELL * 0.84, CELL * 0.84,
                                    boxstyle="round,pad=0,rounding_size=0.06", facecolor=colr, edgecolor="none", zorder=0))
for a, b in Gp.edges:
    hs = Gp.edges[a, b]["hs"]
    P = np.array(route(a, b))
    ax.plot(P[:, 0], P[:, 1], color=AV if hs == 2 else CONV, lw=3.2 if hs == 2 else 2.0, solid_capstyle="round",
            solid_joinstyle="round", zorder=2 if hs == 2 else 1)
for c in CAPS:
    x, y = GRID[c]; d = deg[c]
    r = 0.20 + 0.22 * np.sqrt(d / 44)
    if d == 0:
        ax.add_patch(Circle((x, y), 0.30, facecolor=BG, edgecolor=AMBER, lw=1.6, ls=(0, (2, 1.5)), zorder=4))
    else:
        ax.add_patch(Circle((x, y), r, facecolor=WHITE, edgecolor=PLATE, lw=1.2, zorder=4))
LABEL = {}  # posición de etiqueta: (dx, dy, ha)
default = (0.42, 0.0, "left")
LABEL.update({"Madrid": (0.5, -0.45, "left"), "Guadalajara": (0.4, 0.35, "left"), "Segovia": (-0.4, 0.38, "right"),
              "Ávila": (-0.42, -0.3, "right"), "Valladolid": (0.42, -0.32, "left"), "Palencia": (-0.45, 0, "right"),
              "Zamora": (-0.45, 0, "right"), "Salamanca": (-0.45, 0, "right"), "León": (-0.45, 0.1, "right"),
              "Toledo": (-0.42, 0, "right"), "Ciudad Real": (-0.42, 0, "right"), "Córdoba": (-0.1, 0.5, "center"),
              "Sevilla": (-0.42, 0.3, "right"), "Huelva": (-0.42, 0, "right"), "Cádiz": (-0.42, 0, "right"), "Málaga": (0.42, -0.1, "left"),
              "Cáceres": (-0.42, 0.25, "right"), "Badajoz": (-0.42, 0, "right"), "Ourense": (0.1, -0.48, "left"),
              "Pontevedra": (-0.42, 0, "right"), "A Coruña": (-0.42, 0, "right"), "Lugo": (0.42, 0.1, "left"),
              "Oviedo": (-0.42, 0.1, "right"), "Santander": (0, 0.5, "center"), "Bilbao": (0, 0.5, "center"),
              "San Sebastián": (0, 0.5, "center"), "Vitoria": (0.4, -0.35, "left"), "Logroño": (-0.42, 0, "right"),
              "Burgos": (0.42, 0.25, "left"), "Soria": (0.42, 0, "left"), "Cuenca": (0.42, 0.2, "left"),
              "Teruel": (0.42, 0, "left"), "Zaragoza": (-0.1, 0.5, "center"), "Barcelona": (0.42, -0.35, "left"),
              "Albacete": (0.42, 0.2, "left"), "Granada": (0.42, 0.25, "left"), "Jaén": (0.45, 0.0, "left")})
for c in CAPS:
    x, y = GRID[c]; dx, dy, ha = LABEL.get(c, default)
    col = AMBER if deg[c] <= 3 else INK
    ax.text(x + dx, y + dy, c, fontproperties=F["bold" if deg[c] >= 20 or deg[c] <= 3 else "semi"], fontsize=6.6, color=col,
            ha=ha, va="center", zorder=5)
xs = [g[0] for g in GRID.values()]; ys = [g[1] for g in GRID.values()]
ax.set_xlim(min(xs) - 2.2, max(xs) + 2.2); ax.set_ylim(min(ys) - 1.0, max(ys) + 1.0)
# leyenda del plano
lx = 0.70
for i, (c, lw, lab) in enumerate([(AV, 3.2, "Alta velocidad"), (CONV, 2.0, "Larga y media distancia")]):
    fig.add_artist(plt.Line2D([lx, lx + 0.04], [0.505 - i * 0.02] * 2, transform=fig.transFigure, color=c, lw=lw, solid_capstyle="round"))
    T(lx + 0.05, 0.505 - i * 0.02, lab, F["med"], 7.5, INK, va="center")
T(L, 0.447, "Plano esquemático: no respeta distancias ni formas. Tamaño de estación = n.º de capitales con tren directo.",
  F["reg"], 6.8, MUTE, va="center")

# Panel de salidas: matriz capital × capital
order = sorted(CAPS, key=lambda c: (-deg[c], c))
n = len(order)
bx0, by0, bs = 0.095, 0.072, 0.318  # esquina inferior izq. y lado (en fracción de alto)
bw = bs * H / W
fig.add_artist(FancyBboxPatch((bx0 - 0.045, by0 - 0.012), bw + 0.06, bs + 0.055, boxstyle="round,pad=0,rounding_size=0.01",
                              transform=fig.transFigure, facecolor=PLATE, edgecolor="none", zorder=0))
axm = fig.add_axes([bx0, by0, bw, bs]); axm.set_axis_off(); axm.set_xlim(0, n); axm.set_ylim(n, 0)
for i, a in enumerate(order):
    for j, b in enumerate(order):
        if i == j:
            continue
        on = frozenset((a, b)) in pairs
        axm.add_patch(Rectangle((j + 0.12, i + 0.12), 0.76, 0.76, facecolor=AMBER if on else NULLC, edgecolor="none"))
for i, c in enumerate(order):
    axm.text(-0.4, i + 0.5, CODES[c], fontproperties=F["semi"], fontsize=3.6, color=AMBER if deg[c] <= 3 else MUTE, ha="right", va="center")
    axm.text(i + 0.5, -0.5, CODES[c], fontproperties=F["semi"], fontsize=3.6, color=AMBER if deg[c] <= 3 else MUTE, ha="center",
             va="bottom", rotation=90)
T(bx0 - 0.035, by0 + bs + 0.032, "PANEL DE CONEXIONES DIRECTAS", F["bold"], 8, WHITE, va="center")
# leyenda del panel, junto a su título
lgx = bx0 + bw - 0.165
fig.add_artist(Rectangle((lgx, by0 + bs + 0.026), 0.014, 0.011, transform=fig.transFigure, color=AMBER))
T(lgx + 0.019, by0 + bs + 0.032, "tren directo", F["med"], 6.8, INK, va="center")
fig.add_artist(Rectangle((lgx + 0.115, by0 + bs + 0.026), 0.014, 0.011, transform=fig.transFigure, color=NULLC, ec="#3A404A", lw=0.6))
T(lgx + 0.134, by0 + bs + 0.032, "NULL", F["med"], 6.8, INK, va="center")
T(bx0 - 0.035, by0 - 0.006, "Cada fila es una capital; ordenadas de más a menos conectadas, igual que el índice.", F["reg"], 5.6, MUTE, va="top")
# índice de estaciones: código, nombre y conexiones directas, en el orden de la matriz
cx = bx0 + bw + 0.04
T(cx, by0 + bs + 0.032, "ÍNDICE DE ESTACIONES", F["bold"], 8, WHITE, va="center")
T(R, by0 + bs + 0.032, "conexiones directas", F["reg"], 6.6, MUTE, va="center", ha="right")
colw = (R - cx) / 2
rows = 24
y0, y1 = by0 + bs + 0.004, by0 + 0.004
step = (y0 - y1) / (rows - 1)
for k, c in enumerate(order):
    col, row = divmod(k, rows)
    x = cx + col * (colw + 0.006); y = y0 - row * step
    low = deg[c] <= 3
    T(x, y, CODES[c], F["bold"], 5.6, PLATE, va="center",
      bbox=dict(boxstyle="round,pad=0.22,rounding_size=0.25", fc=AMBER if low else "#D9DDE2", ec="none"))
    T(x + 0.036, y, c, F["semi" if low else "med"], 5.9, AMBER if low else INK, va="center")
    T(x + colw - 0.006, y, "NULL" if deg[c] == 0 else str(deg[c]), F["bold"], 5.9, "#FF6B57" if deg[c] == 0 else (AMBER if low else MUTE),
      va="center", ha="right")
fig.add_artist(plt.Line2D([cx + colw + 0.003] * 2, [y1 - 0.004, y0 + 0.006], transform=fig.transFigure, color=RULE, lw=0.6))

# Pie
fig.add_artist(plt.Line2D([L, R], [0.052, 0.052], transform=fig.transFigure, color=RULE, lw=0.8))
T(L, 0.040, "Miguel Ángel Vázquez Varela", F["bold"], 7.5, WHITE, va="center")
T(L, 0.026, "Tren directo: un mismo tren para en las dos capitales (estaciones a menos de 10 km), en cualquier sentido, al menos una vez ese día. "
  "Sin Cercanías, Iryo ni Ouigo.", F["reg"], 5.6, MUTE, va="center")
T(L, 0.015, "Jaén: el tramo Córdoba–Jaén está cortado por obras y se cubre en autobús. Almería: los trenes terminan en Huércal-Viator. "
  "Datos: GTFS de Renfe AV/LD/MD.", F["reg"], 5.6, MUTE, va="center")

fig.savefig("18-null-trenes-que-no-existen.png", dpi=300, facecolor=BG)
print("ok")
