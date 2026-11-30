"use strict";

const INDEX_FILE = "data/index.json";
const COASTLINE_FILE = "geo/ne_110m_coastline.geojson";
const AUTO_REFRESH_MS = 5 * 60 * 1000;
const PLAY_INTERVAL_MS = 700;

const state = {
  allMaps: [], maps: [], currentIndex: 0, data: null, coast: null,
  playing: false, colorbarMax: 100, requestToken: 0, generatedAt: null,
  intervalSeconds: null, atLatest: true
};
const el = id => document.getElementById(id);

function parseEpoch(value) { const date = new Date(value); return Number.isNaN(date.valueOf()) ? null : date; }
function formatEpoch(value, seconds = false) {
  const date = value instanceof Date ? value : parseEpoch(value);
  if (!date) return "Invalid epoch";
  return new Intl.DateTimeFormat("en-GB", {timeZone:"UTC",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:seconds?"2-digit":undefined,hour12:false}).format(date).replace(",", "") + " UTC";
}
function showMessage(text) { el("message").textContent = text; el("message").classList.toggle("is-hidden", !text); }
function setBusy(busy) { ["previous","next","play","time-slider"].forEach(id => el(id).disabled = busy || !state.maps.length); }

async function fetchJson(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

async function loadIndex({initial = false} = {}) {
  const previousEpoch = state.maps[state.currentIndex]?.epoch;
  const wasLatest = initial || state.atLatest || state.currentIndex === state.maps.length - 1;
  const index = await fetchJson(`${INDEX_FILE}?t=${Date.now()}`, {cache:"no-store"});
  if (!Array.isArray(index.maps) || !index.maps.length) throw new Error("The operational index contains no maps.");
  state.allMaps = index.maps.filter(item => parseEpoch(item.epoch)).sort((a,b) => parseEpoch(a.epoch)-parseEpoch(b.epoch));
  state.generatedAt = index.generated_at;
  state.intervalSeconds = index.interval_seconds;
  el("generated-at").textContent = index.generated_at ? formatEpoch(index.generated_at, true) : "—";
  applyWindow(previousEpoch, wasLatest);
  updateFreshness(index);
  if (initial || wasLatest || !state.data) await loadCurrentMap();
}

function applyWindow(preferredEpoch = null, forceLatest = false) {
  const hours = Number(el("time-window").value || 24);
  const latest = parseEpoch(state.allMaps.at(-1).epoch);
  const cutoff = latest.valueOf() - hours * 3600_000;
  state.maps = state.allMaps.filter(item => parseEpoch(item.epoch).valueOf() > cutoff);
  if (!state.maps.length) state.maps = [state.allMaps.at(-1)];
  if (forceLatest || !preferredEpoch) state.currentIndex = state.maps.length - 1;
  else {
    const target = parseEpoch(preferredEpoch)?.valueOf();
    let best = 0, distance = Infinity;
    state.maps.forEach((item, index) => { const d=Math.abs(parseEpoch(item.epoch).valueOf()-target); if(d<distance){distance=d;best=index;} });
    state.currentIndex = best;
  }
  state.atLatest = state.currentIndex === state.maps.length - 1;
  const slider = el("time-slider"); slider.max = Math.max(0, state.maps.length - 1); slider.value = state.currentIndex;
  updateWindowSummary(hours);
}

function updateWindowSummary(hours) {
  const first = state.maps[0], last = state.maps.at(-1);
  let text = `${state.maps.length} epochs · ${formatEpoch(first.epoch)} – ${formatEpoch(last.epoch)}`;
  let warning = false;
  if (state.intervalSeconds && state.maps.length > 1) {
    let gaps = 0;
    for (let i=1;i<state.maps.length;i++) if ((parseEpoch(state.maps[i].epoch)-parseEpoch(state.maps[i-1].epoch))/1000 > state.intervalSeconds*1.5) gaps++;
    if (gaps) { text += ` · ${gaps} data gap${gaps===1?"":"s"}`; warning = true; }
  }
  if (hours === 168 && state.allMaps.length === state.maps.length) text += " · full rolling index";
  el("window-summary").textContent = text; el("window-summary").classList.toggle("warning", warning);
}

function updateFreshness(index) {
  const latest = parseEpoch(index.last_epoch || state.allMaps.at(-1).epoch);
  const ageMinutes = latest ? Math.max(0, Math.round((Date.now()-latest)/60000)) : null;
  el("freshness").textContent = ageMinutes === null ? "Latest epoch unknown" : `Latest data: ${ageMinutes < 60 ? ageMinutes+" min" : (ageMinutes/60).toFixed(1)+" h"} old`;
}

async function loadCurrentMap() {
  const item = state.maps[state.currentIndex]; if (!item) return;
  const token = ++state.requestToken; setBusy(true); showMessage("");
  try {
    const data = await fetchJson(`data/${item.path}`);
    if (token !== state.requestToken) return;
    state.data = data; state.atLatest = state.currentIndex === state.maps.length - 1;
    el("time-slider").value = state.currentIndex;
    el("time-label").textContent = formatEpoch(item.epoch, true);
    el("map-position").textContent = `${state.currentIndex + 1} / ${state.maps.length}`;
    el("source-file").textContent = data.source_file || item.source_file || "—";
    const heights = data.grid?.height_km; el("reference-height").textContent = Array.isArray(heights) ? `${heights[0]} km` : (heights ?? "—");
    drawMap();
  } catch (error) { if (token === state.requestToken) showMessage(`Map could not be loaded: ${error.message}`); }
  finally { if (token === state.requestToken) setBusy(false); }
}

async function loadCoastlines() {
  try {
    const geo = await fetchJson(COASTLINE_FILE); const lon=[], lat=[];
    const add = coords => { for (const point of coords) {lon.push(point[0]);lat.push(point[1]);} lon.push(null);lat.push(null); };
    for (const feature of geo.features || []) {
      const g=feature.geometry; if(!g) continue;
      if(g.type==="LineString") add(g.coordinates);
      else if(g.type==="MultiLineString") g.coordinates.forEach(add);
      else if(g.type==="Polygon") g.coordinates.forEach(add);
      else if(g.type==="MultiPolygon") g.coordinates.forEach(poly=>poly.forEach(add));
    }
    state.coast={type:"scatter",mode:"lines",x:lon,y:lat,line:{color:"rgba(20,20,20,.82)",width:1},hoverinfo:"skip",showlegend:false};
    if(state.data) drawMap();
  } catch(error) { console.warn("Coastline overlay unavailable:", error); }
}

function drawMap() {
  const data=state.data; if(!data?.grid) return;
  const product=el("product").value, values=data[product];
  if(!values){showMessage(`${product.toUpperCase()} is not available for this epoch.`);return;}
  const mobile=window.innerWidth<=650, tec=product==="tec", unit=tec?"VTEC [TECU]":"RMS [TECU]";
  el("map-title").textContent=tec?"Global VTEC":"Global VTEC RMS"; el("epoch").textContent=formatEpoch(data.epoch,true);
  const traces=[{type:"heatmap",x:data.grid.longitude_deg,y:data.grid.latitude_deg,z:values,colorscale:tec?"Viridis":"YlOrRd",zmin:0,zmax:state.colorbarMax,zauto:false,zsmooth:false,connectgaps:false,colorbar:{title:{text:unit},thickness:mobile?11:18,len:mobile?.76:1,tickfont:{size:mobile?9:12}},hovertemplate:`Longitude: %{x:.1f}°<br>Latitude: %{y:.1f}°<br>${unit}: %{z:.1f}<extra></extra>`}];
  if(state.coast) traces.push(state.coast);
  Plotly.react("tec-map",traces,{xaxis:{title:{text:mobile?"":"Longitude [°]"},range:[-180,180],dtick:mobile?60:30,tickfont:{size:mobile?9:12},showgrid:true,gridcolor:"rgba(0,0,0,.13)",zeroline:false},yaxis:{title:{text:mobile?"":"Latitude [°]"},range:[-90,90],dtick:30,tickfont:{size:mobile?9:12},showgrid:true,gridcolor:"rgba(0,0,0,.13)",zeroline:false},margin:{l:mobile?42:70,r:mobile?50:100,t:8,b:mobile?36:60},plot_bgcolor:"white",paper_bgcolor:"white",uirevision:"tumion-map"},{responsive:true,displaylogo:false,displayModeBar:mobile?false:"hover"});
}

async function step(delta) { if(!state.maps.length)return; state.currentIndex=(state.currentIndex+delta+state.maps.length)%state.maps.length; await loadCurrentMap(); }
async function startPlayback() { if(state.playing)return; state.playing=true; el("play").textContent="❚❚ Pause"; el("play").setAttribute("aria-label","Pause animation"); while(state.playing){await step(1);await new Promise(resolve=>setTimeout(resolve,PLAY_INTERVAL_MS));} }
function stopPlayback(){state.playing=false;el("play").textContent="▶ Play";el("play").setAttribute("aria-label","Start animation");}

function setupControls(){
  el("previous").addEventListener("click",()=>step(-1)); el("next").addEventListener("click",()=>step(1));
  el("play").addEventListener("click",()=>state.playing?stopPlayback():startPlayback());
  el("time-slider").addEventListener("input",event=>{stopPlayback();state.currentIndex=Number(event.target.value);loadCurrentMap();});
  el("time-window").addEventListener("change",()=>{stopPlayback();applyWindow(null,true);loadCurrentMap();});
  el("product").addEventListener("change",event=>{const rms=event.target.value==="rms";state.colorbarMax=rms?10:100;el("colorbar-max").value=String(state.colorbarMax);el("custom-scale-label").classList.add("is-hidden");drawMap();});
  el("colorbar-max").addEventListener("change",event=>{const custom=event.target.value==="custom";el("custom-scale-label").classList.toggle("is-hidden",!custom);state.colorbarMax=custom?Number(el("colorbar-custom").value):Number(event.target.value);drawMap();});
  el("colorbar-custom").addEventListener("input",event=>{const value=Number(event.target.value);if(Number.isFinite(value)&&value>0){state.colorbarMax=value;drawMap();}});
  window.addEventListener("resize",()=>{clearTimeout(window.tumionResize);window.tumionResize=setTimeout(drawMap,150);});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stopPlayback();});
}

async function initialize(){
  setupControls(); setBusy(true);
  try { await loadIndex({initial:true}); loadCoastlines(); setInterval(()=>loadIndex().catch(error=>console.warn("Index refresh failed:",error)),AUTO_REFRESH_MS); }
  catch(error){showMessage(`TUMION initialization failed: ${error.message}`);el("freshness").textContent="No operational index";}
  finally{setBusy(false);}
}
window.addEventListener("DOMContentLoaded",initialize);
