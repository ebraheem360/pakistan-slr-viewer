"use strict";
const $ = id => document.getElementById(id), NF = new Intl.NumberFormat("en"), INK = "#0b2f5c";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const json = u => fetch(u).then(r => { if (!r.ok) throw Error(u); return r.json(); });

/* ---- cartography: every theme has five classes ---- */
const DEPTH = [[0.5, "#a5e5f7", "Up to 0.5 m deep"], [1, "#58b4ea", "0.5 to 1 m"], [2, "#2374cf", "1 to 2 m"], [1e9, "#123f9e", "Over 2 m"]], LOW = "#5fce3c", SEA = "#0d3f5c", FLAT = "#3c7f93";
const CONF = { likely: "#1f6fd1", maybe: "#f59f00", dry: "#e9ecef", low: LOW, flat: FLAT, sea: SEA };
const FIRST = [[0.5, "#8c1c13"], [1, "#d1495b"], [2, "#f08a4b"], [5, "#f6cf71"], [1e9, "#8d9a9c"]];
const POP = ["#efe3f3", "#cfaede", "#a774c4", "#7a3f9d", "#43185e"];
const FAC = { hospital: "H", clinic: "C", school: "S", college: "K", university: "U", port: "P" };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
let M, ST, SC, ADM, FC, RD, map, map2, pm = {}, level = 0.5, mode = "level", pickS = "SSP2-4.5", pickY = 2100, est = "median", unit = 0, metric = "population";
const on = { flood: true, confidence: false, population: false, buildings: true, roads: false, facilities: false, tehsil: true, district: false, province: true, nation: true, labels: true };
let baseId = "satellite", sst = null, tab = "level", PL = [], zmax = 12;

/* ---- tiles: numbers arrive in the PNG, colours are decided here for the chosen level ---- */
const cache = new Map();
function pixels(name, z, x, y) {
  const k = `${name}/${z}/${x}/${y}`;
  if (!cache.has(k)) {
    if (cache.size > 500) cache.delete(cache.keys().next().value);
    cache.set(k, pm[name].getZxy(z, x, y).then(async t => {
      if (!t) return null;
      const b = await createImageBitmap(new Blob([t.data], { type: "image/png" }), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
      const c = new OffscreenCanvas(256, 256).getContext("2d", { willReadFrequently: true }); c.drawImage(b, 0, 0); return c.getImageData(0, 0, 256, 256).data;
    }).catch(e => { cache.delete(k); throw e; }));
  }
  return cache.get(k);
}
const PHI80 = 0.841621;
function decode(d, i) {           // one pixel -> metres
  const sea = d[i + 1] === 254, z = d[i] * .05 - 3, C = sea ? -Infinity : d[i + 1] === 255 ? Infinity : d[i + 1] * .05;
  return { out: !d[i + 3], sea, z, C, eff: C === 0 ? Math.min(z, 0) : C, s: (d[i + 2] & 127) * .03, flat: d[i + 2] > 127 };       // flat = tidal flat, creek or lake, kept apart from land
}
function confidence(p, L) { if (p.flat && !p.sea) return p.C <= L + 1e-9 ? "flat" : "water"; const t = (L - p.eff) / p.s; return p.sea ? "sea" : t >= PHI80 - 1e-9 ? "likely" : t > -PHI80 ? "maybe" : p.z <= L + 1e-9 ? "low" : "dry"; }
const colours = { depth: DEPTH.map(d => rgb(d[1])), low: rgb(LOW), flat: rgb(FLAT), conf: Object.fromEntries(Object.entries(CONF).map(([k, v]) => [k, rgb(v)])), pop: POP.map(rgb), land: rgb("#f3efe4"), sea: rgb(SEA) };
const seaA = () => baseId === "satellite" ? 130 : 235;       // the detailed imagery already shows the sea, so the tint is light
function paint(view, L, d) {
  const o = new Uint8ClampedArray(d.length), put = (i, c, a) => { o[i] = c[0]; o[i + 1] = c[1]; o[i + 2] = c[2]; o[i + 3] = a; };
  for (let i = 0; i < d.length; i += 4) {
    if (view === "population") { if (d[i]) put(i, colours.pop[d[i] - 1], 215); continue; }
    const p = decode(d, i); if (p.out) continue;
    if (view === "plain") { if (!p.sea) put(i, colours.land, 255); }
    else if (view === "confidence") { const k = confidence(p, L); if (k !== "water") put(i, colours.conf[k], k === "dry" ? 90 : k === "sea" ? seaA() : k === "flat" ? 200 : 245); }
    else if (p.sea) put(i, colours.sea, seaA());
    else if (p.flat) { if (p.C <= L + 1e-9) put(i, colours.flat, 200); }
    else {
      if (p.C <= L + 1e-9) { const h = L - p.z; put(i, colours.depth[h <= .5 + 1e-6 ? 0 : h <= 1 + 1e-6 ? 1 : h <= 2 + 1e-6 ? 2 : 3], 245); }
      else if (p.z <= L + 1e-9) put(i, colours.low, 235);
    }
  }
  return o;
}
maplibregl.addProtocol("slr", async ({ url }) => {
  const [, view, cm, z, x, y] = url.match(/^slr:\/\/(\w+)\/(\d+)\/(\d+)\/(\d+)\/(\d+)/), d = await pixels(view === "population" ? "population" : "flood", +z, +x, +y);
  return { data: await createImageBitmap(new ImageData(d ? paint(view, cm / 100, d) : new Uint8ClampedArray(262144), 256, 256)) };
});

maplibregl.addProtocol("photo", async ({ url }) => {          // Sentinel-2 mosaic carried with the site, so imagery works offline
  const [, z, x, y] = url.match(/^photo:\/\/(\d+)\/(\d+)\/(\d+)/), t = await pm.photo.getZxy(+z, +x, +y);
  return { data: t ? await createImageBitmap(new Blob([t.data], { type: new Uint8Array(t.data)[0] === 255 ? "image/jpeg" : "image/webp" })) : await createImageBitmap(new ImageData(1, 1)) };
});

/* ---- map style ---- */
const BASES = {
  satellite: ["Satellite, detailed", ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"], "Imagery: Esri, Maxar, Earthstar Geographics."],
  photo: ["Satellite, Sentinel-2 (works offline)", ["photo://{z}/{x}/{y}"], "Imagery: contains modified Copernicus Sentinel-2 data."],
  streets: ["Streets", ["https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png", "https://b.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png"], "Basemap: OpenStreetMap contributors, CARTO."],
  light: ["Light grey", ["https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png", "https://b.basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png"], "Basemap: OpenStreetMap contributors, CARTO."],
  plain: ["Plain", null, ""] };
const bases = () => Object.keys(BASES).filter(k => M.mode === "synthetic" ? k === "plain" : M.share ? k === "photo" || k === "plain" : k !== "photo" || M.photo);
const url = (v, L) => `slr://${v}/${Math.round(L * 100)}/{z}/{x}/{y}`;
const ras = (v, L) => ({ type: "raster", tiles: [url(v, L)], tileSize: 256, minzoom: 6, maxzoom: zmax, bounds: M.bbox });
const firstExpr = ["step", ["get", "first_flood_level"], FIRST[0][1], .55, FIRST[1][1], 1.05, FIRST[2][1], 2.05, FIRST[3][1], 5.05, FIRST[4][1]];
const vis = b => ({ visibility: b ? "visible" : "none" });
function style(L, flip = 0) {
  const s = { version: 8, sources: { plain: ras("plain", 0), population: ras("population", 0), fa: ras(view(), L), fb: ras(view(), L),
      ...(M.share ? {} : { buildings: { type: "vector", url: "pmtiles://" + new URL("data/buildings.pmtiles", location.href) } }), roads: M.share ? { type: "geojson", data: RD } : { type: "vector", url: "pmtiles://" + new URL("data/roads.pmtiles", location.href) },
      admin: { type: "geojson", data: ADM }, places: { type: "geojson", data: PL }, facilities: { type: "geojson", data: FC } }, layers: [{ id: "bg", type: "background", paint: { "background-color": SEA } }] };
  if (dark()) {                                 // plain sand colour where the offline picture ends
    s.sources.beyond = { type: "geojson", data: { type: "MultiPolygon", coordinates: [[[[50, 27], [58, 25.65], [60.6, 25.38], [61.62, 25.2], [61.62, 32], [50, 32], [50, 27]]], [[[61.4, 25.9], [68.7, 25.9], [68.7, 23.4], [70, 22.9], [76, 22.9], [76, 32], [61.4, 32], [61.4, 25.9]]]] } };
    s.layers.push({ id: "beyond", type: "fill", source: "beyond", paint: { "fill-color": "#a39176" } }); }
  s.layers.push({ id: "b-plain", type: "raster", source: "plain", layout: vis(baseId === "plain"), paint: { "raster-resampling": "nearest", "raster-fade-duration": 0 } });
  for (const k of bases()) { if (k === "plain") continue; const b = BASES[k], ph = k === "photo";
    s.sources["b-" + k] = { type: "raster", tiles: b[1], tileSize: 256, maxzoom: ph ? M.photo_zoom[1] : 18, ...(ph ? { minzoom: M.photo_zoom[0], bounds: M.bbox } : {}) };
    s.layers.push({ id: "b-" + k, type: "raster", source: "b-" + k, layout: vis(baseId === k || ph && baseId === "satellite") }); }      // Sentinel-2 sits under the detailed imagery and shows when that cannot load
  s.layers.sort((a, b) => (b.id === "b-photo") - (a.id === "b-photo") || 0); s.layers.sort((a, b) => (b.id === "beyond") - (a.id === "beyond")); s.layers.sort((a, b) => (b.id === "bg") - (a.id === "bg"));
  if (sst) { s.sources.sst = sst; s.layers.push({ id: "sst", type: "raster", source: "sst", paint: { "raster-opacity": .75 } }); }
  const R = (id, o, v) => s.layers.push({ id, type: "raster", source: id, layout: vis(v), paint: { "raster-resampling": "nearest", "raster-fade-duration": 0, "raster-opacity": o ? fade : 0 } });
  if (M.mode !== "synthetic") {                // carry the sea colour past the study box, kept clear of the Iranian and Indian shores
    s.sources.ocean = { type: "geojson", data: { type: "Polygon", coordinates: [[[56, 20], [68.8, 20], [68.8, 22.3], [68.72, 22.95], [68.42, 23.3], [68.36, 23.5], [68.2, M.bbox[1] + .012], [M.bbox[0], M.bbox[1] + .012], [M.bbox[0], 24.98], [60.4, 25.15], [59, 25.2], [56, 24], [56, 20]]] } };
    s.layers.push({ id: "ocean", type: "fill", source: "ocean", layout: vis(flood()), paint: { "fill-color": SEA, "fill-opacity": seaA() / 255 * fade, "fill-antialias": false } }); }
  if (M.mode !== "synthetic") { s.sources.dim = { type: "geojson", data: "data/dim.geojson" }; s.layers.push({ id: "dim", type: "fill", source: "dim", layout: vis(dark()), paint: { "fill-color": "#0a0f08", "fill-opacity": .5, "fill-antialias": false } }); }
  R("population", 1, on.population); R("fa", flip ? 0 : 1, flood()); R("fb", 0, false);
  s.layers.push({ id: "roads", type: "line", source: "roads", ...(M.share ? {} : { "source-layer": "roads" }), layout: { ...vis(on.roads), "line-cap": "round" }, paint: { "line-color": ["case", ["<=", ["get", "first_flood_level"], L + .001], "#ff3b2f", "#ffffff"], "line-width": ["interpolate", ["linear"], ["zoom"], 8, .8, 14, 3] } },
    ...(M.share ? [] : [{ id: "buildings", type: "fill", source: "buildings", "source-layer": "buildings", minzoom: 13, layout: vis(on.buildings), paint: { "fill-color": firstExpr, "fill-outline-color": "#3a2a2a" } }]),
    { id: "unitfill", type: "fill", source: "admin", paint: { "fill-opacity": 0 } },
    ...BOUNDS.map(([k, , w, c, dash]) => { s.sources["l-" + k] = { type: "geojson", data: `data/${k}.geojson` }; return { id: "l-" + k, type: "line", source: "l-" + k, layout: { ...vis(on[k]), "line-join": "round" }, paint: { "line-color": dark() ? c : INK, "line-width": ["interpolate", ["linear"], ["zoom"], 5, w * .6, 11, w * 1.2], "line-opacity": k === "nation" || k === "province" ? ["interpolate", ["linear"], ["zoom"], 7, .9, 9, .4] : .85, ...(dash ? { "line-dasharray": dash } : {}) } }; }),
    { id: "unit", type: "line", source: "admin", filter: ["==", ["get", "unit_id"], unit], paint: { "line-color": "#ffb020", "line-width": 3 } },
    { id: "facilities", type: "symbol", source: "facilities", layout: { ...vis(on.facilities), "icon-image": facIcon(L), "icon-size": ["interpolate", ["linear"], ["zoom"], 7, .4, 10, .65, 13, 1], "icon-allow-overlap": ["step", ["zoom"], false, 13.5, true], "symbol-sort-key": ["get", "first_flood_level"], "icon-padding": 0 } },
    { id: "places", type: "symbol", source: "places", filter: ["<=", ["get", "z"], ["zoom"]], layout: { ...vis(on.labels), "icon-image": ["concat", "t|", ["get", "k"], "|", ["get", "n"]], "symbol-sort-key": ["get", "z"], "icon-padding": 3 } });
  return s;
}
const BOUNDS = [["tehsil", "Tehsil boundaries", .7, "#e8e4c9", [3, 2]], ["district", "District boundaries", 1.1, "#f2e9b8"], ["province", "Provincial boundaries", 1.7, "#ffd166"], ["nation", "National boundary", 1.9, "#ffffff"]];
let fade = .92; const dark = () => baseId === "satellite" || baseId === "photo";
const view = () => on.confidence ? "confidence" : "depth", flood = () => on.flood || on.confidence;
const facIcon = L => ["concat", ["get", "type"], ["case", ["<=", ["get", "first_flood_level"], L + .001], "-wet", "-dry"]];
function icons(m) {
  m.on("styleimagemissing", ({ id }) => {
    if (id.startsWith("t|")) {                  // place names are drawn here, so no font server is needed
      if (m.hasImage(id)) return; const [, k, n] = id.split("|"), q = 3, sz = { city: 16, sea: 17, town: 13.5, unit: 12.5 }[k] || 12.5, sea = k === "sea", c = new OffscreenCanvas(8, 8).getContext("2d"), f = `${sea ? "italic 600" : k === "city" ? 800 : 650} ${sz * q}px 'Public Sans',sans-serif`;
      c.font = f; const w = Math.ceil(c.measureText(n).width) + 10 * q, h = Math.ceil(sz * 1.5) * q + (sea || k === "unit" ? 0 : 8 * q); c.canvas.width = w; c.canvas.height = h; c.font = f; c.textAlign = "center"; c.lineJoin = "round"; c.lineWidth = 3.4 * q; const d = dark() || sea;
      c.strokeStyle = d ? "#061a33d9" : "#ffffffe6"; c.fillStyle = sea ? "#bfe3fb" : k === "unit" ? (d ? "#ffe7b0" : "#7a4a00") : d ? "#fff" : INK; c.strokeText(n, w / 2, sz * 1.1 * q); c.fillText(n, w / 2, sz * 1.1 * q);
      if (!sea && k !== "unit") { c.beginPath(); c.arc(w / 2, h - 5 * q, 2.6 * q, 0, 7); c.lineWidth = 1.4 * q; c.strokeStyle = "#061a33"; c.fillStyle = "#fff"; c.fill(); c.stroke(); }
      m.addImage(id, c.getImageData(0, 0, w, h), { pixelRatio: q }); return;
    }
    const [t, s] = id.split("-"); if (!FAC[t] || m.hasImage(id)) return; const c = new OffscreenCanvas(44, 44).getContext("2d"), wet = s === "wet";
    c.beginPath(); c.arc(22, 22, 18, 0, 7); c.fillStyle = wet ? "#c1121f" : "#fff"; c.fill(); c.lineWidth = 3.5; c.strokeStyle = wet ? "#fff" : INK; c.stroke();
    c.fillStyle = wet ? "#fff" : INK; c.font = "800 22px 'Public Sans',sans-serif"; c.textAlign = "center"; c.fillText(FAC[t], 22, 30); m.addImage(id, c.getImageData(0, 0, 44, 44), { pixelRatio: 2 });
  });
}

/* ---- level changes: draw the new level in a hidden copy, then swap, so the map never blinks ---- */
let busy = false, want = null, front = "fa";
function showLevel(L) {
  want = L; if (busy || !map?.__ok) return; busy = true; want = null; const back = front === "fa" ? "fb" : "fa";
  for (const [id, p, v] of [["roads", "line-color", ["case", ["<=", ["get", "first_flood_level"], L + .001], "#ff3b2f", "#ffffff"]]]) map.setPaintProperty(id, p, v);
  map.setLayoutProperty("facilities", "icon-image", facIcon(L));
  const done = () => { map.off("sourcedata", chk); clearTimeout(T); map.setPaintProperty(back, "raster-opacity", fade); map.setPaintProperty(front, "raster-opacity", 0); map.setLayoutProperty(front, "visibility", "none"); front = back; busy = false; if (want !== null) showLevel(want); };
  const chk = e => { if (e.sourceId === back && map.isSourceLoaded(back) && e.tile !== undefined || e.sourceId === back && map.areTilesLoaded()) done(); };
  if (!flood()) { busy = false; return; }
  map.getSource(back).setTiles([url(view(), L)]); map.setLayoutProperty(back, "visibility", "visible"); const T = setTimeout(done, 2500); map.on("sourcedata", chk);
}
const redraw = () => { map.__ok = false; front = "fa"; busy = false; want = null; map.once("style.load", ready); map.setStyle(style(level), { diff: false }); if (map2) map2.setStyle(style(0), { diff: false }); legend(); foot(); };

function ready() { map.__ok = true; hash(); map.setFilter("unit", ["==", ["get", "unit_id"], unit]); if (want !== null) showLevel(want); }       // a level picked while the style was loading is drawn now

/* ---- panel ---- */
const row = (s, y) => SC.find(r => r.ssp === s.replace(" low confidence", "") && r.confidence === (/low/.test(s) ? "low" : "medium") && r.year === y);
const SSPS = ["SSP1-1.9", "SSP1-2.6", "SSP2-4.5", "SSP3-7.0", "SSP5-8.5", "SSP5-8.5 low confidence"], YEARS = [2030, 2040, 2050, 2060, 2070, 2080, 2090, 2100];
const lvl = r => r["level_" + est], val = r => r[{ low: "low_p17", median: "median_p50", high: "high_p83" }[est]], f2 = v => v.toFixed(2);
function picker() {
  const p = $("pick"); if (mode === "level") return;
  const yrs = `<div class="yrs">${YEARS.map(y => `<button data-y="${y}" aria-pressed="${y === pickY}">${y}</button>`).join("")}</div>`;
  const tr = (key, name, r, sel) => `<tr><td><button data-${key}="${name}" aria-pressed="${sel}">${name}</button></td><td>${f2(r.median_p50)} m</td><td>${f2(r.low_p17)} to ${f2(r.high_p83)}</td></tr>`;
  const head = k => `<table><tr><th>${k}</th><th>Median</th><th>Likely range</th></tr>`;
  const ests = `<div class="est">${[["low", "Low (17th)"], ["median", "Median"], ["high", "High (83rd)"]].map(([k, t]) => `<button data-e="${k}" aria-pressed="${k === est}">${t}</button>`).join("")}</div>`;
  p.innerHTML = mode === "year" ? yrs + head("Scenario") + SSPS.map(s => tr("s", s, row(s, pickY), s === pickS)).join("") + "</table>" + ests
    : `<select data-sel aria-label="Scenario">${SSPS.map(s => `<option ${s === pickS ? "selected" : ""}>${s}</option>`).join("")}</select>` + head("Year") + YEARS.map(y => tr("y", y, row(pickS, y), y === pickY)).join("") + "</table>" + ests;
}
function setLevel(L, from) {
  level = Math.min(ST.levels.at(-1), Math.max(0, Math.round(L * 10) / 10)); $("slider").value = Math.round(level * 10); $("tube").style.setProperty("--f", level / ST.levels.at(-1) * 100 + "%"); $("level").textContent = `${level.toFixed(1)} m`; $("aft").textContent = level ? `${level.toFixed(1)} m higher` : "Same level";
  const r = row(pickS, pickY), t = `${pickS} in ${pickY}: ${f2(val(r))} m, mapped at ${lvl(r).toFixed(1)} m.${/low/.test(pickS) ? " Low confidence: includes ice-sheet processes that cannot be ruled out." : ""}`;
  $("why2").textContent = from === "scenario" ? t : "Choose a row to set the water level.";
  $("why").innerHTML = from === "scenario" ? esc(t) : level ? `The sea stands <b>${level.toFixed(1)} m</b> above today's high tide.${when(level)}` : "Today's high tide. Blue land is already below it, mostly bare coastal flats and mangroves.";
  stats(); foot(); legend(); showLevel(level); hash();
}
function when(L) {                    // ties a hand-set level to the first decade an AR6 median reaches it
  const a = SSPS.slice(1, 5).map(s => [s, YEARS.find(y => row(s, y).median_p50 >= L - .05)]).filter(q => q[1]); if (!a.length) return " No medium-confidence AR6 median reaches this by 2100.";
  const b = a.sort((p, q) => p[1] - q[1])[0]; return ` AR6 reaches it earliest around ${b[1]}, under ${b[0]}.`;
}
const modes = () => document.querySelectorAll("#modes button").forEach(b => b.setAttribute("aria-pressed", b.dataset.mode === mode));
const useScenario = () => { picker(); setLevel(lvl(row(pickS, pickY)), "scenario"); };

const METRICS = { population: ["People", ""], buildings: ["Buildings", ""], facilities: ["Facilities", ""], roads_km: ["Roads", " km"], area_km2: ["Land flooded", " km²"], low_unconnected_km2: ["Low-lying, not connected", " km²"] };
const num = (v, m) => m.endsWith("km2") || m === "roads_km" ? NF.format(v < 10 ? +v.toFixed(1) : Math.round(v)) : NF.format(v > 10000 ? Math.round(v / 100) * 100 : v);
const g = m => ST.metrics[m]?.[unit], ix = () => Math.round(level * 10);
function stats() {
  const i = ix(), s = g(metric), [n, u] = METRICS[metric]; if (!s) return;
  const share = s.t ? s.v[i] / s.t * 100 : 0;
  $("big").innerHTML = `${num(s.v[i], metric)}${u} <small>${metric === "low_unconnected_km2" ? "low, not connected" : metric === "area_km2" ? "of land flooded" : (metric === "population" ? "people" : n.toLowerCase()) + " exposed"}</small>`;
  $("bigr").textContent = metric === "low_unconnected_km2" ? "Below the water level but behind higher ground." : `${share > 0 && share < .1 ? "Under 0.1" : share.toFixed(1)}% of the total. Range ${num(s.lo[i], metric)} to ${num(s.hi[i], metric)}${u}. At present high tide: ${num(s.v[0], metric)}${u}.${U(unit).share_mapped < .99 && metric !== "population" ? ` Totals cover the ${Math.round(U(unit).share_mapped * 100)}% of this tehsil nearest the sea; the rest is high ground.` : ""}`;
  $("rows").innerHTML = Object.entries(METRICS).filter(([m]) => g(m)).map(([m, [t, w]]) => { const x = g(m); return `<li><button data-m="${m}" aria-pressed="${m === metric}"><span>${t}</span><b>${num(x.v[i], m)}${w}</b>${m === "low_unconnected_km2" ? "" : `<small>${num(x.lo[i], m)} to ${num(x.hi[i], m)} of ${num(x.t, m)}${w}</small>`}</button></li>`; }).join("");
  const L = Object.entries(M.landcover).map(([c, t]) => [t, g(`landcover_${c}_km2`)]).filter(a => a[1] && a[1].t > 0).sort((a, b) => b[1].v[i] - a[1].v[i]);
  $("lc").innerHTML = L.map(([t, x]) => `<li><span>${t}</span><b>${num(x.v[i], "km2")} km²</b><i style="--w:${x.v[i] / x.t * 100}%"></i></li>`).join("") + `<li class="note">Bars show the share of each cover type that floods.</li>`;
  chart(); rank(); heads(); conf();
}
const people = (m, u, i = ix()) => num(ST.metrics[m][u].v[i], m);
function heads() {
  const i = ix(); $("heads").innerHTML = [["population", "people"], ["buildings", "buildings"], ["area_km2", "land under water"]].map(([m, t]) => { const x = g(m) && ST.metrics[m][0]; return `<div><span>${t[0].toUpperCase() + t.slice(1)}</span><b>${num(x.v[i], m)}${METRICS[m][1]}</b><small>${num(x.lo[i], m)} to ${num(x.hi[i], m)}, whole coast.${i ? ` ${num(x.v[i] - x.v[0], m)}${METRICS[m][1]} more than at today's high tide.` : ""}</small></div>`; }).join("");
}
function rank() {
  const i = ix(), x = ST.metrics[metric], top = ST.units.map((n, u) => [n, u, x[u]?.v[i] || 0]).slice(1).filter(q => q[2] > 0 && ADM.features.some(f => f.properties.unit_id === q[1])).sort((a, b) => b[2] - a[2]).slice(0, 8);
  $("rankh").textContent = top.length ? `Most exposed tehsils: ${METRICS[metric][0].toLowerCase()}` : ""; $("rank").innerHTML = top.map(([n, u, v]) => `<li><button data-u="${u}"><span>${esc(n)} <small>${esc(U(u).district)}</small></span><b>${num(v, metric)}${METRICS[metric][1]}</b><i style="--w:${v / top[0][2] * 100}%"></i></button></li>`).join("");
}
const U = u => ADM.features.find(f => f.properties.unit_id === u)?.properties || {};
function conf() {
  const i = ix(), a = ST.metrics.area_km2[0], l = a.lo[i], h = a.hi[i], mx = Math.max(h, 1), w = v => v / mx * 100;
  $("confnow").innerHTML = `At ${level.toFixed(1)} m, <b>${num(l, "km2")} km²</b> of land is likely flooded and <b>${num(h - l, "km2")} km²</b> is uncertain. The other ${num(a.t - h, "km2")} km² (${(100 * (1 - h / a.t)).toFixed(0)}% of the coastal tehsils) is likely dry.`;
  $("confbar").innerHTML = `<div class="b" role="img" aria-label="Likely against uncertain flooded area"><i style="width:${w(l)}%;background:${CONF.likely}"></i><i style="width:${w(h - l)}%;background:${CONF.maybe}"></i></div>`;
}
function pickUnit(u, go) {
  unit = u; $("unit").value = u; stats(); legend(); if (map.__ok) map.setFilter("unit", ["==", ["get", "unit_id"], u]); if (!go) return;
  const f = ADM.features.find(q => q.properties.unit_id === u); if (!f) return home(); const b = new maplibregl.LngLatBounds(); (function w(c) { typeof c[0] === "number" ? b.extend(c) : c.forEach(w); })(f.geometry.coordinates); map.fitBounds(b, { padding: { ...pad(), left: innerWidth > 860 && !$("panel").hidden ? 480 : pad().left } });
}
const home = () => { const b = M.bbox; map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: pad() }); };
const pad = () => innerWidth > 860 ? { left: 90, right: 30, top: 40, bottom: 60 } : { left: 56, right: 12, top: 30, bottom: 40 };
function chart() {
  const el = $("chart"), W = Math.floor(el.getBoundingClientRect().width), H = 130, s = g(metric), m = { l: 46, r: 16, t: 10, b: 24 }; if (!s || W < 60) return; if (W === chart.w && s === chart.s && ix() === chart.i) return; chart.w = W; chart.s = s; chart.i = ix(); const top = Math.max(...s.hi, ...s.v, 1e-9), n = s.v.length - 1;
  const x = i => m.l + i / n * (W - m.l - m.r), y = v => H - m.b - v / top * (H - m.t - m.b), path = a => a.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("");
  const k = v => v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : v >= 1e4 ? Math.round(v / 1e3) + "k" : NF.format(v < 10 ? +v.toFixed(1) : Math.round(v)), i = ix();
  el.setAttribute("viewBox", `0 0 ${W} ${H}`);
  el.innerHTML = `<path d="${path(s.hi)}${[...s.lo].map((_, j) => `L${x(n - j).toFixed(1)} ${y(s.lo[n - j]).toFixed(1)}`).join("")}Z" fill="#f7d3c0"/><path d="${path(s.v)}" fill="none" stroke="#c2410c" stroke-width="2.5"/>
  <path d="M${m.l} ${H - m.b}H${W - m.r}" stroke="${INK}"/><path d="M${x(i)} ${m.t}V${H - m.b}" stroke="${INK}" stroke-dasharray="3 3"/><circle cx="${x(i)}" cy="${y(s.v[i])}" r="5" fill="#c2410c" stroke="#fff" stroke-width="2"/>
  <g font-size="13" fill="#48607d">${[0, top].map(v => `<text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${k(v)}</text>`).join("")}${[0, 1, 2, 3, 4, 5].map(v => v * 10 <= n ? `<text x="${x(v * 10)}" y="${H - 6}" text-anchor="${v * 10 === n ? "end" : "middle"}">${v} m</text>` : "").join("")}</g>`;
}

/* ---- legend, frame, scale: shared by the screen map and the printed map ---- */
function legendBlocks() {                 // areas come from the statistics file; tests/agreement.js proves they match the coloured pixels
  const b = [], i = ix(), A = m => ST.metrics[m]?.[unit]?.v[i] ?? 0, a = ST.metrics.area_km2[unit], fl = A("landcover_80_km2");
  if (on.confidence) b.push([`Mapping confidence at ${level.toFixed(1)} m`, [[CONF.likely, "Likely flooded", a.lo[i]], [CONF.maybe, "Uncertain", a.hi[i] - a.lo[i]], [CONF.dry, "Likely dry", a.t - a.hi[i]], [FLAT, "Tidal flats and creeks", fl], [SEA, "Present sea"]]]);
  else if (on.flood) b.push([`Flooding at ${level.toFixed(1)} m`, [...DEPTH.map((d, k) => [d[1], d[2], A(`depth_${k + 1}_km2`)]), [null, "Land flooded", a.v[i]], [LOW, "Low, not connected", A("low_unconnected_km2")], [FLAT, "Tidal flats and creeks", fl], [SEA, "Present sea"]]]);
  if (on.population) b.push(["People per hectare", POP.map((c, i) => [c, [`Under ${M.pop_breaks[0]}`, ...M.pop_breaks.map((v, j) => j < 3 ? `${v} to ${M.pop_breaks[j + 1]}` : `Over ${v}`)][i]])]);
  if (on.buildings && !M.share && (map?.getZoom() ?? 0) >= 13) b.push(["Building first floods at", FIRST.map((f, i) => [f[1], ["0 to 0.5 m", "0.6 to 1 m", "1.1 to 2 m", "2.1 to 5 m", "Not by 5 m"][i]])]);
  return b;
}
const KM = v => v === undefined ? "" : NF.format(v > 0 && v < 10 ? +v.toFixed(1) : Math.round(v));
function legend() {
  const B = legendBlocks(); $("legt").innerHTML = B.length ? `${B[0][0]} <small>km²</small>` : "Legend"; $("legend").hidden = !B.length || $("legb").getAttribute("aria-pressed") === "false";
  $("legbody").innerHTML = B.map(([t, r], j) => `${j ? `<h3>${t}</h3>` : ""}<ul>${r.map(([c, n, v]) => c ? `<li><i style="background:${c}"></i>${n}<em>${KM(v)}</em></li>` : `<li class="sum"><span>${n}</span><em>${KM(v)}</em></li>`).join("")}</ul>`).join("") + `<p>Areas: ${esc(unit ? ST.units[unit] + " tehsil" : "whole coast")}.${on.buildings && !M.share && map && map.getZoom() < 13 ? " Zoom in to see buildings." : ""}</p>` + (on.facilities || on.roads ? `<p>${on.facilities && on.roads ? "Facilities and roads" : on.roads ? "Roads" : "Facilities"}: red floods at this level.${on.facilities ? " H hospital, C clinic, S school, K college, U university, P port." : ""}</p>` : ""); cards.fit?.();
}
const STEPS = [2, 1, .5, .25, .2, .1, .05, .02, .01, .005, .002, .001];
const deg = (v, ax, st) => `${Math.abs(v).toFixed(st >= 1 ? 0 : st >= .1 && st !== .25 ? 1 : st >= .01 ? 2 : 3)}°${ax === "x" ? (v < 0 ? "W" : "E") : v < 0 ? "S" : "N"}`;
function tickList(m, W, H) {
  const a = m.unproject([0, 0]), b = m.unproject([W, H]), out = [];
  for (const [ax, lo, hi, px, want] of [["x", a.lng, b.lng, W, 120], ["y", b.lat, a.lat, H, 90]]) {
    const st = [...STEPS].reverse().find(s => px / ((hi - lo) / s) >= want) || 2;
    for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) { const p = m.project(ax === "x" ? [v, a.lat] : [a.lng, v]); out.push([ax, ax === "x" ? p.x : p.y, deg(v, ax, st)]); }
  } return out;
}
function frame() {
  const c = $("map"), W = c.clientWidth, H = c.clientHeight, f = $("stage").querySelector("footer").offsetHeight, G = $("gauge").offsetWidth; if (!W) return;
  const o = c.getBoundingClientRect(), keep = [...document.querySelectorAll("#scale,#legend,#panel,#north,#toast,.maplibregl-ctrl-bottom-right,#split")].filter(e => !e.hidden && e.offsetWidth).map(e => { const r = e.getBoundingClientRect(); return [r.left - o.left - 6, r.top - o.top - 6, r.right - o.left + 6, r.bottom - o.top + 6]; });
  const free = (x0, y0, x1, y1) => !keep.some(([a, b, cc, d]) => x0 < cc && x1 > a && y0 < d && y1 > b), half = t => t.length * 3.6 + 4;     // a label is drawn only where nothing else sits
  $("ticks").innerHTML = `<g fill="#fff" stroke="#0a2236" stroke-width="3" paint-order="stroke" stroke-linejoin="round">` + tickList(map, W, H).map(([ax, p, t]) => ax === "x"
    ? p < G + 24 || p > W - 24 ? "" : [[0, 7, 19], [H - f, -7, -11]].filter(([y, , oo]) => free(p - half(t), Math.min(y, y + oo - 12), p + half(t), Math.max(y, y + oo + 3))).map(([y, d, oo]) => `<path d="M${p} ${y}v${d}" stroke="#fff" stroke-width="2"/><text x="${p}" y="${y + oo}" text-anchor="middle">${t}</text>`).join("")
    : p < 40 || p > H - f - 30 ? "" : [[G, 7, 20], [W, -7, -11]].filter(([x, , oo]) => free(Math.min(x, x + oo - 10), p - half(t), Math.max(x, x + oo + 4), p + half(t))).map(([x, d, oo]) => `<path d="M${x} ${p}h${d}" stroke="#fff" stroke-width="2"/><text transform="translate(${x + oo} ${p})rotate(-90)" text-anchor="middle">${t}</text>`).join("")).join("") + "</g>";
  const [px, km] = bar(map, W, H); $("scale").firstChild.style.width = px + "px"; $("scale").lastChild.innerHTML = `<b>0</b><b>${km / 2}</b><b>${km} km</b>`;
  const z = map.getZoom() >= 13; if (z !== frame.z) { frame.z = z; legend(); }
}
function bar(m, W, H) { const a = m.unproject([0, H / 2]), b = m.unproject([100, H / 2]), km = a.distanceTo(b) / 1000; const n = [.1, .2, .5, 1, 2, 5, 10, 20, 50, 100].filter(v => v / km * 100 <= Math.min(170, W / 3)).pop() || .1; return [n / km * 100, n]; }
const titleText = () => `${M.mode === "synthetic" ? "Synthetic test coast" : "Coast of Pakistan"}: ${on.confidence ? "mapping confidence" : "flooding"} at ${level.toFixed(1)} m above present high tide`;
function foot() { if (!M) return; $("ftitle").textContent = titleText() + "."; $("ftitle").title = $("ftitle").textContent; $("credit").textContent = BASES[baseId][2] || "No background imagery."; $("src").textContent = `${M.short || M.sources} Built ${M.built}. Screening level only, not for design, navigation or evacuation.`; }

/* ---- compare ---- */
let cut = .5;
function place() { $("map2").style.clipPath = `inset(0 ${(1 - cut) * 100}% 0 0)`; $("split").style.left = cut * 100 + "%"; $("split").setAttribute("aria-valuenow", Math.round(cut * 100)); }
function compare() {
  const b = $("swipeb"), go = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", go); $("map2").hidden = $("split").hidden = !go;
  if (go) { map2 = new maplibregl.Map({ container: "map2", style: style(0), center: map.getCenter(), zoom: map.getZoom(), interactive: false, attributionControl: false, dragRotate: false }); icons(map2); place(); } else { map2.remove(); map2 = null; }
}

/* ---- popup ---- */
async function info(e) {
  if (map.getSource("places") === undefined) return; const pop = new maplibregl.Popup({ maxWidth: "300px" }).setLngLat(e.lngLat).setHTML("Reading").addTo(map), { lng, lat } = e.lngLat, n = 2 ** zmax;
  const fx = (lng + 180) / 360 * n, fy = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n, i = (Math.floor(fy % 1 * 256) * 256 + Math.floor(fx % 1 * 256)) * 4;
  const [a, b] = await Promise.all(["flood", "population"].map(k => pixels(k, zmax, Math.floor(fx), Math.floor(fy)))); if (!a || !a[i + 3]) { pop.remove(); return say("Outside the study area. Click on the coast between Jiwani and Sir Creek."); }
  const p = decode(a, i); if (p.sea) return pop.setHTML("<h3>Present sea or tidal channel</h3>");
  const F = map.queryRenderedFeatures([[e.point.x - 4, e.point.y - 4], [e.point.x + 4, e.point.y + 4]], { layers: ["facilities", "buildings"].filter(l => map.getLayer(l)) })[0], U = map.queryRenderedFeatures(e.point, { layers: ["unitfill"] })[0]?.properties;
  const fl = v => v > ST.levels.at(-1) ? `Not by ${ST.levels.at(-1)} m` : `${(+v).toFixed(1)} m`, d = [["Ground above high tide", a[i] >= 254 ? "Over 9 m" : `${p.z.toFixed(1)} m`]];
  if (a[i] < 254) d.push(["Ground above mean sea level", `${(p.z + M.high_tide_above_msl_m).toFixed(1)} m`]);
  d.push(["First floods at", fl(Math.ceil(p.C * 10 - 1e-6) / 10)], [`At ${level.toFixed(1)} m`, { likely: "Likely flooded", maybe: "Uncertain", low: "Low-lying, not connected", dry: "Likely dry", flat: "Tidal flat or water body, under water", water: "Water body, not reached" }[confidence(p, level)]], ["People per hectare", b ? b[i + 1] * 256 + b[i + 2] : 0]);
  let h = `<h3>${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E</h3>`;
  if (F) h = `<h3>${F.layer.id === "buildings" ? `Building, ${Math.round(F.properties.area_m2)} m²` : esc(F.properties.name || F.properties.type)}</h3>` , d.splice(-3, 1, [F.layer.id === "buildings" ? "Building first floods at" : "Facility first floods at", fl(F.properties.first_flood_level)]);
  if (U) { const q = m => num(ST.metrics[m][U.unit_id].v[ix()], m); d.push([`People exposed, ${esc(U.name)}`, q("population")], [`Buildings exposed, ${esc(U.name)}`, q("buildings")]); }
  pop.setHTML(h + `<dl>${d.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>`);
}

const seen = () => { const c = $("map"), G = $("gauge").offsetWidth; return new maplibregl.LngLatBounds(map.unproject([G, c.clientHeight]), map.unproject([c.clientWidth, 0])); };      // the part not hidden by the gauge
/* ---- print layout: A4 landscape, 300 dpi ---- */
async function exportPNG() {
  const btn = $("print"); btn.disabled = true; say("Drawing the map. This takes a few seconds.");
  const S = 3508 / 1123, W = 1123, H = 794, m = { x: 46, y: 74, w: 800, h: 598 }, box = document.createElement("div"); box.style.cssText = `position:fixed;left:-5000px;top:0;width:${m.w}px;height:${m.h}px`; document.body.append(box);
  const pmx = new maplibregl.Map({ container: box, style: style(level), bounds: seen(), interactive: false, attributionControl: false, pixelRatio: S, fadeDuration: 0, canvasContextAttributes: { preserveDrawingBuffer: true } }); icons(pmx);
  try {
    await new Promise(r => { pmx.once("idle", r); setTimeout(r, 25000); }); await document.fonts.ready;
    const C = Object.assign(document.createElement("canvas"), { width: 3508, height: 2480 }), c = C.getContext("2d"); c.scale(S, S); c.fillStyle = "#fff"; c.fillRect(0, 0, W, H);
    const T = (t, x, y, f, al = "left", col = INK) => { c.font = `${f} 'Public Sans',sans-serif`; c.textAlign = al; c.fillStyle = col; c.fillText(t, x, y); };
    const wrap = (t, x, y, w, f, lh) => { c.font = `${f} 'Public Sans',sans-serif`; let l = ""; for (const q of t.split(" ")) { if (c.measureText(l + q).width > w) { T(l.trim(), x, y, f); y += lh; l = ""; } l += q + " "; } T(l.trim(), x, y, f); return y + lh; };
    T(M.title, 24, 32, "800 22px"); T(titleText(), 24, 53, "600 14px");
    c.drawImage(pmx.getCanvas(), m.x, m.y, m.w, m.h);
    if (M.mode === "synthetic") { c.save(); c.translate(m.x + m.w / 2, m.y + m.h / 2); c.rotate(-.3); T("SYNTHETIC TEST DATA", 0, 0, "800 64px", "center", "#b3401f40"); c.restore(); }
    c.strokeStyle = INK; c.lineWidth = 1.8; c.strokeRect(m.x, m.y, m.w, m.h); c.lineWidth = 1;
    for (const [ax, p, t] of tickList(pmx, m.w, m.h)) for (const e of [0, 1]) {
      c.beginPath(); if (ax === "x") { const y = m.y + e * m.h; c.moveTo(m.x + p, y); c.lineTo(m.x + p, y + (e ? 5 : -5)); c.stroke(); T(t, m.x + p, y + (e ? 16 : -8), "600 10px", "center"); }
      else { const x = m.x + e * m.w; c.moveTo(x, m.y + p); c.lineTo(x + (e ? 5 : -5), m.y + p); c.stroke(); c.save(); c.translate(x + (e ? 15 : -9), m.y + p); c.rotate(-Math.PI / 2); T(t, 0, 0, "600 10px", "center"); c.restore(); } }
    const X = m.x + m.w + 34, R = W - 22 - X; let y = m.y;                         // right column
    c.save(); c.translate(X + R / 2 - 20, y); T("N", 20, 14, "800 16px", "center"); c.beginPath(); c.moveTo(20, 18); c.lineTo(34, 60); c.lineTo(20, 51); c.closePath(); c.fill(); c.beginPath(); c.moveTo(20, 18); c.lineTo(6, 60); c.lineTo(20, 51); c.closePath(); c.fillStyle = "#fff"; c.fill(); c.lineWidth = 1.5; c.stroke(); c.restore(); y += 82;
    const bl = legendBlocks(), h = bl.reduce((s, b) => s + 30 + b[1].length * 23, 34) + (on.facilities ? 20 : 0); c.lineWidth = 2.5; c.strokeRect(X, y, R, h); let q = y + 24; T("LEGEND", X + 12, q, "800 15px");
    for (const [t, r] of bl) { q += 24; T(t, X + 12, q, "800 12.5px"); if (t.includes(" at ")) T(`km², ${unit ? ST.units[unit] : "whole coast"}`, X + R - 10, q, "600 10px", "right"); for (const [col, n, v] of r) { q += 23; if (col) { c.fillStyle = col; c.fillRect(X + 12, q - 13, 28, 16); c.lineWidth = 1.4; c.strokeRect(X + 12, q - 13, 28, 16); } else { c.lineWidth = 1; c.beginPath(); c.moveTo(X + 12, q - 16); c.lineTo(X + R - 10, q - 16); c.stroke(); } T(n, col ? X + 46 : X + 12, q, "700 11.5px"); if (v !== undefined) T(KM(v), X + R - 10, q, "700 11.5px", "right"); } q += 6; }
    if (on.facilities) T("Red markers: facility floods", X + 12, q + 18, "600 11.5px"); y += h + 26;
    const [px, km] = bar(pmx, m.w, m.h); c.lineWidth = 1.5; c.fillStyle = INK; c.fillRect(X, y, px / 2, 8); c.strokeRect(X, y, px, 8); T("0", X, y + 22, "700 11px"); T(String(km / 2), X + px / 2, y + 22, "700 11px", "center"); T(`${km} km`, X + px, y + 22, "700 11px", "center"); y += 50;
    const i = ix(), P = ST.metrics.population[unit], B = ST.metrics.buildings[unit], A = ST.metrics.area_km2[unit]; T(unit ? `Exposed, ${ST.units[unit]}` : "Exposed, whole coast", X, y, "800 12.5px"); y += 18;
    for (const [n, s, k] of [["People", P, "population"], ["Buildings", B, "buildings"], ["Land, km²", A, "area_km2"]]) { T(n, X, y, "600 12px"); T(num(s.v[i], k), X + R, y, "800 13px", "right"); T(`${num(s.lo[i], k)} to ${num(s.hi[i], k)}`, X + R, y + 14, "500 10.5px", "right"); y += 34; }
    let f = wrap(`Sources: ${M.sources} ${BASES[baseId][2]}`, m.x, m.y + m.h + 38, W - m.x - 24, "500 11px", 15);
    wrap(`Vertical reference: present high tide (MHHW) at Karachi, ${M.high_tide_above_msl_m} m above mean sea level. Map projection: Web Mercator, WGS 84. Data built ${M.built}; map printed ${new Date().toLocaleDateString("en-CA")}. Screening-level only. Excludes storm surge, waves, rivers, erosion, subsidence and sea walls narrower than the 30 m grid.${on.facilities ? " Markers: H hospital, C clinic, S school, K college, U university, P port; thinned where crowded." : ""}`, m.x, f, W - m.x - 24, "500 11px", 15);
    const blob = await new Promise(r => C.toBlob(r, "image/png")); $("shot").src = $("dl").href = URL.createObjectURL(blob); $("dl").download = `sea-level-${on.confidence ? "confidence" : "flooding"}-${level.toFixed(1)}m.png`; $("out").showModal();
  } finally { pmx.remove(); box.remove(); btn.disabled = false; 0; }
}

/* ---- search: towns, tehsils, facilities, or typed coordinates; runs on local data only ---- */
let IDX = [];
function lookup(t) {
  const c = t.match(/^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/); if (c) { let [a, b] = [+c[1], +c[2]]; if (a > b) [a, b] = [b, a]; return [{ n: `${a}°N, ${b}°E`, k: "Coordinates", p: [b, a], z: 13 }]; }
  t = t.trim().toLowerCase(); if (t.length < 2) return []; const s = n => { n = n.toLowerCase(); return n === t ? 0 : n.startsWith(t) ? 1 : n.includes(" " + t) ? 2 : n.includes(t) ? 3 : 9; };
  return IDX.map(q => [s(q.n), q]).filter(q => q[0] < 9).sort((a, b) => a[0] - b[0] || a[1].o - b[1].o).slice(0, 8).map(q => q[1]);
}
let found = [], pin;
function showHits() { const t = $("q").value; found = lookup(t); $("hits").hidden = t.trim().length < 2; $("hits").innerHTML = found.map((h, i) => `<li><button type="button" data-i="${i}"><span>${esc(h.n)}</span><small>${esc(h.k)}</small></button></li>`).join("") || `<li><p>No match on the coast. Try another spelling, or type lat, lon.</p></li>`; }
function goTo(h) { if (!h) return; $("hits").hidden = true; $("q").value = h.n; pin?.remove(); pin = null; if (h.u) return pickUnit(h.u, true); pin = new maplibregl.Marker({ color: "#d9480f" }).setLngLat(h.p).addTo(map); map.flyTo({ center: h.p, zoom: h.z }); }
function say(t) { const e = $("toast"); e.textContent = t; e.hidden = false; e.onclick = () => e.hidden = true; clearTimeout(say.t); say.t = setTimeout(() => e.hidden = true, 3500); }

/* ---- floating cards: dragged by the header, kept inside the free map area, remembered per browser ---- */
const cards = {
  sheet: () => matchMedia("(max-width: 699px)").matches,
  z: 6,
  area() { const st = $("stage"), f = st.querySelector("footer").offsetHeight; return { l: $("gauge").offsetWidth + 8, t: 8, r: st.clientWidth - 8, b: st.clientHeight - f - 8 }; },
  get(k) { try { return JSON.parse(localStorage.getItem("slr-pos-" + k)); } catch { return null; } },
  set(k, v) { try { v ? localStorage.setItem("slr-pos-" + k, JSON.stringify(v)) : localStorage.removeItem("slr-pos-" + k); } catch { } },
  put(el, x, y) {                          // keep the whole card inside the map area; a tall card scrolls instead of running under the footer
    const a = this.area(), w = el.offsetWidth; el.style.right = el.style.bottom = "auto";
    x = Math.round(Math.max(a.l, Math.min(x, a.r - w))); y = Math.round(Math.max(a.t, Math.min(y, a.b - 120)));
    el.style.maxHeight = Math.max(120, a.b - y) + "px"; y = Math.round(Math.max(a.t, Math.min(y, a.b - el.offsetHeight)));
    el.style.left = x + "px"; el.style.top = y + "px"; el.style.maxHeight = Math.max(120, a.b - y) + "px";
  },
  reset(el) { delete el.dataset.moved; el.style.left = el.style.top = el.style.right = el.style.bottom = el.style.maxHeight = ""; this.set(el.id, null); },
  later() { cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(() => { this.fit(); frame(); }); },     // after the card's content has settled
  front(el) { if (+el.style.zIndex !== this.z) el.style.zIndex = ++this.z; },
  hit(p, q) { const a = p.getBoundingClientRect(), b = q.getBoundingClientRect(); return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; },
  fit() {
    const st = $("stage"); if (!st) return; st.style.setProperty("--fh", st.querySelector("footer").offsetHeight + "px");
    for (const el of [$("panel"), $("legend")]) if (el.dataset.moved && !el.hidden && !(el.id === "panel" && this.sheet())) this.put(el, el.offsetLeft, el.offsetTop);
    const lg = $("legend"), pn = $("panel");     // the docked legend gives way to the card: it folds to its header rather than cover it
    if (!lg.dataset.moved && !lg.dataset.user && !lg.hidden && !pn.hidden) { if (!lg.classList.contains("shut") && this.hit(lg, pn)) this.shut(true, false); }
    const sc = $("scale"); st.classList.remove("scale-top"); if (!pn.hidden && !this.sheet() && this.hit(sc, pn)) { st.classList.add("scale-top"); if (this.hit(sc, pn) || this.hit(sc, lg)) st.classList.remove("scale-top"); }   // the scale bar moves to the top right while a card covers its corner
  },
  shut(v, user) { const lg = $("legend"); lg.classList.toggle("shut", v); $("legc").setAttribute("aria-expanded", !v); $("legc").setAttribute("aria-label", v ? "Expand the legend" : "Collapse the legend"); if (user) { lg.dataset.user = 1; try { localStorage.setItem("slr-legend-shut", v ? 1 : 0); } catch { } } if (lg.dataset.moved) this.put(lg, lg.offsetLeft, lg.offsetTop); },
  drag(el, grip) {
    const p = this.get(el.id); if (p && !(el.id === "panel" && this.sheet())) { el.dataset.moved = 1; requestAnimationFrame(() => this.put(el, p[0], p[1])); }
    el.addEventListener("pointerdown", () => this.front(el), true);
    grip.addEventListener("pointerdown", e => {
      if ((el.id === "panel" && this.sheet()) || e.button > 0 || e.target.closest("button,select,input,a,summary,svg#chart")) return;
      e.preventDefault(); e.stopPropagation(); const x0 = el.offsetLeft, y0 = el.offsetTop, cx = e.clientX, cy = e.clientY; let moved = false;
      try { grip.setPointerCapture(e.pointerId); } catch { } el.classList.add("dragging");
      const mv = q => { if (!moved && Math.hypot(q.clientX - cx, q.clientY - cy) < 3) return; moved = true; this.put(el, x0 + q.clientX - cx, y0 + q.clientY - cy); frame(); };
      const up = () => { grip.removeEventListener("pointermove", mv); grip.removeEventListener("pointerup", up); grip.removeEventListener("pointercancel", up); el.classList.remove("dragging"); if (moved) { el.dataset.moved = 1; this.set(el.id, [el.offsetLeft, el.offsetTop]); } };
      grip.addEventListener("pointermove", mv); grip.addEventListener("pointerup", up); grip.addEventListener("pointercancel", up);
    });
    grip.addEventListener("dblclick", e => { if (e.target.closest("button")) return; this.reset(el); this.fit(); frame(); });
  },
  init() {
    this.drag($("panel"), $("panel").querySelector(".grip")); this.drag($("legend"), $("legend").querySelector(".grip"));
    let s = null; try { s = localStorage.getItem("slr-legend-shut"); } catch { } if (s !== null) $("legend").dataset.user = 1;
    this.shut(s === null ? innerWidth < 1100 || innerHeight < 700 : s === "1", false);    // folded by default on small screens
    $("legc").onclick = () => this.shut(!$("legend").classList.contains("shut"), true);
    new ResizeObserver(() => { this.fit(); }).observe($("stage").querySelector("footer"));
    new ResizeObserver(() => { this.fit(); }).observe($("stage"));
    const ro = new ResizeObserver(() => this.later()); ro.observe($("panel")); ro.observe($("legend"));
    matchMedia("(max-width: 699px)").addEventListener?.("change", () => { const pn = $("panel"); if (this.sheet()) { pn.style.maxHeight = ""; } else if (pn.dataset.moved) { const p = this.get("panel"); if (p) this.put(pn, p[0], p[1]); } $("stage").classList.toggle("sheet", !pn.hidden && this.sheet()); });
  }
};

/* ---- the view lives in the address, so a link brings back the same map ---- */
const inner = window.self !== window.top;
function hash() { if (!map || inner) return; const c = map.getCenter(); try { history.replaceState(null, "", `#${map.getZoom().toFixed(2)}/${c.lat.toFixed(4)}/${c.lng.toFixed(4)}/${level.toFixed(1)}/${tab}`); } catch { } }

/* ---- why to believe it: measured checks, read from the files the pipeline wrote ---- */
function proof() {
  const c = M.calibration, x = M.crosscheck, f = v => v.toFixed(2), pc = v => (100 * v).toFixed(v > .995 ? 1 : 0) + "%"; let h = "";
  if (c?.cells) h += `<h3>1. Ground height on tidal land</h3><p>Satellite water records since 1984 show how often each mudflat is under water, and so how high it stands. FABDEM was compared with ${NF.format(c.cells)} such cells, then corrected. The scores come from 10 km squares hidden from the correction.</p><table><tr><th>Error</th><th>Before</th><th>After</th></tr><tr><td>Average</td><td>${f(c.bias_before)} m</td><td>${f(Math.abs(c.bias_after_cv))} m</td></tr><tr><td>Typical (RMSE)</td><td>${f(c.rmse_before)} m</td><td>${f(c.rmse_after_cv)} m</td></tr></table><p>Mangroves were not used in the correction. ${pc(c.mangrove_share_msl_to_hat)} of them now sit between mean sea level and the highest tide, where mangroves grow.</p>`;
  if (x) h += `<h3>2. A second elevation model</h3><p>The whole model was run again on DeltaDTM, which is corrected with satellite laser heights.</p><table><tr><th>Level</th><th>Likely flooded, confirmed</th><th>Likely dry, confirmed</th><th>Same flooded area</th></tr>${x.levels.map(r => `<tr><td>${r.level_m.toFixed(1)} m</td><td>${pc(r.likely_flooded_agree)}</td><td>${pc(r.likely_dry_agree)}</td><td>${pc(r.overlap)}</td></tr>`).join("")}</table><p>On low dry land the two differ by ${f(x.dry_land.median_m)} m in the middle case; two thirds of cells lie within ${f(x.dry_land.spread_68_m)} m of that. The RMSE is ${f(x.dry_land.rmse_m)} m.</p><p class="note">Both models start from the same radar survey, so they are not fully independent.</p>`;
  if (M.agreement) h += `<h3>3. The map and the numbers</h3><p>The coloured pixels of this map were measured and compared with the tables, for nine classes at five levels. The largest gap in any whole-coast class is ${(100 * M.agreement.worst).toFixed(1)}%.</p>`;
  h += `<h3>What it cannot tell you</h3><ul><li>Dry land keeps its original FABDEM error. No ground survey was available to test it widely.</li><li>${x ? "About 80 km² near the Rann of Kutch has no measured height. It is shown as uncertain." : "Some ground has no measured height."}</li><li>High tide is measured at Karachi and used for the whole coast, including Makran.</li><li>The level of the sea surface above the geoid is not known locally. An allowance of 0.30 m is in the confidence layer.</li><li>Storm surge, waves, rivers, erosion, sinking land and narrow sea walls are left out.</li><li>AR6 scenarios are for Karachi. Delta subsidence could make the relative rise larger.</li></ul>`;
  if (M.checks) h += `<h3>Automatic checks</h3><p>${M.checks.passed} of ${M.checks.total} passed on ${M.built}.</p>`;
  $("proof").innerHTML = h;
}

/* ---- start ---- */
async function start() {
  [M, ST, SC, ADM, FC, PL] = await Promise.all(["data/manifest.json", "data/stats.json", "data/scenarios.json", "data/admin.geojson", "data/facilities.geojson", "data/places.geojson"].map(json));
  zmax = M.flood_zoom?.[1] ?? 12; maplibregl.addProtocol("pmtiles", new pmtiles.Protocol().tile);
  // the shareable copy keeps its tiles in JSON files, {"z/x/y": base64 image}
  const packed = k => { const all = Promise.all(M.packs[k].map(json)).then(a => Object.assign({}, ...a)); return { getZxy: async (z, x, y) => { const t = (await all)[`${z}/${x}/${y}`]; return t && { data: Uint8Array.from(atob(t), c => c.charCodeAt(0)) }; } }; };
  for (const k of ["flood", "population", ...(M.photo ? ["photo"] : [])]) pm[k] = M.share ? packed(k) : new pmtiles.PMTiles(new URL(`data/${k}.pmtiles`, location.href).href);
  if (M.share) { baseId = "photo"; on.buildings = false; $("dl").hidden = true; document.querySelector("[data-tab=live]").hidden = true; RD = await json("data/main_roads.geojson"); }
  if (M.mode === "synthetic") { baseId = "plain"; $("banner").hidden = $("mark").hidden = false; $("banner").textContent = "Synthetic test data. This coast, its people and its places are fictional. Do not read it as a map of Pakistan."; }
  if (!bases().includes(baseId)) baseId = bases()[0];
  $("title").textContent = M.title;
  $("bases").innerHTML = bases().map(k => `<label class="tick"><input type="radio" name="base" value="${k}" ${k === baseId ? "checked" : ""}> ${BASES[k][0]}</label>`).join("");
  $("toggles").innerHTML = [["flood", "Flood depth"], ["confidence", "Mapping confidence"], ["population", "Population density"], ["buildings", "Buildings by first flood level"], ["roads", M.share ? "Main roads" : "Roads"], ["facilities", "Hospitals, schools, ports"], ...[...BOUNDS].reverse().map(q => [q[0], q[1]]), ["labels", "Place names"]].filter(([k]) => !(M.share && k === "buildings")).map(([k, t]) => `<label class="tick"><input type="checkbox" id="t-${k}" data-l="${k}" ${on[k] ? "checked" : ""}> ${t}</label>`).join("");
  const by = {}; ST.units.forEach((n, i) => { if (!i) return; const d = U(i).district; if (d !== undefined || ADM.features.some(f => f.properties.unit_id === i)) (by[d ? `${d}, ${U(i).province || ""}`.replace(/, $/, "") : "Units"] ??= []).push([n, i]); });
  $("unit").innerHTML = `<option value="0">${esc(ST.units[0])}</option>` + Object.entries(by).map(([d, a]) => `<optgroup label="${esc(d)}">${a.map(([n, i]) => `<option value="${i}">${esc(n)}</option>`).join("")}</optgroup>`).join("");
  IDX = [...ADM.features.map(f => ({ n: f.properties.name, k: `Tehsil, ${f.properties.district || ""}`, u: f.properties.unit_id, o: 0 })), ...PL.features.filter(f => f.properties.k !== "unit").map(f => ({ n: f.properties.n, k: f.properties.t || "Place", p: f.geometry.coordinates, z: f.properties.k === "city" ? 11 : 13, o: f.properties.z / 20 + 1 })), ...FC.features.filter(f => f.properties.name).map(f => ({ n: f.properties.name, k: f.properties.type, p: f.geometry.coordinates, z: 15, o: 3 }))];
  const top = ST.levels.at(-1), sl = $("slider"); sl.max = ST.levels.length - 1; $("marks").innerHTML = Array.from({ length: top + 1 }, (_, i) => `<span style="bottom:${i / top * 100}%">${i} m</span>`).join("");
  const h = inner ? [] : location.hash.slice(1).split("/"), ok = h.length >= 4 && h.slice(0, 4).every(v => isFinite(v) && v !== ""); if (ok) level = Math.min(top, Math.max(0, +h[3]));
  foot(); legend(); proof();                     // size the page before the map measures it
  const b = M.bbox, all = [[b[0], b[1]], [b[2], b[3]]]; map = new maplibregl.Map({ container: "map", style: style(level), ...(ok ? { center: [+h[2], +h[1]], zoom: +h[0] } : { bounds: all, fitBoundsOptions: { padding: pad() } }), maxBounds: [[b[0] - 2.5, b[1] - 2.6], [b[2] + 2.5, b[3] + 2.6]], minZoom: 5.2, maxZoom: 17, dragRotate: false, pitchWithRotate: false, touchPitch: false, attributionControl: false });
  map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation(); map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right"); icons(map);
  map.on("load", () => { map.resize(); frame(); ready(); if (ok && h[4] && h[4] !== "level") show(h[4]); }); const rm = new ResizeObserver(() => { map.resize(); map2?.resize(); frame(); }); rm.observe($("maps")); map.on("move", () => { frame(); map2?.jumpTo({ center: map.getCenter(), zoom: map.getZoom() }); }); map.on("moveend", hash); map.on("resize", frame); map.on("click", info); map.getCanvas().style.cursor = "crosshair";
  sl.oninput = e => { stop(); mode = "level"; setLevel(e.target.value / 10); }; $("unit").onchange = e => pickUnit(+e.target.value, true); $("rows").onclick = e => { const x = e.target.closest("[data-m]"); if (x) { metric = x.dataset.m; stats(); } }; $("rank").onclick = e => { const x = e.target.closest("[data-u]"); if (x) pickUnit(+x.dataset.u, true); };
  let timer; const stop = () => { clearInterval(timer); timer = null; $("play").textContent = "Play the rise"; $("play").setAttribute("aria-pressed", false); };
  $("play").onclick = () => { if (timer) return stop(); mode = "level"; if (level >= top) setLevel(0); $("play").textContent = "Stop"; $("play").setAttribute("aria-pressed", true); timer = setInterval(() => { if (level >= top) return stop(); if (!busy) setLevel(level + .1); }, 450); };
  $("modes").onclick = e => { if (!e.target.dataset.mode) return; stop(); mode = e.target.dataset.mode; modes(); useScenario(); };
  $("pick").onclick = e => { const d = e.target.closest("button")?.dataset; if (!d) return; stop(); if (d.y) pickY = +d.y; if (d.s) pickS = d.s; if (d.e) est = d.e; useScenario(); }; $("pick").onchange = e => { if ("sel" in e.target.dataset) { pickS = e.target.value; useScenario(); } };
  const water = k => { on.flood = k === "flood"; on.confidence = k === "confidence"; for (const q of ["flood", "confidence"]) $("t-" + q).checked = on[q]; };
  $("toggles").onchange = e => { const k = e.target.dataset.l; on[k] = e.target.checked; if (k === "flood" || k === "confidence") { water(on[k] ? k : ""); redraw(); return; } for (const m of [map, map2]) if (m && k !== "population") m.setLayoutProperty(k === "labels" ? "places" : BOUNDS.some(q => q[0] === k) ? "l-" + k : k, "visibility", on[k] ? "visible" : "none"); if (k === "population") redraw(); legend(); };
  $("fade").oninput = e => { fade = e.target.value / 100; map.setPaintProperty(front, "raster-opacity", fade); };
  $("bases").onchange = e => { baseId = e.target.value; redraw(); }; $("swipeb").onclick = compare; $("print").onclick = exportPNG; $("close").onclick = () => $("out").close(); $("home").onclick = () => { pickUnit(0); home(); };
  const pops = [...document.querySelectorAll("[data-pop]")], shut = x => pops.forEach(q => { const v = q === x && $(q.dataset.pop).hidden; $(q.dataset.pop).hidden = !v; q.setAttribute("aria-expanded", v); });
  pops.forEach(q => q.onclick = () => shut(q)); document.addEventListener("pointerdown", e => { if (!e.target.closest("#top")) shut(); if (!e.target.closest("#find")) $("hits").hidden = true; }); document.addEventListener("keydown", e => { if (e.key === "Escape") { shut(); $("hits").hidden = true; } });
  $("q").oninput = showHits; $("q").onfocus = () => $("q").value && showHits(); $("find").onsubmit = e => { e.preventDefault(); showHits(); goTo(found[0]); }; $("hits").onclick = e => { const x = e.target.closest("[data-i]"); if (x) goTo(found[+x.dataset.i]); };
  if (inner) $("share").hidden = true; $("share").onclick = async () => { hash(); try { await navigator.clipboard.writeText(location.href); say("Link copied. It opens this same view."); } catch { say("Copy the address bar: it opens this same view."); } };
  const sp = $("split"); sp.onpointerdown = e => { sp.setPointerCapture(e.pointerId); sp.onpointermove = q => { const r = $("maps").getBoundingClientRect(); cut = Math.min(.97, Math.max(.03, (q.clientX - r.left) / r.width)); place(); }; }; sp.onpointerup = () => sp.onpointermove = null; sp.onkeydown = e => { if (/Left|Right/.test(e.key)) { cut = Math.min(.97, Math.max(.03, cut + (e.key === "ArrowLeft" ? -.03 : .03))); place(); } };
  function show(t) {
    if (![...$("rail").children].some(q => q.dataset.tab === t)) return; tab = t; for (const q of $("rail").children) q.setAttribute("aria-selected", q.dataset.tab === t); document.querySelectorAll("#inner section").forEach(q => q.hidden = q.dataset.for !== t); $("ptitle").textContent = document.querySelector(`#inner section[data-for="${t}"] h2`)?.textContent || ""; $("inner").scrollTop = 0; fold(false);
    const c = t === "conf"; if (c !== on.confidence && (c || !on.flood)) { water(c ? "confidence" : "flood"); redraw(); }
    if (t === "scenario") { if (mode === "level") mode = "year"; modes(); useScenario(); } if (t === "exposure") chart(); if (t === "live") window.loadLive?.(); hash();
  }
  const fold = v => { $("panel").hidden = v; $("stage").classList.toggle("sheet", !v && cards.sheet()); cards.later(); };
  $("rail").onclick = e => { const t = e.target.closest("[data-tab]")?.dataset.tab; if (t) t === tab && !$("panel").hidden ? fold(true) : show(t); }; $("fold").onclick = () => fold(true);
  $("legb").onclick = e => { const v = $("legend").hidden; $("legend").hidden = !v; e.currentTarget.setAttribute("aria-pressed", v); cards.later(); };
  const ph = () => $("q").placeholder = innerWidth < 500 ? "Town or tehsil" : "Enter a town or tehsil"; ph(); addEventListener("resize", ph);
  $("srcb").onclick = e => { const v = $("src").hidden; $("src").hidden = !v; e.currentTarget.setAttribute("aria-expanded", v); e.currentTarget.textContent = v ? "Hide sources" : "Sources"; };
  cards.init(); fold($("panel").hidden);
  window.addEventListener("hashchange", () => { const q = location.hash.slice(1).split("/"); if (q.length < 4 || !q.slice(0, 4).every(v => isFinite(v) && v !== "")) return; if (q[4] && q[4] !== tab) show(q[4]); if (Math.abs(+q[3] - level) > .04) { mode = "level"; setLevel(+q[3]); } const c = map.getCenter(); if (Math.abs(c.lat - q[1]) > 1e-3 || Math.abs(c.lng - q[2]) > 1e-3 || Math.abs(map.getZoom() - q[0]) > .01) map.jumpTo({ center: [+q[2], +q[1]], zoom: +q[0] }); });
  new ResizeObserver(() => ST && chart()).observe($("chart")); setLevel(level);
  let seen = ok; try { seen ||= localStorage.getItem("slr-seen"); } catch { } if (!seen) $("hello").showModal(); $("go").onclick = () => { $("hello").close(); try { localStorage.setItem("slr-seen", 1); } catch { } };
}
start().catch(e => { $("banner").hidden = false; $("banner").textContent = "The viewer could not load its data. Open it with START_VIEWER, not by double-clicking index.html. " + e.message; console.error(e); });
