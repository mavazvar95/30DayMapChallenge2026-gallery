/* El latido de los aeropuertos · 10/30 Prompting only
   Movimientos IFR diarios (llegadas + salidas) por aeropuerto, Eurocontrol 2016–2022. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const app = $('app');
  const C = {night: '#0b0920', land: '#1c1843', landEdge: '#342e66', spain: '#3a2147', spainEdge: '#8a4a5c',
    cream: '#f4efe6', muted: '#a8a2c8', coral: '#ff6a4d', amber: '#ffcd00', ice: '#8fb6ff', iceTip: '#e6efff', line: '#2f2a5c'};
  const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const DAY_MS = 86400000;
  const BASE_SPEED = 60; // días de datos por segundo a ×1
  const VIEWS = {
    europa: null,
    espana: [[-18.8, 27.2], [5.2, 44.4]],
    baleares: [[0.6, 38.3], [5.0, 40.5]],
    canarias: [[-18.6, 27.3], [-12.9, 29.7]],
  };
  const EU_LABELS = ['EGLL', 'LFPG', 'EDDF', 'EHAM', 'LTFM', 'LTBA', 'LIRF', 'ENGM', 'LGAV', 'EDDM', 'LPPT', 'EIDW', 'EKCH', 'EPWA', 'LOWW'];
  const ES_LABELS = ['LEMD', 'LEBL', 'LEPA', 'GCLP', 'LEMG'];
  const DEFAULT_NOTE = {
    title: 'Un pulso al año',
    text: 'En verano se alzan Baleares, la costa mediterránea y las islas griegas. En invierno aguantan Canarias y despiertan los aeropuertos de los Alpes.',
  };

  const fmt = v => {
    const s = String(Math.round(v));
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };
  const fmtPct = r => {
    const p = (r - 1) * 100;
    const a = Math.abs(p) < 9.95 ? Math.abs(p).toFixed(1).replace('.', ',') : Math.abs(p).toFixed(0);
    return (p < 0 ? '−' : '+') + a + ' %';
  };

  let meta, daily, week, N, D, start;
  let eu7, es7, euDay, esDay;
  let airports = [], order = [], regions = {};
  const state = {pos: 0, playing: false, speed: 1, mode: 'week', ghost: true, view: 'europa', selected: -1, hover: -1};
  let W = 0, H = 0, dpr = 1;
  let iata = {};
  let overlayLeft = 0, insetTop = 0, insetBottom = 0, suppressClick = false, keepOut = [];
  let mapDirty = true, chartDirty = true, panelTick = 0, lastNote = null, chartStatic = null;

  const dateOf = i => new Date(start + i * DAY_MS);
  const dateLabel = i => { const d = dateOf(i); return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
  const refIndex = i => { // mismo día de la semana, misma semana del año 2019
    if (dateOf(i).getUTCFullYear() < 2020) return -1;
    const k = Math.round((start + i * DAY_MS - Date.UTC(2019, 6, 1)) / DAY_MS / 364);
    return i - 364 * k;
  };
  const centered7 = arr => {
    const n = arr.length, cs = new Float64Array(n + 1), out = new Float32Array(n);
    for (let i = 0; i < n; i++) cs[i + 1] = cs[i] + arr[i];
    for (let i = 0; i < n; i++) { const lo = Math.max(0, Math.min(n - 7, i - 3)); out[i] = (cs[lo + 7] - cs[lo]) / 7; } // en los extremos, primera y última ventana completa
    return out;
  };
  const raw = (i, a) => { const v = daily[i * N + a]; return v === meta.missing ? 0 : v; };
  const hasRecord = (i, a) => daily[i * N + a] !== meta.missing;
  const valueAt = (pos, a) => {
    if (state.mode === 'day') return raw(Math.round(pos), a);
    const i = Math.floor(pos), f = pos - i, v0 = week[i * N + a];
    return f > 0 && i + 1 < D ? v0 + (week[(i + 1) * N + a] - v0) * f : v0;
  };
  const seriesAt = (pos, s7, sd) => {
    if (state.mode === 'day') return sd[Math.round(pos)];
    const i = Math.floor(pos), f = pos - i;
    return f > 0 && i + 1 < D ? s7[i] + (s7[i + 1] - s7[i]) * f : s7[i];
  };

  async function load() {
    const [m, , bin, base] = await Promise.all([
      fetch('data/meta.json').then(r => { if (!r.ok) throw new Error('meta.json'); return r.json(); }),
      fetch('data/iata.json').then(r => r.ok ? r.json() : {}).then(j => { iata = j; }).catch(() => {}),
      fetch('data/daily.bin').then(r => { if (!r.ok) throw new Error('daily.bin'); return r.arrayBuffer(); }),
      fetch('data/basemap.json').then(r => { if (!r.ok) throw new Error('basemap.json'); return r.json(); }),
    ]);
    meta = m; N = m.airports.length; D = m.days;
    daily = new Uint16Array(bin);
    if (daily.length !== N * D) throw new Error('daily.bin no coincide con meta.json');
    start = Date.parse(m.start + 'T00:00:00Z');
    week = new Float32Array(N * D);
    const col = new Float64Array(D);
    for (let a = 0; a < N; a++) {
      for (let i = 0; i < D; i++) col[i] = raw(i, a);
      const s = centered7(col);
      for (let i = 0; i < D; i++) week[i * N + a] = s[i];
    }
    euDay = Float64Array.from(m.series.eu); esDay = Float64Array.from(m.series.es);
    eu7 = centered7(euDay); es7 = centered7(esDay);
    airports = m.airports.map((a, i) => ({...a, i, firstIdx: Math.round((Date.parse(a.first + 'T00:00:00Z') - start) / DAY_MS), x: 0, y: 0}));
    for (const a of airports) if (a.es) (regions[a.region] = regions[a.region] || []).push(a.i);
    window.__basemap = base;
    $('euN').textContent = m.panel_airports; $('esN').textContent = m.spain_airports;
    $('slider').max = D - 1;
    const located = airports.filter(a => a.lon !== null).length;
    $('creditGaps').textContent = `Se dibujan ${located} de ${N} aeropuertos: ${N - located} no tienen coordenadas en OpenFlights (${m.unmatched.map(u => u.icao).join(', ')}) y cuentan en las cifras, pero no en el mapa. Europa = panel constante de ${m.panel_airports} aeropuertos con datos desde enero de 2016; España = sus ${m.spain_airports} aeropuertos.`;
    $('spainFoot').textContent = `Barras relativas al máximo de Madrid-Barajas. La marca blanca señala la misma semana de 2019 (desde 2020). Cuatro aeropuertos españoles sin coordenadas cuentan aquí, pero no se dibujan.`;
  }

  /* ---------- Mapa: cámara en perspectiva inclinada sobre el globo ---------- */
  const mapCanvas = $('map'), ctx = mapCanvas.getContext('2d');
  const RAD = Math.PI / 180;
  // Punto subsatélite (lon, lat), distancia al centro en radios (P) e inclinación hacia el norte
  const CAMS = {
    europa: {lon: 9, lat: 14, P: 2.7, tilt: 20},
    espana: {lon: -6, lat: 14, P: 1.4, tilt: 22},
    baleares: {lon: 2.8, lat: 30.5, P: 1.1, tilt: 26},
    canarias: {lon: -15.7, lat: 20, P: 1.1, tilt: 26},
  };
  const cam = {lon: 9, lat: 14, P: 2.7, tilt: 20, s: 1000, tx: 0, ty: 0};
  let camAnim = null, s0 = 1000, projection, globeDirty = true, pxPerMove = 0.1, stars = [];
  const globeLayer = document.createElement('canvas'), gctx = globeLayer.getContext('2d');
  const fxLayer = document.createElement('canvas'), fctx = fxLayer.getContext('2d');
  const canBlur = typeof ctx.filter === 'string';
  const satRaw = (P, w) => {
    const cw = Math.cos(w), sw = Math.sin(w);
    return (l, p) => {
      const cp = Math.cos(p), k = (P - 1) / (P - cp * Math.cos(l)), x = k * cp * Math.sin(l), y = k * Math.sin(p), A = y * sw / (P - 1) + cw;
      return [x * cw / A, y / A];
    };
  };
  const buildProjection = c => d3.geoProjection(satRaw(c.P, c.tilt * RAD)).scale(c.s).translate([c.tx, c.ty])
    .rotate([-c.lon, -c.lat, 0]).clipAngle(Math.acos(1 / c.P) / RAD - 0.4).precision(0.5);
  // Proyección de un punto a r radios del centro: las agujas son radiales, perpendiculares al suelo
  function lift(a, r) {
    const P = cam.P, k = (P - 1) / (P - r * a.Z), x = r * a.X * k, y = r * a.Y * k, w = cam.tilt * RAD, cw = Math.cos(w), A = y * Math.sin(w) / (P - 1) + cw;
    return [cam.tx + cam.s * x * cw / A, cam.ty - cam.s * y / A];
  }
  function applyCamera() {
    projection = buildProjection(cam);
    const rot = d3.geoRotation([-cam.lon, -cam.lat, 0]), limit = 1 / cam.P + 0.01;
    for (const a of airports) {
      if (a.lon === null) { a.vis = false; continue; }
      const q = rot([a.lon, a.lat]), l = q[0] * RAD, p = q[1] * RAD, cp = Math.cos(p);
      a.X = cp * Math.sin(l); a.Y = Math.sin(p); a.Z = cp * Math.cos(l); a.vis = a.Z > limit;
      if (a.vis) { const s = lift(a, 1); a.x = s[0]; a.y = s[1]; }
    }
    order = airports.filter(a => a.vis).sort((p, q) => p.y - q.y);
    globeDirty = mapDirty = true;
  }
  function fitCamera(name) {
    const c = {...CAMS[name], s: 1, tx: 0, ty: 0}, box = VIEWS[name];
    let coords;
    if (box) {
      const [[w, s], [e, n]] = box; coords = [];
      for (let i = 0; i <= 8; i++) coords.push([w + (e - w) * i / 8, s], [w + (e - w) * i / 8, n], [w, s + (n - s) * i / 8], [e, s + (n - s) * i / 8]);
    } else if (W < H) coords = airports.filter(a => a.lon !== null && a.lat > 35 && a.lat < 62 && a.lon > -10.5 && a.lon < 30).map(a => [a.lon, a.lat]); // en vertical, Canarias tiene su propio encuadre
    else coords = airports.filter(a => a.lon !== null && a.lat < 71.5).map(a => [a.lon, a.lat]);
    const padX = Math.max(14, W * 0.04), top = insetTop + Math.max(60, H * (box ? 0.2 : W < H ? 0.3 : 0.1));
    const p = buildProjection(c).fitExtent([[padX + overlayLeft, top], [W - padX, H - insetBottom - 48]], {type: 'MultiPoint', coordinates: coords});
    c.s = p.scale(); [c.tx, c.ty] = p.translate();
    return c;
  }
  function layout() {
    const r = $('mapWrap').getBoundingClientRect();
    W = Math.max(200, r.width); H = Math.max(200, r.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const c of [mapCanvas, globeLayer, fxLayer]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    const dash = document.querySelector('.dash');
    const hero = getComputedStyle(dash).position === 'absolute', tl = document.querySelector('.timeline');
    overlayLeft = hero ? dash.offsetWidth * 0.45 : 0;
    insetTop = hero ? document.querySelector('.intro').offsetHeight * 0.4 : 0;
    insetBottom = hero ? tl.offsetHeight + 12 : 0;
    const wrap = $('mapWrap').getBoundingClientRect();
    keepOut = [];
    for (const el of hero ? [document.querySelector('.titles'), dash, tl] : []) {
      const q = el.getBoundingClientRect(); keepOut.push([q.left - wrap.left - 8, q.top - wrap.top - 6, q.right - wrap.left + 8, q.bottom - wrap.top + 6]);
    }
    for (const el of [document.querySelector('.views'), document.querySelector('.legend')]) {
      const q = el.getBoundingClientRect(); keepOut.push([q.left - wrap.left - 4, q.top - wrap.top - 4, q.right - wrap.left + 4, q.bottom - wrap.top + 4]);
    }
    let seed = 20261110; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    stars = Array.from({length: Math.round(W * H / 2600)}, () => [rnd() * W, rnd() * H, 0.3 + rnd() * 0.9, 0.15 + rnd() * 0.55]);
    s0 = fitCamera('europa').s;
    setView(state.view in CAMS ? state.view : 'europa', false);
    layoutChart();
    mapDirty = chartDirty = true;
  }
  function setView(name, animate = true) {
    state.view = name;
    document.querySelectorAll('.views button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === name)));
    const target = fitCamera(name);
    if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) camAnim = {from: {...cam}, to: target, t0: performance.now(), dur: 1100};
    else { camAnim = null; Object.assign(cam, target); applyCamera(); }
  }
  function stepCamera(now) {
    if (!camAnim) return;
    const u = Math.min(1, (now - camAnim.t0) / camAnim.dur), e = d3.easeCubicInOut(u);
    for (const k of Object.keys(camAnim.to)) cam[k] = camAnim.from[k] + (camAnim.to[k] - camAnim.from[k]) * e;
    if (u >= 1) camAnim = null;
    applyCamera();
  }
  const heightUnit = () => 0.23 / 1500 * Math.pow(s0 / cam.s, 0.66); // radios terrestres por movimiento

  function drawGlobe() {
    const g = gctx, base = window.__basemap, path = d3.geoPath(projection, g);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    for (const s of stars) { g.globalAlpha = s[3]; g.fillStyle = '#cfd8ff'; g.fillRect(s[0], s[1], s[2], s[2]); }
    g.globalAlpha = 1; g.lineJoin = 'round';
    // Atmósfera y océano
    g.save(); g.beginPath(); path({type: 'Sphere'});
    g.shadowColor = 'rgba(120,150,255,.85)'; g.shadowBlur = Math.max(28, W * 0.045);
    const ocean = g.createRadialGradient(cam.tx, cam.ty - H * 0.2, 10, cam.tx, cam.ty, Math.max(W, H) * 1.1);
    ocean.addColorStop(0, '#15123f'); ocean.addColorStop(0.55, '#0e0c2c'); ocean.addColorStop(1, '#08071c');
    g.fillStyle = ocean; g.fill(); g.restore();
    g.beginPath(); path(d3.geoGraticule().step([10, 10])()); g.strokeStyle = 'rgba(143,182,255,.075)'; g.lineWidth = 0.7; g.stroke();
    // Tierra
    const rest = {type: 'FeatureCollection', features: base.features.filter(f => f.properties.a3 !== 'ESP')};
    const es = {type: 'FeatureCollection', features: base.features.filter(f => f.properties.a3 === 'ESP')};
    g.beginPath(); path(rest); g.fillStyle = '#1e1a4b'; g.fill();
    g.strokeStyle = 'rgba(122,112,214,.55)'; g.lineWidth = 0.8; g.stroke();
    g.save(); g.beginPath(); path(es); g.shadowColor = 'rgba(255,106,77,.7)'; g.shadowBlur = 22;
    g.fillStyle = '#43214f'; g.fill(); g.restore();
    g.beginPath(); path(es); g.strokeStyle = 'rgba(255,140,110,.9)'; g.lineWidth = 1.1; g.stroke();
    // Limbo luminoso
    g.beginPath(); path({type: 'Sphere'}); g.strokeStyle = 'rgba(170,195,255,.55)'; g.lineWidth = 1.2; g.stroke();
    globeDirty = false;
  }
  function beam(c, a, w) {
    const dx = a.hx - a.x, dy = a.hy - a.y, L = Math.hypot(dx, dy);
    if (L < 0.6) return false;
    const nx = -dy / L * w, ny = dx / L * w;
    c.moveTo(a.x - nx, a.y - ny); c.lineTo(a.hx, a.hy); c.lineTo(a.x + nx, a.y + ny); c.closePath();
    return true;
  }
  function drawMap() {
    if (globeDirty) drawGlobe();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, mapCanvas.width, mapCanvas.height);
    ctx.drawImage(globeLayer, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const hu = heightUnit(), pos = state.pos, i0 = Math.round(pos), ref = state.ghost ? refIndex(i0) : -1;
    const wBase = Math.max(2.3, Math.min(W, H) * 0.0056) * Math.pow(cam.s / s0, 0.22);
    const ratios = [];
    for (const a of order) {
      a.v = valueAt(pos, a.i);
      const top = lift(a, 1 + a.v * hu); a.hx = top[0]; a.hy = top[1];
      if (a.v > 80) ratios.push(Math.hypot(a.hx - a.x, a.hy - a.y) / a.v);
    }
    if (ratios.length) pxPerMove = d3.median(ratios);
    // Silueta de la misma semana de 2019
    if (ref >= 0) {
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(244,239,230,.42)'; ctx.fillStyle = 'rgba(244,239,230,.04)';
      ctx.beginPath();
      for (const a of order) {
        const v = state.mode === 'day' ? raw(ref, a.i) : week[ref * N + a.i];
        if (v < 8) continue;
        const top = lift(a, 1 + v * hu), keep = [a.hx, a.hy];
        a.hx = top[0]; a.hy = top[1]; beam(ctx, a, wBase); a.hx = keep[0]; a.hy = keep[1];
      }
      ctx.fill(); ctx.stroke();
    }
    // Agujas de luz: capa propia para poder añadir el resplandor
    const f = fctx; f.setTransform(dpr, 0, 0, dpr, 0, 0); f.clearRect(0, 0, W, H); f.globalCompositeOperation = 'lighter';
    for (const a of order) {
      if (a.x < -40 || a.x > W + 40 || a.y < -40 || a.y > H + 300) continue;
      const rr = 1.3 + Math.sqrt(a.v) * 0.11;
      f.beginPath(); f.ellipse(a.x, a.y, rr * 1.5, rr * 0.75, 0, 0, 6.2832);
      f.fillStyle = a.es ? 'rgba(255,120,80,.6)' : 'rgba(130,170,255,.42)'; f.fill();
      f.beginPath();
      if (!beam(f, a, wBase)) continue;
      const g = f.createLinearGradient(a.x, a.y, a.hx, a.hy);
      if (a.es) { g.addColorStop(0, 'rgba(255,84,54,.34)'); g.addColorStop(0.5, 'rgba(255,122,72,.9)'); g.addColorStop(1, 'rgba(255,224,150,1)'); }
      else { g.addColorStop(0, 'rgba(96,136,255,.18)'); g.addColorStop(0.55, 'rgba(143,182,255,.66)'); g.addColorStop(1, 'rgba(236,243,255,.98)'); }
      f.fillStyle = g; f.fill();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter';
    if (canBlur) { ctx.filter = `blur(${(9 * dpr).toFixed(1)}px)`; ctx.globalAlpha = 0.7; ctx.drawImage(fxLayer, 0, 0); ctx.filter = 'none'; ctx.globalAlpha = 1; }
    ctx.drawImage(fxLayer, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawLabels();
    if (state.selected >= 0 || state.hover >= 0) {
      const a = airports[state.hover >= 0 ? state.hover : state.selected];
      if (a.vis) { ctx.beginPath(); ctx.ellipse(a.x, a.y, 8, 4.5, 0, 0, 6.2832); ctx.strokeStyle = C.amber; ctx.lineWidth = 1.6; ctx.stroke(); }
    }
    updateLegend(pxPerMove);
  }
  function drawLabels() {
    const zoomed = cam.s >= s0 * 1.6, small = W < 520;
    const fs = small ? 10.5 : 12;
    const cand = [], idx = icao => airports.findIndex(b => b.icao === icao);
    for (const a of order) {
      const x = a.x, y = a.y;
      if (x < 8 || x > W - 8 || y < 50 || y > H - 8) continue;
      const v = a.v;
      let pri = -1;
      if (a.i === state.selected) pri = 1e9;
      else if (zoomed) { if ((a.es && v >= (small ? 40 : 12)) || (!a.es && v >= (small ? 420 : 260))) pri = v + (a.es ? 1e5 : 0); }
      else {
        if (a.icao === 'LTBA' && valueAt(state.pos, idx('LTFM')) > v) continue;
        if (a.icao === 'LTFM' && valueAt(state.pos, idx('LTBA')) >= v) continue;
        const lim = small ? 4 : 5, limEu = small ? 5 : 9;
        const ie = ES_LABELS.indexOf(a.icao), iu = EU_LABELS.indexOf(a.icao);
        if (ie >= 0 && ie < lim) pri = 1e6 - ie; else if (iu >= 0 && iu < limEu + 1) pri = 1e5 - iu;
      }
      if (pri >= 0) cand.push({a, x, y, v, pri});
    }
    cand.sort((p, q) => q.pri - p.pri);
    const placed = keepOut.slice();
    ctx.textBaseline = 'top'; ctx.lineJoin = 'round';
    for (const c of cand) {
      const es = c.a.es;
      ctx.font = `${es ? 700 : 500} ${fs}px Manrope, sans-serif`;
      const name = c.a.name, w = ctx.measureText(name).width;
      for (const [ax, dy] of [['center', 6], ['left', 5], ['right', 5], ['center', 6 + fs + 3]]) {
        const lx = ax === 'center' ? c.x - w / 2 : ax === 'left' ? c.x + 7 : c.x - w - 7, ly = c.y + dy;
        const box = [lx - 3, ly - 2, lx + w + 3, ly + fs + 3];
        if (box[0] < 2 || box[2] > W - 2 || box[3] > H - 2) continue;
        if (placed.some(p => box[0] < p[2] && box[2] > p[0] && box[1] < p[3] && box[3] > p[1])) continue;
        placed.push(box);
        ctx.strokeStyle = 'rgba(11,9,32,.92)'; ctx.lineWidth = 3.4; ctx.strokeText(name, lx, ly);
        ctx.fillStyle = es ? '#ffd9a8' : 'rgba(214,224,255,.86)'; ctx.fillText(name, lx, ly);
        break;
      }
    }
  }
  let legendKey = '';
  function updateLegend(u) {
    let val = 1000; for (const v of [1000, 500, 250, 100]) { val = v; if (v * u <= 56) break; }
    const h = Math.min(58, val * u), key = val + ':' + h.toFixed(1);
    if (key === legendKey) return; legendKey = key;
    $('legendValue').textContent = fmt(val);
    $('legendSpike').innerHTML = `<path d="M6 60 L11 ${(60 - h).toFixed(1)} L16 60 Z" fill="${C.ice}" opacity=".9"/><path d="M0 59.5H22" stroke="${C.muted}" stroke-width="1"/>`;
  }

  /* ---------- Gráfico temporal ---------- */
  const chart = $('chart'), cx = chart.getContext('2d');
  let CW = 0, CH = 0, cg = null;
  function layoutChart() {
    const r = $('chartWrap').getBoundingClientRect();
    CW = r.width; CH = r.height;
    chart.width = Math.round(CW * dpr); chart.height = Math.round(CH * dpr);
    const padL = 4, padR = 4, axis = 17, gap = 8, top = 16;
    const hEu = (CH - axis - gap - top) * 0.6, hEs = (CH - axis - gap - top) * 0.4;
    cg = {padL, padR, x: i => padL + (CW - padL - padR) * i / (D - 1), inv: px => Math.max(0, Math.min(D - 1, (px - padL) / (CW - padL - padR) * (D - 1))),
      eu: {y0: top + hEu, h: hEu - 2, max: Math.max(...eu7)}, es: {y0: top + hEu + gap + hEs, h: hEs - 13, max: Math.max(...es7)}, axisY: CH - axis + 3};
    chartStatic = document.createElement('canvas'); chartStatic.width = chart.width; chartStatic.height = chart.height;
    const c = chartStatic.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.font = '500 10.5px Manrope, sans-serif'; c.textBaseline = 'top';
    for (let y = 2016; y <= 2022; y++) {
      const i = Math.round((Date.UTC(y, 0, 1) - start) / DAY_MS), x = cg.x(i);
      c.strokeStyle = 'rgba(47,42,92,.9)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + .5, top - 4); c.lineTo(x + .5, cg.axisY - 2); c.stroke();
      c.fillStyle = C.muted; c.fillText(String(y), x + 4, cg.axisY);
    }
    const line = (s, band, color, alpha) => {
      c.beginPath();
      for (let i = 0; i < D; i++) { const x = cg.x(i), y = band.y0 - s[i] / band.max * band.h; i ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.strokeStyle = color; c.globalAlpha = alpha; c.lineWidth = 1.5; c.lineJoin = 'round'; c.stroke();
      c.lineTo(cg.x(D - 1), band.y0); c.lineTo(cg.x(0), band.y0); c.closePath();
      c.globalAlpha = alpha * 0.16; c.fillStyle = color; c.fill(); c.globalAlpha = 1;
    };
    line(eu7, cg.eu, C.ice, 1); line(es7, cg.es, C.coral, 1);
    for (const band of [cg.eu, cg.es]) { c.strokeStyle = 'rgba(168,162,200,.45)'; c.beginPath(); c.moveTo(padL, band.y0 + .5); c.lineTo(CW - padR, band.y0 + .5); c.stroke(); }
    c.font = '700 10.5px Manrope, sans-serif';
    const tag = (txt, color, y) => { c.lineWidth = 3; c.strokeStyle = C.night; c.strokeText(txt, padL + 3, y); c.fillStyle = color; c.fillText(txt, padL + 3, y); };
    tag(`EUROPA · máx. ${fmt(cg.eu.max)} mov./día`, C.ice, cg.eu.y0 - cg.eu.h - 14);
    tag(`ESPAÑA · máx. ${fmt(cg.es.max)}`, C.coral, cg.es.y0 - cg.es.h - 12);
    for (const m of meta.milestones) {
      const x = cg.x(m.index), y = cg.eu.y0 - eu7[m.index] / cg.eu.max * cg.eu.h;
      c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillStyle = C.amber; c.strokeStyle = C.night; c.lineWidth = 1.2;
      c.fillRect(-3.2, -3.2, 6.4, 6.4); c.strokeRect(-3.2, -3.2, 6.4, 6.4); c.restore();
    }
  }
  function drawChart() {
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, chart.width, chart.height);
    const x = cg.x(state.pos);
    cx.globalAlpha = 0.38; cx.drawImage(chartStatic, 0, 0); cx.globalAlpha = 1;
    cx.save(); cx.beginPath(); cx.rect(0, 0, x * dpr, chart.height); cx.clip(); cx.drawImage(chartStatic, 0, 0); cx.restore();
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.strokeStyle = C.cream; cx.lineWidth = 1.2; cx.beginPath(); cx.moveTo(x, 10); cx.lineTo(x, cg.axisY - 2); cx.stroke();
    const i = Math.min(D - 1, Math.round(state.pos));
    for (const [s, band, color] of [[eu7, cg.eu, C.ice], [es7, cg.es, C.coral]]) {
      const y = band.y0 - s[i] / band.max * band.h;
      cx.beginPath(); cx.arc(x, y, 4, 0, 6.2832); cx.fillStyle = color; cx.fill(); cx.strokeStyle = C.night; cx.lineWidth = 1.5; cx.stroke();
    }
  }

  /* ---------- Lecturas ---------- */
  function activeMilestone() {
    let m = null;
    for (const s of meta.milestones) if (s.index <= state.pos + 20 && state.pos - s.index < 230) m = s;
    return m;
  }
  function updateReadout(force) {
    const i = Math.min(D - 1, Math.round(state.pos));
    $('date').textContent = dateLabel(i);
    const es = seriesAt(state.pos, es7, esDay), eu = seriesAt(state.pos, eu7, euDay), ref = refIndex(i);
    $('esValue').textContent = fmt(es); $('euValue').textContent = fmt(eu);
    const rs = state.mode === 'day' ? [esDay, euDay] : [es7, eu7];
    const delta = (v, s) => ref >= 0 && s[ref] > 0 ? `<b>${fmtPct(v / s[ref])}</b> frente a la misma semana de 2019` : 'movimientos al día';
    $('esDelta').innerHTML = delta(es, rs[0]); $('euDelta').innerHTML = delta(eu, rs[1]);
    $('slider').value = i;
    $('slider').setAttribute('aria-valuetext', dateLabel(i));
    const m = activeMilestone() || DEFAULT_NOTE;
    if (m !== lastNote) {
      lastNote = m; $('noteTitle').textContent = m.title; $('noteText').textContent = m.text;
      const n = $('note'); n.classList.remove('flash'); void n.offsetWidth; n.classList.add('flash');
      n.dataset.milestone = m.id || 'default';
    }
    if (force || ++panelTick % 5 === 0) updatePanel(i, ref);
  }
  function updatePanel(i, ref) {
    const val = a => state.mode === 'day' ? raw(i, a) : week[i * N + a];
    const refVal = a => state.mode === 'day' ? raw(ref, a) : week[ref * N + a];
    const total = (state.mode === 'day' ? esDay : es7)[i];
    $('spainSub').textContent = `Despegues y aterrizajes al día · ${state.mode === 'day' ? 'dato del ' : 'media de 7 días, '}${dateLabel(i)}`;
    let html = '';
    for (const name of ['Baleares', 'Canarias', 'Península, Ceuta y Melilla']) {
      const ids = regions[name] || []; let v = 0, r = 0;
      for (const a of ids) { v += val(a); if (ref >= 0) r += refVal(a); }
      const share = total > 0 ? Math.round(v / total * 100) + ' % de España' : '—';
      html += `<div class="region"><span class="r-name">${name === 'Península, Ceuta y Melilla' ? 'Península y Melilla' : name}</span><span class="r-value">${fmt(v)}</span><span class="r-delta">${ids.length} aeropuertos · ${share}${ref >= 0 && r > 0 ? ' · ' + fmtPct(v / r) + ' frente a 2019' : ''}</span></div>`;
    }
    $('regions').innerHTML = html;
    const es = airports.filter(a => a.es).map(a => ({a, v: val(a.i)})).sort((p, q) => q.v - p.v).slice(0, 10);
    const max = meta.spain_peak7 || 1300;
    $('ranking').innerHTML = es.map(({a, v}) => {
      const r = ref >= 0 ? refVal(a.i) : -1;
      return `<li data-i="${a.i}"${a.i === state.selected ? ' aria-current="true"' : ''}><span class="a-code">${iata[a.icao] || a.icao}</span><span class="a-name">${a.name}</span><span class="a-value">${fmt(v)}</span><span class="a-delta">${r > 0 ? fmtPct(v / r) : '·'}</span><span class="a-bar"><i style="width:${Math.min(100, v / max * 100).toFixed(1)}%"></i>${r > 0 ? `<u style="left:${Math.min(99.5, r / max * 100).toFixed(1)}%"></u>` : ''}</span></li>`;
    }).join('');
  }

  /* ---------- Reproducción ---------- */
  const ICON = {play: 'M7 4.5v15l13-7.5z', pause: 'M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z'};
  function setPlaying(p) {
    if (p && state.pos >= D - 1) state.pos = 0;
    state.playing = p;
    $('playIcon').setAttribute('d', p ? ICON.pause : ICON.play);
    $('play').setAttribute('aria-label', p ? 'Pausar' : 'Reproducir');
    app.dataset.playing = String(p);
  }
  function seek(pos, keepPlaying) {
    state.pos = Math.max(0, Math.min(D - 1, pos));
    if (!keepPlaying) setPlaying(false);
    mapDirty = chartDirty = true; updateReadout(true);
  }
  let lastT = 0;
  function frame(now) {
    const dt = Math.min(100, now - (lastT || now)); lastT = now;
    if (state.playing) {
      let slow = 1;
      for (const m of meta.milestones) { const d = state.pos - m.index; if (d >= 0 && d < 7) slow = 0.09; }
      state.pos += dt / 1000 * BASE_SPEED * state.speed * slow;
      if (state.pos >= D - 1) { state.pos = D - 1; setPlaying(false); }
      mapDirty = chartDirty = true; updateReadout(!state.playing);
    }
    stepCamera(now);
    if (mapDirty) { drawMap(); mapDirty = false; }
    if (chartDirty) { drawChart(); chartDirty = false; }
    requestAnimationFrame(frame);
  }

  /* ---------- Interacción ---------- */
  function nearest(px, py) {
    let best = -1, bd = 18 * 18;
    for (const a of order) {
      const dx = a.hx - a.x, dy = a.hy - a.y, L2 = dx * dx + dy * dy;
      const u = L2 > 0 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / L2)) : 0;
      const ex = px - (a.x + dx * u), ey = py - (a.y + dy * u), d = ex * ex + ey * ey;
      if (d < bd) { bd = d; best = a.i; }
    }
    return best;
  }
  function showTip(i, px, py) {
    const tip = $('tip');
    if (i < 0) { tip.hidden = true; if (state.hover !== -1) { state.hover = -1; mapDirty = true; } return; }
    const a = airports[i], d = Math.round(state.pos), ref = refIndex(d);
    const v = valueAt(state.pos, i), rv = ref >= 0 ? (state.mode === 'day' ? raw(ref, i) : week[ref * N + i]) : -1;
    let extra = '';
    if (state.mode === 'day' && !hasRecord(d, i)) extra = '<br><span>Sin registro ese día en la fuente</span>';
    else if (rv > 0) extra = `<br><span>Misma semana de 2019: ${fmt(rv)} (${fmtPct(v / rv)})</span>`;
    tip.innerHTML = `<b>${a.name}</b><span>${a.state} · ${a.icao}</span><br>${fmt(v)} movimientos al día${state.mode === 'week' ? ' <span>(media 7 días)</span>' : ''}${extra}`;
    tip.hidden = false;
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = Math.max(4, Math.min(W - tw - 4, px - tw / 2)) + 'px';
    tip.style.top = (py - th - 14 < 4 ? py + 16 : py - th - 14) + 'px';
    if (state.hover !== i) { state.hover = i; mapDirty = true; }
  }
  function bind() {
    // Ratón: arrastrar gira el globo y la rueda acerca. En táctil, un dedo desplaza la página.
    let grab = null;
    mapCanvas.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; grab = {x: e.clientX, y: e.clientY, lon: cam.lon, lat: cam.lat, moved: false}; mapCanvas.setPointerCapture(e.pointerId); });
    mapCanvas.addEventListener('pointermove', e => {
      if (!grab) return;
      const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
      if (!grab.moved && Math.hypot(dx, dy) < 4) return;
      grab.moved = true; camAnim = null; $('tip').hidden = true;
      const k = 1 / (cam.s * (cam.P - 1)) / RAD * 0.55;
      cam.lon = grab.lon - dx * k; cam.lat = Math.max(-10, Math.min(60, grab.lat + dy * k)); applyCamera();
    });
    const release = () => { if (grab && grab.moved) suppressClick = true; grab = null; };
    mapCanvas.addEventListener('pointerup', release); mapCanvas.addEventListener('pointercancel', release);
    mapCanvas.addEventListener('wheel', e => {
      e.preventDefault(); camAnim = null;
      const r = mapCanvas.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
      const next = Math.max(s0 * 0.6, Math.min(s0 * 14, cam.s * Math.exp(-e.deltaY * 0.0016))), f = next / cam.s;
      cam.tx = px + (cam.tx - px) * f; cam.ty = py + (cam.ty - py) * f; cam.s = next; applyCamera();
    }, {passive: false});
    mapCanvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !(grab && grab.moved)) { const r = mapCanvas.getBoundingClientRect(); showTip(nearest(e.clientX - r.left, e.clientY - r.top), e.clientX - r.left, e.clientY - r.top); } });
    mapCanvas.addEventListener('pointerleave', () => showTip(-1));
    mapCanvas.addEventListener('click', e => { if (suppressClick) { suppressClick = false; return; } const r = mapCanvas.getBoundingClientRect(), i = nearest(e.clientX - r.left, e.clientY - r.top); state.selected = i; showTip(i, e.clientX - r.left, e.clientY - r.top); mapDirty = true; updateReadout(true); });
    $('play').addEventListener('click', () => { setPlaying(!state.playing); updateReadout(true); });
    document.querySelectorAll('.views button').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
    document.querySelectorAll('[data-speed]').forEach(b => b.addEventListener('click', () => {
      state.speed = +b.dataset.speed; document.querySelectorAll('[data-speed]').forEach(o => o.setAttribute('aria-pressed', String(o === b)));
    }));
    document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
      state.mode = b.dataset.mode; document.querySelectorAll('[data-mode]').forEach(o => o.setAttribute('aria-pressed', String(o === b)));
      $('modeLabel').textContent = state.mode === 'day' ? 'dato diario' : 'media de 7 días';
      mapDirty = true; updateReadout(true);
    }));
    $('ghost').addEventListener('change', e => { state.ghost = e.target.checked; mapDirty = true; });
    $('slider').addEventListener('input', e => seek(+e.target.value));
    let drag = false;
    const scrub = e => { const r = chart.getBoundingClientRect(); seek(Math.round(cg.inv(e.clientX - r.left))); };
    chart.addEventListener('pointerdown', e => { drag = true; chart.setPointerCapture(e.pointerId); scrub(e); });
    chart.addEventListener('pointermove', e => { if (drag) scrub(e); });
    chart.addEventListener('pointerup', () => { drag = false; });
    chart.addEventListener('pointercancel', () => { drag = false; });
    $('ranking').addEventListener('click', e => {
      const li = e.target.closest('li'); if (!li) return;
      state.selected = +li.dataset.i; const a = airports[state.selected];
      if (state.view === 'europa') setView(a.region === 'Canarias' ? 'canarias' : a.region === 'Baleares' ? 'baleares' : 'espana');
      mapDirty = true; updateReadout(true);
    });
    window.addEventListener('keydown', e => {
      if (e.target.closest('input,button')) return;
      if (e.code === 'Space') { e.preventDefault(); $('play').click(); }
      else if (e.code === 'ArrowRight') seek(Math.round(state.pos) + (e.shiftKey ? 30 : 1));
      else if (e.code === 'ArrowLeft') seek(Math.round(state.pos) - (e.shiftKey ? 30 : 1));
    });
    let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(layout, 120); });
  }

  load().then(async () => {
    try { await Promise.all([document.fonts.load('700 12px Manrope'), document.fonts.load('500 12px Manrope'), document.fonts.load('900 30px "Inter Display"'), document.fonts.load('700 14px "B612 Mono"'), document.fonts.load('400 12px "B612 Mono"')]); } catch (e) { /* tipografías de reserva */ }
    let peak = 0; const md = airports.findIndex(a => a.icao === 'LEMD');
    for (let i = 0; i < D; i++) peak = Math.max(peak, week[i * N + md]);
    meta.spain_peak7 = peak;
    bind(); layout();
    const q = new URLSearchParams(location.search);
    if (q.get('view') && q.get('view') in VIEWS) setView(q.get('view'), false);
    const d = q.get('d') ? Math.round((Date.parse(q.get('d') + 'T00:00:00Z') - start) / DAY_MS) : 0;
    seek(Number.isFinite(d) ? d : 0);
    app.dataset.state = 'ready';
    window.latido = {state, seek, setPlaying, setView, meta, dateLabel, airports, camera: cam, zoomRatio: () => cam.s / s0, redraw: () => { mapDirty = chartDirty = true; }};
    const auto = q.get('autoplay');
    if (auto === '1' || (auto !== '0' && !q.get('d') && !matchMedia('(prefers-reduced-motion: reduce)').matches)) setPlaying(true);
    requestAnimationFrame(frame);
  }).catch(err => {
    app.dataset.state = 'error';
    $('loading').textContent = 'No se han podido cargar los datos. Esta página debe servirse por HTTP (no funciona abierta como archivo local). ' + err.message;
  });
})();
