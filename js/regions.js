// Blubberbucht – Reviere: alle 50 Level beginnt eine neue Gegend mit eigenen Farben, eigener Kulisse
// und einer Spezialblase, die dort besonders oft vorkommt (dieselben Arten wie sonst, keine zusätzliche Schwierigkeit).
'use strict';

const REGION_SIZE = 50;
// water: vier Farben von oben nach unten · sand: zwei Farben · ink: Farbe der Kulisse · art: Kulisse (400×200, Boden = 200)
const REGIONS = [
  { name: 'Blubberbucht', fav: 'lock', text: 'Hier hat alles angefangen.',
    water: ['#48c6f6', '#1f97de', '#1673c4', '#2f86c2'], sand: ['#cfb27a', '#e8cd93'], ink: '#0c4f94', art: '' },
  { name: 'Korallengarten', fav: 'algae', text: 'Fächer, Äste und Röhren in allen Farben – hier wuchert auch die Alge besonders gern.',
    water: ['#7fe3e0', '#2fb3cf', '#2a86c4', '#5a7fc0'], sand: ['#e0a98e', '#f5cfae'], ink: '#8a3a78',
    art: `<path d="M20 200 V120 M20 160 L-4 128 M20 150 L46 112 M46 112 V84" stroke-width="13"/><path d="M130 200 V150 M130 172 L108 146 M130 168 L154 134 M154 134 V112" stroke-width="10"/><path d="M286 200 V146 M286 174 L262 140 M286 160 L308 128" stroke-width="11"/><path class="f" d="M330 200 Q312 116 372 74 Q430 116 408 200Z"/><path class="f" d="M196 200 V160 q9 -9 18 0 V200Z M218 200 V140 q10 -10 20 0 V200Z"/>` },
  { name: 'Seegraswald', fav: 'algae', text: 'Zwischen meterhohen Halmen ist es grün und still.',
    water: ['#9be7b0', '#3fb596', '#1c8480', '#27807a'], sand: ['#9fae6a', '#c9cf92'], ink: '#0b5a4c',
    art: Array.from({ length: 15 }, (_, i) => { const x = 8 + i * 28, h = 90 + (i * 53) % 105, d = i % 2 ? 16 : -16; return `<path d="M${x} 200 C${x + d} ${200 - h * .35} ${x - d} ${200 - h * .7} ${x + d * .5} ${200 - h}" stroke-width="${7 + (i * 7) % 6}"/>`; }).join('') },
  { name: 'Perlenlagune', fav: 'pearl', text: 'Das Wasser glänzt wie Perlmutt, und Perlenblasen gibt es hier reichlich.',
    water: ['#f3d3f0', '#b69be6', '#7a84d6', '#8a8fd0'], sand: ['#e6cfd8', '#fbeef0'], ink: '#6a4fae',
    art: `<path class="f" d="M30 200 Q20 130 96 118 Q172 130 162 200Z"/><path d="M96 124 V196 M66 132 L80 196 M126 132 L112 196" stroke-width="4" class="cut"/><circle class="f" cx="212" cy="184" r="16"/><circle class="f" cx="244" cy="190" r="10"/><path class="f" d="M270 200 Q262 150 322 140 Q382 150 374 200Z"/><path d="M322 146 V196 M298 152 L310 196 M346 152 L334 196" stroke-width="4" class="cut"/>` },
  { name: 'Vulkanriff', fav: 'lock', text: 'Es blubbert und glüht. Pass auf deine Flossen auf!',
    water: ['#ffbf8a', '#d8697a', '#7a3f8a', '#5a3a70'], sand: ['#6a4658', '#9a6a6a'], ink: '#3c1f4c',
    art: `<path class="f" d="M10 200 L96 72 Q112 60 130 72 L216 200Z"/><path d="M100 72 Q92 40 112 22 M122 70 Q132 44 120 14" stroke-width="7" opacity=".5"/><path class="f" d="M206 200 L280 116 Q292 108 304 116 L390 200Z"/><path d="M290 112 Q282 88 296 70" stroke-width="6" opacity=".5"/>` },
  { name: 'Mondscheinbucht', fav: 'pearl', text: 'Nachts leuchtet die Bucht am schönsten.',
    water: ['#6f8fe0', '#3a56b0', '#22347e', '#2c3f84'], sand: ['#7a83b0', '#a8b0d6'], ink: '#101d56',
    art: `<path class="f" d="M-10 200 Q30 130 90 156 Q130 104 188 150 Q236 122 270 160 Q330 116 410 200Z"/><path d="M60 158 V112 M150 132 V84 M236 144 V104 M330 146 V96" stroke-width="5"/><circle class="f" cx="60" cy="106" r="9"/><circle class="f" cx="150" cy="78" r="10"/><circle class="f" cx="236" cy="98" r="8"/><circle class="f" cx="330" cy="90" r="10"/>` },
  { name: 'Schiffswrack', fav: 'lock', text: 'Ein alter Dreimaster liegt am Grund. Viele Blasen sind hier mit einem Schloss gesichert.',
    water: ['#7fd0c4', '#358f9c', '#1f5f7a', '#2c6478'], sand: ['#a08c62', '#cbb582'], ink: '#0e3a4c',
    art: `<g transform="rotate(-9 200 170)"><path class="f" d="M50 132 H352 Q344 196 288 208 H118 Q66 196 50 132Z"/><path d="M130 134 V32 M212 134 V10 M290 134 V48" stroke-width="8"/><path d="M96 62 H164 M172 42 H252 M260 76 H320" stroke-width="5"/><path d="M212 12 L130 34 M212 12 L290 50 M352 132 L392 104" stroke-width="3"/><path class="f" d="M176 48 H248 Q258 82 240 98 L226 88 L212 100 L196 88 L182 98 Q168 78 176 48Z" opacity=".75"/><circle class="cutf" cx="120" cy="162" r="8"/><circle class="cutf" cx="164" cy="166" r="8"/><circle class="cutf" cx="208" cy="168" r="8"/><circle class="cutf" cx="252" cy="166" r="8"/></g>` },
  { name: 'Eismeer', fav: 'ice', text: 'Brr! Zwischen den Eisbergen frieren besonders viele Blasen zu.',
    water: ['#e2f8ff', '#8fd4f2', '#4a9fd6', '#5fa8d6'], sand: ['#cfe6f5', '#ffffff'], ink: '#2f7fb8',
    art: `<path class="f" d="M-10 200 L20 96 L54 70 L84 112 L112 90 L150 200Z"/><path class="f" d="M160 200 L186 138 L212 116 L244 152 L262 200Z"/><path class="f" d="M270 200 L300 84 L334 52 L362 100 L384 82 L414 200Z"/><path d="M54 74 L44 130 L64 200 M334 58 L322 124 L346 200 M212 120 L206 200" stroke-width="3" class="cut"/>` },
  { name: 'Tiefsee', fav: 'pearl', text: 'Ganz unten ist es dunkel. Nur ein paar Laternen und deine Blasen leuchten noch.',
    water: ['#2c6aa8', '#173f7c', '#0b2352', '#0d2450'], sand: ['#26335e', '#45527e'], ink: '#4fd6e0',
    art: `<path d="M50 200 Q38 150 62 108 Q76 88 92 104 M150 200 V140 Q150 112 176 116 M262 200 Q276 156 254 120 Q246 100 228 112 M344 200 Q332 140 358 96" stroke-width="5" opacity=".6"/><circle class="f" cx="94" cy="110" r="9"/><circle class="f" cx="180" cy="120" r="8"/><circle class="f" cx="226" cy="118" r="8"/><circle class="f" cx="360" cy="90" r="10"/><circle class="f" cx="22" cy="52" r="3"/><circle class="f" cx="128" cy="40" r="3"/><circle class="f" cx="300" cy="30" r="4"/><circle class="f" cx="200" cy="66" r="3"/>` },
  { name: 'Versunkene Stadt', fav: 'algae', text: 'Säulen, Tore und Türme, längst von Algen überwachsen. Wer hat hier wohl gewohnt?',
    water: ['#8fe0c8', '#3aa39a', '#2a6a86', '#3a6f88'], sand: ['#b8a878', '#ddd0a0'], ink: '#174a5e',
    art: `<path class="f" d="M12 200 V92 H4 V80 H60 V92 H52 V200Z M84 200 V92 H76 V80 H132 V92 H124 V200Z M0 78 L68 40 L136 78Z"/><path class="f" d="M176 200 V126 Q210 84 244 126 V200 H226 V136 Q210 112 194 136 V200Z"/><path class="f" d="M276 200 V104 H268 V92 H324 V104 H316 V200Z M342 200 V146 L352 134 L364 150 L378 140 V200Z"/>` },
];
const regionIndex = L => { const k = Math.floor((Math.max(1, L) - 1) / REGION_SIZE); return k < REGIONS.length ? k : 1 + (k - REGIONS.length) % (REGIONS.length - 1); };
const regionOf = L => REGIONS[regionIndex(L)];
// ab Level 501 geht es wieder von vorn los: „Korallengarten II“ usw.
function regionName(L) {
  const k = Math.floor((Math.max(1, L) - 1) / REGION_SIZE), n = k < REGIONS.length ? 1 : 2 + Math.floor((k - REGIONS.length) / (REGIONS.length - 1));
  return regionOf(L).name + (n > 1 ? ' ' + (['', '', 'II', 'III', 'IV', 'V'][n] || n) : '');
}
const regionSVG = r => `<svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice" style="--ink:${r.ink}" aria-hidden="true">${r.art}</svg>`;
function regionCard(r) {
  return `<div class="region-card" style="background:linear-gradient(${r.water.slice(0, 3).join(',')} 80%, ${r.sand[0]} 81%, ${r.sand[1]})"><div class="region-art">${regionSVG(r)}</div></div>`;
}
// Hintergrund umschalten
function setRegion(L) {
  const r = regionOf(L), st = document.documentElement.style;
  r.water.forEach((c, i) => st.setProperty('--w' + (i + 1), c));
  st.setProperty('--s1', r.sand[0]); st.setProperty('--s2', r.sand[1]);
  const box = document.getElementById('region');
  if (box && box.dataset.r !== r.name) { box.dataset.r = r.name; box.innerHTML = r.art ? regionSVG(r) : ''; }
}
// Erster Besuch: Revier vorstellen, danach startet das Level. Liefert true, wenn das Fenster offen ist.
function regionIntro(L, go) {
  const k = Math.floor((L - 1) / REGION_SIZE);
  if (window.SIM || L !== save.level || k < 1 || k <= (save.region || 0)) return false;
  const first = !save.region && L % REGION_SIZE !== 1, r = regionOf(L);
  save.region = k; persist(); setRegion(L);
  showModal(`<div class="ribbon">${first ? 'Du bist hier:' : 'Neues Revier!'}</div>
    ${regionCard(r)}
    <h2>${regionName(L)}</h2>
    <p>${r.text}</p>
    ${first ? `<p class="small">Alle ${REGION_SIZE} Level erreichst du ab jetzt eine neue Gegend.</p>` : ''}
    <button class="btn green" data-act="go">Eintauchen</button>`, { go });
  if (!first) { Sfx.match(); confetti(); }
  return true;
}
