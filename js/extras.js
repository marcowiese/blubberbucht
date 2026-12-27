// Blubberbucht – Extras für erfahrene Spieler (nutzt den Zustand und die Helfer aus game.js)
'use strict';

// ---------- Schillertiere: selten schimmert eines der Tiere golden ----------
// Nur im jeweils neuesten Level, etwa in jedem 8. (spätestens nach 12 Leveln ohne). Ob und welches Tier schimmert,
// wird je Level einmal ausgelost und gespeichert – Neustarten bringt also nichts.
const GOLD_CHANCE = 1 / 8, GOLD_MAX_DRY = 12, GOLD_FROM = 5;
let devGold = false;
const goldKinds = () => SPECIES.filter(s => save.gold.caught[s.id]).length;
function assignGold(L) {
  if (window.SIM) return;
  const g = save.gold, normal = G.species.filter(id => !SPECIES_BY_ID[id].season);
  const choose = () => { const fresh = normal.filter(id => !g.caught[id]), from = fresh.length ? fresh : normal; return from[rand(from.length)] || ''; };
  let sp = '';
  if (devGold) { devGold = false; sp = choose(); }
  else if (L === save.level && L >= GOLD_FROM) {
    if (g.level !== L) {                                   // neues Level: einmal auslosen
      const hit = !g.seen || g.dry >= GOLD_MAX_DRY || Math.random() < GOLD_CHANCE;
      g.level = L; g.sp = hit ? choose() : ''; g.dry = hit ? 0 : g.dry + 1;
      persist();
    }
    if (g.sp) sp = normal.includes(g.sp) ? g.sp : choose();  // beim Neustart gibt es andere Arten im Level
  }
  if (!sp) return;
  const c = Object.values(G.cr).filter(c => c.sp === sp);
  if (c.length) { c[rand(c.length)].gold = true; G.goldIn = sp; }
}
function goldCaught(sp, bowlIdx) {
  const g = save.gold;
  g.caught[sp] = (g.caught[sp] || 0) + 1;
  if (g.level === G.level) g.sp = '';                      // gefangen: beim Neustart kein zweites
  G.goldWon = sp;
  const el = document.querySelector(`[data-bowl="${bowlIdx}"]`);
  if (el) { const r = el.getBoundingClientRect(); sparkleAt(r, 30); setTimeout(() => sparkleAt(r, 20), 250); }
  toast(`✨ Schillertier: ${SPECIES_BY_ID[sp].name}!`);
}
const goldArt = sp => `<div class="goldart">${creatureSVG(sp)}</div>`;
const goldReward = sp => `<div class="reward goldwon">${goldArt(sp)}<span>Schillertier ${SPECIES_BY_ID[sp].name}${save.gold.caught[sp] > 1 ? ` (${save.gold.caught[sp]}×)` : ''}</span></div>`;
function goldIntro() {
  if (!G.goldIn || save.gold.seen) return;
  const lvl = G, sp = G.goldIn;
  setTimeout(() => queueInfo(() => {
    if (G !== lvl || G.over) return;
    save.gold.seen = true; persist();
    showModal(`<div class="ribbon orange">✨ Ein Schillertier!</div>
      <div class="hero-cr">${goldArt(sp)}</div>
      <h2>${SPECIES_BY_ID[sp].name} schimmert</h2>
      <p>Ganz selten schwimmt ein golden schimmerndes Tier mit. Bring es in ein Aquarium, dann bleibt es für immer in deiner Sammlung.</p>
      <button class="btn green" data-act="close">Das hol ich mir!</button>`, { close: hideModal });
  }), 2700);
}
function goldSwimmers() {
  return shuffle(SPECIES.filter(s => save.gold.caught[s.id]).map(s => s.id)).slice(0, 8).map(sp => {
    const dur = 12 + Math.random() * 10;
    return `<div class="swimmer" style="top:${8 + Math.random() * 68}%;width:calc(${13 + Math.random() * 5} * var(--u));animation-duration:${dur}s;animation-delay:-${Math.random() * dur}s"><div class="bob">${goldArt(sp)}</div></div>`;
  }).join('');
}
function goldAlbum() {
  const n = goldKinds();
  return `<p class="album-note">${n}/${SPECIES.length} Schillertiere gefunden. ${n === SPECIES.length ? 'Du hast sie alle!' : 'Sie tauchen selten und überraschend in neuen Leveln auf.'}</p>`
    + SPECIES.map((s, i) => {
      const k = save.gold.caught[s.id] || 0, known = i < save.seen || k;
      return `<div class="acard ${k ? 'gd' : 'locked'}">${k ? goldArt(s.id) : creatureSVG(s.id)}<b>${known ? s.name : '???'}</b><small>${k ? k + '× gefangen' : 'fehlt noch'}</small></div>`;
    }).join('');
}

// ---------- Schatztruhe: Blase rechtzeitig leeren = Münzen ----------
// Nur im neuesten Level, im Schnitt etwa in jedem 5. (Chance 1:6, spätestens nach 9 ohne). Der Zähler läuft erst, wenn die Blase im Spiel ist.
// Je Level einmal ausgelost: Neustarten bringt weder eine neue noch eine zweite Truhe.
const CHEST_CHANCE = 1 / 6, CHEST_MAX_DRY = 9, CHEST_FROM = 15, CHEST_MOVES = 15, CHEST_COINS = 25;
const CHEST_ICON = `<svg class="chest-i" viewBox="0 0 100 100" aria-hidden="true">${DECO_BY_ID.truhe.svg}</svg>`;
let devChest = false;
function assignChest(L) {
  if (window.SIM) return;
  const c = save.chest;
  let on = devChest; devChest = false;
  if (!on && L === save.level && L >= CHEST_FROM) {
    if (c.level !== L) {
      c.on = !c.seen || c.dry >= CHEST_MAX_DRY || Math.random() < CHEST_CHANCE;
      c.level = L; c.dry = c.on ? 0 : c.dry + 1;
      persist();
    }
    on = c.on;
  }
  if (!on) return;
  // nicht ganz unten (sonst sofort dran) und nicht erst am Schluss; keine Spezialblase
  const order = [...G.bubbles].sort((a, b) => b.y - a.y).slice(2, -3).filter(b => !b.kind && b.cap >= 3);
  const b = order[rand(Math.min(8, order.length))];
  if (b) { b.chest = CHEST_MOVES; G.chestIn = true; }
}
// nach jedem Zug: Truhen im Spiel zählen herunter; bei 0 bleibt eine ganz normale Blase übrig
function chestTick() {
  for (const b of G.bubbles) if (b.chest && b.items.length && !isBlocked(b) && --b.chest === 0) { toast('Die Schatztruhe ist zugeschnappt.'); Sfx.error(); }
}
function chestWon(b) {
  b.chest = 0;
  if (window.SIM) return;
  save.coins += CHEST_COINS; G.chestWon = true;
  if (save.chest.level === G.level) save.chest.on = false;
  persist(); renderCoins(); vib(30);
  const el = document.querySelector(`[data-b="${b.id}"]`);
  if (el) sparkleAt(el.getBoundingClientRect(), 30);
  setTimeout(() => Sfx.match(), 200);
  toast(`Schatztruhe geöffnet: +${CHEST_COINS} Münzen!`);
}
function chestIntro() {
  if (!G.chestIn || save.chest.seen) return;
  const lvl = G;
  setTimeout(() => queueInfo(() => {
    if (G !== lvl || G.over) return;
    save.chest.seen = true; persist();
    showModal(`<div class="ribbon orange">Eine Schatztruhe!</div>
      <div class="deco-big">${CHEST_ICON}</div>
      <p>In einer Blase steckt eine Truhe. Leere die Blase, bevor der Zähler abläuft, dann bekommst du <b>${CHEST_COINS} Münzen</b>.</p>
      <p class="small">Du hast ${CHEST_MOVES} Züge, sobald die Blase im Spiel ist. Klappt es nicht, passiert nichts Schlimmes.</p>
      <button class="btn green" data-act="close">Alles klar!</button>`, { close: hideModal });
  }), 2800);
}
