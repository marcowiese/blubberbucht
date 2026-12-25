// Blubberbucht – Tagestauchgang: jeden Tag ein Sonderlevel mit eigener Regel.
// Geschafft = Stempel im Monatskalender. Verpasste Tage lassen sich im laufenden Monat nachholen; voller Monat = Postkarte.
'use strict';

const DIVE_FROM = 10, DIVE_COINS = 20;
// Eine Regel pro Wochentag (0 = Sonntag). Schwierigkeit per Bot-Simulation abgestimmt.
const DIVE_RULES = [
  { icon: '🐟', name: 'Großer Schwarm', text: 'Besonders viele Tiere, dafür sind <b>3 Aquarien</b> offen.', T: 24, S: 6, bowls: 3 },
  { icon: '4️⃣', name: 'Schmale Ablage', text: 'Die Ablage hat heute nur <b>4 Felder</b>, dafür sind <b>3 Aquarien</b> offen.', T: 18, S: 8, bowls: 3, tray: 4 },
  { icon: '🔮', name: 'Riesenblasen', text: 'Heute gibt es fast nur <b>große Blasen</b> mit 4 oder 5 Tieren.', T: 18, S: 6, bowls: 2, bag: [4, 5, 5] },
  { icon: '⏱', name: 'Schnelle Strömung', text: 'Heute läuft die <b>Zeit</b>, dafür sind <b>3 Aquarien</b> offen.', T: 18, S: 7, bowls: 3, time: 95 },
  { icon: '🫧', name: 'Blubberregen', text: 'Lauter <b>kleine Blasen</b> mit nur 2 Tieren.', T: 18, S: 8, bowls: 2, bag: [2] },
  { icon: '🔒', name: 'Rätselblasen', text: 'Schloss, Eis, Algen und Perle: <b>alle vier Spezialblasen</b> auf einmal. 3 Aquarien sind offen.', T: 18, S: 6, bowls: 3, specials: ['lock', 'ice', 'algae', 'pearl'] },
  { icon: '🎨', name: 'Kunterbunt', text: '<b>Zehn verschiedene Arten</b> auf einmal, dafür sind <b>3 Aquarien</b> offen.', T: 18, S: 10, bowls: 3 },
];
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const diveMonth = day => day.slice(0, 7);
const diveDays = m => new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();
const diveRule = day => DIVE_RULES[new Date(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)).getDay()];
const diveDone = day => (save.dive[diveMonth(day)] || []).includes(+day.slice(8, 10));

function renderDiveBtn() {
  const b = $('#btn-dive');
  b.hidden = save.level < DIVE_FROM;
  const open = !diveDone(dayStr());
  b.classList.toggle('has', open);
  b.querySelector('.abadge').textContent = open ? '1' : '';
}
function openDive() {
  const today = dayStr(), m = diveMonth(today), t = +today.slice(8, 10), n = diveDays(m);
  const got = save.dive[m] || [], r = diveRule(today), done = diveDone(today);
  const lead = (new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, 1).getDay() + 6) % 7;      // Woche beginnt am Montag
  const cell = d => {
    const day = `${m}-${String(d).padStart(2, '0')}`, ok = got.includes(d);
    return `<button class="dv ${ok ? 'ok' : ''} ${d === t ? 'today' : ''} ${d > t ? 'later' : ''}" data-day="${day}" ${d > t ? 'disabled' : ''} aria-label="${d}. ${MONTHS[+m.slice(5, 7) - 1]}${ok ? ', geschafft' : ''}">${d}${ok ? '<i>🐠</i>' : ''}</button>`;
  };
  showModal(`<div class="ribbon teal">🤿 Tagestauchgang</div>
    <div class="dive-rule"><span>${r.icon}</span><div><b>${r.name}</b><small>${r.text}</small></div></div>
    <button class="btn green" data-act="go">${done ? 'Nochmal tauchen' : 'Heute abtauchen'}</button>
    <h3 class="dive-h">${MONTHS[+m.slice(5, 7) - 1]} <span>${got.length}/${n} Stempel</span></h3>
    <div class="dive-cal">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(x => `<em>${x}</em>`).join('')}${'<span></span>'.repeat(lead)}${Array.from({ length: n }, (_, i) => cell(i + 1)).join('')}</div>
    <p class="small">Verpasste Tage kannst du bis Monatsende antippen und nachholen. Ein voller Monat bringt eine besondere Postkarte.</p>
    <button class="btn ghost" data-act="close">Schließen</button>`, { close: () => { hideModal(); renderDiveBtn(); }, go: () => startDive(today) });
  $('#modal .dive-cal').addEventListener('click', e => { const b = e.target.closest('.dv:not([disabled])'); if (b) { Sfx.click(); offerDive(b.dataset.day); } });
}
const dayName = day => `${+day.slice(8, 10)}. ${MONTHS[+day.slice(5, 7) - 1]}`;
function offerDive(day) {
  const r = diveRule(day);
  showModal(`<div class="ribbon teal">${dayName(day)}</div>
    <div class="dive-rule"><span>${r.icon}</span><div><b>${r.name}</b><small>${r.text}</small></div></div>
    ${diveDone(day) ? '<p class="small">Den Stempel für diesen Tag hast du schon.</p>' : ''}
    <button class="btn green" data-act="go">Abtauchen</button>
    <button class="btn ghost" data-act="back">Zurück</button>`, { back: openDive, go: () => startDive(day) });
}
function startDive(day) {
  const r = diveRule(day);
  startLevel(save.level, { ...r, type: 'dive', day, title: r.name, win: () => winDive(day) });
}
function winDive(day) {
  Sfx.win(); vib([30, 60, 30]); confetti();
  const m = diveMonth(day), d = +day.slice(8, 10), first = !diveDone(day);
  if (first) { save.dive[m] = [...(save.dive[m] || []), d].sort((a, b) => a - b); save.coins += DIVE_COINS; }
  const shells = first && G.usedBoosters === 0 ? earnShells(2) : '';
  const count = (save.dive[m] || []).length, full = first && count === diveDays(m);
  persist();
  showModal(`<div class="ribbon teal">Tauchgang geschafft!</div>
    <div class="stamp ${first ? 'new' : ''}"><i>🐠</i><b>${dayName(day)}</b></div>
    <p>${first ? `Stempel ${count} von ${diveDays(m)} im ${MONTHS[+m.slice(5, 7) - 1]}.` : 'Den Stempel hattest du schon, aber schön war es trotzdem.'}</p>
    ${first ? `<div class="reward coins">${COIN}<span>+${DIVE_COINS} Münzen</span></div>` : ''}
    ${shells}
    <button class="btn green" data-act="next">${full ? 'Zur Monatspostkarte' : 'Weiter'}</button>`, {
    next: () => { const back = () => { hideModal(); openMenu(); openDive(); }; full ? showPostcard(diveCard(m), true, back) : back(); },
  });
}

// ---------- Monatspostkarten ----------
// [Himmel oben, Mitte, unten, Sand, dunkler Sand, Tiere (groß, links, rechts), Extra]
const DIVE_ART = [
  [['#e2f8ff', '#8cc8ea', '#3f86bf', '#ffffff', '#c0dcee'], ['willi', 'minzi', 'aqua'], 'snow', 'Neujahrsschwimmen'],
  [['#ffd0ea', '#d88ad0', '#7a5ac0', '#fbe0ee', '#d0a0c0'], ['krapfi', 'rosalie', 'qualli'], 'confetti', 'Karneval im Riff'],
  [['#c8f5c0', '#5fc6a0', '#2a8a86', '#e8e0a8', '#a8a060'], ['schildi', 'limo', 'schnecki'], 'flowers', 'Frühling unter Wasser'],
  [['#d0f0ff', '#6fbbe8', '#3a7ac0', '#f3d99c', '#c9a35e'], ['puffi', 'zitrino', 'rosalie'], 'flowers', 'Aprilwetter'],
  [['#d8ffd0', '#4fc6b0', '#1f8a9a', '#f3e2a8', '#c0a860'], ['seppi', 'koralla', 'minzi'], 'flowers', 'Maientanz'],
  [['#a8f0ff', '#2fb3dc', '#1673c4', '#ffe6a8', '#d8b060'], ['stella', 'blaubeer', 'pfirsich'], 'sun', 'Mittsommer'],
  [['#8af0f0', '#1fb0d0', '#1468b0', '#ffe0a0', '#d8a850'], ['krabbe', 'tomato', 'zebrino'], 'sun', 'Ferien am Riff'],
  [['#ffd890', '#f08a7a', '#7a4a9a', '#f0c080', '#b07a50'], ['rocco', 'pfirsich', 'luna'], 'sun', 'Sommerabend'],
  [['#ffe0b0', '#d8a060', '#8a6a50', '#d8b880', '#9a7848'], ['igor', 'koralla', 'gari'], 'leaves', 'Goldener September'],
  [['#6a5a9a', '#3f3070', '#1c1640', '#6a5a78', '#362c48'], ['gustav', 'okti', 'robo'], 'stars', 'Geisterstunde'],
  [['#b8c8d8', '#6a86a8', '#38506e', '#b0a898', '#706858'], ['wolki', 'mia', 'kurt'], 'stars', 'Lichter im Nebel'],
  [['#5a7ac8', '#2a3f8a', '#142250', '#ffffff', '#b8cce4'], ['fluffi', 'stupsi', 'zitrino'], 'snow', 'Winterzauber'],
];
function diveCard(m) {
  const k = +m.slice(5, 7) - 1, [c, a, deco, title] = DIVE_ART[k], id = 'dv' + k;
  const extra = () => {
    const r = pcRand(700 + k), cols = ['#ff6f8f', '#ffcf2e', '#7be05a', '#4fb8ff', '#a271ff'], many = (n, f) => Array.from({ length: n }, (_, i) => f(r() * 160, r() * 78, i)).join('');
    if (deco === 'snow') return many(46, (x, y) => `<circle cx="${x}" cy="${y}" r="${.5 + r() * 1.1}" fill="#fff" opacity=".9"/>`);
    if (deco === 'confetti') return many(50, (x, y, i) => `<rect x="${x}" y="${y}" width="2.200" height="1.300" rx=".3" fill="${cols[i % 5]}" transform="rotate(${r() * 180} ${x} ${y})"/>`);
    if (deco === 'stars') return many(30, (x, y) => `<circle cx="${x}" cy="${y * .7}" r="${.4 + r() * .8}" fill="#fff6c0" opacity="${.5 + r() * .5}"/>`);
    if (deco === 'leaves') return many(22, (x, y, i) => `<path d="M${x} ${y} q3 -3 6 0 q-3 3 -6 0z" fill="${['#ff9a3a', '#e8662e', '#ffd23a'][i % 3]}" transform="rotate(${r() * 360} ${x} ${y})"/>`);
    if (deco === 'sun') return '<circle cx="128" cy="12" r="22" fill="#fff6c0" opacity=".25"/><circle cx="128" cy="12" r="13" fill="#fff6c0" opacity=".75"/>';
    return Array.from({ length: 9 }, (_, i) => { const x = 8 + i * 18, y = 88 + (i % 3) * 3, col = cols[i % 5]; return `<g transform="translate(${x} ${y})"><path d="M0 8 V0" stroke="#3f9a5a" stroke-width="1"/>${[0, 72, 144, 216, 288].map(q => `<ellipse cx="0" cy="-2.600" rx="1.500" ry="2.300" fill="${col}" transform="rotate(${q})"/>`).join('')}<circle r="1.300" fill="#fff6a8"/></g>`; }).join('');
  };
  return {
    month: m, title: `${title} ${m.slice(0, 4)}`, won: `Alle Tauchgänge im ${MONTHS[k]} ${m.slice(0, 4)}`,
    text: `Ein ganzer Monat voller Tauchgänge: Diese Karte gibt es nur für den ${MONTHS[k]} ${m.slice(0, 4)}.`,
    svg: () => `${pcBase(id, { top: c[0], mid: c[1], bottom: c[2], sand: c[3], sandDark: c[4], reef: shade(c[2], -.35), seed: 700 + k })}
      ${pcFan(18, 88, shade(c[1], .25), 1.1)}${pcCoral(146, 94, shade(c[1], .35))}${pcRock(134, 95, 12, 5, shade(c[4], -.1))}
      ${extra()}${pcBubbles(14, 720 + k)}${pcShadow(80, 91, 20)}${pcU(a[0], 80, 62, 46)}${pcU(a[1], 34, 58, 24, true)}${pcU(a[2], 126, 54, 24)}
      ${pcBokeh(10, 740 + k)}${pcVignette(id)}`,
  };
}
const diveCards = () => Object.keys(save.dive).filter(m => save.dive[m].length >= diveDays(m)).sort().map(diveCard);
