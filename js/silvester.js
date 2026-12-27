// Blubberbucht – Silvester-Theme: läuft bis einschließlich 6. Januar und schaltet sich danach von selbst ab.
// Feuerwerk, Partyhüte, Countdown, Glückskeks, Jahresrückblick, 3 Silvestertiere, eine Postkarte.
'use strict';

const NYE_YEAR = 2027;                                  // das neue Jahr
const NYE_START = new Date(NYE_YEAR - 1, 11, 26), NYE_END = new Date(NYE_YEAR, 0, 7);
// Entwicklermodus: Uhr verschieben (gilt bis zum Schließen des Tabs, Belohnungen zählen dann nicht)
const NYE_SHIFT = (() => { try { return +sessionStorage.getItem('bb-zeit') || 0; } catch { return 0; } })();
const nyeNow = () => new Date(Date.now() + NYE_SHIFT);
const NYE = nyeNow() >= NYE_START && nyeNow() < NYE_END;
const NEW_YEAR = new Date(NYE_YEAR, 0, 1);
if (NYE) document.documentElement.classList.add('nye');

// ---------- Partyhüte: gemischt und nicht für alle ----------
// gleiche Aufhängung wie die Weihnachtsmützen (hatAt): Mitte der Hutkante bei (0,0)
const PARTY_COLS = [['#3b5bb5', '#1f3272'], ['#1f8a8a', '#0f5358'], ['#c2557f', '#7c2a4c']];
const partyCone = ([c, o]) => `<path d="M-13 1 L1 -31 L13 1 Q0 6 -13 1Z" fill="${c}" stroke="${o}" stroke-width="1.7" stroke-linejoin="round"/>
  <path d="M-8.500 -9 Q0 -5 9 -9 M-4.500 -18.500 Q1 -16 6 -18.500" fill="none" stroke="#ffd98a" stroke-width="2.400" stroke-linecap="round"/><circle cx="1" cy="-32" r="4.600" fill="#ffd98a" stroke="#b8862e" stroke-width="1.200"/>`;
const TOP_HAT = `<path d="M-11 0 L-13 -23 Q0 -27 13 -23 L11 0Z" fill="#2b3150" stroke="#12162b" stroke-width="1.700" stroke-linejoin="round"/><path d="M-11.600 -7 Q0 -3.500 11.600 -7 L11 0 H-11Z" fill="#e0ac4a"/>
  <ellipse cx="0" cy="0" rx="19" ry="4.800" fill="#2b3150" stroke="#12162b" stroke-width="1.700"/><path d="M-7 -19 L-6 -10" stroke="#fff" stroke-opacity=".3" stroke-width="2.400" stroke-linecap="round"/>`;
const bowTie = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0 L-12 -6.500 Q-14 0 -12 6.500Z M0 0 L12 -6.500 Q14 0 12 6.500Z" fill="#2b3150" stroke="#12162b" stroke-width="1.500" stroke-linejoin="round"/><circle r="3.400" fill="#e0ac4a" stroke="#8a6420" stroke-width="1"/></g>`;
const PARTY = {   // k = Spitzhut (Farbe 0–2), z = Zylinder, f = Fliege; wer fehlt, bleibt ohne
  zitrino: 'k0', rosalie: 'k1', blaubeer: 'z', krabbe: 'f', minzi: 'k2', schildi: 'z', okti: 'k0', zebrino: 'z', puffi: 'k1', qualli: 'k0',
  willi: 'z', stella: 'f', aqua: 'k2', gari: 'k1', pfirsich: 'k0', rocco: 'k1', mia: 'k2', igor: 'k1', krapfi: 'k1', wolki: 'k2', gustav: 'z', robo: 'z', kiki: 'k0',
};
const BOW_AT = { krabbe: [50, 79, .85], stella: [50, 75, .8] };
function partySVG(s) {
  const p = PARTY[s.id]; if (!p) return '';
  if (p === 'f') return bowTie(...BOW_AT[s.id]);
  const [x, y, r, k] = hatAt(s);
  return `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})">${p === 'z' ? TOP_HAT : partyCone(PARTY_COLS[+p[1]])}</g>`;
}
if (NYE) for (const k of Object.keys(DRAWERS)) if (!k.startsWith('x_')) { const draw = DRAWERS[k]; DRAWERS[k] = s => draw(s) + partySVG(s); }

// ---------- Silvestertiere ----------
const clover = (x, y, k = 1, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})"><path d="M0 0 Q3 8 1 15" fill="none" stroke="#1f7a3a" stroke-width="2.600" stroke-linecap="round"/>${[45, 135, 225, 315].map(a =>
  `<path transform="rotate(${a})" d="M0 0 C-9 -4 -8 -13 -3 -12.500 Q0 -12 0 -9.500 Q0 -12 3 -12.500 C8 -13 9 -4 0 0Z" fill="#3fbf5f" stroke="#1f7a3a" stroke-width="1.300" stroke-linejoin="round"/>`).join('')}</g>`;
function drawLuckyPig(s) {
  const o = shade(s.body, -.42);
  let d = `<path d="M30 30 Q24 12 32 11 Q42 14 45 24Z M60 23 Q66 9 74 13 Q78 22 72 32Z" fill="${shade(s.body, -.1)}" stroke="${o}" stroke-width="2" stroke-linejoin="round"/>`;
  d += drawPuffer(s);
  d += `<ellipse cx="25" cy="59" rx="10" ry="7.500" fill="${shade(s.body, .3)}" stroke="${o}" stroke-width="2"/><ellipse cx="21.500" cy="59" rx="1.700" ry="2.700" fill="${o}"/><ellipse cx="28.500" cy="59" rx="1.700" ry="2.700" fill="${o}"/>`;
  d += `<path d="M29 70 q5 4 10 0" fill="none" stroke="#5a1e2e" stroke-width="2.200" stroke-linecap="round"/>` + clover(63, 60, .95, 12);
  return d;
}
function drawSweep(s) {
  let d = `<path d="M85 96 L79 20" stroke="#6a4424" stroke-width="4" stroke-linecap="round"/><g stroke="#23283c" stroke-width="2.600" stroke-linecap="round">${[-70, -46, -23, 0, 23, 46, 70].map(a => `<path d="M79 20 l0 -13" transform="rotate(${a} 79 20)"/>`).join('')}</g>`;
  d += drawPenguin(s, true);
  for (const y of [64, 73, 82]) d += `<circle cx="50" cy="${y}" r="2.300" fill="#e0ac4a" stroke="#8a6420" stroke-width=".8"/>`;
  d += `<path d="M31 55 Q50 66 69 55" fill="none" stroke="#c23b4a" stroke-width="6" stroke-linecap="round"/><path d="M59 60 l3 11 l6 -2 l-3 -11" fill="#c23b4a" stroke="#7c1f2b" stroke-width="1.300" stroke-linejoin="round"/>`;
  d += `<ellipse cx="63" cy="52" rx="4" ry="2.200" fill="#23283c" opacity=".3"/><g transform="translate(50 29) rotate(-4) scale(1.150)">${TOP_HAT}</g>`;
  return d;
}
const drawCloverHorse = s => drawSeahorse(s) + clover(52, 8, .72, -8) + clover(58, 53, .62, 10);

const NYE_SPECIES = [
  { id: 'fortuna', name: 'Fortuna Glücksferkel', kind: 'n_pig', body: '#ff9db6', season: true },
  { id: 'russ',    name: 'Rudi Ruß',             kind: 'n_sweep', body: '#3a4566', season: true },
  { id: 'klara',   name: 'Klara Klee',           kind: 'n_clover', body: '#a5dd6a', season: true },
];
Object.assign(DRAWERS, { n_pig: drawLuckyPig, n_sweep: drawSweep, n_clover: drawCloverHorse });
if (NYE) {
  for (const s of NYE_SPECIES) SPECIES_BY_ID[s.id] = s;
  const build = buildSpeciesDefs;
  buildSpeciesDefs = function () {
    build();
    document.body.firstChild.insertAdjacentHTML('beforeend', NYE_SPECIES.map(s => `<symbol id="sp-${s.id}" viewBox="0 0 100 100" overflow="visible">${DRAWERS[s.kind](s)}</symbol>`).join(''));
  };
}
// Saisontiere (Weihnachten oder Silvester) – außerhalb der Saison leer; der Fang bleibt gespeichert
const SEASON = XMAS ? { list: XMAS_SPECIES, icon: '🎄', title: 'Weihnachtstier', head: 'Weihnachtstiere – nur in der Weihnachtszeit', text: 'schwimmt nur in der Weihnachtszeit mit' }
  : NYE ? { list: NYE_SPECIES, icon: '🍀', title: 'Silvestertier', head: 'Silvestertiere – nur bis zum 6. Januar', text: 'schwimmt nur bis zum 6. Januar mit' }
  : { list: [], icon: '', title: '', head: '', text: '' };

// ---------- Spielstand ----------
let nyeTmp = null;                                      // bei verstellter Uhr: nichts am echten Spielstand ändern
const nyeSt = () => NYE_SHIFT ? (nyeTmp = nyeTmp || structuredClone(DEFAULTS.nye)) : save.nye;
const nyeDay = () => dayStr(nyeNow());

// ---------- Feuerwerk: Luftblasen steigen auf und zerplatzen ----------
const FW_COLS = ['#ffd98a', '#ffd98a', '#fff3d6', '#9fd4ff', '#f4a6bd'];
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function fireworkCanvas(parent, cls) {
  const c = document.createElement('canvas'); c.className = cls;
  parent.appendChild(c);
  const x = c.getContext('2d'), fw = { c, shots: [], parts: [], raf: 0, last: 0, w: 0, h: 0 };
  fw.size = () => {
    const r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (w && h && (c.width !== w || c.height !== h)) { c.width = w; c.height = h; }
    fw.w = r.width; fw.h = r.height; x.setTransform(d, 0, 0, d, 0, 0); x.lineCap = 'round';
  };
  // tx/ty = Ziel in Anteilen der Fläche, size = Reichweite in Anteilen der kürzeren Seite
  fw.launch = (tx, ty, size = .22, delay = 0) => {
    fw.shots.push({ tx, ty, size, wait: delay, t: 0, col: FW_COLS[Math.floor(Math.random() * FW_COLS.length)], ph: Math.random() * 6 });
    if (!fw.raf) { fw.last = performance.now(); fw.raf = requestAnimationFrame(fw.frame); }
  };
  fw.burst = s => {
    const n = 34, v = Math.min(fw.w, fw.h) * s.size * 3.3, off = Math.random();
    for (let i = 0; i < n; i++) {
      const a = (i + off) / n * Math.PI * 2, k = i % 2 ? 1 : .62;
      fw.parts.push({ x: s.tx * fw.w, y: s.ty * fw.h, vx: Math.cos(a) * v * k, vy: Math.sin(a) * v * k, t: 0, life: 1.3 + Math.random() * .5, col: i % 2 ? s.col : '#fff3d6' });
    }
  };
  fw.step = dt => {
    x.clearRect(0, 0, fw.w, fw.h);
    for (const s of fw.shots) {
      if (s.wait > 0) { s.wait -= dt; continue; }
      s.t += dt / 1.1;
      const p = Math.min(1, s.t), e = 1 - (1 - p) * (1 - p), y = fw.h * (1 - (1 - s.ty) * e), px = s.tx * fw.w + Math.sin(s.t * 9 + s.ph) * 4 * (1 - p);
      x.globalAlpha = .75; x.strokeStyle = '#dff1ff'; x.lineWidth = 1.4;
      x.beginPath(); x.arc(px, y, 4.5, 0, 7); x.stroke();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(px - 1.5, y - 1.7, 1.1, 0, 7); x.fill();
      if (p === 1) { s.done = true; fw.burst(s); }
    }
    fw.shots = fw.shots.filter(s => !s.done);
    for (const q of fw.parts) {
      const drag = Math.exp(-2.1 * dt); q.t += dt; q.vx *= drag; q.vy = q.vy * drag + 34 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
      const a = Math.max(0, 1 - q.t / q.life);
      x.globalAlpha = Math.min(1, a * 1.5); x.strokeStyle = q.col; x.lineWidth = 2.4;
      x.beginPath(); x.moveTo(q.x - q.vx * .09, q.y - q.vy * .09); x.lineTo(q.x, q.y); x.stroke();
    }
    fw.parts = fw.parts.filter(q => q.t < q.life);
    x.globalAlpha = 1;
  };
  fw.frame = now => {
    fw.raf = 0;
    if (!c.isConnected) return;
    if (!fw.w || !c.clientWidth || Math.abs(c.clientWidth - fw.w) > 1) fw.size();
    fw.step(Math.min(.05, (now - fw.last) / 1000)); fw.last = now;
    if (fw.shots.length || fw.parts.length) fw.raf = requestAnimationFrame(fw.frame);
    else if (fw.once) c.remove();
  };
  fw.size();
  return fw;
}
// kurzes Feuerwerk über allem (statt Konfetti); big = Mitternacht
function partyFireworks(big) {
  if (calm()) return;
  const fw = fireworkCanvas(fx(), 'fw'); fw.once = true;
  const n = big ? 16 : 5;
  for (let i = 0; i < n; i++) {
    const d = i * (big ? .42 : .24);
    fw.launch(.12 + Math.random() * .76, .08 + Math.random() * (big ? .5 : .2), big ? .24 : .17, d);
    if (i % 2 === 0) setTimeout(() => Sfx.crackle(), (d + 1.1) * 1000);
  }
}
// im Menü: ab und zu eines, ohne Ton
let menuFw = null, menuFwNext = 0;
function menuFirework(now) {
  if (calm() || document.hidden || !$('#modal').hidden || now < menuFwNext) return;
  if (!menuFw) menuFw = fireworkCanvas($('.ocean .sky'), 'fw');
  menuFw.launch(.1 + Math.random() * .8, .1 + Math.random() * .45, .16 + Math.random() * .08);
  menuFwNext = now + 3500 + Math.random() * 3500;
}

// ---------- Countdown ----------
function countdownText() {
  const ms = NEW_YEAR - nyeNow();
  if (ms <= 0) return `Frohes neues Jahr ${NYE_YEAR}!`;
  const n = nyeNow(), days = Math.round((NEW_YEAR - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5);
  if (days > 1) return `Noch ${days} Tage bis ${NYE_YEAR}`;
  const s = Math.ceil(ms / 1000), z = v => String(v).padStart(2, '0');
  return `Noch ${z(Math.floor(s / 3600))}:${z(Math.floor(s / 60) % 60)}:${z(s % 60)} bis ${NYE_YEAR}`;
}
let nyeBefore = nyeNow() < NEW_YEAR;
function nyeTick() {
  const menu = !$('#screen-menu').hidden, before = nyeNow() < NEW_YEAR;
  if (menu) { const t = countdownText(), el = $('.tagline'); if (el.textContent !== t) el.textContent = t; menuFirework(performance.now()); }
  if (nyeBefore && !before && !menu) toast(`Frohes neues Jahr ${NYE_YEAR}! 🎆`);   // mitten im Level nicht stören
  nyeBefore = before;
  if (!before && menu && $('#modal').hidden && nyeSt().greeted !== NYE_YEAR) nyeGreet();
}
function nyeGreet() {
  nyeSt().greeted = NYE_YEAR; persist();
  showModal(`<div class="ribbon gold">Frohes neues Jahr!</div>
    <div class="nye-num">${NYE_YEAR}</div>
    <p>Zwölf Monate voller Blasen liegen vor dir. Die ganze Bucht wünscht dir ein gutes neues Jahr!</p>
    <div class="mini-row nye-trio">${NYE_SPECIES.map(s => `<div>${creatureSVG(s.id)}</div>`).join('')}</div>
    <button class="btn green" data-act="close">Auf ein Neues!</button>
    <button class="btn ghost" data-act="review">Rückblick ${NYE_YEAR - 1}</button>`, { close: () => { hideModal(); setTimeout(checkDaily, 400); }, review: openReview });   // danach der Tagesbonus
  Sfx.win(); partyFireworks(true);
}

// ---------- Glückskeks: einer am Tag ----------
const COOKIE_COINS = 10;
const COOKIES = [
  '2027 wird dein Jahr. Sagt der Krebs. Er geht aber auch seitwärts.',
  'Wer im Trüben fischt, sollte die Brille putzen.',
  'Ein guter Vorsatz ist wie eine Blase: schön rund und schnell geplatzt.',
  'Heute triffst du jemanden mit acht Armen. Plane Zeit für die Begrüßung ein.',
  'Auch der größte Wal hat mal klein angefangen. Na gut, mittelgroß.',
  'Geduld bringt Perlen, sagt die Muschel. Sie sagt es seit vierzig Jahren.',
  'Schwimm nicht immer gegen den Strom. Manchmal fährt er genau in deine Richtung.',
  'Dein Glückstier ist der Kugelfisch: Er macht sich groß und meint es nicht so.',
  'Eine Schnecke, die losgeht, überholt jeden Hai, der noch überlegt.',
  'Was du heute kannst sortieren, das wird sich morgen neu vermischen.',
  'Das Seepferdchen rät: Kopf hoch, und halt dich irgendwo fest.',
  'Der Vorrat an Keksen ist endlich. Dein Glück bestimmt nicht.',
];
const cookieReady = () => nyeSt().cookie !== nyeDay();
const cookieText = () => COOKIES[Math.max(0, Math.round((new Date(nyeDay() + 'T12:00') - new Date(NYE_YEAR - 1, 11, 27, 12)) / 864e5)) % COOKIES.length];
const cookieHalf = '<path d="M50 24 C22 20 6 42 10 62 C13 76 28 80 38 70 C42 66 46 60 50 58Z" fill="#e9b565" stroke="#9c6a26" stroke-width="2.500" stroke-linejoin="round"/><path d="M18 50 Q26 34 42 33" fill="none" stroke="#fbdc9e" stroke-width="4" stroke-linecap="round"/><path d="M50 58 Q38 50 30 56" fill="none" stroke="#b98238" stroke-width="2" stroke-linecap="round"/>';
const cookieSVG = open => `<svg class="cookie ${open ? 'open' : ''}" viewBox="0 0 100 92" aria-hidden="true"><g class="l">${cookieHalf}</g><g class="r"><g transform="translate(100 0) scale(-1 1)">${cookieHalf}</g></g></svg>`;
function openCookie() {
  const done = !cookieReady(), left = new Date().getMonth() === 11 && !XMAS ? adventReady() : 0;
  showModal(`<div class="ribbon gold">Glückskeks</div>
    <button class="cookie-btn" data-act="crack" aria-label="Glückskeks öffnen">${cookieSVG(done)}</button>
    <p class="cookie-text" ${done ? '' : 'hidden'}>${cookieText()}</p>
    <p class="small cookie-info">${done ? 'Morgen gibt es einen neuen.' : 'Tippe auf den Keks.'}</p>
    ${left ? `<button class="btn blue" data-act="advent">Noch ${left} Türchen im Adventskalender</button>` : ''}
    <button class="btn ghost" data-act="close">Schließen</button>`, {
    close: hideModal, advent: openAdvent,
    crack: () => {
      if (!cookieReady()) return;
      nyeSt().cookie = nyeDay();
      if (!NYE_SHIFT) save.coins += COOKIE_COINS;
      persist(); renderCoins(); renderNyeMenu();
      $('#modal .cookie').classList.add('open'); $('#modal .cookie-text').hidden = false;
      $('#modal .cookie-info').textContent = `+${COOKIE_COINS} Münzen · Morgen gibt es einen neuen.`;
      Sfx.crackle(); setTimeout(() => Sfx.match(), 180); vib(20);
    },
  });
}

// ---------- Rückblick aufs alte Jahr ----------
// Stand wird bis Mitternacht mitgeschrieben, danach bleibt er stehen
function reviewNow() {
  const ids = Object.keys(save.caught), known = ids.filter(id => SPECIES_BY_ID[id]).sort((a, b) => save.caught[b] - save.caught[a]);
  return { n: ids.reduce((a, id) => a + save.caught[id], 0), lv: save.level - 1, st: Object.values(save.stars).reduce((a, b) => a + b, 0), sp: SPECIES.filter(s => save.caught[s.id]).length,
    fav: known[0] || '', fn: save.caught[known[0]] || 0, pc: POSTCARDS.filter(p => p.level < save.level).length, dv: Object.values(save.dive).reduce((a, m) => a + m.length, 0), go: Object.keys(save.gold.caught).length };
}
function reviewSnap() { if (NYE && (nyeNow() < NEW_YEAR || !nyeSt().snap)) { nyeSt().snap = reviewNow(); persist(); } }
function openReview() {
  reviewSnap();
  const r = nyeSt().snap, f = v => v.toLocaleString('de-DE'), fav = SPECIES_BY_ID[r.fav];
  const tile = (v, one, many) => v ? `<div><b>${f(v)}</b><span>${v === 1 ? one : many}</span></div>` : '';
  showModal(`<div class="ribbon gold">Dein Jahr ${NYE_YEAR - 1}</div>
    <div class="review">
      <div class="rv-big"><b>${f(r.n)}</b><span>${r.n === 1 ? 'Tier' : 'Tiere'} sortiert</span></div>
      <div class="rv-grid">${tile(r.lv, 'Level geschafft', 'Level geschafft')}${tile(r.st, 'Stern', 'Sterne')}${tile(r.sp, 'Art entdeckt', 'Arten entdeckt')}${tile(r.pc, 'Postkarte', 'Postkarten')}${tile(r.dv, 'Tauchgang', 'Tauchgänge')}${tile(r.go, 'Schillertier', 'Schillertiere')}</div>
      ${fav ? `<div class="rv-fav">${creatureSVG(r.fav)}<p><b>${fav.name}</b> war ${f(r.fn)}-mal dabei und tut jetzt sehr berühmt.</p></div>` : ''}
    </div>
    <button class="btn green" data-act="close">${r.n ? 'Schön war’s!' : 'Dann mal los!'}</button>`, { close: hideModal });
}

// ---------- Postkarte: nur für ein Level, das am 31. Dezember oder 1. Januar geschafft wird ----------
const nyeCardDay = () => { const d = nyeDay(); return NYE && (d === `${NYE_YEAR - 1}-12-31` || d === `${NYE_YEAR}-01-01`); };
function earnNyeCard() {
  if (!nyeCardDay() || nyeSt().card) return false;
  nyeSt().card = nyeDay(); persist();
  return true;
}
const nyeCard = () => ({
  nye: true, title: `Silvester in der Bucht ${NYE_YEAR - 1}/${NYE_YEAR % 100}`, won: `Level geschafft am ${nyeSt().card.endsWith('12-31') ? '31. Dezember' : '1. Januar'}`,
  text: 'Um Mitternacht tauchen alle kurz auf, schauen nach oben und sagen gleichzeitig: Oh!',
  svg: () => {
    const r = pcRand(2027), many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
    const burst = (x, y, R, c) => many(20, i => { const a = i / 20 * Math.PI * 2, k = i % 2 ? 1 : .66, u = Math.cos(a), v = Math.sin(a); return `<path d="M${(x + u * R * .32 * k).toFixed(1)} ${(y + v * R * .32 * k).toFixed(1)} L${(x + u * R * k).toFixed(1)} ${(y + v * R * k + R * .06).toFixed(1)}" stroke="${i % 2 ? c : '#fff3d6'}" stroke-width=".8" stroke-linecap="round"/><circle cx="${(x + u * R * k * 1.12).toFixed(1)}" cy="${(y + v * R * k * 1.12 + R * .08).toFixed(1)}" r=".7" fill="${c}"/>`; }) + `<circle cx="${x}" cy="${y}" r="${R * 1.2}" fill="${c}" opacity=".1"/>`;
    return `<defs><linearGradient id="nysk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1437"/><stop offset=".7" stop-color="#25407f"/><stop offset="1" stop-color="#4a6fae"/></linearGradient>
      <linearGradient id="nyse" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f6ea6"/><stop offset="1" stop-color="#0f2f5e"/></linearGradient></defs>
      <rect width="160" height="100" fill="url(#nysk)"/>
      ${many(46, () => `<circle cx="${(r() * 160).toFixed(1)}" cy="${(r() * 56).toFixed(1)}" r="${(.2 + r() * .45).toFixed(2)}" fill="#fff" opacity="${(.4 + r() * .6).toFixed(2)}"/>`)}
      ${burst(42, 25, 17, '#ffd98a')}${burst(112, 20, 14, '#9fd4ff')}${burst(80, 40, 9, '#f4a6bd')}${burst(143, 42, 8, '#ffd98a')}${burst(13, 47, 7, '#9fd4ff')}
      <path d="M0 62 Q12 52 28 56 T56 62Z M118 62 Q136 50 160 56 V62Z" fill="#16264f"/>
      <rect y="62" width="160" height="38" fill="url(#nyse)"/>
      ${pcU('schildi', 34, 66, 26)}${pcU('willi', 82, 64, 40)}${pcU('okti', 126, 66, 27)}
      <path d="M0 73 Q10 69 20 73 T40 73 T60 73 T80 73 T100 73 T120 73 T140 73 T160 73 V100 H0Z" fill="#1d5288"/>
      <path d="M0 73 Q10 69 20 73 T40 73 T60 73 T80 73 T100 73 T120 73 T140 73 T160 73" fill="none" stroke="#bfe0f7" stroke-width=".9" opacity=".8"/>
      <path d="M0 82 Q10 78 20 82 T40 82 T60 82 T80 82 T100 82 T120 82 T140 82 T160 82 V100 H0Z" fill="#143f70"/>
      <g fill="#ffd98a" opacity=".45">${many(12, i => `<rect x="${(36 + r() * 14).toFixed(1)}" y="${76 + i * 1.9}" width="${(3 + r() * 7).toFixed(1)}" height=".6" rx=".3"/>`)}</g>
      <g fill="#9fd4ff" opacity=".4">${many(10, i => `<rect x="${(106 + r() * 12).toFixed(1)}" y="${77 + i * 2}" width="${(3 + r() * 6).toFixed(1)}" height=".6" rx=".3"/>`)}</g>`;
  },
});

// ---------- Menü ----------
function renderNyeMenu() {
  $('#nye-row').hidden = !NYE;
  if (NYE) $('#btn-cookie').classList.toggle('has', cookieReady());
}
function initNye() {
  renderNyeMenu();
  if (!NYE) return;
  $('.logo-hat g').innerHTML = partyCone(PARTY_COLS[2]);
  $('#btn-cookie').addEventListener('click', () => { Sfx.unlock(); Sfx.click(); openCookie(); });
  $('#btn-review').addEventListener('click', () => { Sfx.unlock(); Sfx.click(); openReview(); });
  menuFwNext = performance.now() + 1500;
  nyeTick(); setInterval(nyeTick, 250);
}
// Entwicklermodus: Uhr verstellen und neu laden
function nyeSetClock(to) {
  if (to) sessionStorage.setItem('bb-zeit', to - Date.now()); else sessionStorage.removeItem('bb-zeit');
  location.reload();
}
