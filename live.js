"use strict";
/* Live conditions: read when the tab opens, again every hour it stays open, and at each new day. Fails visibly, never with old numbers. */
{
const PTS = [["Off Karachi", 24.6, 66.7], ["Off the Indus Delta", 23.7, 67.0]], dir = d => ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(d / 45) % 8];
const v = (x, u, n = 1) => x == null ? "no data" : `${x.toFixed(n)} ${u}`;
async function sea() {
  const q = `latitude=${PTS.map(p => p[1])}&longitude=${PTS.map(p => p[2])}&timezone=Asia%2FKarachi`;
  const [m, w] = await Promise.all([json(`https://marine-api.open-meteo.com/v1/marine?${q}&current=wave_height,wave_direction,wave_period,swell_wave_height,sea_surface_temperature`), json(`https://api.open-meteo.com/v1/forecast?${q}&current=wind_speed_10m,wind_direction_10m,wind_gusts_10m`)]);
  return `<div class="cards">${PTS.map((p, i) => { const a = m[i].current, b = w[i].current; return `<div>${p[0]}<br><b>${v(a.wave_height, "m")}</b> waves from ${dir(a.wave_direction)}, every ${v(a.wave_period, "s", 0)}<br>Swell ${v(a.swell_wave_height, "m")}. Water ${v(a.sea_surface_temperature, "°C")}<br>Wind ${v(b.wind_speed_10m, "km/h", 0)} from ${dir(b.wind_direction_10m)}, gusts ${v(b.wind_gusts_10m, "km/h", 0)}<br><small>Model time ${esc(a.time.replace("T", " "))}</small></div>`; }).join("")}</div><p class="note">Open-Meteo Marine and Forecast APIs.</p>`;
}
async function cyclones() {
  let j, when = "read just now"; try { j = await json("https://www.gdacs.org/gdacsapi/api/events/geteventlist/MAP?eventtypes=TC"); } catch { const f = await json("data/live.json"); j = f.cyclones; when = `read ${f.fetched}`; if (Date.now() - Date.parse(f.fetched_iso) > 36 * 36e5) throw Error("stale"); }
  const c = (j.features || []).filter(f => f.geometry?.type === "Point" && f.properties.eventtype === "TC" && String(f.properties.iscurrent) !== "false"), near = c.filter(f => { const [x, y] = f.geometry.coordinates; return x > 50 && x < 78 && y > 5 && y < 28; });
  const li = f => `<li>${esc(f.properties.name || f.properties.eventname)}, alert ${esc(f.properties.alertlevel)}</li>`;
  return (near.length ? `<b>${near.length} in the Arabian Sea</b><ul>${near.map(li).join("")}</ul>` : "None listed in the Arabian Sea.") + `<p class="note">${c.length} active worldwide. GDACS, ${esc(when)}. For warnings follow the Pakistan Meteorological Department.</p>`;
}
const put = (id, p, bad) => p().then(h => $(id).innerHTML = h).catch(() => $(id).textContent = bad);
let last = 0, timer;
window.loadLive = () => {
  if (Date.now() - last < 6e4) return; last = Date.now();
  put("sea", sea, "Open-Meteo could not be reached, so nothing is shown."); put("cyc", cyclones, "No cyclone feed newer than 36 hours. Check gdacs.org or the Pakistan Meteorological Department.");
  $("stamp").textContent = `Updated ${new Date().toLocaleString("en-GB")}. Refreshes every hour while open.`; clearInterval(timer); timer = setInterval(() => { last = 0; loadLive(); if ($("sst").checked) sstLayer(); }, 36e5);
};
function sstLayer() {                          // the MUR analysis is published about a day late, so ask for two days ago
  const d = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);
  sst = $("sst").checked ? { type: "raster", tiles: [`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/GHRSST_L4_MUR_Sea_Surface_Temperature/default/${d}/GoogleMapsCompatible_Level7/{z}/{y}/{x}.png`], tileSize: 256, maxzoom: 7 } : null;
  $("sstnote").textContent = sst ? `GHRSST MUR analysis for ${d}, 1 km, NASA GIBS. Warmer water is orange to red.` : ""; redraw();
}
$("sst").onchange = sstLayer;
}
