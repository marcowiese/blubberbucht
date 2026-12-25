// Blubberbucht – Aquarium einrichten: Deko für Muscheln 🐚.
// Muscheln gibt es nur für Siege ohne Booster (erstes Mal je Level: 1, schwer 2, extrem schwer 3; Tauchgang 2).
'use strict';

const SHELL = '<span class="shell">🐚</span>';
// w = Breite in % des Beckens · svg = 100×100, steht auf y = 100
const DECO = [
  { id: 'stein', name: 'Kiesel', price: 4, w: 17, svg: '<ellipse cx="34" cy="84" rx="28" ry="16" fill="#7f93a8"/><ellipse cx="70" cy="88" rx="22" ry="12" fill="#9fb0c2"/><ellipse cx="54" cy="70" rx="17" ry="12" fill="#b9c6d4"/><path d="M22 78 q8 -7 18 -4 M48 66 q6 -4 12 -2" stroke="#fff" stroke-width="3" opacity=".5" fill="none" stroke-linecap="round"/>' },
  { id: 'gras', name: 'Seegras', price: 5, w: 15, svg: '<g fill="none" stroke-linecap="round" stroke-width="8"><path d="M30 100 C14 76 44 60 28 26" stroke="#2fa35a"/><path d="M50 100 C68 70 34 48 54 8" stroke="#45c26e"/><path d="M70 100 C56 80 86 66 72 36" stroke="#2fa35a"/></g>' },
  { id: 'stern', name: 'Seestern', price: 6, w: 11, svg: '<polygon points="50,42 59,63 82,65 64,80 70,100 50,89 30,100 36,80 18,65 41,63" fill="#ff8f4a" stroke="#c4581c" stroke-width="4" stroke-linejoin="round"/><g fill="#ffd0a8"><circle cx="50" cy="60" r="3"/><circle cx="50" cy="75" r="3"/><circle cx="36" cy="70" r="2.500"/><circle cx="64" cy="70" r="2.500"/></g>' },
  { id: 'koralle', name: 'Astkoralle', price: 8, w: 18, svg: '<g fill="none" stroke="#c22f50" stroke-width="15" stroke-linecap="round"><path d="M50 96 V34 M50 72 L24 46 V24 M50 60 L78 34 V14"/></g><g fill="none" stroke="#ff6f8f" stroke-width="10" stroke-linecap="round"><path d="M50 96 V34 M50 72 L24 46 V24 M50 60 L78 34 V14"/></g>' },
  { id: 'anemone', name: 'Anemone', price: 10, w: 16, svg: `${[-40, -26, -13, 0, 13, 26, 40].map((a, i) => `<g transform="rotate(${a} 50 90)"><path d="M50 88 Q${i % 2 ? 42 : 58} 64 50 42" stroke="#a24fd6" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="50" cy="40" r="6" fill="#f0b8ff"/></g>`).join('')}<path d="M28 100 Q30 80 50 80 Q70 80 72 100Z" fill="#7a35ad"/>` },
  { id: 'pilze', name: 'Pilze', price: 12, w: 16, svg: '<g><path d="M34 100 V62 M66 100 V46" stroke="#e6f7ff" stroke-width="9" stroke-linecap="round"/><circle cx="34" cy="58" r="26" fill="#6ff0ff" opacity=".25"/><circle cx="66" cy="42" r="30" fill="#6ff0ff" opacity=".25"/><path d="M14 64 Q34 32 54 64Z" fill="#38c8e0"/><path d="M42 48 Q66 10 90 48Z" fill="#38c8e0"/><g fill="#d8fcff"><circle cx="30" cy="55" r="3.500"/><circle cx="40" cy="58" r="2.500"/><circle cx="60" cy="38" r="4"/><circle cx="74" cy="42" r="3"/></g></g>' },
  { id: 'amphore', name: 'Amphore', price: 15, w: 15, svg: '<path d="M36 22 Q14 30 28 48 M64 22 Q86 30 72 48" fill="none" stroke="#a8562a" stroke-width="6"/><path d="M38 12 H62 L59 26 Q84 46 66 82 L62 100 H38 L34 82 Q16 46 41 26Z" fill="#d9824a" stroke="#8f4420" stroke-width="4" stroke-linejoin="round"/><path d="M25 52 H75 M27 64 H73" stroke="#8f4420" stroke-width="4"/><path d="M29 58 l6 -4 6 4 6 -4 6 4 6 -4 6 4 6 -4" stroke="#ffe0b8" stroke-width="2.500" fill="none"/>' },
  { id: 'anker', name: 'Alter Anker', price: 18, w: 18, svg: '<g transform="rotate(14 50 60)" fill="none" stroke="#4a5a6c" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><circle cx="50" cy="16" r="8" stroke-width="6"/><path d="M50 26 V92 M32 38 H68 M14 66 Q20 92 50 92 Q80 92 86 66 M6 74 L14 64 L24 72 M76 72 L86 64 L94 74"/></g>' },
  { id: 'hoehle', name: 'Felsenhöhle', price: 22, w: 30, svg: '<path d="M4 100 Q2 58 24 48 Q32 22 56 28 Q84 26 88 56 Q100 70 96 100Z" fill="#6f7f94" stroke="#46546a" stroke-width="3"/><path d="M30 100 Q28 62 50 62 Q72 62 70 100Z" fill="#1c2c48"/><path d="M20 58 q10 -14 22 -12 M66 40 q12 2 14 16" stroke="#a8b6c8" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="44" cy="82" r="4" fill="#fff"/><circle cx="57" cy="82" r="4" fill="#fff"/><circle cx="45" cy="82" r="2" fill="#000"/><circle cx="58" cy="82" r="2" fill="#000"/>' },
  { id: 'truhe', name: 'Schatztruhe', price: 28, w: 22, svg: '<path d="M14 52 L22 24 Q50 8 78 24 L86 52Z" fill="#a86a34" stroke="#5a3010" stroke-width="4" stroke-linejoin="round"/><path d="M18 54 Q34 36 50 48 Q66 34 82 54Z" fill="#ffd23a" stroke="#c98a00" stroke-width="2.500"/><circle cx="36" cy="48" r="5" fill="#ff5a6a"/><circle cx="62" cy="47" r="5" fill="#4fd0ff"/><rect x="12" y="54" width="76" height="44" rx="5" fill="#8a5426" stroke="#5a3010" stroke-width="4"/><path d="M28 54 V98 M72 54 V98" stroke="#ffcf3a" stroke-width="6"/><rect x="43" y="56" width="14" height="17" rx="3" fill="#ffd23a" stroke="#8a5a00" stroke-width="2.500"/>' },
  { id: 'tor', name: 'Säulentor', price: 34, w: 28, svg: '<g fill="#e6dfc4" stroke="#8f8764" stroke-width="3" stroke-linejoin="round"><path d="M4 32 L50 6 L96 32Z"/><rect x="6" y="32" width="88" height="9"/><rect x="14" y="41" width="15" height="52"/><rect x="71" y="41" width="15" height="52"/><rect x="9" y="92" width="25" height="8"/><rect x="66" y="92" width="25" height="8"/></g><path d="M19 44 V90 M24 44 V90 M76 44 V90 M81 44 V90" stroke="#b8b08c" stroke-width="2"/><path d="M71 50 q-9 8 0 18 q8 9 -2 20" stroke="#3f9a5a" stroke-width="4" fill="none" stroke-linecap="round"/>' },
  { id: 'vulkan', name: 'Mini-Vulkan', price: 40, w: 28, svg: '<path d="M4 100 L36 34 Q50 26 64 34 L96 100Z" fill="#5a3a58" stroke="#37213a" stroke-width="3"/><path d="M36 34 Q50 42 64 34 L70 48 L62 74 L56 52 L48 84 L42 54 L34 60 L30 47Z" fill="#ff7a2e"/><ellipse cx="50" cy="34" rx="14" ry="5" fill="#ffe08a"/><g class="deco-bub" fill="rgba(255,255,255,.35)" stroke="#fff" stroke-width="2"><circle cx="46" cy="20" r="5"/><circle cx="57" cy="10" r="4"/><circle cx="50" cy="2" r="3"/></g>' },
  { id: 'wrack', name: 'Kleines Wrack', price: 50, w: 42, svg: '<g transform="rotate(-8 50 78)"><path d="M46 60 V12 M72 60 V24" stroke="#4a2c14" stroke-width="4"/><path d="M28 20 H66 Q70 38 60 48 L52 42 L44 50 L36 42 L28 46 Q24 30 28 20Z" fill="#f0e6cc" stroke="#b8a878" stroke-width="2"/><path d="M4 58 H98 Q94 88 78 100 H28 Q10 88 4 58Z" fill="#8a5a34" stroke="#4a2c14" stroke-width="3"/><path d="M8 68 H96 M13 79 H90" stroke="#4a2c14" stroke-width="2"/><g fill="#1c3448" stroke="#e0b45a" stroke-width="2.500"><circle cx="32" cy="74" r="5"/><circle cx="52" cy="74" r="5"/><circle cx="72" cy="74" r="5"/></g></g>' },
  { id: 'schloss', name: 'Muschelschloss', price: 65, w: 40, svg: '<g stroke="#b0628f" stroke-width="2.500" stroke-linejoin="round"><rect x="26" y="48" width="48" height="52" fill="#ffd6ec"/><path d="M26 48 v-7 h8 v7 h8 v-7 h16 v7 h8 v-7 h8 v7" fill="#ffd6ec"/><rect x="6" y="38" width="22" height="62" fill="#ffc2e0"/><rect x="72" y="38" width="22" height="62" fill="#ffc2e0"/><path d="M2 38 L17 8 L32 38Z M68 38 L83 8 L98 38Z" fill="#a87ae6"/><path d="M38 100 V80 Q50 62 62 80 V100Z" fill="#7a4a9a"/><circle cx="17" cy="56" r="5" fill="#8fe6ff"/><circle cx="83" cy="56" r="5" fill="#8fe6ff"/></g><path d="M17 8 V0 l9 4 -9 4 M83 8 V0 l9 4 -9 4" fill="#ffcf3a" stroke="#c98a00" stroke-width="1.500"/><path d="M40 60 Q50 46 60 60Z" fill="#fff" stroke="#b0628f" stroke-width="2"/>' },
];
const DECO_BG = [
  { id: '', name: 'Tageslicht', price: 0, css: 'linear-gradient(#7fdcff, #2b9be6 70%)' },
  { id: 'abend', name: 'Abendrot', price: 15, css: 'linear-gradient(#ffc890, #e07a90 45%, #6a4aa8)' },
  { id: 'lagune', name: 'Lagune', price: 15, css: 'linear-gradient(#b8ffe0, #3fc8b8 50%, #1a8a9a)' },
  { id: 'nacht', name: 'Sternennacht', price: 25, css: 'radial-gradient(circle at 15% 18%, #fff 0 1.5px, transparent 2.5px), radial-gradient(circle at 38% 9%, #fff 0 1px, transparent 2px), radial-gradient(circle at 62% 22%, #fff 0 1.5px, transparent 2.5px), radial-gradient(circle at 84% 12%, #fff6c0 0 2.5px, transparent 4px), linear-gradient(#3a4aa0, #14205a)' },
];
const DECO_BY_ID = Object.fromEntries(DECO.map(d => [d.id, d]));
const decoSVG = d => `<svg viewBox="0 0 100 100" aria-hidden="true">${d.svg}</svg>`;

// Willkommensgeschenk für bisherige Siege ohne Booster (einmalig, höchstens 15)
function shellGift() {
  if (save.shellGift) return;
  save.shellGift = true;
  save.shells += Math.min(15, Math.floor(Object.values(save.stars).filter(s => s === 3).length / 15));
  persist();
}
const earnShells = n => { save.shells += n; return `<div class="reward shells">${SHELL}<span>+${n} ${n > 1 ? 'Muscheln' : 'Muschel'} (ohne Booster)</span></div>`; };

function renderDeco() {
  const tank = document.querySelector('.tank'), bg = DECO_BG.find(b => b.id === save.deco.bg) || DECO_BG[0];
  tank.style.background = bg.id ? bg.css : '';
  tank.classList.toggle('edit', albumTab === 'deco');
  $('#tank-deco').innerHTML = Object.entries(save.deco.put).filter(([id]) => DECO_BY_ID[id]).map(([id, p]) =>
    `<div class="deco-item" data-deco="${id}" style="left:${+p.x}%;top:${+p.y}%;width:${DECO_BY_ID[id].w}%;z-index:${Math.round(p.y)}">${decoSVG(DECO_BY_ID[id])}</div>`).join('');
}
function decoAlbum() {
  const own = save.deco.own, put = save.deco.put;
  const btn = (d, has, on, off) => has ? `<small class="dst">${on ? off : 'Aufstellen'}</small>` : `<small class="dst price">${SHELL}${d.price}</small>`;
  return `<p class="album-note">${SHELL} <b>${save.shells}</b> ${save.shells === 1 ? 'Muschel' : 'Muscheln'}. Du bekommst sie für neue Level und Tauchgänge ohne Booster. Aufgestelltes kannst du im Becken verschieben.</p>`
    + DECO.map(d => { const has = own.includes(d.id); return `<button class="acard dcard ${has ? 'own' : ''} ${put[d.id] ? 'on' : ''}" data-buydeco="${d.id}">${decoSVG(d)}<b>${d.name}</b>${btn(d, has, put[d.id], 'Wegräumen')}</button>`; }).join('')
    + '<h3 class="album-h">Wasserfarbe</h3>'
    + DECO_BG.map(b => { const has = !b.price || own.includes('bg-' + b.id), on = save.deco.bg === b.id; return `<button class="acard dcard ${has ? 'own' : ''} ${on ? 'on' : ''}" data-buybg="${b.id}"><div class="bgprev" style="background:${b.css}"></div><b>${b.name}</b>${on ? '<small class="dst">Aktiv</small>' : has ? '<small class="dst">Auswählen</small>' : btn(b, false)}</button>`; }).join('');
}
function buyDeco(item, key, then) {
  if (!key || save.deco.own.includes(key)) return then();
  if (save.shells < item.price) { Sfx.error(); toast(`Dafür fehlen dir noch ${item.price - save.shells} Muscheln`); return; }
  showModal(`<div class="ribbon">${item.name}</div>
    ${item.svg ? `<div class="deco-big">${decoSVG(item)}</div>` : `<div class="bgprev big" style="background:${item.css}"></div>`}
    <p>Für ${item.price} von deinen ${save.shells} Muscheln kaufen?</p>
    <button class="btn green" data-act="buy">Kaufen für ${SHELL} ${item.price}</button>
    <button class="btn ghost" data-act="close">Abbrechen</button>`, {
    close: hideModal,
    buy: () => { if (save.shells < item.price || save.deco.own.includes(key)) return; save.shells -= item.price; save.deco.own.push(key); hideModal(); Sfx.match(); then(); },
  });
}
function onDecoClick(e) {
  const c = e.target.closest('[data-buydeco]'), b = e.target.closest('[data-buybg]');
  const done = () => { persist(); renderDeco(); if (albumTab === 'deco') { const al = $('#album'), y = al.scrollTop; renderAlbum(); al.scrollTop = y; } };
  if (c) {
    const id = c.dataset.buydeco, d = DECO_BY_ID[id];
    if (save.deco.put[id]) { delete save.deco.put[id]; Sfx.click(); done(); }
    else buyDeco(d, id, () => { save.deco.put[id] = { x: Math.round(15 + Math.random() * 70), y: 95 }; Sfx.plop(); done(); });
  } else if (b) buyDeco(DECO_BG.find(x => x.id === b.dataset.buybg), b.dataset.buybg ? 'bg-' + b.dataset.buybg : '', () => { save.deco.bg = b.dataset.buybg; done(); });
}
// Deko mit dem Finger verschieben (nur im Reiter „Deko“)
function initDeco() {
  const layer = $('#tank-deco');
  let drag = null;
  layer.addEventListener('pointerdown', e => {
    const el = e.target.closest('.deco-item');
    if (!el || albumTab !== 'deco') return;
    const r = layer.getBoundingClientRect(), p = save.deco.put[el.dataset.deco];
    drag = { el, id: el.dataset.deco, r, dx: e.clientX - p.x / 100 * r.width, dy: e.clientY - p.y / 100 * r.height };
    el.setPointerCapture(e.pointerId); el.classList.add('drag');
  });
  layer.addEventListener('pointermove', e => {
    if (!drag) return;
    const p = save.deco.put[drag.id];
    p.x = Math.round(clamp((e.clientX - drag.dx) / drag.r.width * 100, 4, 96) * 10) / 10;
    p.y = Math.round(clamp((e.clientY - drag.dy) / drag.r.height * 100, 55, 100) * 10) / 10;
    Object.assign(drag.el.style, { left: p.x + '%', top: p.y + '%', zIndex: Math.round(p.y) });
  });
  const end = () => { if (drag) { drag.el.classList.remove('drag'); drag = null; persist(); } };
  layer.addEventListener('pointerup', end); layer.addEventListener('pointercancel', end);
  $('#album').addEventListener('click', onDecoClick);
}
