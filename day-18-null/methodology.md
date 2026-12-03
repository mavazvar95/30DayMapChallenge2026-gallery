# Día 18 · NULL — Método y límites

**Pregunta.** Entre las 47 capitales de provincia peninsulares (1.081 parejas), ¿cuáles tienen al menos un tren directo?

**Datos.** GTFS de Renfe de alta velocidad, larga y media distancia (`Fichero_AV_LD`), descargado el 03/12/2026. Día analizado: miércoles 9/12/2026 (1.611 trenes activos según `calendar` y `calendar_dates`). Se usó el 9/12 porque el fichero publicado ya no conserva el 2/12, el día del mapa del día 16.

**Tren directo.** Un mismo tren para en las dos capitales, en cualquier sentido, al menos una vez ese día, con subida permitida en la primera y bajada permitida en la segunda (`pickup_type` y `drop_off_type` distintos de 1). No hace falta que sean el origen ni el final del recorrido.

**Estación de una capital.** Cualquier parada a menos de 10 km de la estación de referencia de la capital (la de `capitales_v2.csv` del día 16). Incluye estaciones de alta velocidad externas como Guadalajara-Yebes o Camp de Tarragona.

**Resultado.** 300 parejas en el fichero; se descartan 4 con Jaén → **296 parejas con tren directo (27 %) y 785 NULL (73 %)**. Detalle en `pares-tren-directo.csv` (columna `cuenta`).

**Excepciones.**
- **Jaén:** el tren entre Jaén y Córdoba está cortado por obras hasta otoño de 2027 y Renfe lo cubre en autobús; las parejas de Jaén cuentan como NULL aunque aparezcan en el fichero.
- **Almería:** como en el día 16, sus trenes terminan en Huércal-Viator (a unos 6 km), que se cuenta como estación de Almería.

**Plano esquemático.** Las líneas unen capitales consecutivas en algún tren, sin los saltos exprés cuando hay un camino por otras capitales de longitud parecida (≤ 1,55 veces). Posiciones en rejilla colocadas a mano; no respeta distancias ni formas. La silueta pixelada de España y Portugal es un ajuste afín aproximado a esa rejilla.

**Límites.** Un solo día laborable. Fuera quedan Cercanías, Iryo, Ouigo, otros operadores y el autobús. Un tren directo no implica una buena frecuencia ni un horario útil: hay parejas con un solo tren al día.

**Reproducir.** `lamina18.py` genera la lámina a partir de `pares_raw.txt` (pares del GTFS), `capitales_v2.csv` y `countries.geojson` (Natural Earth), que no se incluyen.
