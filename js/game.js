// Blubberbucht – Spiellogik
'use strict';

const APP_VERSION = '1.35.1'; // nicht von Hand ändern: tools/release.sh <version>
const TRAY = 5, BOWLS = 4, BOWL_PRICE = 500, BOOSTER_PRICE = 200;
const SAVE_KEY = 'blubberbucht-v1';
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let RNG = Math.random;              // Levelaufbau: austauschbar (Duelle brauchen für beide denselben Zufall)
const rand = n => Math.floor(RNG() * n);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- Speicherstand ----------
const DEFAULTS = { level: 1, boosters: { net: 1, brush: 1, shuffle: 1 }, caught: {}, aquarium: [], sound: true, music: true, vib: true, seen: 3, coins: 100, stars: {}, tutorialDone: false, daily: { last: '', streak: 0 }, specialsSeen: {}, advent: { year: 0, opened: [] }, nye: { cookie: '', greeted: 0, snap: null, card: '' }, adventShown: '', xmasSeen: {}, gold: { caught: {}, level: 0, sp: '', dry: 0, seen: false }, region: 0, dive: {}, shells: 0, shellGift: false, chest: { level: 0, on: false, dry: 0, seen: false }, duels: [], duelName: '', deco: { own: [], put: {}, bg: '' } };
// fehlende Felder ergänzen (ältere Spielstände) – immer auf einer frischen Kopie, damit DEFAULTS unverändert bleibt
function mergeSave(s) {
  const d = structuredClone(DEFAULTS), out = { ...d, ...s };
  for (const k of ['boosters', 'gold', 'deco', 'chest', 'nye']) out[k] = { ...d[k], ...(s[k] || {}) };
  return out;
}
let save = loadSave();
function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    return mergeSave(s);
  } catch { return structuredClone(DEFAULTS); }
}
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {} }
// Vibration nur dort, wo der Browser sie unterstützt (Android). Auf iPhone/iPad gibt es keine Option dafür.
const canVibrate = typeof navigator.vibrate === 'function';
const vib = ms => { if (canVibrate && save.vib) { try { navigator.vibrate(ms); } catch {} } };

// ---------- Level-Aufbau ----------
// Schwierigkeit: jedes 5. Level „Schwer“, jedes 10. „Extrem schwer“
const DIFF = { s: .5, smax: 5, sl: 60, t0: 9, t: .35, tmax: 18, hardS: 1, hardT: 3, extS: 1, extT: 3 };
// Neue Art alle 3 Level (Level 1: 3 Arten). Fantasietiere kommen ab ca. Level 67.
const unlockedCount = L => Math.min(SPECIES.length, 3 + Math.floor((L - 1) / 3));
const tierOf = L => L >= 10 && L % 10 === 0 ? 2 : L >= 5 && L % 5 === 0 ? 1 : 0;
const TIER_NAME = ['', 'Schwer', 'Extrem schwer'];
// Zeit-Challenge: Sekunden pro Tier sinken mit dem Level (Level 6: ca. 2,0 s → ab Level 60: 1,35 s), plus 10 s Puffer
function timeLimit(L, n) { return Math.ceil(n * Math.max(1.35, 2.1 - L * .0125)) + 10; }
function levelParams(L) {
  const tier = tierOf(L);
  const baseS = Math.min(3 + Math.floor(L * DIFF.s), DIFF.smax + Math.floor(L / DIFF.sl));
  return {
    tier,
    T: Math.min(DIFF.t0 + Math.floor(L * DIFF.t), DIFF.tmax) + [0, DIFF.hardT, DIFF.extT][tier],
    S: Math.min(unlockedCount(L), baseS + [0, DIFF.hardS, DIFF.extS][tier]),
    timed: L >= 6 && L % 6 === 0 && tier === 0,
  };
}

const COLS_X = [17.5, 50, 82.5], R0 = 17.4, PLAY_H = 103, PLAY_H_MIN = 92, PLAY_H_MAX = 165;

let G = null;
const CAP_R = { 1: .72, 2: .84, 3: 1, 4: 1.14, 5: 1.25 };   // Blasengröße je nach Anzahl Tiere
function makeCaps(total, bag = [2, 2, 3, 3, 3, 3, 4, 4, 5]) {
  const caps = [];
  let sum = 0;
  while (sum < total) {
    const rest = total - sum;
    let c = Math.min(bag[rand(bag.length)], rest);
    if (rest - c === 1) c = c > 2 ? c - 1 : c + 1;          // nie eine Blase mit nur 1 Tier übrig lassen
    caps.push(c); sum += c;
  }
  return shuffle(caps);
}

// mode (optional) = Sonderlevel, z. B. Tagestauchgang: { type, title, T, S, bag, bowls, tray, time, specials }
function genLevel(L, mode = null) {
  const p = mode ? { tier: 0, timed: !!mode.time, T: mode.T, S: mode.S } : levelParams(L);
  const board = $('#board');
  // Spielfeldform wird beim Levelstart an den Bildschirm angepasst (damit die Blasen die volle Breite füllen),
  // in engen Grenzen – und bleibt dann bis zum Levelende fest, Drehen bringt also keinen Vorteil.
  const bw = board.clientWidth, bh = board.clientHeight;
  const H = mode?.H ? mode.H : bw > 0 ? clamp(Math.round(100 * bh / bw), PLAY_H_MIN, PLAY_H_MAX) : PLAY_H, T = p.T;
  const rk = clamp(Math.sqrt(H / PLAY_H), .9, 1.15);   // Blasengröße so anpassen, dass auf jedem Gerät ähnlich viele Blasen im Spiel sind
  // Blasen mit 2 (klein), 3 (mittel) oder 4–5 Tieren (groß) – zusammen genau T*3 Tiere
  const caps = makeCaps(T * 3, mode?.bag);
  // verschiedene Blasengrößen; Startpositionen als lockerer Haufen, die Physik ordnet sie danach
  const bubbles = caps.map((cap, i) => {
    const r = R0 * rk * CAP_R[cap] * (.96 + RNG() * .08);
    return { id: i, cap, items: [], r, x: r + RNG() * (100 - 2 * r), y: H - r - i * 9 - RNG() * 6 };
  });
  // Spalten: Index 0 = ganz unten, weiter oben warten Blasen außerhalb des Bildes
  const cols = [[], [], []];
  bubbles.forEach((b, i) => cols[i % 3].push(b.id));

  const unlocked = SPECIES.slice(0, mode?.pool || unlockedCount(L)).map(s => s.id);
  const newest = unlocked[unlocked.length - 1];
  const chosen = [newest, ...shuffle(unlocked.filter(s => s !== newest))].slice(0, Math.min(p.S, T));
  // Weihnachten/Silvester: ein Saisontier ersetzt eine ältere Art (gleiche Artenzahl -> gleiche Schwierigkeit); reihum je Level
  if (SEASON.list.length && !mode?.seed && chosen.length >= 2) chosen[chosen.length - 1] = SEASON.list[(L - 1) % SEASON.list.length].id;
  const list = [];
  for (let t = 0; t < T; t++) { const sp = chosen[t % chosen.length]; list.push(sp, sp, sp); }
  shuffle(list);

  const cr = {}; let n = 0;
  for (const b of bubbles) for (let k = 0; k < b.cap; k++) {
    const uid = 'c' + (n++);
    cr[uid] = { uid, sp: list.pop(), rot: (RNG() - .5) * 16, flip: RNG() < .2, slot: k };
    b.items.push(uid);
  }
  // Zielkarten-Stapel: feste, zufällige Reihenfolge aller Dreiergruppen (hilft dem Spieler nicht)
  const counts = {}; Object.values(cr).forEach(c => counts[c.sp] = (counts[c.sp] || 0) + 1);
  const q = []; for (const sp in counts) for (let i = 0; i < counts[sp] / 3; i++) q.push(sp);
  return { level: L, H, rk, bubbles, cols, cr, nextB: bubbles.length, total: n, collected: 0, species: chosen, queue: shuffle(q),
    bowls: Array.from({ length: BOWLS }, (_, i) => ({ sp: null, items: [], completing: false, locked: i >= (mode?.bowls || 2) })),
    tray: [], stash: [], pending: 0, over: false, paused: false, timed: p.timed, tier: p.tier,
    mode, trayMax: mode?.tray || TRAY, timeLeft: p.timed ? (mode ? mode.time : timeLimit(L, n)) : 0, extraTime: false, usedBoosters: 0, score: 0, elapsed: 0 };
}

// ---------- Hilfsfunktionen zum Zustand ----------
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// Nur Blasen, die (fast) ganz im Bild sind, lassen sich antippen
// Eine Blase ist im Spiel, sobald alle Tiere darin gut erkennbar sind (je ca. 2/3 sichtbar) – der Blasenrand darf oben
// noch etwas unter der Ablage stecken. Sonst wartet sie (angedeutet oder unsichtbar) oberhalb.
function isBlocked(b) {
  if (!b.items.length) return b.y - b.r < -.5;
  const pos = POS[b.cap] || POS[3];
  let top = Infinity;
  b.items.forEach((u, i) => {
    const p = pos[G.cr[u].slot] || pos[i] || POS[3][i];
    top = Math.min(top, b.y - b.r + (p[1] - p[2] * .17) * 2 * b.r);   // Tier muss nur zu ca. zwei Dritteln sichtbar sein
  });
  // war die Blase schon im Spiel, wird sie erst wieder inaktiv, wenn sie deutlich nach oben gedrückt wird (kein Flackern)
  return top < (b.live ? -4 : -.3);
}
// Schwerkraft: Blasen jeder Spalte liegen von unten nach oben aufeinander
// Physik statt fester Spalten: Schwerkraft zieht alle Blasen nach unten, überlappende Blasen schieben
// sich gegenseitig weg und rollen dabei seitlich ab. So rutschen Blasen schräg und nicht vorhersehbar nach.
const SQUEEZE = .9;          // wie stark sich Blasen berühren/überlappen dürfen
function relayout(iter = 140) {
  const B = G.bubbles, H = G.H, n = B.length;
  for (let it = 0; it < iter; it++) {
    for (const b of B) b.y += .6;                                    // Schwerkraft
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < n; i++) {
        const a = B[i];
        for (let j = i + 1; j < n; j++) {
          const b = B[j], dx = b.x - a.x, dy = b.y - a.y, min = (a.r + b.r) * SQUEEZE;
          if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue;
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min) continue;
          const d = Math.sqrt(d2) || .01, push = (min - d) / 2, nx = d > .01 ? dx / d : (RNG() - .5), ny = d > .01 ? dy / d : 1;
          // die untere Blase gibt weniger nach als die obere (wirkt wie Gewicht)
          const wa = a.y > b.y ? .35 : .65, wb = 1 - wa;
          a.x -= nx * push * 2 * wa; a.y -= ny * push * 2 * wa;
          b.x += nx * push * 2 * wb; b.y += ny * push * 2 * wb;
        }
      }
      for (const b of B) { b.x = clamp(b.x, b.r, 100 - b.r); if (b.y > H - b.r) b.y = H - b.r; }
    }
  }
}
// leere Blasen entfernen -> die darüber rutschen nach
function dropEmpty() {
  const before = G.bubbles.length;
  G.bubbles.forEach(b => { if (b.chest && !b.items.length) chestWon(b); });
  G.bubbles = G.bubbles.filter(b => b.items.length);
  if (window.SIM) { if (G.bubbles.length !== before) relayout(); checkSpecials(); return; }
  if (G.bubbles.length !== before) checkSpecials();
}

// ---------- Spezialblasen: Schloss/Schlüssel, Eis, Algen, Perle ----------
const SPECIAL_FROM = { lock: 8, ice: 12, algae: 16, pearl: 20 };
const SPECIAL_INFO = {
  lock: { title: 'Schloss & Schlüssel', icon: '🔒', text: 'Diese Blase ist verschlossen. Etwas später kommt eine <b>Schlüsselblase 🔑</b> von oben – leerst du sie, springt das Schloss auf.', hint: 'Verschlossen – leere zuerst die Schlüsselblase 🔑' },
  ice: { title: 'Eisblase', icon: '❄️', text: 'Die Eisblase taut auf, wenn du <b>3 Tiere aus Blasen antippst, die sie berühren</b>. Die Zahl zeigt, wie viele noch fehlen.', hint: 'Gefroren – tippe Tiere aus den Nachbarblasen an' },
  algae: { title: 'Algenblase', icon: '🌿', text: 'Die Algen lösen sich, wenn du <b>3 Aquarien vollständig füllst</b>. Die Zahl zeigt, wie viele noch fehlen.', hint: 'Zugewachsen – fülle weitere Aquarien' },
  pearl: { title: 'Perlenblase', icon: '⚪', text: 'In dieser schimmernden Blase siehst du die Tiere noch nicht. Sie <b>öffnet sich erst, wenn sie den Boden berührt</b>.', hint: 'Öffnet sich erst am Boden' },
};
const isLocked = b => !!b.kind && b.kind !== 'key' && !b.open;
const devNextSpecials = new Set();     // im Entwicklermodus für das nächste Level gewählt
function assignSpecials(L, only = null) {     // only = feste Auswahl (Sonderlevel)
  const order = [...G.bubbles].sort((a, b) => b.y - a.y);          // von unten nach oben
  const pickIn = (lo, hi) => { const c = []; for (let i = lo; i <= Math.min(hi, order.length - 1); i++) if (!order[i].kind) c.push(i); return c.length ? c[rand(c.length)] : -1; };
  // Welche Arten kommen in Frage? Beim ersten Mal ist die neue Art garantiert dabei.
  // Höchstens 2 Spezialblasen pro Level; schwere/extrem schwere Level bekommen keine zusätzlichen.
  const avail = Object.keys(SPECIAL_FROM).filter(k => L >= SPECIAL_FROM[k]);
  const forced = avail.find(k => SPECIAL_FROM[k] === L);
  const fav = regionOf(L).fav;                                      // im Revier besonders häufig
  const max = tierOf(L) ? 0 : 2;
  let chosen = new Set(forced ? [forced] : []);
  const rest = shuffle(avail.filter(k => k !== forced)).sort((a, b) => (b === fav) - (a === fav));
  for (const k of rest) if (chosen.size < Math.max(max, chosen.size) && chosen.size < max && RNG() < .6) chosen.add(k);
  if (only) chosen = new Set(only);
  // Entwicklermodus: gewählte Spezialblasen gelten für genau dieses (nächste) Level – unabhängig von der Levelnummer
  if (!window.SIM && !only && devNextSpecials.size) { chosen = new Set(devNextSpecials); devNextSpecials.clear(); }
  const chance = k => chosen.has(k) ? 1 : 0;
  if (RNG() < chance('lock')) {
    // Schloss früh im Bild, Schlüssel deutlich weiter oben (kommt erst später ins Spiel)
    const i = pickIn(1, Math.min(6, order.length - 4));
    let k = i >= 0 ? pickIn(i + 5, order.length - 1) : -1;
    if (i >= 0 && k < 0) k = pickIn(i + 3, order.length - 1);
    if (i >= 0 && k >= 0) { Object.assign(order[i], { kind: 'lock', keyId: order[k].id }); Object.assign(order[k], { kind: 'key' }); }
  }
  if (RNG() < chance('ice')) { const i = pickIn(1, 8); if (i >= 0) Object.assign(order[i], { kind: 'ice', count: 3 }); }
  if (RNG() < chance('algae')) { const i = pickIn(1, 8); if (i >= 0) Object.assign(order[i], { kind: 'algae', count: 3 }); }
  if (RNG() < chance('pearl')) { const i = pickIn(Math.min(6, order.length - 3), order.length - 1); if (i >= 0) Object.assign(order[i], { kind: 'pearl' }); }
  G.bubbles.forEach(b => { if (b.kind) b.open = b.kind === 'key'; });
}
function openSpecial(o) {
  if (o.open) return;
  const kind = o.kind;
  o.open = true;
  if (window.SIM) return;
  const el = document.querySelector(`[data-b="${o.id}"]`);
  const rect = el && el.style.display !== 'none' ? el.getBoundingClientRect() : null;
  // Hülle (Eis, Algen, Perle, Schloss) als Kopie über die Blase legen – die echte Blase wird sofort normal
  // gezeichnet, die Kopie animiert sich weg. So springt die Blase nicht.
  const shell = rect ? specialShell(el, rect) : null;
  renderBoard();
  if (!rect) return;
  vib(20);
  const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
  if (kind === 'ice') {
    Sfx.burst();
    shell.animate([{ opacity: 1, transform: 'scale(1)', filter: 'brightness(1)' }, { opacity: .8, transform: 'scale(1.02)', filter: 'brightness(1.25)', offset: .3 }, { opacity: 0, transform: 'scale(1.06)', filter: 'brightness(1.4)' }],
      { duration: 900, easing: 'ease-in', fill: 'forwards' }).onfinish = () => shell.remove();
    for (let i = 0; i < 9; i++) {                                   // Schmelzwasser tropft herunter
      const d = document.createElement('div'); d.className = 'fx-drop';
      const x = rect.left + rect.width * (.2 + Math.random() * .6), y = rect.top + rect.height * (.55 + Math.random() * .3);
      Object.assign(d.style, { left: x + 'px', top: y + 'px' });
      fx().appendChild(d);
      d.animate([{ transform: 'translateY(0) scale(1)', opacity: 0 }, { opacity: 1, offset: .15 }, { transform: `translateY(${40 + Math.random() * 50}px) scale(.6)`, opacity: 0 }],
        { duration: 700 + Math.random() * 500, delay: 150 + Math.random() * 400, easing: 'ease-in', fill: 'both' }).onfinish = () => d.remove();
    }
  } else if (kind === 'algae') {
    Sfx.burst();
    shell.animate([{ transform: 'rotate(0) scale(1)', opacity: 1 }, { transform: 'rotate(70deg) scale(1.35)', opacity: 0 }],
      { duration: 800, easing: 'ease-out', fill: 'forwards' }).onfinish = () => shell.remove();
    for (let i = 0; i < 8; i++) {                                   // Blättchen treiben davon
      const a = i / 8 * Math.PI * 2, leaf = document.createElement('div'); leaf.className = 'fx-leaf'; leaf.textContent = '🌿';
      Object.assign(leaf.style, { left: cx + Math.cos(a) * rect.width * .45 + 'px', top: cy + Math.sin(a) * rect.height * .45 + 'px', fontSize: rect.width * .16 + 'px' });
      fx().appendChild(leaf);
      leaf.animate([{ transform: 'translate(-50%,-50%) rotate(0)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * 60}px), calc(-50% + ${Math.sin(a) * 60 - 30}px)) rotate(${(Math.random() - .5) * 360}deg)`, opacity: 0 }],
        { duration: 900, easing: 'ease-out', fill: 'forwards' }).onfinish = () => leaf.remove();
    }
  } else if (kind === 'pearl') {
    Sfx.match();
    const bottom = shell.cloneNode(true); fx().appendChild(bottom);
    shell.style.clipPath = 'inset(0 0 50% 0)'; bottom.style.clipPath = 'inset(50% 0 0 0)';
    shell.animate([{ transform: 'translateY(0) rotate(0)', opacity: 1 }, { transform: `translateY(${-rect.height * .45}px) rotate(-12deg)`, opacity: 0 }], { duration: 800, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'forwards' }).onfinish = () => shell.remove();
    bottom.animate([{ transform: 'translateY(0) rotate(0)', opacity: 1 }, { transform: `translateY(${rect.height * .35}px) rotate(8deg)`, opacity: 0 }], { duration: 800, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'forwards' }).onfinish = () => bottom.remove();
    sparkleAt(rect, 14);
  } else if (kind === 'lock') {
    // Schlüssel fliegt von der geplatzten Schlüsselblase (oder von oben) ins Schloss
    const from = G.keyRect || { left: cx - 20, top: rect.top - 160, width: 40, height: 40 };
    G.keyRect = null;
    const key = document.createElement('div'); key.className = 'fx-key'; key.textContent = '🔑';
    key.style.fontSize = rect.width * .26 + 'px';
    Object.assign(key.style, { left: cx + 'px', top: cy + 'px' });
    fx().appendChild(key);
    const fx0 = from.left + from.width / 2 - cx, fy0 = from.top + from.height / 2 - cy;
    const lockIcon = shell.querySelector('.bx');
    key.animate([
      { transform: `translate(calc(-50% + ${fx0}px), calc(-50% + ${fy0}px)) rotate(-30deg) scale(.8)` },
      { transform: `translate(calc(-50% + ${fx0 * .45}px), calc(-50% + ${fy0 * .45 - 60}px)) rotate(20deg) scale(1.2)`, offset: .5 },
      { transform: 'translate(-58%,-40%) rotate(45deg) scale(1)', offset: .85 },
      { transform: 'translate(-58%,-40%) rotate(135deg) scale(1)' }],
      { duration: 900, easing: 'ease-in-out', fill: 'forwards' }).onfinish = () => {
        Sfx.match(); sparkleAt(rect, 18);
        key.animate([{ opacity: 1 }, { opacity: 0, transform: 'translate(-58%,-40%) rotate(135deg) scale(1.4)' }], { duration: 350, fill: 'forwards' }).onfinish = () => key.remove();
        shell.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.15)' }], { duration: 450, fill: 'forwards' }).onfinish = () => shell.remove();
        if (lockIcon) lockIcon.animate([{ transform: 'translate(-50%,-50%) rotate(0)' }, { transform: 'translate(-50%,-90%) rotate(-25deg) scale(1.2)' }], { duration: 450, fill: 'forwards' });
      };
    Sfx.click();
  } else { shell && shell.remove(); }
}
// Kopie der Blasenhülle ohne Tiere, fest über der Blase positioniert
function specialShell(el, rect) {
  const c = el.cloneNode(true);
  c.querySelectorAll('.cr').forEach(n => n.remove());
  c.removeAttribute('data-b');
  c.classList.add('fx-shell');
  Object.assign(c.style, { position: 'fixed', left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px', transform: 'none', display: '' });
  fx().appendChild(c);
  return c;
}
// Tier aus Blase b genommen -> angrenzende Eisblasen tauen ein Stück
function onFishTaken(b) {
  for (const o of G.bubbles) {
    if (o.kind !== 'ice' || o.open || o === b) continue;
    if (Math.hypot(o.x - b.x, o.y - b.y) < (o.r + b.r) * 1.08) { o.count--; if (o.count <= 0) openSpecial(o); }
  }
}
// Aquarium voll -> sichtbare Algenblasen verlieren eine Algenschicht
function onBowlDone() {
  for (const o of G.bubbles) if (o.kind === 'algae' && !o.open && o.y + o.r > 0) { o.count--; if (o.count <= 0) openSpecial(o); }
}
// Schlüssel weg -> Schloss auf; Perle am Boden -> offen
function checkSpecials() {
  for (const o of G.bubbles) {
    if (o.open || !o.kind) continue;
    if (o.kind === 'lock' && !G.bubbles.some(k => k.id === o.keyId)) openSpecial(o);
    else if (o.kind === 'pearl' && o.y >= G.H - o.r - 1.5) openSpecial(o);
  }
}

// ---------- Echtzeit-Physik: Schwerkraft, Wasserwiderstand, Masse (große Blasen schubsen kleine), leichtes Abprallen ----------
const phys = { raf: 0, last: 0 };
// Blasen „schlafen“, sobald sie aufliegen und ruhig sind – so kommt der Haufen wirklich zur Ruhe (spart Akku).
// Nach jeder Änderung (Blase geplatzt, neue Blase) werden alle wieder geweckt.
function physWake() {
  if (window.SIM || !G) return;
  G.bubbles.forEach(b => { b.sleep = false; b.still = 0; b.anc = null; });
  phys.run = 0;
  if (phys.raf) return;
  phys.last = performance.now();
  phys.raf = requestAnimationFrame(physFrame);
}
function physFrame(now) {
  phys.raf = 0;
  if (!G || $('#screen-game').hidden) return;
  const dt = Math.min(.04, Math.max(.001, (now - phys.last) / 1000));
  phys.last = now;
  const go = physAdvance(dt);
  applyPositions(true);
  checkSpecials();                       // Perle hat den Boden erreicht?
  if (go) phys.raf = requestAnimationFrame(physFrame);
  else { G.bubbles.forEach(b => { b.sleep = true; b.vx = 0; b.vy = 0; }); applyPositions(); }
}
// Ein Bild weiterrechnen; true = es bewegt sich noch etwas
function physAdvance(dt) {
  phys.run += dt;
  // immer gleich feine Schritte: bei 30 Bildern/s (Stromsparmodus) sonst zu grob -> Blasen sinken ineinander
  const n = Math.max(3, Math.round(dt * 180));
  let awake = 0;
  for (let i = 0; i < n; i++) awake = physStep(dt / n);
  // Sicherheitsnetz: nach 5 s Bewegung ist alles in Ruhe (gerechnete Zeit – sonst bleiben Blasen in der Luft hängen, wenn
  // man kurz nach dem Levelstart die App wechselt). Stecken noch zwei Blasen ineinander, dürfen sie sich erst trennen.
  return awake > 0 && (phys.run < 5 || (phys.run < 10 && G.bubbles.some(b => b.pen > 1.5)));
}
function physStep(dt) {
  const B = G.bubbles, H = G.H, n = B.length, drag = Math.exp(-1.5 * dt), e = .26;
  const now = performance.now();
  for (const b of B) {
    b.support = false; b.pen = 0;
    if (b.sleep || b.hold > now) continue;          // noch nicht losgelassen
    b.vx = (b.vx || 0) * drag;
    b.vy = ((b.vy || 0) + 320 * dt) * drag;                 // Schwerkraft (im Wasser gebremst)
    b.x += b.vx * dt; b.y += b.vy * dt;
  }
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < n; i++) {
      const a = B[i];
      for (let j = i + 1; j < n; j++) {
        const b = B[j];
        if ((a.sleep && b.sleep) || a.hold > now || b.hold > now) continue;
        const dx = b.x - a.x, dy = b.y - a.y, min = (a.r + b.r) * SQUEEZE;
        if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2) || .01, nx = d > .01 ? dx / d : .1, ny = d > .01 ? dy / d : 1;
        // Auflage merken (wer liegt auf wem)
        // Auflage zählt nur auf etwas, das schon ruht (Boden oder schlafende Blase) – sonst „schläft“ ein fallender Haufen in der Luft ein
        if (ny > .45 && a.sleep) b.support = true; else if (ny < -.45 && b.sleep) a.support = true;
        // eine schnell heranfliegende Blase weckt eine schlafende auf
        const rvel = Math.hypot((b.vx || 0) - (a.vx || 0), (b.vy || 0) - (a.vy || 0));
        if (a.sleep && rvel > 40) a.sleep = false;
        if (b.sleep && rvel > 40) b.sleep = false;
        // steckt eine Blase tief in einer schlafenden, muss die schlafende mit ausweichen (sonst wirkt sie wie eine feste Wand)
        const deep = min - d > 3;
        if (deep && a.sleep) { a.sleep = false; a.still = 0; a.anc = null; }
        if (deep && b.sleep) { b.sleep = false; b.still = 0; b.anc = null; }
        // Masse ~ Fläche; schlafende Blasen wirken wie fest. Die untere Blase hält stärker dagegen,
        // sonst drückt eine große Blase eine kleine einfach unter sich in den Boden
        const wa = a.sleep ? 0 : (1 - .6 * Math.max(0, -ny)) / (a.r * a.r), wb = b.sleep ? 0 : (1 - .6 * Math.max(0, ny)) / (b.r * b.r), w = wa + wb;
        if (!w) continue;
        const pen = min - d;
        if (pen > a.pen) a.pen = pen;
        if (pen > b.pen) b.pen = pen;                 // merken: steckt noch in einem Nachbarn -> darf nicht einschlafen
        if (pen > .04) {
          const corr = Math.min(pen * .6, 1.4);
          a.x -= nx * corr * wa / w; a.y -= ny * corr * wa / w;
          b.x += nx * corr * wb / w; b.y += ny * corr * wb / w;
        }
        const rv = ((b.vx || 0) - (a.vx || 0)) * nx + ((b.vy || 0) - (a.vy || 0)) * ny;
        if (rv < 0) {
          const imp = -(1 + (rv < -20 ? e : 0)) * rv / w;   // nur bei kräftigem Aufprall leicht federn
          a.vx -= imp * nx * wa; a.vy -= imp * ny * wa; b.vx += imp * nx * wb; b.vy += imp * ny * wb;
        }
      }
    }
    for (const b of B) {
      if (b.sleep) continue;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * .25; }
      if (b.x > 100 - b.r) { b.x = 100 - b.r; b.vx = -Math.abs(b.vx) * .25; }
      if (b.y >= H - b.r) { b.y = H - b.r; if (b.vy > 0) b.vy = -b.vy * e; b.vx *= .94; b.support = true; }
    }
  }
  let awake = 0;
  for (const b of B) {
    if (b.sleep) continue;
    if (b.hold > now) { awake++; continue; }
    if (b.support) { const v = Math.hypot(b.vx, b.vy), k = v < 25 ? .82 : .95; b.vx *= k; b.vy *= k; }   // aufliegend: langsam -> stark bremsen (kein Pendeln)
    const v = Math.hypot(b.vx, b.vy);
    // ruhig = aufliegend und langsam, ODER (z. B. schräg eingeklemmt) eine halbe Sekunde lang fast reglos
    // Ankerpunkt: hat sich die Blase 0,35 s lang insgesamt kaum bewegt (z. B. schräg eingeklemmt), ist sie in Ruhe
    if (!b.anc || Math.hypot(b.x - b.anc.x, b.y - b.anc.y) > .3) b.anc = { x: b.x, y: b.y, t: now };
    // Einschlafen nur, wenn die Blase in keinem Nachbarn mehr steckt (sonst bleiben z. B. nach dem Besen zwei Blasen übereinander liegen)
    const free = b.pen < 3;            // normales Aneinanderdrücken im Haufen (bis ca. 2) zählt nicht
    b.still = free && b.support && v < 10 ? (b.still || 0) + 1 : 0;
    if (!free) b.anc = null;
    if (b.still > 10 || (b.anc && now - b.anc.t > 350)) { b.sleep = true; b.vx = 0; b.vy = 0; b.anc = null; }
    else awake++;
  }
  return awake;
}
const isMoving = b => !b.sleep && Math.hypot(b.vx || 0, b.vy || 0) > 25;
function bubbleOf(uid) { return G.bubbles.find(b => b.items.includes(uid)); }
function countWhere(sp, onlyFree = false) {
  let n = 0;
  for (const b of G.bubbles) { if (onlyFree && isBlocked(b)) continue; for (const u of b.items) if (G.cr[u].sp === sp) n++; }
  return n;
}
const trayCount = sp => G.tray.filter(u => G.cr[u].sp === sp).length;
const openBowlFor = sp => G.bowls.find(w => w.sp === sp && !w.completing && w.items.length < 3);

function assignTargets() {
  for (const bw of G.bowls) {
    if (bw.sp || bw.completing || bw.locked) continue;
    bw.sp = G.queue.shift() || null;
  }
}
function settle() {
  assignTargets();
  for (const bw of G.bowls) {
    if (!bw.sp || bw.completing || bw.locked) continue;
    for (let i = 0; i < G.tray.length && bw.items.length < 3; i++) {
      if (G.cr[G.tray[i]].sp === bw.sp) { bw.items.push(G.tray[i]); G.tray.splice(i, 1); i--; }
    }
    // Stapelfeld (vom Besen): passende Tiere gehen automatisch ins Aquarium – egal wo sie im Stapel liegen
    const st = G.stash || [];
    for (let i = 0; i < st.length && bw.items.length < 3; i++) {
      if (G.cr[st[i]].sp === bw.sp) { bw.items.push(st[i]); st.splice(i, 1); i--; }
    }
    if (bw.items.length === 3) completeBowl(bw);
  }
}
function trayInsert(uid) {
  const sp = G.cr[uid].sp;
  let idx = -1;
  G.tray.forEach((u, i) => { if (G.cr[u].sp === sp) idx = i; });
  if (idx < 0) G.tray.push(uid); else G.tray.splice(idx + 1, 0, uid);
}
function canMove() {
  return G.bubbles.some(b => b.items.length && !isBlocked(b) && b.items.some(u => openBowlFor(G.cr[u].sp)));
}

// ---------- Darstellung ----------
const BOWL_SVG = `<svg class="bowl-svg" viewBox="0 0 100 86" preserveAspectRatio="none">
  <defs><linearGradient id="bw-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bdf0ff" stop-opacity=".55"/><stop offset="1" stop-color="#4fb8f0" stop-opacity=".75"/></linearGradient></defs>
  <path d="M24 16 C2 30 2 70 30 80 L70 80 C98 70 98 30 76 16 Z" fill="rgba(210,245,255,.28)" stroke="rgba(255,255,255,.85)" stroke-width="2.5"/>
  <path d="M14 34 C10 52 14 70 30 78 L70 78 C86 70 90 52 86 34 Q50 40 14 34Z" fill="url(#bw-water)"/>
  <path d="M22 70 Q50 62 78 70 L70 78 L30 78Z" fill="#e8d9a8" opacity=".9"/>
  <ellipse cx="50" cy="15" rx="28" ry="6" fill="rgba(220,248,255,.35)" stroke="#fff" stroke-width="3"/>
  <path d="M18 40 Q16 56 24 66" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".7"/>
</svg>`;

function crHTML(uid, style = '') {
  const c = G.cr[uid];
  return `<div class="cr${c.gold ? ' gold' : ''}" data-uid="${uid}" style="${style}">${creatureSVG(c.sp, `style="transform:rotate(${c.rot}deg)${c.flip ? ' scaleX(-1)' : ''}"`)}</div>`;
}
// Positionen (x, y, Größe) relativ zur Blase – so gewählt, dass die Tiere im Kreis bleiben
const POS = {
  1: [[.5, .5, .66]],
  2: [[.35, .39, .54], [.65, .63, .54]],
  3: [[.31, .35, .48], [.69, .37, .48], [.5, .7, .48]],
  4: [[.31, .32, .42], [.69, .32, .42], [.31, .68, .42], [.69, .68, .42]],
  5: [[.29, .3, .38], [.71, .3, .38], [.5, .52, .38], [.29, .74, .38], [.71, .74, .38]],
};

function renderBoard() {
  const board = $('#board'), stage = $('#stage');
  const W = board.clientWidth, H = board.clientHeight;
  const s = Math.min(W / 100, H / G.H);
  G.s = s;
  Object.assign(stage.style, { width: 100 * s + 'px', height: G.H * s + 'px', left: (W - 100 * s) / 2 + 'px', top: (H - G.H * s) + 'px' });
  const existing = new Map([...stage.children].map(e => [e.dataset.b, e]));
  const keep = new Set();
  for (const b of G.bubbles) {
    if (!b.items.length) continue;
    const id = String(b.id); keep.add(id);
    const d = b.r * 2 * s;
    let el = existing.get(id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'bubble'; el.dataset.b = id;
      stage.appendChild(el);
    }
    el.style.width = el.style.height = d + 'px';
    // Spezialblasen: Aussehen und Anzeige (Zahl, Schloss, Schlüssel)
    for (const k of ['lock', 'key', 'ice', 'algae', 'pearl']) el.classList.toggle('k-' + k, b.kind === k && (k === 'key' || !b.open));
    el.classList.toggle('k-chest', !!b.chest);
    let bx = el.querySelector('.bx');
    const label = b.chest ? `${CHEST_ICON}${b.chest}` : b.open && b.kind !== 'key' ? '' : b.kind === 'lock' ? '🔒' : b.kind === 'key' ? '🔑' : b.kind === 'ice' ? `<i>❄</i>${b.count}` : b.kind === 'algae' ? `<i>🌿</i>${b.count}` : '';
    if (label) {
      if (!bx) { bx = document.createElement('div'); bx.className = 'bx'; el.appendChild(bx); }
      bx.innerHTML = label; bx.style.fontSize = (d * (b.chest ? .14 : b.kind === 'key' ? .2 : .24)) + 'px';
      bx.classList.toggle('corner', b.kind === 'key' || !!b.chest);
      bx.classList.toggle('chest', !!b.chest);
    } else if (bx) bx.remove();
    // Jedes Tier behält seinen Platz in der Blase – nichts rückt nach, wenn eines herausgenommen wird
    const pos = POS[b.cap] || POS[3];
    const crs = new Map([...el.querySelectorAll('.cr')].map(c => [c.dataset.uid, c]));
    b.items.forEach((u, i) => {
      let c = crs.get(u);
      if (!c) { el.insertAdjacentHTML('beforeend', crHTML(u)); c = el.lastElementChild; }
      c.style.animationDelay = -(G.cr[u].slot % 3) + 's';      // fester Schaukel-Takt je Platz, auch wenn ein Nachbar wegfällt
      crs.delete(u);
      const p = pos[G.cr[u].slot] || pos[i] || POS[3][i];
      Object.assign(c.style, { left: p[0] * 100 + '%', top: p[1] * 100 + '%', width: p[2] * 100 + '%' });
    });
    crs.forEach(c => c.remove());
  }
  existing.forEach((e, id) => { if (!keep.has(id)) e.remove(); });
  applyPositions();
}
// Positionen aus der Physik übernehmen. Ganz oberhalb wartende Blasen sind unsichtbar,
// angeschnittene sind nur angedeutet (nicht antippbar), nur vollständig sichtbare sind aktiv.
function applyPositions(live) {   // live = Physik läuft noch -> nicht runden
  const s = G.s || 1, stage = $('#stage');
  for (const b of G.bubbles) {
    const el = stage.querySelector(`[data-b="${b.id}"]`);
    if (!el) continue;
    // einmal gezeigte Blasen nie wieder ausblenden – rutschen sie nach oben hinaus, schneidet der Spielfeldrand sie ab
    const hidden = !el._shown && b.y + b.r < 1.5;
    el.style.display = hidden ? 'none' : '';
    if (hidden) continue;
    el._shown = true;
    // Bewegt sich die Blase, stufenlos zeichnen (sonst ruckelt sie Pixel für Pixel); ruht sie, auf ganze Pixel setzen.
    // Winzige Änderungen (≤ 1/2 Pixel) gar nicht erst zeichnen – das verhindert Mini-Zittern.
    let px = (b.x - b.r) * s, py = (b.y - b.r) * s;
    // Ruhend: auf ganze Pixel – aber nur, wenn sie dadurch nicht sichtbar springt (sonst Hin und Her 238,5 ↔ 239)
    const rest = !live;
    if (rest && Number.isInteger(el._px) && Number.isInteger(el._py) && Math.abs(px - el._px) <= .5 && Math.abs(py - el._py) <= .5) { px = el._px; py = el._py; }
    else if (rest) { px = Math.round(px); py = Math.round(py); }
    if (el._px === undefined || Math.abs(px - el._px) > .5 || Math.abs(py - el._py) > .5 || (rest && (px !== el._px || py !== el._py))) {
      el._px = px; el._py = py;
      el.style.transform = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0)`;
    }
    const blocked = isBlocked(b);
    if (!blocked) b.live = true;
    el.classList.toggle('peek', blocked);
  }
}
function renderBowls() {
  $('#bowls').innerHTML = G.bowls.map((w, i) => w.locked
    ? `<div class="bowl locked" data-bowl="${i}">${BOWL_SVG}<div class="lock">🔒</div></div>`
    : `<div class="bowl ${w.completing ? 'done' : ''}" data-bowl="${i}">${BOWL_SVG}<div class="bowl-fish">${w.items.map(u => crHTML(u)).join('')}</div></div>`).join('');
  $('#cards').innerHTML = G.bowls.map((w, i) => w.locked
    ? G.mode?.duel ? '<div class="card empty"></div>' : `<div class="card buy" data-buy="${i}"><span class="price">${COIN}${BOWL_PRICE}</span></div>`
    : `<div class="card ${w.sp ? '' : 'empty'} ${w.completing ? 'done' : ''}">${w.sp ? creatureSVG(w.sp) + `<b>${w.items.length}/3</b>` : '<span class="check">✓</span>'}${w.sp && G.queue.length ? `<i class="stack">+${G.queue.length}</i>` : ''}</div>`).join('');
}
function renderTray() {
  const t = $('#tray');
  const st = G.stash || [];
  // 6. Feld = Stapelfeld: erst sichtbar, wenn der Besen benutzt wurde; alle Tiere liegen übereinander, die Zahl zeigt die Menge
  const stash = st.length
    ? `<div class="slot stash">${st.map((u, i) => crHTML(u, `z-index:${i + 1}`)).join('')}<b class="stash-n">${st.length}</b></div>`
    : '<div class="slot stash empty" aria-hidden="true"></div>';
  t.innerHTML = Array.from({ length: TRAY }, (_, i) => `<div class="slot${i >= G.trayMax ? ' off' : ''}">${G.tray[i] ? crHTML(G.tray[i]) : ''}</div>`).join('') + stash;
  t.classList.toggle('danger', G.tray.length >= G.trayMax - 1);
}
function renderHUD() {
  $('#cnt').textContent = `${G.collected}/${G.total}`;
  renderCoins();
  $('#lvl-title').textContent = G.mode ? G.mode.title : `Level ${G.level}`;
  $('#lvl-title').classList.toggle('long', !!G.mode);
  const tg = $('#lvl-tier'); tg.hidden = !G.tier; tg.textContent = TIER_NAME[G.tier]; tg.className = 'tier t' + G.tier;
  for (const k of ['net', 'brush', 'shuffle']) {
    const b = document.querySelector(`[data-booster="${k}"]`);
    b.querySelector('.badge').textContent = save.boosters[k] || '+';
    b.classList.toggle('empty', !save.boosters[k]);
  }
  const tm = $('#timer');
  tm.hidden = !G.timed && !G.mode?.duel;
  if (G.mode?.duel) tm.textContent = `⭐ ${G.score}`;
  if (G.timed) {
    const t = Math.max(0, G.timeLeft);
    tm.textContent = `⏱ ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    tm.classList.toggle('low', t <= 10);
  }
}
// Reihenfolge wichtig: erst alles um das Spielfeld herum befüllen (Kopfzeile kann höher werden), dann das Spielfeld vermessen
function render() { renderHUD(); renderBowls(); renderTray(); renderBoard(); }

// ---------- Flug-Animationen (FLIP) ----------
const flying = new Map();
const fx = () => $('#fx');
// Platz eines Tieres in den Blasen (Blase + Platznummer), sonst null
const bubblePlace = (el, u) => { const b = el.closest('#stage [data-b]'); return b && G ? b.dataset.b + ':' + G.cr[u]?.slot : null; };
function captureRects() {
  const m = new Map();
  document.querySelectorAll('#screen-game .cr[data-uid]').forEach(el => {
    const u = el.dataset.uid, f = flying.get(u);
    const r = f ? f.clone.getBoundingClientRect() : el.getBoundingClientRect();
    r.place = bubblePlace(el, u);
    m.set(u, r);
  });
  return m;
}
function animateMoves(before, stagger = false) {
  let i = 0;
  document.querySelectorAll('#screen-game .cr[data-uid]').forEach(el => {
    const u = el.dataset.uid, a = before.get(u);
    if (!a) return;
    // gleicher Platz in derselben Blase -> nichts zu fliegen (sonst verschwindet das Tier kurz und erscheint neu)
    if (a.place && a.place === bubblePlace(el, u)) return;
    const f = flying.get(u);
    // abgebrochener Flug: Kopie weg und das echte Tier wieder sichtbar machen (sonst bleibt es unsichtbar)
    if (f) { f.anim.cancel(); f.clone.remove(); flying.delete(u); el.style.visibility = ''; }
    const b = el.getBoundingClientRect();
    if (Math.abs(a.left - b.left) < 1 && Math.abs(a.top - b.top) < 1 && Math.abs(a.width - b.width) < 1) return;
    const clone = el.cloneNode(true);
    clone.removeAttribute('data-uid');
    clone.className = 'cr flying' + (el.classList.contains('gold') ? ' gold' : '');
    clone.removeAttribute('style');
    Object.assign(clone.style, { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px' });
    fx().appendChild(clone);
    el.style.visibility = 'hidden';
    const dx = a.left - b.left, dy = a.top - b.top, sc = a.width / b.width;
    const far = Math.hypot(dx, dy) > 70;
    const frames = [{ transform: `translate(${dx}px,${dy}px) scale(${sc})` }];
    if (far) frames.push({ transform: `translate(${dx * .45}px,${dy * .45 - 50}px) scale(${Math.max(sc, 1) * 1.3})`, offset: .45 });
    frames.push({ transform: 'none' });
    const anim = clone.animate(frames, { duration: far ? 460 : 260, easing: 'cubic-bezier(.35,.75,.35,1)', delay: stagger ? (i++) * 90 : 0, fill: 'backwards' });
    flying.set(u, { clone, anim });
    anim.onfinish = () => {
      clone.remove(); flying.delete(u);
      const cur = document.querySelector(`#screen-game .cr[data-uid="${u}"]`);
      if (cur) cur.style.visibility = '';
    };
  });
}
function commit(fn, stagger = false) {
  if (window.SIM) { fn(); if (G) dropEmpty(); return; }
  const before = captureRects();
  const ids0 = G ? G.bubbles.map(b => b.id).join() : '';
  fn();
  if (G) dropEmpty();
  // Physik nur wecken, wenn wirklich eine Blase geplatzt ist oder neu dazukam – sonst bleibt alles ruhig liegen
  if (G && G.bubbles.map(b => b.id).join() !== ids0) physWake();
  render();
  animateMoves(before, stagger);
  // Sicherheitsnetz: Kein Tier darf ohne laufenden Flug unsichtbar bleiben
  document.querySelectorAll('#screen-game .cr[data-uid]').forEach(el => {
    if (el.style.visibility === 'hidden' && !flying.has(el.dataset.uid)) el.style.visibility = '';
  });
}
// Beim Drehen/Größenändern: laufende Flüge sofort beenden (sonst bleiben Kopien stehen),
// Spielfeld an das neue Format anpassen und ohne Animation neu zeichnen.
function finishFlights() {
  flying.forEach(f => { f.anim.cancel(); f.clone.remove(); });
  flying.clear();
  document.querySelectorAll('#fx .cr.flying').forEach(c => c.remove());
  document.querySelectorAll('#screen-game .cr[data-uid]').forEach(el => el.style.visibility = '');
}
function onResize() {
  if (!G || $('#screen-game').hidden) return;
  finishFlights();
  document.body.classList.add('no-anim');
  render();
  void document.body.offsetWidth;
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('no-anim')));
  setTimeout(tutRender, 60);
}
// Mobile Browser bauen beim ersten Flug-Klon ihre Grafik-Ebenen um – dabei blitzen abgedunkelte Blasen kurz hell auf.
// Deshalb gleich beim Levelstart einen unsichtbaren Mini-Flug abspielen, damit das vor dem ersten Antippen passiert.
function prewarmLayers() {
  const d = document.createElement('div');
  d.className = 'cr flying';
  Object.assign(d.style, { left: '-40px', top: '-40px', width: '20px', height: '20px', opacity: '0' });
  fx().appendChild(d);
  const a = d.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: 'translate(10px,10px) scale(1.2)' }], { duration: 300 });
  a.onfinish = () => d.remove();
}
function clearFx() {
  flying.forEach(f => f.anim.cancel()); flying.clear();
  fx().innerHTML = '';
}

function burstAt(r) {
  const d = document.createElement('div');
  d.className = 'burst';
  Object.assign(d.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  for (let i = 0; i < 8; i++) {
    const p = document.createElement('i');
    p.style.setProperty('--a', (i * 45) + 'deg');
    d.appendChild(p);
  }
  fx().appendChild(d);
  setTimeout(() => d.remove(), 650);
  Sfx.burst();
}
function sparkleAt(r, n = 14) {
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  for (let i = 0; i < n; i++) {
    const s = document.createElement('div');
    s.className = 'spark';
    const a = Math.random() * Math.PI * 2, dd = 40 + Math.random() * 70;
    s.style.left = cx + 'px'; s.style.top = cy + 'px';
    s.style.setProperty('--dx', Math.cos(a) * dd + 'px');
    s.style.setProperty('--dy', Math.sin(a) * dd + 'px');
    s.style.background = ['#fff59a', '#ffffff', '#8ff3ff', '#ffc2f0'][i % 4];
    fx().appendChild(s);
    setTimeout(() => s.remove(), 800);
  }
}

// ---------- Spielzüge ----------
function completeBowl(bw) {
  bw.completing = true; G.pending++;
  const g = G, idx = G.bowls.indexOf(bw);
  if (window.SIM) { G.collected += 3; bw.items = []; bw.sp = null; bw.completing = false; G.pending--; onBowlDone(); settle(); return; }
  setTimeout(() => {
    if (G !== g) return;
    const el = document.querySelector(`[data-bowl="${idx}"]`);
    if (el) {
      el.querySelectorAll('.cr').forEach(c => c.classList.add('pop'));
      sparkleAt(el.getBoundingClientRect(), 18);
    }
    Sfx.match(); vib(25);
    setTimeout(() => {
      if (G !== g) return;
      commit(() => {
        for (const u of bw.items) {
          const sp = G.cr[u].sp;
          save.caught[sp] = (save.caught[sp] || 0) + 1;
          G.collected++;
          if (G.cr[u].gold) goldCaught(sp, idx);
        }
        save.aquarium.push(bw.sp);
        if (save.aquarium.length > 60) save.aquarium.shift();
        bw.items = []; bw.sp = null; bw.completing = false; G.pending--;
        onBowlDone();
        settle();
      });
      persist();
      afterChange();
    }, 380);
  }, 470);
}

function pick(uid) {
  const b = bubbleOf(uid);
  const sp = G.cr[uid].sp, bw = openBowlFor(sp);
  if (!bw && G.tray.length >= G.trayMax) {
    shake($('#tray')); Sfx.error(); vib(40);
    toast('Die Ablage ist voll!');
    return;
  }
  if (G.mode?.duel) G.score += bw ? DUEL_DIRECT : DUEL_TRAY;
  const bEl = document.querySelector(`[data-b="${b.id}"]`);
  const burst = b.items.length === 1 && bEl ? bEl.getBoundingClientRect() : null;
  if (burst && b.kind === 'key') G.keyRect = burst;          // für den fliegenden Schlüssel
  commit(() => {
    b.items.splice(b.items.indexOf(uid), 1);
    chestTick();
    onFishTaken(b);
    if (bw) { bw.items.push(uid); if (bw.items.length === 3) completeBowl(bw); }
    else trayInsert(uid);
  });
  if (burst) burstAt(burst);
  if (!window.SIM) setTimeout(() => bw ? Sfx.splash() : Sfx.plop(), 380);
  vib(8);
  afterChange();
}

function onBoardTap(e) {
  // Sicherheitsnetz: verlorenes Level ohne offenes Fenster -> Fenster wieder zeigen
  if (G && G.over && G.lostReason && $('#modal').hidden) { loseLevel(G.lostReason); return; }
  if (!G || G.over || G.paused) return;
  const bEl = e.target.closest('.bubble');
  if (!bEl) return;
  const b = G.bubbles.find(x => x.id === +bEl.dataset.b);
  if (!b || !b.items.length) return;
  if (isMoving(b)) return;                    // Blase rutscht gerade noch – Tippen ignorieren
  if (isBlocked(b)) return;   // nur angedeutete Blase – noch nicht im Spiel
  if (isLocked(b)) { shake(bEl); Sfx.error(); toast(SPECIAL_INFO[b.kind].hint); return; }
  let uid = e.target.closest('.cr[data-uid]')?.dataset.uid;
  if (!uid) {
    let best = 1e9;
    bEl.querySelectorAll('.cr[data-uid]').forEach(c => {
      const r = c.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - e.clientX, r.top + r.height / 2 - e.clientY);
      if (d < best) { best = d; uid = c.dataset.uid; }
    });
  }
  if (uid && TUT.step === 2 && uid !== TUT.target) { shake(document.querySelector(`#stage .cr[data-uid="${TUT.target}"]`)?.closest('.bubble') || bEl); return; }
  if (uid) { Sfx.pop(); pick(uid); tutPicked(uid); }
}

function afterChange() {
  renderHUD();
  if (!G || G.over) return;
  const left = G.bubbles.reduce((a, b) => a + b.items.length, 0);
  if (left === 0 && G.tray.length === 0 && !(G.stash || []).length && G.pending === 0 && G.bowls.every(w => !w.items.length)) {
    G.over = true;
    const g = G; setTimeout(() => { if (G === g) winLevel(); }, 450);      // nur, wenn es noch dasselbe Level ist
  } else if (G.tray.length >= G.trayMax && G.pending === 0) {
    G.over = true;
    const g = G; setTimeout(() => { if (G === g) loseLevel('tray'); }, 500);
  }
}

// ---------- Münzen & Käufe ----------
const COIN = `<svg class="coin" viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#ffcf2e" stroke="#c27b00" stroke-width="3"/><circle cx="20" cy="20" r="11" fill="none" stroke="#e8a200" stroke-width="2.5"/><path d="M14 13 Q18 10 22 12" stroke="#fff6c0" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`;
function renderCoins() {
  document.querySelectorAll('.coins-val').forEach(e => e.textContent = save.coins);
}
function spend(n) {
  if (save.coins < n) return false;
  save.coins -= n; persist(); renderCoins();
  return true;
}
function noCoins(n) {
  showModal(`<div class="ribbon red">Zu wenig Münzen</div>
    <div class="big-coin">${COIN}</div>
    <p>Du brauchst ${n} Münzen, hast aber nur ${save.coins}.</p>
    <p class="small">Münzen bekommst du für jedes geschaffte Level – mit 3 Sternen gibt's extra!</p>
    <button class="btn green" data-act="close">OK</button>`, { close: hideModal });
}
function offerBowl() {
  if (!G || G.over) return;
  if (G.mode?.duel) { toast('Im Duell haben beide 3 Aquarien'); return; }
  const idx = G.bowls.findIndex(w => w.locked);
  if (idx < 0) return;
  showModal(`<div class="ribbon">Aquarium freischalten</div>
    <div class="hero-bowl">${BOWL_SVG}<div class="lock">🔒</div></div>
    <p>Ein zusätzliches Aquarium gibt dir in diesem Level mehr Platz zum Sortieren.</p>
    <button class="btn orange" data-act="buy">Kaufen für ${COIN} ${BOWL_PRICE}</button>
    <button class="btn ghost" data-act="close">Später</button>`, {
    close: hideModal,
    buy: () => {
      if (!spend(BOWL_PRICE)) return noCoins(BOWL_PRICE);
      hideModal();
      commit(() => { G.bowls[idx].locked = false; settle(); });
      const el = document.querySelector(`[data-bowl="${idx}"]`);
      if (el) sparkleAt(el.getBoundingClientRect(), 22);
      Sfx.match(); afterChange();
    },
  });
}
function offerBooster(k) {
  showModal(`<div class="ribbon">${BOOSTER_INFO[k].name}</div>
    <div class="ricon big">${BOOSTER_ICONS[k]}</div>
    <p>${BOOSTER_INFO[k].desc}</p>
    <button class="btn orange" data-act="buy">Kaufen für ${COIN} ${BOOSTER_PRICE}</button>
    <button class="btn ghost" data-act="close">Abbrechen</button>`, {
    close: hideModal,
    buy: () => {
      if (!spend(BOOSTER_PRICE)) return noCoins(BOOSTER_PRICE);
      save.boosters[k] = (save.boosters[k] || 0) + 1; persist();
      hideModal(); renderHUD(); Sfx.booster();
    },
  });
}

// ---------- Booster ----------
const BOOSTER_INFO = {
  net: { name: 'Kescher', desc: 'Fängt die fehlenden Tiere für ein Glas – auch aus verdeckten Blasen.' },
  brush: { name: 'Aufräumen', desc: 'Räumt die ganze Ablage in ein Extra-Feld. Von dort gehen die Tiere von selbst ins passende Aquarium.' },
  shuffle: { name: 'Wirbel', desc: 'Mischt alle Tiere in den Blasen neu.' },
};
function useBooster(k) {
  if (!G || G.over || G.paused) return;
  if (G.mode?.duel) { toast('Im Duell gibt es keine Booster'); return; }
  if (!save.boosters[k]) { offerBooster(k); return; }
  const ok = ({ net: boostNet, brush: boostBrush, shuffle: boostShuffle })[k]();
  if (!ok) return;
  save.boosters[k]--; G.usedBoosters++; persist();
  Sfx.booster(); vib(30);
  boosterFx(k);
  afterChange();
}
function boostNet() {
  const cands = G.bowls.filter(w => w.sp && !w.completing && w.items.length < 3).sort((a, b) => b.items.length - a.items.length);
  if (!cands.length) { toast('Gerade kein Glas frei – gleich nochmal!'); return false; }
  const bw = cands[0], need = 3 - bw.items.length;
  const src = [];
  G.bubbles.forEach(b => b.items.forEach(u => { if (G.cr[u].sp === bw.sp) src.push({ b, u, s: (isBlocked(b) ? 0 : 100) + b.y * .1 + Math.random() }); }));
  src.sort((a, b) => b.s - a.s);
  const take = src.slice(0, need);
  const bursts = [];
  commit(() => {
    for (const t of take) {
      t.b.items.splice(t.b.items.indexOf(t.u), 1);
      if (!t.b.items.length) { const el = document.querySelector(`[data-b="${t.b.id}"]`); if (el) bursts.push(el.getBoundingClientRect()); }
      bw.items.push(t.u);
    }
    if (bw.items.length === 3) completeBowl(bw);
  }, true);
  bursts.forEach(burstAt);
  return true;
}
function boostBrush() {
  if (!G.tray.length) { toast('Die Ablage ist schon leer.'); return false; }
  // Wie im Original: alle Tiere aus der Ablage wandern ins Stapelfeld (6. Feld). Die Blasen bleiben unberührt.
  commit(() => {
    G.stash = (G.stash || []).concat(G.tray);
    G.tray = [];
    settle();
  }, true);
  return true;
}
// Stapelfeld antippen: zeigen, welche Tiere drin liegen (nach Art gruppiert)
function openStash() {
  if (!G || G.over || !(G.stash || []).length) return;
  const counts = new Map();
  for (const u of G.stash) counts.set(G.cr[u].sp, (counts.get(G.cr[u].sp) || 0) + 1);
  Sfx.click();
  showModal(`<div class="ribbon">Im Stapelfeld</div>
    <p>Diese Tiere gehen von selbst ins Aquarium, sobald es nach ihrer Art sucht.</p>
    <div class="stash-list">${[...counts].map(([sp, n]) => `<div class="stash-item">${creatureSVG(sp)}<b>${n}×</b></div>`).join('')}</div>
    <button class="btn green" data-act="close">Weiter</button>`, { close: hideModal });
}
function boostShuffle() {
  const all = [];
  G.bubbles.forEach(b => all.push(...b.items));
  if (all.length < 2) { toast('Hier gibt es nichts mehr zu mischen.'); return false; }
  shuffle(all);
  let k = 0;
  // erst ALLE bisherigen Plätze merken, dann neu verteilen – sonst erbt ein Tier den Platz eines anderen
  const slotsByBubble = G.bubbles.map(b => b.items.map(u => G.cr[u].slot));
  commit(() => G.bubbles.forEach((b, bi) => {
    const slots = slotsByBubble[bi], n = b.items.length;
    b.items = all.slice(k, k + n); k += n;
    b.items.forEach((u, i) => G.cr[u].slot = slots[i]);
  }));
  return true;
}
function boosterFx(k) {
  const d = document.createElement('div');
  d.className = 'booster-fx ' + k;
  d.innerHTML = BOOSTER_ICONS[k];
  fx().appendChild(d);
  setTimeout(() => d.remove(), 900);
}

// ---------- Timer ----------
let timerId = null;
function startTimer() {
  clearInterval(timerId);
  if (!G.timed && !G.mode?.duel) return;
  timerId = setInterval(() => {
    if (!G || G.over || G.paused || document.hidden) return;
    if (G.mode?.duel) { G.elapsed++; return; }
    if (G.timeLeft > 0) G.timeLeft--;
    renderHUD();
    if (G.timeLeft > 0) return;
    // Läuft gerade noch ein volles Glas aus (Tiere schwimmen hinein), erst dessen Ergebnis abwarten
    if (G.pending > 0) return;
    afterChange();                       // vielleicht ist das Level genau jetzt geschafft
    if (!G.over) { G.over = true; loseLevel('time'); }
  }, 1000);
}

// ---------- Level-Ablauf ----------
// nach „Nochmal“ oder „Neu starten“: Sonderlevel bleibt Sonderlevel
const restartLevel = () => startLevel(G.level, G.mode);
function startLevel(L, mode = null) {
  if (updateWaiting && applyUpdate()) return;
  checkForUpdate();
  modalQueue.length = 0;
  if (!mode && regionIntro(L, () => startLevel(L))) return;
  hideModal(); clearFx();
  setRegion(L);
  showScreen('game');
  // Ablage-Plätze schon vor dem Messen anlegen, damit die Spielfeldgröße stimmt (sonst ist das Feld beim ersten Level zu hoch)
  if (!$('#tray').children.length) $('#tray').innerHTML = '<div class="slot"></div>'.repeat(TRAY) + '<div class="slot stash empty"></div>';
  if (!$('#cards').children.length) $('#cards').innerHTML = '<div class="card empty"></div>'.repeat(BOWLS);
  if (!$('#bowls').children.length) $('#bowls').innerHTML = '<div class="bowl"></div>'.repeat(BOWLS);
  requestAnimationFrame(() => {
    if (mode?.seed) RNG = seededRNG(mode.seed);      // Duell: für beide genau dasselbe Level
    G = genLevel(L, mode);
    relayout(800);                     // Starthaufen einmal komplett „setzen“ lassen …
    assignSpecials(L, mode ? mode.specials || [] : null);
    RNG = Math.random;
    if (!mode) { assignGold(L); assignChest(L); }
    if (!window.SIM) {
      // … und gestaffelt hineinfallen: untere Blasen zuerst, jede mit eigener Verzögerung, Höhe, Tempo und Seitenschwung
      const t0 = performance.now();
      [...G.bubbles].sort((a, b) => b.y - a.y).forEach((b, i) => {
        b.y -= G.H + 20 + Math.random() * 45;
        b.vx = (Math.random() - .5) * 60;
        b.vy = Math.random() * 70;
        b.hold = t0 + Math.min(i * 70, 1600) + Math.random() * 160;
      });
    }
    settle();
    $('#stage').innerHTML = '';
    render();
    prewarmLayers();
    physWake();
    startTimer();
    if (mode) { mode.intro?.(); return; }
    if (L === 1 && !save.tutorialDone) setTimeout(tutStart, 1800);
    // Saisontier vorstellen – nach einem anderen Hinweis (neue Art, schweres Level …) statt ihn zu ersetzen
    const xs = SEASON.list.length && !(L === 1 && !save.tutorialDone) && G.species.map(id => SPECIES_BY_ID[id]).find(sp => sp.season && !(save.xmasSeen || {})[sp.id]);
    if (xs) {
      const lvl = G;
      setTimeout(() => {
        const show = () => {
          if (G !== lvl) return;
          save.xmasSeen = { ...(save.xmasSeen || {}), [xs.id]: true }; persist();
          showModal(`<div class="ribbon ${XMAS ? 'xred' : 'gold'}">${SEASON.icon} ${SEASON.title}!</div>
            <div class="hero-cr">${creatureSVG(xs.id)}</div>
            <h2>${xs.name}</h2>
            <p>${xs.name} ${SEASON.text} – fang es, solange es da ist!</p>
            <button class="btn green" data-act="close">Los geht's!</button>`, { close: hideModal });
        };
        queueInfo(show);
      }, 2500);
    }
    goldIntro();
    chestIntro();
    const u = unlockedCount(L);
    const kinds = [...new Set(G.bubbles.map(b => b.kind === 'key' ? 'lock' : b.kind).filter(Boolean))];
    const newKind = kinds.find(k => !(save.specialsSeen || {})[k]);
    if (newKind && u <= save.seen) {
      save.specialsSeen = { ...(save.specialsSeen || {}), [newKind]: true }; persist();
      const info = SPECIAL_INFO[newKind];
      setTimeout(() => showModal(`<div class="ribbon">Neu: ${info.title}</div>
        <div class="sp-demo"><div class="bubble k-${newKind}"><div class="bx">${newKind === 'ice' || newKind === 'algae' ? `<i>${info.icon}</i>3` : newKind === 'pearl' ? '' : info.icon}</div></div>${newKind === 'lock' ? '<div class="bubble k-key"><div class="bx corner">🔑</div></div>' : ''}</div>
        <p>${info.text}</p>
        <button class="btn green" data-act="close">Verstanden!</button>`, { close: hideModal }), 2200);
    } else if (u > save.seen) {
      const sp = SPECIES[u - 1];
      save.seen = u; persist();
      setTimeout(() => showModal(`
        <div class="ribbon">Neue Art entdeckt!</div>
        <div class="hero-cr">${creatureSVG(sp.id)}</div>
        <h2>${sp.name}</h2>
        <p>${sp.name} schwimmt ab jetzt in den Blasen mit.</p>
        <button class="btn green" data-act="close">Los geht's!</button>`, { close: hideModal }), 500);
    } else if (G.tier) {
      setTimeout(() => showModal(`
        <div class="ribbon ${G.tier === 2 ? 'red' : 'orange'}">${TIER_NAME[G.tier]}es Level</div>
        ${worriedFish(G.tier)}
        <h2>${G.tier === 2 ? '🔥🔥' : '🔥'} Level ${L}</h2>
        <p>${G.tier === 2 ? 'Oh oh … Zitrino zittert schon!' : 'Oh je, das wird knifflig!'} Plane deine Züge gut – ein 3. Aquarium gibt's für ${BOWL_PRICE} Münzen.</p>
        <button class="btn green" data-act="close">Los geht's!</button>`, { close: hideModal }), 400);
    } else if (G.timed) {
      setTimeout(() => showModal(`
        <div class="ribbon orange">Zeit-Challenge</div>
        <h2>⏱ ${G.timeLeft} Sekunden</h2>
        <p>Sortiere alle Tiere, bevor die Zeit abläuft!</p>
        <button class="btn green" data-act="close">Start</button>`, { close: hideModal }), 400);
    }
  });
}

function winLevel() {
  clearInterval(timerId);
  if (G.mode) { G.mode.win(); return; }
  Sfx.win(); vib([30, 60, 30]);
  confetti();
  const L = G.level;
  const replay = L < save.level;
  save.level = Math.max(save.level, L + 1);
  const starsWon = G.usedBoosters === 0 ? 3 : G.usedBoosters <= 2 ? 2 : 1;
  const before = save.stars[L] || 0;
  save.stars[L] = Math.max(before, starsWon);
  // Erstes Mal: volle Belohnung. Wiederholung: kleiner Grundbetrag + Bonus für jeden neu verdienten Stern
  const newStars = Math.max(0, starsWon - before);
  const coins = replay ? 5 + newStars * 10 : 10 + starsWon * 5 + [0, 15, 30][G.tier];
  save.coins += coins;
  let reward = `<div class="reward coins">${COIN}<span>+${coins} Münzen</span></div>`;
  if (replay && newStars) reward += `<p class="small">Neuer Rekord: ${starsWon} Sterne!</p>`;
  if (!replay && L % 5 === 0) {
    const k = ['net', 'brush', 'shuffle'][rand(3)];
    save.boosters[k] = (save.boosters[k] || 0) + 1;
    reward += `<div class="reward"><div class="ricon">${BOOSTER_ICONS[k]}</div><span>+1 ${BOOSTER_INFO[k].name}</span></div>`;
  }
  if (!replay && starsWon === 3) reward += earnShells(1 + G.tier);
  persist();
  const nyeNew = earnNyeCard();
  reviewSnap();
  const newCard = replay ? -1 : POSTCARDS.findIndex(pc => pc.level === L);
  const species = [...new Set(Object.values(G.cr).map(c => c.sp))];
  const stars = G.usedBoosters === 0 ? 3 : G.usedBoosters <= 2 ? 2 : 1;
  showModal(`
    <div class="ribbon">Level ${L} geschafft!</div>
    <div class="stars">${[1, 2, 3].map(i => `<span class="${i <= stars ? 'on' : ''}">★</span>`).join('')}</div>
    <p>${G.total} Tiere sortiert – neue Bewohner für dein Aquarium:</p>
    <div class="mini-row">${species.map(s => `<div>${creatureSVG(s)}</div>`).join('')}</div>
    ${G.goldWon ? goldReward(G.goldWon) : ''}
    ${G.chestWon ? `<div class="reward coins">${CHEST_ICON}<span>+${CHEST_COINS} aus der Truhe</span></div>` : ''}
    ${reward}
    <button class="btn green" data-act="next">Weiter</button>
    <button class="btn ghost" data-act="map">Levelkarte</button>`, {
    next: () => {
      const go = () => startLevel(L + 1), cards = [...(nyeNew ? [nyeCard()] : []), ...(newCard >= 0 ? [newCard] : [])];
      const step = () => cards.length ? showPostcard(cards.shift(), true, step) : go();
      step();
    },
    map: () => nyeNew ? showPostcard(nyeCard(), true, () => { hideModal(); openMap(); }) : (hideModal(), openMap()),
    aqua: () => { hideModal(); openAquarium(); },
  });
}

function loseLevel(reason) {
  if (G.mode?.lose) { G.mode.lose(); return; }
  clearInterval(timerId);
  if (G) G.lostReason = reason;
  Sfx.lose(); vib([60, 40, 60]);
  const L = G.level;
  const acts = {
    retry: restartLevel,
    menu: () => { hideModal(); openMenu(); },
    brush: () => { hideModal(); G.over = false; G.lostReason = null; useBooster('brush'); startTimer(); afterChange(); },
    buybrush: () => {
      if (!spend(BOOSTER_PRICE)) return;
      save.boosters.brush = (save.boosters.brush || 0) + 1; persist();
      hideModal(); G.over = false; G.lostReason = null; useBooster('brush'); startTimer(); afterChange();
    },
    time: () => { hideModal(); G.over = false; G.lostReason = null; G.extraTime = true; G.timeLeft += 20; startTimer(); renderHUD(); afterChange(); },
  };
  let opts = '';
  if (reason === 'tray') {
    if (save.boosters.brush) opts += `<button class="btn orange" data-act="brush">Aufräumen nutzen (${save.boosters.brush})</button>`;
    // Nur „Aufräumen“ hilft: es holt Tiere aus der Ablage. Wirbel/Kescher leeren die Ablage nicht.
    else if (save.coins >= BOOSTER_PRICE) opts += `<button class="btn orange" data-act="buybrush">Aufräumen kaufen & nutzen (${COIN} ${BOOSTER_PRICE})</button>`;
    else opts += `<button class="btn orange" disabled>Aufräumen kaufen (${COIN} ${BOOSTER_PRICE})<small class="need">Du hast nur ${save.coins} Münzen</small></button>`;
  } else if (!G.extraTime) {
    opts += `<button class="btn orange" data-act="time">+20 Sekunden</button>`;
  }
  showModal(`
    <div class="ribbon red">${reason === 'tray' ? 'Ablage voll!' : 'Zeit abgelaufen!'}</div>
    <div class="hero-cr sad">${creatureSVG('puffi')}</div>
    <p>${reason === 'tray' ? 'Kein Platz mehr für weitere Tiere.' : 'Fast geschafft – versuch es nochmal!'}</p>
    ${opts}
    <button class="btn green" data-act="retry">Nochmal versuchen</button>
    <button class="btn ghost" data-act="menu">Menü</button>`, acts);
}

function confetti() {
  if (NYE) { partyFireworks(); return; }
  const cols = ['#ffd23a', '#ff6fb5', '#3c7cff', '#6fe0a0', '#ff7a3d', '#a271ff'];
  for (let i = 0; i < 60; i++) {
    const c = document.createElement('div');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = cols[i % cols.length];
    c.style.animationDelay = Math.random() * .6 + 's';
    c.style.setProperty('--dx', (Math.random() - .5) * 160 + 'px');
    c.style.setProperty('--r', rand(720) + 'deg');
    fx().appendChild(c);
    setTimeout(() => c.remove(), 3200);
  }
}

// ---------- Overlays ----------
let modalActs = {};
function showModal(html, acts = {}) {
  if (G) G.paused = true;
  modalActs = acts;
  const m = $('#modal');
  m.innerHTML = `<div class="panel">${html}</div>`;
  m.hidden = false;
}
const modalQueue = [];          // Hinweise, die nach dem Schließen des aktuellen Fensters folgen
function nextInfo() { if (modalQueue.length && $('#modal').hidden) modalQueue.shift()(); }
function queueInfo(show) { modalQueue.push(show); nextInfo(); }
function hideModal() {
  stopScanner();
  $('#modal').hidden = true;
  if (G) G.paused = false;
  if (modalQueue.length) setTimeout(nextInfo, 350);
}
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
}
function shake(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }

function openSettings() {
  const inGame = !$('#screen-game').hidden && G;
  const draw = () => showModal(`
    <div class="ribbon">Einstellungen</div>
    <label class="toggle"><span>🎵 Musik</span><input type="checkbox" data-set="music" ${save.music ? 'checked' : ''}><i></i></label>
    <label class="toggle"><span>🔊 Soundeffekte</span><input type="checkbox" data-set="sound" ${save.sound ? 'checked' : ''}><i></i></label>
    ${canVibrate ? `<label class="toggle"><span>📳 Vibration</span><input type="checkbox" data-set="vib" ${save.vib ? 'checked' : ''}><i></i></label>` : ''}
    <div class="help">
      <b>So geht's:</b> Tippe Tiere in den Blasen an. Passt ein Tier zu einer Karte unter den Gläsern, schwimmt es ins Glas – sonst landet es in der Ablage.
      Drei gleiche im Glas = gesammelt! Leere Blasen platzen und von oben rutschen neue nach. Ist die Ablage voll, ist das Level verloren.
    </div>
    ${save.dev ? `<button class="btn dev" data-act="dev">🛠 Entwicklermodus</button>` : ''}
    ${inGame ? `<button class="btn blue" data-act="tutorial">❓ Anleitung zeigen</button><button class="btn orange" data-act="restart">Level neu starten</button><button class="btn ghost" data-act="menu">Hauptmenü</button>` : ''}
    <button class="btn green" data-act="close">Weiter</button>
    ${inGame ? '' : `<button class="btn blue" data-act="transfer">💾 Spielstand übertragen</button><button class="btn link" data-act="reset">Fortschritt zurücksetzen</button>`}
    <p class="version" data-devtap>Blubberbucht v${APP_VERSION} · von BunnyLabs</p>`, {
    close: hideModal,
    restart: () => { if (G.mode?.duel) { toast('Im Duell zählt der erste Versuch'); return; } restartLevel(); },
    tutorial: () => { hideModal(); tutStart(); },
    transfer: () => openTransfer(draw),
    dev: () => openDev(draw),
    menu: () => { hideModal(); openMenu(); },
    reset: () => showModal(`<div class="ribbon red">Wirklich?</div><p>Level, Booster und Aquarium werden gelöscht.</p>
      <button class="btn orange" data-act="yes">Ja, zurücksetzen</button><button class="btn green" data-act="no">Abbrechen</button>`, {
      yes: () => { save = structuredClone(DEFAULTS); persist(); hideModal(); openMenu(); },
      no: draw,
    }),
  });
  draw();
}

// ---------- Spielstand übertragen (Code, ganz ohne Server oder Konto) ----------
const b64u = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = str => Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function pipe(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }
// Lange Listen kompakt schreiben, damit auch große Spielstände in einen QR-Code passen
function packSave(d) {
  const max = Math.max(0, ...Object.keys(d.stars).map(Number));
  d.stars = Array.from({ length: max }, (_, i) => d.stars[i + 1] || 0).join('');
  d.dive = Object.fromEntries(Object.entries(d.dive).map(([m, a]) => [m, a.reduce((x, t) => x + 2 ** t, 0).toString(36)]));
  d.aquarium = d.aquarium.slice(-24);
  return d;
}
function unpackSave(d) {
  if (typeof d.stars === 'string') d.stars = Object.fromEntries([...d.stars].map((c, i) => [i + 1, +c]).filter(([, n]) => n));
  for (const m in d.dive || {}) if (typeof d.dive[m] === 'string') { const v = parseInt(d.dive[m], 36); d.dive[m] = Array.from({ length: 31 }, (_, i) => i + 1).filter(t => Math.floor(v / 2 ** t) % 2); }
  return d;
}
async function exportCode() {
  const data = { ...save }; delete data.daily; delete data.duels;   // tägliche Serie und Duellliste bleiben am Gerät
  const raw = new TextEncoder().encode(JSON.stringify(packSave(data)));
  if (typeof CompressionStream === 'function') return 'BB2-' + b64u(await pipe(raw, new CompressionStream('deflate-raw')));
  return 'BB1-' + b64u(raw);
}
async function importCode(code) {
  code = code.trim().replace(/\s+/g, '');
  const [tag, body] = [code.slice(0, 4), code.slice(4)];
  let bytes = unb64u(body);
  if (tag === 'BB2-') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
  else if (tag !== 'BB1-') throw new Error('format');
  const data = JSON.parse(new TextDecoder().decode(bytes));
  if (typeof data.level !== 'number' || typeof data.coins !== 'number') throw new Error('inhalt');
  return unpackSave(data);
}
// Bibliotheken für QR-Codes nur bei Bedarf nachladen (liegen im Projekt unter js/vendor)
const scriptCache = {};
function loadScript(src) {
  return scriptCache[src] ||= new Promise((res, rej) => {
    const el = document.createElement('script');
    el.src = src; el.onload = res; el.onerror = () => { delete scriptCache[src]; rej(new Error('load')); };
    document.head.appendChild(el);
  });
}
const IMPORT_PREFIX = '#import=';
const importUrl = code => location.origin + location.pathname + IMPORT_PREFIX + code;
function codeFromText(text) {
  text = (text || '').trim();
  const k = text.indexOf(IMPORT_PREFIX);
  return k >= 0 ? decodeURIComponent(text.slice(k + IMPORT_PREFIX.length)) : text;
}
function confirmImport(data, back) {
  showModal(`<div class="ribbon red">Spielstand ersetzen?</div>
    <p>Gefundener Spielstand: <b>Level ${data.level}</b>, ${data.coins} Münzen.</p>
    <p class="small">Der Fortschritt auf diesem Gerät wird dabei überschrieben.</p>
    <button class="btn orange" data-act="yes">Ja, übernehmen</button><button class="btn green" data-act="no">Abbrechen</button>`, {
    yes: () => {
      save = { ...mergeSave(data), daily: save.daily, duels: save.duels };
      persist(); hideModal(); Sfx.enabled = save.sound; Sfx.music = save.music; openMenu(); toast('Spielstand übernommen!'); Sfx.match();
    },
    no: back || hideModal,
  });
}
async function tryImport(text, back) {
  let data;
  try { data = await importCode(codeFromText(text)); }
  catch { toast('Der Code ist ungültig.'); Sfx.error(); return false; }
  confirmImport(data, back);
  return true;
}
function openTransfer(back) {
  const again = () => openTransfer(back);
  showModal(`<div class="ribbon">Spielstand übertragen</div>
    <p class="small">So nimmst du deinen Fortschritt auf ein anderes Gerät mit:</p>
    <button class="btn green" data-act="show">📱 QR-Code zeigen<small>auf dem Gerät mit dem Spielstand</small></button>
    <button class="btn orange" data-act="scan">📷 QR-Code scannen<small>auf dem neuen Gerät</small></button>
    <details class="xfer-more"><summary>Ohne Kamera: Code kopieren / einfügen</summary>
      <button class="btn blue" data-act="copy">📋 Code kopieren</button>
      <textarea id="xfer-code" class="xfer" placeholder="Code vom anderen Gerät hier einfügen …" rows="3"></textarea>
      <button class="btn blue" data-act="load">Code übernehmen</button>
    </details>
    <button class="btn ghost" data-act="back">Zurück</button>`, {
    back,
    show: async () => {
      try { await loadScript('js/vendor/qrcode.min.js'); } catch { toast('QR-Code konnte nicht geladen werden.'); return; }
      const url = importUrl(await exportCode());
      const qr = qrcode(0, url.length > 2200 ? 'L' : 'M');      // große Spielstände: weniger Fehlerkorrektur, dafür mehr Platz
      try { qr.addData(url); qr.make(); } catch { toast('Der Spielstand ist zu groß für einen QR-Code – bitte den Code kopieren.'); return; }
      showModal(`<div class="ribbon">Dein Spielstand</div>
        <div class="qr-box">${qr.createSvgTag({ cellSize: 6, margin: 3, scalable: true })}</div>
        <p class="small">Auf dem neuen Gerät: Blubberbucht öffnen → ⚙ → <b>Spielstand übertragen</b> → <b>QR-Code scannen</b> und diesen Code ins Bild halten.</p>
        <button class="btn green" data-act="done">Fertig</button>`, { done: again });
    },
    scan: () => openScanner(again),
    copy: async () => {
      const code = await exportCode();
      const ta = $('#xfer-code'); ta.value = code;
      try { await navigator.clipboard.writeText(code); toast('Code kopiert – jetzt auf dem anderen Gerät einfügen.'); }
      catch { ta.select(); toast('Code markiert – bitte kopieren.'); }
    },
    load: () => tryImport($('#xfer-code').value, again),
  });
}
// QR-Scanner: Kamera im Spiel öffnen und Bilder mit jsQR auswerten
let scanStream = null, scanRaf = 0;
function stopScanner() {
  cancelAnimationFrame(scanRaf); scanRaf = 0;
  if (scanStream) { scanStream.getTracks().forEach(t => t.stop()); scanStream = null; }
}
async function openScanner(back) {
  const close = () => { stopScanner(); back(); };
  showModal(`<div class="ribbon">QR-Code scannen</div>
    <div class="scan-box"><video id="scan-video" playsinline muted></video><div class="scan-frame"></div></div>
    <p class="small" id="scan-hint">Kamera wird gestartet …</p>
    <button class="btn ghost" data-act="cancel">Abbrechen</button>`, { cancel: close });
  if (!navigator.mediaDevices?.getUserMedia) { $('#scan-hint').textContent = 'Dieses Gerät erlaubt hier keinen Kamerazugriff. Bitte den Code zum Kopieren nutzen.'; return; }
  try {
    await loadScript('js/vendor/jsQR.min.js');
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  } catch {
    $('#scan-hint').textContent = 'Kein Kamerazugriff. Bitte die Kamera für diese Seite erlauben oder den Code zum Kopieren nutzen.';
    return;
  }
  const video = $('#scan-video');
  if (!video) { stopScanner(); return; }
  video.srcObject = scanStream;
  await video.play().catch(() => {});
  $('#scan-hint').textContent = 'Halte den QR-Code vom anderen Gerät in den Rahmen.';
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
  const tick = async () => {
    if (!scanStream) return;
    if (video.readyState >= 2 && video.videoWidth) {
      const w = 480, h = Math.round(480 * video.videoHeight / video.videoWidth);
      canvas.width = w; canvas.height = h;
      ctx.drawImage(video, 0, 0, w, h);
      const hit = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
      if (hit && hit.data) {
        stopScanner(); vib(30); Sfx.click();
        if (!(await tryImport(hit.data, back))) openScanner(back);
        return;
      }
    }
    scanRaf = requestAnimationFrame(tick);
  };
  scanRaf = requestAnimationFrame(tick);
}

// ---------- Entwicklermodus (versteckt: 10× auf die Versionsnummer im Hauptmenü tippen) ----------
let devTaps = 0, devTimer = null;
function devTap() {
  devTaps++; clearTimeout(devTimer); devTimer = setTimeout(() => devTaps = 0, 2000);
  if (devTaps < 10) return;
  devTaps = 0; save.dev = !save.dev; persist();
  toast(save.dev ? '🛠 Entwicklermodus an – zu finden unter ⚙' : 'Entwicklermodus aus');
  Sfx.click();
}
function openDev(back) {
  const inGame = !$('#screen-game').hidden && G && !G.over;
  showModal(`<div class="ribbon dev">🛠 Entwicklermodus</div>
    <div class="devrow"><label>Level</label><input id="dev-level" type="number" min="1" max="999" value="${inGame ? G.level : save.level}" inputmode="numeric">
      <button class="btn green" data-act="play">Spielen</button></div>
    <label class="devcheck"><input id="dev-setlevel" type="checkbox"> auch als Fortschritt übernehmen (Levelkarte, Postkarten)</label>
    <div class="devrow"><label>Münzen</label><input id="dev-coins" type="number" min="0" max="999999" value="${save.coins}" inputmode="numeric">
      <button class="btn blue" data-act="coins">Setzen</button></div>
    <div class="devrow two"><button class="btn blue" data-act="boosters">+5 Booster</button><button class="btn blue" data-act="shells">+50 Muscheln</button></div>
    <button class="btn blue" data-act="unlock">Alle Arten entdecken & fangen</button>
    <div class="devspecial"><b>Spezialblasen im nächsten Level</b>
      ${[['lock', '🔒 Schloss & 🔑'], ['ice', '❄️ Eis'], ['algae', '🌿 Algen'], ['pearl', '⚪ Perle']].map(([k, t]) =>
        `<label class="devcheck"><input type="checkbox" data-sp="${k}" ${devNextSpecials.has(k) ? 'checked' : ''}> ${t}</label>`).join('')}
      <small>Gilt für das nächste gestartete Level (z. B. über „Spielen“ oben), danach wieder zufällig.</small>
    </div>
    ${inGame ? `<div class="devrow two"><button class="btn green" data-act="win">Level gewinnen</button><button class="btn orange" data-act="lose">Level verlieren</button></div>
      <button class="btn blue" data-act="bowls">Alle Aquarien öffnen</button>` : ''}
    ${xmasOn() ? `<div class="devrow"><label>Advent</label><input id="dev-advent" type="number" min="0" max="31" value="${devAdventDay || adventDay()}" inputmode="numeric">
      <button class="btn blue" data-act="advent">Tag setzen</button></div>
      <button class="btn ghost" data-act="adventreset">Adventskalender zurücksetzen</button>` : ''}
    <div class="devrow two"><button class="btn blue" data-act="nye1">Uhr: 31.12., 23:59:30</button><button class="btn blue" data-act="nye2">Uhr: 7. Januar</button></div>
    ${NYE_SHIFT ? '<button class="btn orange" data-act="nye0">Echte Uhrzeit</button>' : ''}
    <div class="devrow two"><button class="btn blue" data-act="gold">Schillertier</button><button class="btn blue" data-act="chest">Schatztruhe</button></div>
    <div class="devrow two"><button class="btn ghost" data-act="tut">Tutorial zurücksetzen</button><button class="btn ghost" data-act="daily">Tagesbonus zurücksetzen</button></div>
    <button class="btn ghost" data-act="back">Zurück</button>
    <button class="btn link" data-act="off">Entwicklermodus ausschalten</button>`, {
    back,
    play: () => {
      const L = clamp(parseInt($('#dev-level').value) || 1, 1, 999);
      if ($('#dev-setlevel').checked) { save.level = L; persist(); }
      startLevel(L);
    },
    coins: () => { save.coins = clamp(parseInt($('#dev-coins').value) || 0, 0, 999999); persist(); renderCoins(); toast(`Münzen: ${save.coins}`); },
    shells: () => { save.shells += 50; persist(); toast(`Muscheln: ${save.shells}`); },
    boosters: () => { for (const k of ['net', 'brush', 'shuffle']) save.boosters[k] = (save.boosters[k] || 0) + 5; persist(); if (G) renderHUD(); toast('+5 Booster'); },
    unlock: () => { save.seen = SPECIES.length; SPECIES.forEach(sp => save.caught[sp.id] = Math.max(save.caught[sp.id] || 0, 3)); SEASON.list.forEach(sp => { save.caught[sp.id] = Math.max(save.caught[sp.id] || 0, 3); save.xmasSeen = { ...(save.xmasSeen || {}), [sp.id]: true }; }); persist(); toast('Alle Arten freigeschaltet'); },
    win: () => {
      hideModal();
      commit(() => { G.bubbles.forEach(b => b.items = []); G.tray = []; G.stash = []; G.bowls.forEach(w => { w.items = []; w.completing = false; }); G.pending = 0; G.collected = G.total; });
      clearFx(); afterChange();
    },
    lose: () => { hideModal(); G.over = true; loseLevel(G.timed ? 'time' : 'tray'); },
    bowls: () => { hideModal(); commit(() => { G.bowls.forEach(w => w.locked = false); settle(); }); afterChange(); },
    nye0: () => nyeSetClock(0), nye1: () => nyeSetClock(NEW_YEAR - 30000), nye2: () => nyeSetClock(+NYE_END + 36e5),
    chest: () => { devChest = true; toast('Im nächsten Level gibt es eine Schatztruhe'); },
    gold: () => { devGold = true; toast('Im nächsten Level schwimmt ein Schillertier mit'); },
    tut: () => { save.tutorialDone = false; persist(); toast('Tutorial startet beim nächsten Level 1'); },
    daily: () => { save.daily = { last: '', streak: 0 }; persist(); toast('Tagesbonus kommt beim nächsten Menü-Aufruf'); },
    advent: () => { devAdventDay = clamp(parseInt($('#dev-advent').value) || 0, 0, 31); renderAdventBtn(); toast(devAdventDay ? `Simuliert: ${devAdventDay}. Dezember (bis zum Neuladen)` : 'Echtes Datum'); },
    adventreset: () => { save.advent = { year: new Date().getFullYear(), opened: [] }; save.adventShown = ''; persist(); renderAdventBtn(); toast('Adventskalender zurückgesetzt'); },
    off: () => { save.dev = false; persist(); hideModal(); toast('Entwicklermodus aus'); },
  });
}

// ---------- Update-Prüfung ----------
// version.json wird bei jeder Veröffentlichung mit hochgezählt. Ist dort eine andere Version
// als die geladene eingetragen, lädt das Spiel neu – aber nie mitten in einem laufenden Level.
let updateWaiting = false, swReg = null;
async function checkForUpdate() {
  if (location.protocol !== 'https:' && location.hostname !== 'localhost') return false;
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return false;
    const { version } = await r.json();
    if (!version || version === APP_VERSION) return false;
    // Schutz gegen Endlosschleife, falls der Server kurz noch alte Dateien liefert
    const tried = sessionStorage.getItem('bb-update-tried');
    if (tried === version) return false;
    updateWaiting = version;
    swReg?.update().catch(() => {});
    return true;
  } catch { return false; }
}
function applyUpdate() {
  if (!updateWaiting) return false;
  try { sessionStorage.setItem('bb-update-tried', updateWaiting); } catch {}
  toast(`Neue Version ${updateWaiting} wird geladen …`);
  setTimeout(() => location.reload(), 600);
  return true;
}
const inLevel = () => G && !G.over && !$('#screen-game').hidden;
async function updateIfIdle() { if (await checkForUpdate() && !inLevel()) applyUpdate(); }

// ---------- Tutorial (Level 1 bzw. über die Einstellungen) ----------
const TUT = { step: 0, target: null };
function tutEl() {
  let t = $('#tut');
  if (!t) {
    t = document.createElement('div');
    t.id = 'tut';
    t.innerHTML = `<div class="tut-block"></div><div class="tut-ring"></div><div class="tut-finger">👆</div><div class="tut-box"><p></p><button class="btn green"></button></div>`;
    document.body.appendChild(t);
    t.querySelector('.tut-box .btn').addEventListener('click', () => { Sfx.click(); tutNext(); });
  }
  return t;
}
function tutStart() { if (!G) return; TUT.step = 1; tutRender(); }
function tutStop() {
  TUT.step = 0; TUT.target = null;
  $('#tut')?.remove();
  save.tutorialDone = true; persist();
  if (G) G.paused = false;
}
function tutNext() {
  if (TUT.step === 1) {
    // passendes, antippbares Tier suchen
    const u = G.bubbles.filter(b => b.items.length && !isBlocked(b) && !isLocked(b)).flatMap(b => b.items).find(x => openBowlFor(G.cr[x].sp));
    if (u) { TUT.target = u; TUT.step = 2; } else TUT.step = 4;
  } else if (TUT.step >= 3 && TUT.step < 7) TUT.step++;
  else if (TUT.step === 7) return tutStop();
  tutRender();
}
function tutPicked(uid) {               // aus pick(): Zieltier wurde angetippt
  if (TUT.step !== 2 || uid !== TUT.target) return;
  TUT.step = 3; TUT.bowl = G.bowls.indexOf(G.bowls.find(w => w.items.includes(uid)));
  $('#tut').style.visibility = 'hidden';
  setTimeout(() => { if (TUT.step === 3) { $('#tut').style.visibility = ''; tutRender(); } }, 750);
}
function tutRender() {
  if (!TUT.step || !G) return;
  const t = tutEl();
  G.paused = TUT.step !== 2;            // in Schritt 2 darf (nur) das Zieltier angetippt werden
  let el, text, btn = 'Weiter', block = true;
  if (TUT.step === 1) { el = document.querySelector('#cards .card'); text = 'Unter jedem Glas zeigt eine <b>Karte</b>, welches Tier hinein gehört.'; }
  if (TUT.step === 2) { el = document.querySelector(`#stage .cr[data-uid="${TUT.target}"]`); text = 'Tippe dieses Tier an – es schwimmt ins passende Glas.'; btn = ''; block = false; }
  if (TUT.step === 3) { el = document.querySelector(`[data-bowl="${TUT.bowl}"]`); text = 'Super! Sind <b>3 gleiche</b> Tiere im Glas, sind sie gesammelt und das Glas bekommt eine neue Karte.'; }
  if (TUT.step === 4) { el = $('#tray'); text = 'Passt ein Tier zu keiner Karte, landet es in der <b>Ablage</b>. Ist die Ablage voll, ist das Level verloren – also gut planen!'; }
  if (TUT.step === 5) { el = document.querySelector('[data-booster="net"]'); text = '<b>Kescher:</b> fängt die fehlenden Tiere für ein Glas – auch aus Blasen, die noch weit oben hängen.'; }
  if (TUT.step === 6) { el = document.querySelector('[data-booster="brush"]'); text = '<b>Aufräumen:</b> räumt die ganze Ablage in ein Extra-Feld. Von dort gehen die Tiere von selbst ins passende Aquarium. Die Rettung, wenn die Ablage voll wird!'; }
  if (TUT.step === 7) { el = document.querySelector('[data-booster="shuffle"]'); text = '<b>Wirbel:</b> mischt alle Tiere in den Blasen neu – praktisch, wenn gerade nichts passt. Booster bekommst du als Belohnung oder für Münzen.'; btn = "Los geht's!"; }
  if (!el) return tutStop();
  const r = el.getBoundingClientRect(), pad = 8;
  Object.assign(t.querySelector('.tut-ring').style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
  t.querySelector('.tut-block').style.pointerEvents = block ? 'auto' : 'none';
  const f = t.querySelector('.tut-finger');
  f.hidden = TUT.step !== 2;
  Object.assign(f.style, { left: r.left + r.width / 2 + 'px', top: r.bottom + 'px' });
  const box = t.querySelector('.tut-box');
  box.querySelector('p').innerHTML = text;
  const b = box.querySelector('.btn'); b.hidden = !btn; b.textContent = btn;
  // Textbox unter das Ziel, außer es ist zu weit unten
  const below = r.bottom + 170 < innerHeight;
  box.style.top = below ? (r.bottom + (TUT.step === 2 ? 70 : 20)) + 'px' : '';
  box.style.bottom = below ? '' : (innerHeight - r.top + 20) + 'px';
}

// ---------- Postkarten ----------
function showPostcard(i, isNew = false, after = hideModal) {
  const pc = typeof i === 'object' ? i : POSTCARDS[i];
  showModal(`<div class="ribbon">${isNew ? 'Neue Postkarte!' : 'Postkarte'}</div>
    <div class="pc-big">${postcardArt(pc)}</div>
    <h2>${pc.title}</h2>
    <p class="pc-level">🏆 ${pc.won || `Erobert in Level ${pc.level}`}</p>
    <p>${pc.text}</p>
    <button class="btn blue" data-act="save">📥 In Fotos speichern</button>
    <button class="btn green" data-act="close">${isNew ? 'Weiter' : 'Schließen'}</button>`, {
    close: after,
    save: async () => {
      toast('Postkarte wird vorbereitet …');
      try {
        const r = await savePostcard(pc);
        if (r === 'downloaded') toast('Postkarte gespeichert.');
      } catch { toast('Speichern hat leider nicht geklappt.'); Sfx.error(); }
    },
  });
  $('#modal .panel').classList.add('wide');
}

// ---------- Ängstlicher Zitrino für schwere Level ----------
function worriedFish(tier) {
  return `<div class="worry t${tier}"><div class="wf">${creatureSVG('zitrino')}
    <svg class="wf-face" viewBox="0 0 100 100" aria-hidden="true">
      <path d="M27 31 Q35 30 46 37" fill="none" stroke="#5a3a10" stroke-width="2.6" stroke-linecap="round"/>
      <ellipse cx="32" cy="63" rx="8" ry="4.6" fill="#ffd23a"/>
      <path d="M25 64 q2.5 -2.6 5 0 q2.5 2.6 5 0 q2.5 -2.6 5 0" fill="none" stroke="#5a1e2e" stroke-width="2" stroke-linecap="round"/>
      <path class="drop d1" d="M64 18 q4 7 0 10 q-4 -3 0 -10z" fill="#8fdcff" stroke="#fff" stroke-width="1"/>
      ${tier === 2 ? '<path class="drop d2" d="M76 30 q3.4 6 0 8.6 q-3.4 -2.6 0 -8.6z" fill="#8fdcff" stroke="#fff" stroke-width="1"/>' : ''}
    </svg></div></div>`;
}

// ---------- Levelkarte: Level 1 an der Oberfläche, je weiter, desto tiefer ----------
function openMap() {
  clearInterval(timerId);
  setRegion(save.level);
  showScreen('map');
  renderCoins();
  const cur = save.level, last = cur + 8;
  const totalStars = Object.values(save.stars).reduce((a, b) => a + b, 0);
  $('#map-stats').textContent = `${cur - 1} Level geschafft · ${totalStars} ★ gesammelt`;
  const Y0 = 22, STEP = 24, X = i => 50 + Math.sin(i * .85) * 28;       // Einheiten in --u
  const pts = [];
  let nodes = '', marks = '';
  for (let L = 1; L <= last; L++) {
    const x = X(L), y = Y0 + (L - 1) * STEP;
    if (L % REGION_SIZE === 1) marks += `<div class="region-mark ${L > cur ? 'next' : ''}" style="top:calc(${y - 13} * var(--u))">${regionName(L)}</div>`;
    pts.push(`${x},${y}`);
    const tier = tierOf(L), st = save.stars[L] || 0, locked = L > cur, current = L === cur;
    nodes += `<button class="node t${tier} ${locked ? 'locked' : ''} ${current ? 'current' : ''}" data-level="${L}" style="left:calc(${x} * var(--u));top:calc(${y} * var(--u))" ${locked ? 'disabled' : ''}>
      <b>${locked ? '🔒' : L}</b>${tier ? `<i class="flame">${tier === 2 ? '🔥🔥' : '🔥'}</i>` : ''}
      ${!locked && !current ? `<span class="nstars">${[1, 2, 3].map(i => `<em class="${i <= st ? 'on' : ''}">★</em>`).join('')}</span>` : ''}
    </button>`;
    if (L % 10 === 0) marks += `<div class="depth" style="top:calc(${y} * var(--u))">${L * 10} m</div>`;
  }
  const H = Y0 + (last - 1) * STEP + 20;
  $('#map').style.height = `calc(${H} * var(--u))`;
  $('#map').innerHTML = `<svg class="map-path" viewBox="0 0 100 ${H}" preserveAspectRatio="none"><polyline points="${pts.join(' ')}" /></svg>${marks}${nodes}`;
  requestAnimationFrame(() => {
    const el = document.querySelector('.node.current');
    if (el) el.scrollIntoView({ block: 'center' });
  });
}

// ---------- Screens ----------
function showScreen(name) {
  if (TUT.step) { TUT.step = 0; $('#tut')?.remove(); }
  document.querySelectorAll('.screen').forEach(s => s.hidden = s.id !== 'screen-' + name);
  document.documentElement.dataset.screen = name;
}
// Startmenü an niedrige Bildschirme anpassen: passt nicht alles hinein, wird die Tiergruppe in der Mitte kleiner
// (statt dass das Logo unter Münzen/Zahnrad rutscht oder die Versionsnummer die Knöpfe überdeckt)
function fitMenu() {
  const scr = $('#screen-menu'), hero = $('#hero');
  if (!scr || scr.hidden || !hero) return;
  hero.style.transform = ''; hero.style.marginBottom = ''; hero.style.marginTop = '';
  // wie weit ragen die Knöpfe unten über den freien Bereich (über der Versionsnummer) hinaus?
  const limit = scr.getBoundingClientRect().bottom - parseFloat(getComputedStyle(scr).paddingBottom);
  const over = $('#screen-menu .menu-btns').getBoundingClientRect().bottom - limit;
  if (over <= 0) return;
  const h = hero.offsetHeight, k = Math.max(.35, (h - over - 4) / h);
  const lost = h * (1 - k);
  hero.style.transformOrigin = '50% 0';
  hero.style.transform = `scale(${k.toFixed(3)})`;
  hero.style.marginBottom = `calc(${-lost}px + 2 * var(--u))`;
}
function openMenu() {
  if (updateWaiting && applyUpdate()) return;
  clearInterval(timerId); clearFx();
  G = null;
  $('#menu-level').textContent = `Level ${save.level}`;
  renderCoins();
  setRegion(save.level);
  showScreen('menu');
  renderAdventBtn();
  renderNyeMenu(); reviewSnap();
  renderDiveBtn();
  $('#btn-duel').hidden = save.level < DUEL_FROM;
  fitMenu();
  setTimeout(checkDaily, 500);
}

// ---------- Tägliche Belohnung: 7-Tage-Serie, wer einen Tag auslässt, beginnt wieder bei Tag 1 ----------
const DAILY = [
  { coins: 20 }, { coins: 30 }, { booster: 1 }, { coins: 40 }, { coins: 50 }, { booster: 1 }, { coins: 100, booster: 1 },
];
const dayStr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function checkDaily() {
  if (!$('#screen-menu') || $('#screen-menu').hidden || !$('#modal').hidden) return;
  const today = dayStr();
  const d = save.daily || { last: '', streak: 0 };
  if (d.last === today) { maybeAdvent(); return; }
  const y = new Date(); y.setDate(y.getDate() - 1);
  const day = d.last === dayStr(y) ? (d.streak % 7) + 1 : 1;   // 1..7
  const tile = (r, i) => {
    const n = i + 1, cls = n < day ? 'got' : n === day ? 'today' : '';
    const what = [r.coins ? `${COIN}<b>${r.coins}</b>` : '', r.booster ? `<span class="dbooster">🎁</span>` : ''].join('');
    return `<div class="dtile ${cls} ${n === 7 ? 'big' : ''}"><small>Tag ${n}</small><div class="dwhat">${what}</div>${n < day ? '<i>✓</i>' : ''}</div>`;
  };
  showModal(`<div class="ribbon">Tägliche Belohnung</div>
    <p>${day === 1 ? 'Schau jeden Tag vorbei – die Belohnung wird größer!' : `Tag ${day} in Folge – weiter so!`}</p>
    <div class="daily">${DAILY.map(tile).join('')}</div>
    <button class="btn green" data-act="claim">Abholen</button>`, {
    claim: () => {
      const r = DAILY[day - 1];
      let got = [];
      if (r.coins) { save.coins += r.coins; got.push(`+${r.coins} Münzen`); }
      if (r.booster) {
        const k = ['net', 'brush', 'shuffle'][rand(3)];
        save.boosters[k] = (save.boosters[k] || 0) + 1; got.push(`+1 ${BOOSTER_INFO[k].name}`);
      }
      save.daily = { last: today, streak: day };
      persist(); renderCoins(); hideModal(); Sfx.match(); confetti();
      toast(got.join(' · '));
      setTimeout(maybeAdvent, 1400);
    },
  });
}

// ---------- Adventskalender (nur mit Weihnachts-Theme, js/xmas.js) ----------
// 1.–24. Dezember je ein Türchen. Verpasste Türchen lassen sich im Dezember nachholen.
// Belohnungen bewusst klein (zusammen knapp 600 Münzen + 4 Booster), damit Münzen knapp bleiben.
const ADVENT = [
  { coins: 15 }, { coins: 20 }, { coins: 15 }, { coins: 25 }, { coins: 20 }, { coins: 30, booster: 1 },   // 6.: Nikolaus
  { coins: 20 }, { coins: 15 }, { coins: 25 }, { coins: 20 }, { coins: 15 }, { coins: 30 },
  { booster: 1 }, { coins: 20 }, { coins: 25 }, { coins: 15 }, { coins: 20 }, { coins: 30 },
  { coins: 25 }, { booster: 1 }, { coins: 20 }, { coins: 25 }, { coins: 30 }, { coins: 120, booster: 1 },  // 24.: Heiligabend
];
const ADVENT_ORDER = [7, 15, 2, 21, 11, 18, 4, 13, 24, 9, 1, 20, 16, 6, 23, 3, 12, 19, 8, 14, 22, 5, 17, 10];
let devAdventDay = 0;                               // Entwicklermodus: simulierter Dezembertag
const xmasOn = () => typeof XMAS !== 'undefined' && XMAS;
function adventDay() {                              // 1..31 im Dezember, sonst 0
  if (devAdventDay) return devAdventDay;
  const d = new Date();
  return d.getMonth() === 11 ? d.getDate() : 0;
}
function adventState() {
  const y = new Date().getFullYear();
  if (!save.advent || save.advent.year !== y) save.advent = { year: y, opened: [] };
  return save.advent;
}
function adventReady() {                            // Anzahl Türchen, die man gerade öffnen darf
  const d = adventDay(), st = adventState();
  let n = 0;
  for (let k = 1; k <= Math.min(d, 24); k++) if (!st.opened.includes(k)) n++;
  return n;
}
function renderAdventBtn() {
  const b = $('#btn-advent'); if (!b) return;
  b.hidden = !xmasOn();
  const n = xmasOn() ? adventReady() : 0;
  b.querySelector('.abadge').textContent = n || '';
  b.classList.toggle('has', n > 0);
}
const adventWhat = r => [r.coins ? `${COIN}<b>${r.coins}</b>` : '', r.booster ? '<span class="dbooster">🎁</span>' : ''].join('');
function maybeAdvent() {
  if (!xmasOn() || !$('#modal').hidden || $('#screen-menu').hidden) return;
  const d = adventDay(), today = dayStr();
  if (!d || d > 24 || adventState().opened.includes(d) || save.adventShown === today) return;
  save.adventShown = today; persist();
  openAdvent();
}
function adventInfo() {
  const d = adventDay(), st = adventState();
  const missed = Math.max(0, adventReady() - (d >= 1 && d <= 24 && !st.opened.includes(d) ? 1 : 0));
  return !d ? 'Ab dem 1. Dezember öffnet sich jeden Tag ein Türchen.'
    : d > 24 ? (adventReady() ? 'Frohe Weihnachten! Übrige Türchen kannst du noch bis Silvester öffnen.' : 'Frohe Weihnachten! Du hast alle Türchen geöffnet. 🎁')
    : !st.opened.includes(d) ? `Heute ist der ${d}. Dezember – öffne dein Türchen!${missed ? ' Verpasste Türchen kannst du nachholen.' : ''}`
    : missed ? 'Verpasste Türchen kannst du noch nachholen.' : d === 24 ? 'Frohe Weihnachten! 🎁' : 'Morgen wartet das nächste Türchen.';
}
function openAdvent() {
  const d = adventDay(), st = adventState(), last = Math.min(d, 24);
  const door = n => {
    const open = st.opened.includes(n), ready = !open && n <= last;
    return `<button class="adoor c${n % 4} ${open ? 'open' : ''} ${ready ? 'ready' : ''} ${n === d && ready ? 'today' : ''} ${n === 24 ? 'big' : ''}" data-door="${n}">`
      + (open ? `<span class="aw">${adventWhat(ADVENT[n - 1])}</span>` : `<b>${n}</b>`) + '</button>';
  };
  showModal(`<div class="ribbon xred">🎄 Adventskalender</div>
    <p class="ainfo">${adventInfo()}</p>
    <div class="advent">${ADVENT_ORDER.map(door).join('')}</div>
    <button class="btn ghost" data-act="close">Schließen</button>`, { close: () => { hideModal(); renderAdventBtn(); } });
  $('#modal .advent').addEventListener('click', e => {
    const b = e.target.closest('.adoor'); if (!b || b.classList.contains('open')) return;
    if (!b.classList.contains('ready')) { Sfx.error(); shake(b); toast(d ? `Türchen ${b.dataset.door} öffnet sich am ${b.dataset.door}. Dezember` : 'Der Adventskalender beginnt am 1. Dezember'); return; }
    openDoor(+b.dataset.door, b);
  });
}
function openDoor(n, el) {
  const st = adventState();
  if (st.opened.includes(n)) return;
  const r = ADVENT[n - 1], got = [];
  if (r.coins) { save.coins += r.coins; got.push(`+${r.coins} Münzen`); }
  if (r.booster) {
    const k = ['net', 'brush', 'shuffle'][rand(3)];
    save.boosters[k] = (save.boosters[k] || 0) + 1; got.push(`+1 ${BOOSTER_INFO[k].name}`);
  }
  st.opened.push(n); persist(); renderCoins(); vib(20);
  el.classList.remove('ready', 'today'); el.classList.add('open', 'opening');
  el.innerHTML = `<span class="aw">${adventWhat(r)}</span>`;
  Sfx.match(); if (n === 24) confetti();
  toast(`Türchen ${n}: ${got.join(' · ')}`);
  const p = $('#modal .ainfo'); if (p) p.textContent = adventInfo();
}
function openAquarium() {
  clearInterval(timerId);
  shellGift();
  showScreen('aquarium');
  const tank = $('#tank-swim');
  const list = save.aquarium.filter(id => SPECIES_BY_ID[id]).slice(-24);   // Weihnachtstiere nur in der Weihnachtszeit
  tank.innerHTML = list.length ? list.map(sp => {
    const dur = 9 + Math.random() * 10, y = 8 + Math.random() * 72, size = 11 + Math.random() * 6;
    return `<div class="swimmer" style="top:${y}%;width:calc(${size} * var(--u));animation-duration:${dur}s;animation-delay:-${Math.random() * dur}s"><div class="bob">${creatureSVG(sp)}</div></div>`;
  }).join('') + goldSwimmers() : `<p class="tank-empty">Noch leer – sammle Tiere im Spiel!</p>`;
  const shown = Object.keys(save.caught).filter(id => SPECIES_BY_ID[id]);
  const total = shown.reduce((a, id) => a + save.caught[id], 0);
  const normal = shown.filter(id => !SPECIES_BY_ID[id].season).length;
  const xm = SEASON.list.length ? ` · ${SEASON.icon} ${shown.length - normal}/${SEASON.list.length}` : '';
  $('#aqua-stats').textContent = `${total} Tiere gesammelt · ${normal}/${SPECIES.length} Arten${xm}`;
  renderAlbum();
}
let albumTab = 'animals';
function renderAlbum() {
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.tab === albumTab));
  const al = $('#album');
  renderDeco();
  al.classList.toggle('cards', albumTab === 'cards');
  if (albumTab === 'deco') { al.innerHTML = decoAlbum(); return; }
  if (albumTab === 'gold') { al.innerHTML = goldAlbum(); return; }
  if (albumTab === 'cards') {
    al.innerHTML = POSTCARDS.map((pc, i) => {
      const open = save.level > pc.level;
      return `<button class="pcard ${open ? '' : 'locked'}" data-pc="${i}" ${open ? '' : 'disabled'}>${postcardSVG(pc)}
        <b>${open ? pc.title : `Ab Level ${pc.level}`}</b>${open ? `<small>🏆 Erobert in Level ${pc.level}</small>` : '<i>🔒</i>'}</button>`;
    }).join('') + (nyeSt().card ? (pc => `<button class="pcard" data-nye="1">${postcardSVG(pc)}<b>${pc.title}</b><small>🏆 ${pc.won}</small></button>`)(nyeCard()) : '') + diveCards().map(pc => `<button class="pcard" data-dive="${pc.month}">${postcardSVG(pc)}<b>${pc.title}</b><small>🏆 ${pc.won}</small></button>`).join('') + `<p class="pc-more">Weitere Postkarten folgen …</p>`;
    return;
  }
  const card = (s, known, cls = '') => {
    const n = save.caught[s.id] || 0;
    return `<div class="acard ${cls} ${n ? '' : 'locked'}">${creatureSVG(s.id)}<b>${known || n ? s.name : '???'}</b><small>${n ? n + '× gefangen' : known ? 'noch nicht gefangen' : 'unentdeckt'}</small></div>`;
  };
  const xm = SEASON.list.length ? `<h3 class="album-h">${SEASON.icon} ${SEASON.head}</h3>`
    + SEASON.list.map(s => card(s, (save.xmasSeen || {})[s.id], 'xm')).join('') + `<h3 class="album-h">Meeresbewohner</h3>` : '';
  al.innerHTML = xm + SPECIES.map((s, i) => card(s, i < save.seen)).join('');
}

// ---------- Icons ----------
const BOOSTER_ICONS = {
  net: `<svg viewBox="0 0 100 100"><defs><clipPath id="netc"><circle cx="60" cy="40" r="23"/></clipPath></defs>
    <path d="M20 86 L44 58" stroke="#7a3d14" stroke-width="15" stroke-linecap="round"/><path d="M20 86 L44 58" stroke="#ff9f43" stroke-width="10" stroke-linecap="round"/>
    <path d="M24 80 L30 73" stroke="#ffd9a8" stroke-width="3" stroke-linecap="round"/>
    <circle cx="60" cy="40" r="23" fill="rgba(255,255,255,.45)"/>
    <g clip-path="url(#netc)" stroke="#fff" stroke-width="2.4"><path d="M30 20 L90 56 M30 32 L84 66 M34 10 L94 44 M44 70 L72 8 M34 64 L62 6 M56 74 L86 14"/></g>
    <circle cx="60" cy="40" r="23" fill="none" stroke="#b07a00" stroke-width="10"/><circle cx="60" cy="40" r="23" fill="none" stroke="#ffd23a" stroke-width="6.5"/></svg>`,
  brush: `<svg viewBox="0 0 100 100"><rect x="42" y="10" width="16" height="38" rx="8" fill="#ff5a4e" stroke="#9e231b" stroke-width="3"/>
    <rect x="46" y="14" width="4" height="22" rx="2" fill="#ffb3ad"/>
    <path d="M24 60 L20 88 M32 60 L30 90 M41 60 L40 91 M50 60 L50 92 M59 60 L60 91 M68 60 L70 90 M76 60 L80 88" stroke="#c9b37a" stroke-width="7" stroke-linecap="round"/>
    <path d="M24 60 L20 88 M32 60 L30 90 M41 60 L40 91 M50 60 L50 92 M59 60 L60 91 M68 60 L70 90 M76 60 L80 88" stroke="#fff3cf" stroke-width="4" stroke-linecap="round"/>
    <rect x="18" y="42" width="64" height="20" rx="8" fill="#ffd23a" stroke="#a87b00" stroke-width="3"/><rect x="24" y="46" width="30" height="4" rx="2" fill="#fff3b0"/></svg>`,
  shuffle: `<svg viewBox="0 0 100 100">${['#ff4b4b', '#3c7cff', '#2fc46b', '#ffcf2e'].map((c, i) =>
    `<path transform="rotate(${i * 90} 50 50)" d="M50 50 L50 12 Q78 14 74 42 Z" fill="${c}" stroke="${shade(c, -.35)}" stroke-width="3" stroke-linejoin="round"/>`).join('')}
    <circle cx="50" cy="50" r="8" fill="#c98a4a" stroke="#7a4a1c" stroke-width="3"/></svg>`,
};

// ---------- Start ----------
function init() {
  if (/Android/i.test(navigator.userAgent)) document.documentElement.classList.add('android');
  buildSpeciesDefs();
  document.querySelectorAll('.coin-pill .ci').forEach(e => e.innerHTML = COIN);
  $('#menu-version').textContent = `v${APP_VERSION}`;
  $('#menu-version').addEventListener('click', devTap);
  Sfx.enabled = save.sound;
  Sfx.music = save.music;
  document.querySelectorAll('[data-booster]').forEach(b => {
    b.querySelector('.bicon').innerHTML = BOOSTER_ICONS[b.dataset.booster];
    b.addEventListener('click', () => useBooster(b.dataset.booster));
  });
  $('#hero').innerHTML = `<div class="h1">${creatureSVG('zitrino')}</div><div class="h2">${creatureSVG('schildi')}</div><div class="h3">${creatureSVG('rosalie')}</div><div class="h4">${creatureSVG('okti')}</div>`;
  $('#board').addEventListener('click', onBoardTap);
  $('#tray').addEventListener('click', e => { if (e.target.closest('.slot.stash:not(.empty)')) openStash(); });
  document.querySelector('.shelf').addEventListener('click', e => { if (e.target.closest('.locked, .buy')) { Sfx.click(); offerBowl(); } });
  $('#btn-play').addEventListener('click', async () => {
    Sfx.unlock(); Sfx.click();
    if (await checkForUpdate()) { applyUpdate(); return; }
    startLevel(save.level);
  });
  $('#btn-aqua').addEventListener('click', () => { Sfx.click(); openAquarium(); });
  $('#btn-advent').addEventListener('click', () => { Sfx.unlock(); Sfx.click(); openAdvent(); });
  $('#btn-dive').addEventListener('click', () => { Sfx.unlock(); Sfx.click(); openDive(); });
  $('#btn-map').addEventListener('click', () => { Sfx.unlock(); Sfx.click(); openMap(); });
  $('#btn-map-back').addEventListener('click', () => { Sfx.click(); openMenu(); });
  $('#map').addEventListener('click', async e => {
    const n = e.target.closest('.node:not([disabled])');
    if (!n) return;
    Sfx.click();
    if (await checkForUpdate()) { applyUpdate(); return; }
    startLevel(+n.dataset.level);
  });
  $('#btn-aqua-back').addEventListener('click', () => { Sfx.click(); openMenu(); });
  document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => { Sfx.click(); albumTab = t.dataset.tab; renderAlbum(); }));
  $('#album').addEventListener('click', e => { const c = e.target.closest('.pcard:not([disabled])'); if (c) { Sfx.click(); showPostcard(c.dataset.nye ? nyeCard() : c.dataset.dive ? diveCard(c.dataset.dive) : +c.dataset.pc); } });
  initDeco();
  initNye();
  $('#btn-aqua-play').addEventListener('click', () => { Sfx.click(); startLevel(save.level); });
  document.querySelectorAll('.btn-settings').forEach(b => b.addEventListener('click', () => { Sfx.click(); openSettings(); }));
  $('#btn-help').addEventListener('click', () => {
    showModal(`<div class="ribbon">Booster</div>
      ${Object.entries(BOOSTER_INFO).map(([k, v]) => `<div class="binfo"><div class="ricon">${BOOSTER_ICONS[k]}</div><div><b>${v.name}</b><br>${v.desc}</div></div>`).join('')}
      <button class="btn green" data-act="close">Alles klar</button>`, { close: hideModal });
  });
  $('#modal').addEventListener('click', e => { if (e.target.closest('[data-devtap]')) devTap(); });
  $('#modal').addEventListener('click', e => {
    const a = e.target.closest('[data-act]');
    if (a && modalActs[a.dataset.act]) { Sfx.click(); modalActs[a.dataset.act](); }
  });
  $('#modal').addEventListener('change', e => {
    const sp = e.target.dataset && e.target.dataset.sp;
    if (sp) { e.target.checked ? devNextSpecials.add(sp) : devNextSpecials.delete(sp); return; }
    const k = e.target.dataset.set;
    if (!k) return;
    save[k] = e.target.checked; persist();
    if (k === 'sound') Sfx.enabled = save.sound;
    if (k === 'music') { Sfx.music = save.music; Sfx.unlock(); }
    if (k === 'vib') vib(20);
  });
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { onResize(); fitMenu(); }, 150); });
  if (document.fonts) document.fonts.ready.then(fitMenu);
  // Ändert sich die Spielfeldgröße (z. B. Schrift nachgeladen, Label in der Kopfzeile), sofort anpassen – nicht erst beim ersten Antippen
  if (window.ResizeObserver) {
    let lastSize = '';
    new ResizeObserver(() => {
      const b = $('#board'), size = b.clientWidth + 'x' + b.clientHeight;
      if (size === lastSize) return;
      lastSize = size;
      if (G && !$('#screen-game').hidden && !window.SIM) renderBoard();
    }).observe($('#board'));
  }
  window.addEventListener('orientationchange', () => { clearTimeout(rt); rt = setTimeout(onResize, 350); });
  document.addEventListener('pointerdown', () => Sfx.unlock(), { once: true });
  openMenu();
  if (location.hash.startsWith(IMPORT_PREFIX)) {
    const link = location.hash;
    history.replaceState(null, '', location.pathname);
    setTimeout(() => tryImport(link), 600);
  }
  initDuel();
  updateIfIdle();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { updateIfIdle(); checkDaily(); } });
  setInterval(updateIfIdle, 5 * 60 * 1000);
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !G) location.reload(); });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => { swReg = r; r.update(); }).catch(() => {});
  }
}
document.addEventListener('DOMContentLoaded', init);
