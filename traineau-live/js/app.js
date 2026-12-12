import { C } from './cities.js';

const H = 3600e3, MIN = 60e3, R = Math.PI / 180;
const $ = id => document.getElementById(id);
const set = (el, v) => { if (el.textContent !== v) el.textContent = v; };

const CITIES = C.map(([n, c, lat, lon, tz, w]) => ({ n, c, lat, lon, tz, w: !!w, label: `${n}, ${c}` }));
const byLabel = new Map(CITIES.map(c => [c.label.toLowerCase(), c]));
const byName = new Map(CITIES.map(c => [c.n.toLowerCase(), c]));
const CUSTOM = 'Ma maison (choisie sur la carte)';
$('cities').innerHTML = CITIES.map(c => `<option value="${c.label}"></option>`).join('');
const findCity = v => { const k = v.trim().toLowerCase(); return byLabel.get(k) || byName.get(k) || byName.get(k.split(',')[0].trim()) || null; };

const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const two = n => String(n).padStart(2, '0');
const hm = (t, tz) => { const d = new Date(t + tz * H); return `${d.getUTCHours()} h ${two(d.getUTCMinutes())}`; };
const longDate = (t, tz) => { const d = new Date(t + tz * H); return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${hm(t, tz)}`; };
const dur = ms => {
  const s = Math.floor(Math.max(0, ms) / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
  if (d) return `${d} j ${h} h`;
  if (h) return `${h} h ${two(m)} min`;
  return `${m} min ${two(s % 60)} s`;
};
const km = (a, b) => {
  const x = Math.sin((b.lat - a.lat) * R / 2) ** 2 + Math.cos(a.lat * R) * Math.cos(b.lat * R) * Math.sin((b.lon - a.lon) * R / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
};
const fmtN = n => Math.round(n).toLocaleString('fr-FR');

// ---------- settings ----------
const KEY = 'traineau-live-v1';
const defDate = () => { const d = new Date(); return `${d.getMonth() === 11 && d.getDate() > 26 ? d.getFullYear() + 1 : d.getFullYear()}-12-25`; };
let saved = null;
try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
let cfg = Object.assign({ city: 'Paris, France', date: defDate(), time: '03:00', custom: null }, saved || {});
if (cfg.city !== CUSTOM && !findCity(cfg.city)) cfg.city = 'Paris, France';
if (cfg.city === CUSTOM && !cfg.custom) cfg.city = 'Paris, France';

// ---------- map ----------
const map = L.map('map', { zoomControl: true, worldCopyJump: false, minZoom: 1, maxZoom: 9, maxBounds: [[-85, -220], [85, 220]], zoomSnap: 0.25 });
// World outlines (Natural Earth via world-atlas) are served with the site, so the map needs no image from another site.
map.createPane('base').style.zIndex = 300;
const topo = await fetch('data/world-110m.json').then(r => r.json());
// Countries one by one: merging them would join the rings cut at the date line into stripes across the map.
// A ring that jumps from +180° to -180° (Russia, Fiji) is unwrapped so it stays continuous instead of crossing the whole map.
const unwrap = ring => { let off = 0; return ring.map((p, i) => { if (i) { const d = p[0] - ring[i - 1][0]; if (d > 180) off -= 360; else if (d < -180) off += 360; } return [p[0] + off, p[1]]; }); };
const countries = topojson.feature(topo, topo.objects.countries).features.filter(f => f.id !== '010').map(f => { // no Antarctica
  const g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  return { ...f, geometry: { type: 'MultiPolygon', coordinates: polys.map(rings => rings.map(unwrap)) } };
});
L.geoJSON(countries, {
  pane: 'base', interactive: false, style: { color: '#3c5bb0', weight: 0.8, fillColor: '#1b2c66', fillOpacity: 1 }
}).addTo(map);
map.attributionControl.addAttribution('Contours <a href="https://www.naturalearthdata.com/">Natural Earth</a>');
map.createPane('night').style.zIndex = 350;
let zooming = false;
map.on('zoomstart', () => { zooming = true; }).on('zoomend', () => { zooming = false; });
const worldView = () => { map.stop(); map.fitBounds([[-50, -170], [72, 180]], { animate: false, paddingBottomRight: innerWidth > 900 ? [420, 0] : [0, 0] }); };
worldView();

const night = L.polygon([], { pane: 'night', stroke: false, fillColor: '#8fc8ff', fillOpacity: 0.16, interactive: false }).addTo(map);
const futureL = L.polyline([], { color: '#ffffff', weight: 2, opacity: 0.5, dashArray: '4 8', interactive: false }).addTo(map);
const glowL = L.polyline([], { color: '#ffc94d', weight: 10, opacity: 0.18, lineCap: 'round', interactive: false }).addTo(map);
const pastL = L.polyline([], { color: '#ffc94d', weight: 3.5, opacity: 1, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(map);
const stopLayer = L.layerGroup().addTo(map);

const SLEIGH = `<div class="halo"></div><svg viewBox="-36 -22 72 40" id="sleighsvg">
  <path d="M-30-4 l-4-8 M-31-8 l-5-2 M-33-11 l-2-4 M-28-5 l-1-8 M-28.5-9 l3-3" stroke="#c98b4f" stroke-width="1.8" fill="none" stroke-linecap="round"/>
  <ellipse cx="-20" cy="0" rx="8" ry="4.2" fill="#b0743a"/><circle cx="-28.5" cy="-3" r="3.4" fill="#b0743a"/><circle cx="-32" cy="-2" r="1.9" fill="#ff3347"/>
  <path d="M-24 3.5 l-2.5 6 M-16 3.5 l1.5 6" stroke="#8a5528" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M-12-1 Q-5-5 2-2" stroke="#ffc94d" stroke-width="1.1" fill="none"/>
  <circle cx="15" cy="-7" r="6" fill="#8b5a2b"/><circle cx="7" cy="-7" r="5.6" fill="#ff4d5e"/><circle cx="6" cy="-13.5" r="3.4" fill="#ffd9b3"/>
  <path d="M2.6-13.5 q3.4 7 6.8 0" fill="#fff"/><path d="M2.5-15.5 L7-23 L10-15.5Z" fill="#ff4d5e"/><circle cx="7" cy="-23" r="1.6" fill="#fff"/>
  <path d="M-1-4 H19 Q21 4 13 6.5 H3 Q-2 6.5 -1-4Z" fill="#ff4d5e" stroke="#9b1525" stroke-width=".8"/>
  <path d="M-3 10 H19 Q23 10 21 5.5" stroke="#ffc94d" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M3 6.5 V10 M14 6.5 V10" stroke="#ffc94d" stroke-width="1.3"/>
</svg>`;
const santa = L.marker([82, 172], { icon: L.divIcon({ className: 'santa', html: SLEIGH, iconSize: [72, 40], iconAnchor: [36, 20] }), zIndexOffset: 1000, keyboard: false }).addTo(map);
const HOUSE = '<div><svg viewBox="0 0 24 24" fill="#fff"><path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg></div>';
let homeMarker = null, stopMarkers = [];

// ---------- route ----------
let home, pts, Tu;
function build() {
  const [y, mo, d] = cfg.date.split('-').map(Number);
  const [hh, mm] = cfg.time.split(':').map(Number);
  if (cfg.city === CUSTOM) {
    home = { n: 'Chez toi', c: 'ta maison', lat: cfg.custom.lat, lon: cfg.custom.lon, tz: -new Date(y, mo - 1, d, hh, mm).getTimezoneOffset() / 60 };
  } else home = { ...findCity(cfg.city) };
  home.home = true;
  Tu = Date.UTC(y, mo - 1, d, hh, mm) - home.tz * H;

  // Slices of 15° of longitude from east to west; zigzag north/south inside each slice.
  const stops = CITIES.filter(c => c.w && c.n !== home.n).map(c => ({ ...c }));
  stops.push(home);
  const slices = [];
  for (const s of stops) { s.k = Math.max(0, Math.min(23, Math.floor((180 - s.lon) / 15))); (slices[s.k] ||= []).push(s); }
  const out = [];
  slices.forEach((g, k) => {
    if (!g) return;
    g.sort((a, b) => k % 2 ? a.lat - b.lat : b.lat - a.lat);
    const tk = Tu + (home.lon - (180 - 15 * k)) / 15 * H;
    g.forEach((s, i) => { s.t = tk + (i + 0.5) / g.length * H; out.push(s); });
  });
  const shift = Tu - home.t;
  out.forEach(s => { s.t += shift; });
  const a = out[0], z = out[out.length - 1];
  pts = [{ n: 'Pôle Nord', c: '', pole: 1, lat: 80, lon: Math.min(a.lon, 175), t: a.t - 50 * MIN }, ...out,
         { n: 'Pôle Nord', c: '', pole: 1, lat: 80, lon: Math.max(z.lon, -175), t: z.t + 50 * MIN }];

  stopLayer.clearLayers();
  stopMarkers = pts.map((p, j) => {
    if (p.home || j === 0 || j === pts.length - 1) return null;
    return L.circleMarker([p.lat, p.lon], { radius: 4, weight: 0, fillColor: '#ffffff', fillOpacity: 0.55 })
      .bindTooltip(`${p.n}, ${p.c}`, { className: 'lab', direction: 'top', offset: [0, -4] }).addTo(stopLayer);
  });
  if (homeMarker) homeMarker.remove();
  homeMarker = L.marker([home.lat, home.lon], { icon: L.divIcon({ className: 'homepin', html: HOUSE, iconSize: [40, 40], iconAnchor: [20, 46] }), zIndexOffset: 900 })
    .bindTooltip('Chez toi', { permanent: true, className: 'homelab', direction: 'top', offset: [0, -48] }).addTo(map);
  lastVisited = -1; lastLog = '';
  set($('setlabel'), `${cfg.city === CUSTOM ? 'Ma maison' : home.n} · ${d} ${['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'][mo - 1]} ·${hh} h ${two(mm)}`);
  setupSlider();
}

// ---------- time ----------
let mode = 'live', simT = 0, playing = false, speed = 600, tMin = 0, tMax = 1;
const slider = $('slider');
function setupSlider() {
  tMin = pts[0].t - H; tMax = pts[pts.length - 1].t + H;
  slider.max = Math.round((tMax - tMin) / MIN);
  if (mode === 'sim') simT = Math.min(Math.max(simT, tMin), tMax);
}
function setMode(m) {
  if (m === 'sim' && mode !== 'sim') simT = Math.min(Math.max(Date.now(), tMin), tMax);
  mode = m;
  $('live').setAttribute('aria-pressed', m === 'live'); $('simbtn').setAttribute('aria-pressed', m === 'sim');
  $('livebadge').classList.toggle('sim', m === 'sim'); set($('livetxt'), m === 'sim' ? 'Simulation' : 'En direct');
  if (m === 'live') setPlay(false);
}
function setPlay(p) {
  playing = p;
  $('playico').innerHTML = p ? '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>' : '<path d="M7 4l13 8-13 8z"/>';
  $('play').setAttribute('aria-label', p ? 'Pause' : 'Lire la tournée en accéléré');
}

function where(t) {
  const n = pts.length;
  if (t <= pts[0].t) return { lat: pts[0].lat, lon: pts[0].lon, i: -1 };
  if (t >= pts[n - 1].t) return { lat: pts[n - 1].lat, lon: pts[n - 1].lon, i: n - 1 };
  let i = 0;
  while (pts[i + 1].t <= t) i++;
  const a = pts[i], b = pts[i + 1], f = (t - a.t) / (b.t - a.t);
  return { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f, i };
}

function nightPoly(t) {
  const d = new Date(t);
  const doy = (t - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5;
  const dec = (-23.44 * Math.cos(2 * Math.PI * (doy + 10) / 365)) * R || 1e-4;
  const sunLon = (12 - (t / H) % 24) * 15;
  const p = [];
  for (let lon = -200; lon <= 200; lon += 4) p.push([Math.atan(-Math.cos((lon - sunLon) * R) / Math.tan(dec)) / R, lon]);
  const e = dec < 0 ? -85 : 85; // lit side: the page shows daylight as a soft glow over the night Earth
  return [...p, [e, 200], [e, -200]];
}

// ---------- tracker ----------
const MSGS = ['Rudolph a allumé son nez rouge.', 'Pause carottes pour les rennes !', 'Le Père Noël vérifie sa liste, deux fois.',
  'Encore une cheminée réussie. Ho ho ho !', 'Ici, tout le monde dort. Parfait !', 'Le traîneau accélère grâce à la magie de Noël.',
  'Petit nuage de neige droit devant.', 'Un biscuit croqué au passage. Miam !', 'Chut… on marche sur la pointe des pieds.',
  'La hotte est encore bien pleine.', 'Un verre de lait avalé en deux secondes.', 'Les rennes volent en formation parfaite.'];
const STATUS = ['En préparation', 'Décollage', 'En route', 'Tout près de chez toi', 'Livré chez toi', 'Tournée terminée'];
const segs = [...$('prog').children], lbls = [...$('proglbl').children];
let lastVisited = -1, lastLog = '', lastNight = 0, follow = false, lastSled = '';

function draw(t) {
  const P = where(t), n = pts.length, dep = pts[0].t, ret = pts[n - 1].t;
  const phase = t < dep ? 0 : t < dep + 10 * MIN ? 1 : t < home.t - H ? 2 : t < home.t ? 3 : t < ret ? 4 : 5;
  let visited = 0;
  for (let j = 1; j < n - 1; j++) if (pts[j].t <= t) visited = j;

  santa.setLatLng([P.lat, P.lon]);
  if (follow && !zooming) map.panTo([P.lat, P.lon], { animate: false });
  const cut = P.i < 0 ? 0 : P.i + 1;
  const done = pts.slice(0, cut).map(p => [p.lat, p.lon]);
  const cur = [P.lat, P.lon];
  pastL.setLatLngs(P.i < 0 ? [] : [...done, cur]); glowL.setLatLngs(pastL.getLatLngs());
  futureL.setLatLngs(P.i >= n - 1 ? [] : [cur, ...pts.slice(cut).map(p => [p.lat, p.lon])]);
  if (Math.abs(t - lastNight) > 60e3) { lastNight = t; night.setLatLngs(nightPoly(t)); }

  if (P.i >= 0 && P.i < n - 1) {
    const a = map.latLngToLayerPoint([pts[P.i].lat, pts[P.i].lon]), b = map.latLngToLayerPoint([pts[P.i + 1].lat, pts[P.i + 1].lon]);
    const ang = Math.max(-35, Math.min(35, Math.atan2(b.y - a.y, a.x - b.x) / R)).toFixed(0);
    const svg = document.getElementById('sleighsvg');
    if (svg && ang !== lastSled) { lastSled = ang; svg.style.transform = `rotate(${ang}deg)`; }
  }

  if (visited !== lastVisited) {
    lastVisited = visited;
    stopMarkers.forEach((m, j) => m && m.setStyle(j <= visited ? { radius: 5, fillColor: '#ffc94d', fillOpacity: 1 } : { radius: 4, fillColor: '#ffffff', fillOpacity: 0.55 }));
  }

  set($('status'), STATUS[phase]);
  set($('eta'), phase < 4 ? dur(home.t - t) : `${hm(home.t, home.tz)}`);
  set($('etasub'), phase === 0 ? `avant son arrivée chez toi · décollage dans ${dur(dep - t)}`
    : phase < 4 ? 'avant son arrivée chez toi' : 'Il est passé chez toi à cette heure-là');
  segs.forEach((s, j) => {
    const st = phase >= 5 || j < phase ? 'done' : j === phase ? 'now' : '';
    if (s.className !== st) s.className = st;
  });
  const segP = phase === 0 ? 0.15 : phase === 1 ? (t - dep) / (10 * MIN) : phase === 2 ? (t - dep - 10 * MIN) / (home.t - H - dep - 10 * MIN) : phase === 3 ? (t - home.t + H) / H : 1;
  segs[Math.min(phase, 4)].style.setProperty('--p', `${Math.max(8, Math.min(100, segP * 100)).toFixed(1)}%`);
  lbls.forEach((l, j) => { const b = j === Math.min(phase, 4); if (l.dataset.b !== String(b)) { l.dataset.b = b; l.innerHTML = b ? `<b>${l.textContent}</b>` : l.textContent; } });

  let w, nx = '';
  if (phase === 0) { w = 'Au Pôle Nord'; nx = 'Les lutins chargent le traîneau.'; }
  else if (phase === 5) { w = 'De retour au Pôle Nord'; nx = 'Rendez-vous l\'année prochaine !'; }
  else {
    const near = pts.find((p, j) => j > 0 && j < n - 1 && Math.abs(p.t - t) < 3 * MIN);
    const a = pts[P.i], b = pts[P.i + 1];
    w = near ? `Au-dessus de ${near.n}, ${near.c}` : `Entre ${a.n} et ${b.n}`;
    if (b) nx = b.pole ? `Retour au Pôle Nord dans ${dur(b.t - t)}` : `Prochain arrêt : ${b.home ? 'chez toi !' : `${b.n}, ${b.c}`} dans ${dur(b.t - t)}`;
  }
  set($('where'), w); set($('next'), nx);
  const frac = phase === 0 ? 0 : phase === 5 ? 1 : (t - dep) / (ret - dep);
  set($('gifts'), frac > 0.995 ? '2 milliards' : frac > 0.001 ? `${fmtN(frac * 2000)} M` : '0');
  const v = P.i >= 0 && P.i < n - 1 ? km(pts[P.i], pts[P.i + 1]) / ((pts[P.i + 1].t - pts[P.i].t) / 1000) : 0;
  set($('speed'), `${fmtN(v)} km/s`);
  set($('dist'), `${fmtN(km(P, home))} km`);
  set($('msg'), phase === 0 ? 'Les lutins emballent les derniers cadeaux. Rudolph s\'échauffe.'
    : phase === 1 ? 'Décollage ! Le traîneau quitte le Pôle Nord.'
    : phase === 2 ? MSGS[visited % MSGS.length]
    : phase === 3 ? 'Il arrive dans ta région. Vite au lit : il ne s\'arrête que si tout le monde dort !'
    : phase === 4 ? 'Les cadeaux sont sous ton sapin ! Le traîneau continue vers l\'ouest.'
    : 'Le Père Noël est rentré. Grosse sieste au Pôle Nord.');

  const lk = `${visited}|${home.n}`;
  if (lk !== lastLog) {
    lastLog = lk;
    const items = [];
    for (let j = visited; j >= 1 && items.length < 5; j--) {
      const p = pts[j];
      items.push(`<li class="${p.home ? 'home' : ''}">${p.home ? 'Chez toi' : `${p.n}, ${p.c}`}<span>livré à ${hm(p.t, p.tz)}, heure locale</span></li>`);
    }
    $('log').innerHTML = items.join('') || '<li>Pas encore de livraison<span>Le traîneau est au Pôle Nord</span></li>';
  }

  set($('clock'), `Chez toi : ${longDate(t, home.tz)}`);
  if (mode === 'sim' && document.activeElement !== slider) slider.value = Math.round((simT - tMin) / MIN);
}

// ---------- settings dialog ----------
const dlg = $('dlg');
const fill = () => { $('city').value = cfg.city; $('date').value = cfg.date; $('time').value = cfg.time; $('err').textContent = ''; };
$('openset').addEventListener('click', () => { fill(); dlg.showModal(); });
$('setup').addEventListener('submit', e => {
  e.preventDefault();
  const v = $('city').value;
  const c = v === CUSTOM ? null : findCity(v);
  if (v === CUSTOM ? !cfg.custom : !c) { $('err').textContent = 'Ville inconnue. Choisis-la dans la liste ou sur la carte.'; return; }
  if (!$('date').value || !$('time').value) { $('err').textContent = 'Il manque le jour ou l\'heure.'; return; }
  cfg.city = c ? c.label : CUSTOM; cfg.date = $('date').value; cfg.time = $('time').value;
  try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (err) {}
  dlg.close(); build();
});
$('pick').addEventListener('click', () => {
  dlg.close(); $('stage').classList.add('picking');
  if (follow) $('follow').click();
  $('stage').scrollIntoView({ behavior: 'smooth' });
});
map.on('click', e => {
  if (!$('stage').classList.contains('picking')) return;
  $('stage').classList.remove('picking');
  const ll = e.latlng.wrap();
  cfg.custom = { lat: +ll.lat.toFixed(3), lon: +ll.lng.toFixed(3) };
  fill(); $('city').value = CUSTOM; dlg.showModal();
});

// ---------- controls ----------
$('follow').addEventListener('click', () => {
  follow = !follow; $('follow').setAttribute('aria-pressed', follow);
  if (follow) { map.stop(); map.setView(santa.getLatLng(), 4, { animate: false }); }
});
$('world').addEventListener('click', () => { if (follow) $('follow').click(); worldView(); });
map.on('dragstart', () => { if (follow) $('follow').click(); });
$('live').addEventListener('click', () => setMode('live'));
$('simbtn').addEventListener('click', () => setMode('sim'));
$('play').addEventListener('click', () => { setMode('sim'); if (!playing && simT >= tMax) simT = tMin; setPlay(!playing); });
document.querySelectorAll('#speeds button').forEach(b => b.addEventListener('click', () => {
  speed = +b.dataset.s; document.querySelectorAll('#speeds button').forEach(x => x.setAttribute('aria-pressed', x === b));
}));
slider.addEventListener('input', () => { setMode('sim'); simT = tMin + slider.value * MIN; });
document.querySelectorAll('[data-jump]').forEach(b => b.addEventListener('click', () => {
  setMode('sim');
  const j = b.dataset.jump;
  const [y, mo, d] = cfg.date.split('-').map(Number);
  simT = j === 'dep' ? pts[0].t - 2 * MIN : j === 'near' ? home.t - H : j === 'home' ? home.t - MIN
    : Date.UTC(y, mo - 1, d - (+cfg.time.slice(0, 2) < 12 ? 1 : 0), 19, 0) - home.tz * H;
  simT = Math.min(Math.max(simT, tMin), tMax);
  if (!follow) $('follow').click();
}));

// ---------- snow ----------
const cv = $('snow'), cx = cv.getContext('2d');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let flakes = [];
function sizeSnow() {
  cv.width = cv.clientWidth; cv.height = cv.clientHeight;
  flakes = Array.from({ length: Math.round(cv.width / 18) }, () => ({ x: Math.random() * cv.width, y: Math.random() * cv.height, r: 0.6 + Math.random() * 1.8, v: 0.3 + Math.random() * 0.8, p: Math.random() * 6 }));
}
function snow() {
  cx.clearRect(0, 0, cv.width, cv.height); cx.fillStyle = 'rgba(255,255,255,.7)';
  for (const f of flakes) {
    f.y += f.v; f.p += 0.015; f.x += Math.sin(f.p) * 0.3;
    if (f.y > cv.height + 3) { f.y = -3; f.x = Math.random() * cv.width; }
    cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, 6.283); cx.fill();
  }
}
if (!reduce) { sizeSnow(); addEventListener('resize', sizeSnow); }

// ---------- start ----------
build();
if (!saved) { fill(); dlg.showModal(); }
let last = performance.now();
function frame(now) {
  const dt = now - last; last = now;
  if (playing) { simT += dt * speed; if (simT >= tMax) { simT = tMax; setPlay(false); } }
  draw(mode === 'live' ? Date.now() : simT);
  if (!reduce) snow();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
