// Blubberbucht – Duell per Link: beide spielen genau dasselbe Level, ganz ohne Server oder Konto.
// Alles steckt im Link: Zufallszahl des Levels, Ergebnis und (freiwillig) der Name des Absenders.
'use strict';

const DUEL_PREFIX = '#duell=', DUEL_FROM = 10;
const DUEL_DIRECT = 10, DUEL_TRAY = 4, DUEL_WIN = 100;
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const cleanName = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14);
// wiederholbarer Zufall (mulberry32)
function seededRNG(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const mmss = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;

// ---------- Link ----------
// 1.<Level>.<Artenzahl>.<Punkte>.<Sekunden>.<geschafft>.<Name>[.<Punkte>.<Sekunden>.<geschafft>.<Name> des Gegners]
const encName = n => b64u(new TextEncoder().encode(n));
const decName = s => { try { return cleanName(new TextDecoder().decode(unb64u(s || ''))); } catch { return ''; } };
const encRes = r => [r.p, r.t, r.w ? 1 : 0, encName(r.n || '')].join('.');
const duelUrl = (d, a, b) => location.origin + location.pathname + DUEL_PREFIX + ['1', d.s.toString(36), d.k, encRes(a), ...(b ? [encRes(b)] : [])].join('.');
function parseDuel(text) {
  const i = String(text || '').indexOf(DUEL_PREFIX);
  if (i < 0) return null;
  const f = text.slice(i + DUEL_PREFIX.length).trim().split(/\s/)[0].split('.');
  const res = k => { const p = +f[k], t = +f[k + 1]; return Number.isInteger(p) && p >= 0 && p < 10000 && Number.isInteger(t) && t >= 0 && t < 360000 ? { p, t, w: f[k + 2] === '1', n: decName(f[k + 3]) } : null; };
  const s = parseInt(f[1], 36), k = +f[2], from = res(3);
  if (f[0] !== '1' || !(s >= 0 && s <= 0xffffffff) || !Number.isInteger(k) || k < 8 || k > SPECIES.length || !from) return null;
  return { s, k, from, to: f.length >= 11 ? res(7) : null };
}

// ---------- Spielen ----------
const duelMode = d => ({
  type: 'duel', title: 'Duell', duel: d, seed: d.s, pool: d.k, H: 125, T: 20, S: 8, bowls: 3, specials: [],
  win: () => endDuel(true), lose: () => endDuel(false),
});
const playDuel = d => startLevel(save.level, duelMode(d));
function endDuel(won) {
  clearInterval(timerId);
  const d = G.mode.duel, me = { p: G.score + (won ? DUEL_WIN : 0), t: G.elapsed, w: won };
  won ? (Sfx.win(), confetti()) : Sfx.lose();
  rememberDuel(d, me, d.from);
  d.from ? showDuelResult(d, me, d.from, true) : showDuelSend(d, me);
}
function rememberDuel(d, me, op) {
  const old = save.duels.find(x => x.s === d.s);
  const e = { s: d.s, k: d.k, me: me || old?.me, op: op || old?.op || null };
  save.duels = [e, ...save.duels.filter(x => x.s !== d.s)].slice(0, 12);
  persist();
}
// 1 = a gewinnt, -1 = b gewinnt, 0 = unentschieden: erst Punkte, dann die Zeit
const duelCmp = (a, b) => Math.sign(a.p - b.p) || Math.sign(b.t - a.t);
const duelRow = (r, name, best) => `<div class="du-row ${best ? 'best' : ''}"><b>${esc(name)}</b><span>${r.p} Punkte</span><small>${r.w ? 'geschafft' : 'Ablage voll'} · ${mmss(r.t)}</small></div>`;

const nameField = () => `<input id="duel-name" class="du-name" maxlength="14" placeholder="Dein Name (freiwillig)" value="${esc(save.duelName)}" autocomplete="off">`;
const readName = () => { save.duelName = cleanName($('#duel-name')?.value); persist(); return save.duelName; };
async function shareDuel(url, text) {
  if (navigator.share) {
    try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast('Link kopiert – jetzt in eine Nachricht einfügen.'); }
  catch { const t = $('#duel-link'); if (t) { t.hidden = false; t.value = url; t.select(); } toast('Bitte den Link von Hand kopieren.'); }
}
const leaveDuel = () => { hideModal(); openMenu(); };
function showDuelSend(d, me) {
  showModal(`<div class="ribbon">${me.w ? 'Vorgelegt!' : 'Ablage voll!'}</div>
    ${duelRow(me, save.duelName || 'Du', true)}
    <p>Schick das Level jetzt weiter: Wer den Link öffnet, spielt genau dieselben Blasen.</p>
    ${nameField()}
    <textarea id="duel-link" class="xfer" rows="2" readonly hidden></textarea>
    <button class="btn green" data-act="send">Herausforderung senden</button>
    <button class="btn blue" data-act="again">Anderes Level spielen</button>
    <button class="btn ghost" data-act="menu">Menü</button>`, {
    send: () => { const n = readName(); shareDuel(duelUrl(d, { ...me, n }), `Schaffst du mehr als ${me.p} Punkte? Dein Duell in der Blubberbucht:`); },
    again: newDuel, menu: leaveDuel,
  });
}
function showDuelResult(d, me, op, canReply) {
  const c = duelCmp(me, op), on = op.n || 'Gegner';
  if (c > 0) confetti();
  showModal(`<div class="ribbon ${c < 0 ? 'orange' : ''}">${c > 0 ? 'Du gewinnst! 🏆' : c < 0 ? `${esc(on)} gewinnt` : 'Unentschieden!'}</div>
    ${duelRow(me, 'Du', c >= 0)}${duelRow(op, on, c <= 0)}
    ${canReply ? `<p>Schick dein Ergebnis zurück, damit ihr beide Bescheid wisst.</p>${nameField()}
    <textarea id="duel-link" class="xfer" rows="2" readonly hidden></textarea>
    <button class="btn green" data-act="send">Ergebnis zurückschicken</button>` : ''}
    <button class="btn ${canReply ? 'blue' : 'green'}" data-act="again">Revanche: neues Level</button>
    <button class="btn ghost" data-act="menu">Menü</button>`, {
    send: () => { const n = readName(); shareDuel(duelUrl(d, { ...me, n }, op), c > 0 ? `Ich habe dich mit ${me.p} zu ${op.p} Punkten geschlagen!` : c < 0 ? `Du gewinnst mit ${op.p} zu ${me.p} Punkten!` : `Unentschieden mit ${me.p} Punkten!`); },
    again: newDuel, menu: leaveDuel,
  });
}
function newDuel() {
  playDuel({ s: Math.floor(Math.random() * 0xffffffff), k: clamp(unlockedCount(save.level), 12, SPECIES.length), from: null });
}
const DUEL_HELP = `<div class="help"><b>So zählt es:</b> Ein Tier direkt ins Aquarium bringt ${DUEL_DIRECT} Punkte, über die Ablage nur ${DUEL_TRAY}. Level geschafft: +${DUEL_WIN}. Bei Gleichstand gewinnt die kürzere Zeit. 3 Aquarien, keine Booster.</div>`;
function openDuel() {
  const list = save.duels.filter(x => x.me && x.op), won = list.filter(x => duelCmp(x.me, x.op) > 0).length;
  showModal(`<div class="ribbon">⚔️ Duell</div>
    <p>Du spielst ein Level vor und verschickst es als Link. Dein Gegner bekommt genau dieselben Blasen.</p>
    ${DUEL_HELP}
    <button class="btn green" data-act="go">Neues Duell</button>
    ${save.duels.length ? `<h3 class="dive-h">Letzte Duelle <span>${won} von ${list.length} gewonnen</span></h3><div class="du-list">${save.duels.slice(0, 5).map(x => `<button data-duel="${x.s}">${x.op ? `<b>${duelCmp(x.me, x.op) > 0 ? '🏆' : duelCmp(x.me, x.op) < 0 ? '🥈' : '🤝'} ${x.me.p} : ${x.op.p}</b><span>${esc(x.op.n || 'Gegner')}</span>` : `<b>⏳ ${x.me.p} Punkte</b><span>wartet auf Antwort</span>`}</button>`).join('')}</div>` : ''}
    <details class="xfer-more"><summary>Link von Hand einfügen</summary>
      <textarea id="duel-paste" class="xfer" rows="2" placeholder="Link aus der Nachricht hier einfügen …"></textarea>
      <button class="btn blue" data-act="paste">Link öffnen</button></details>
    <button class="btn ghost" data-act="close">Schließen</button>`, {
    go: newDuel, close: hideModal,
    paste: () => { if (!openDuelLink($('#duel-paste').value)) { Sfx.error(); toast('Das ist kein gültiger Duell-Link.'); } },
  });
  $('#modal .du-list')?.addEventListener('click', e => {
    const b = e.target.closest('[data-duel]'); if (!b) return;
    const x = save.duels.find(q => q.s === +b.dataset.duel);
    Sfx.click(); x.op ? showDuelResult(x, x.me, x.op, true) : showDuelSend(x, x.me);
  });
}
// Link geöffnet: Antwort auf mein Duell, schon gespieltes Duell oder neue Herausforderung
function openDuelLink(text) {
  const d = parseDuel(text);
  if (!d) return false;
  const clear = () => { if (location.hash.startsWith(DUEL_PREFIX)) history.replaceState(null, '', location.pathname); };
  const mine = save.duels.find(x => x.s === d.s);
  if (d.to || mine?.me) {
    const me = mine?.me || d.to;
    if (mine) rememberDuel(d, null, d.from);
    clear();
    showDuelResult(d, me, d.from, !d.to);
    return true;
  }
  const n = esc(d.from.n || 'Jemand');
  showModal(`<div class="ribbon orange">⚔️ Herausforderung!</div>
    <p><b>${n}</b> fordert dich heraus:</p>
    ${duelRow(d.from, d.from.n || 'Gegner', true)}
    ${DUEL_HELP}
    <button class="btn green" data-act="go">Annehmen</button>
    <button class="btn ghost" data-act="no">Später</button>`, { go: () => { clear(); playDuel(d); }, no: () => { clear(); hideModal(); } });
  return true;
}
function initDuel() {
  $('#btn-duel').addEventListener('click', () => { Sfx.unlock(); Sfx.click(); openDuel(); });
  window.addEventListener('hashchange', () => { if (location.hash.startsWith(DUEL_PREFIX) && !inLevel()) openDuelLink(location.hash); });
  if (location.hash.startsWith(DUEL_PREFIX) && !openDuelLink(location.hash)) toast('Dieser Duell-Link ist leider beschädigt.');
}
