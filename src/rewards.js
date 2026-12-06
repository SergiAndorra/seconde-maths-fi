'use strict';
/* ============ Récompenses : clés, coffres et prix ============ */
// Une notion de seconde réussie 3 jours différents = 1 clé (jamais retirée).
// Les clés 1 à 85 remplissent 17 coffres de 5 clés ; les 7 dernières notions donnent un prix direct.
const KEY_DAYS = 3;
const CHEST_PRIZES = [3, 20, 2, 5, 3, 2, 3, 5, 2, 3, 20, 2, 5, 3, 2, 3, 5];   // 88 €
const FINAL_PRIZES = [5, 7, 8, 10, 12, 13, 25];                                // 80 €
const LOG_MAX = 600;

const eligibleIds = () => Object.keys(CO).filter(id => !isCollege(id) && CO[id].qs.length);
const nEligible = () => eligibleIds().length;
const chestCount = () => Math.floor((nEligible() - FINAL_PRIZES.length) / 5);
const keyDays = id => (S.c[id] && S.c[id].dd ? S.c[id].dd.length : 0);
const hasKey = id => S.keys.includes(id);

/* ---------- migration des anciennes sauvegardes ---------- */
function migrate(st) {
  st.keys = st.keys || [];
  st.log = st.log || [];
  if (!st.rw) {
    st.rw = { intro: false, won: [] };
    // les bonnes réponses d’avant comptent comme un premier jour
    for (const id in st.c) { const r = st.c[id]; if (!r.dd) r.dd = r.ok > 0 && r.l ? [r.l] : []; }
    // clé de bienvenue : vecteurs
    const v = st.c['m-vtrans'];
    if (v && v.ok > 0 && !st.keys.includes('m-vtrans')) { st.keys.push('m-vtrans'); st.rw.welcome = 'm-vtrans'; }
  }
  st.rw.won = st.rw.won || [];
  for (const id in st.c) if (!st.c[id].dd) st.c[id].dd = [];
  return st;
}

/* ---------- contrôle : horloge et journal ---------- */
function clockCheck() {
  const now = Date.now();
  if (S.rw.maxTs && now < S.rw.maxTs - 3600e3) { S.rw.clock = (S.rw.clock || 0) + 1; S.log.push(['horloge', today(), new Date(S.rw.maxTs).toISOString().slice(0, 16)]); }
  S.rw.maxTs = Math.max(S.rw.maxTs || 0, now);
}
function logAnswer(cid, ok, secs, left) {
  const d = new Date();
  S.log.push([today().slice(5).replace('-', ''), String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0'), cid, ok ? 1 : 0, Math.round(secs), left ? 1 : 0]);
  if (S.log.length > LOG_MAX) S.log = S.log.slice(-LOG_MAX);
}

/* ---------- attribution des clés ---------- */
function creditDay(id, valid) {
  const r = rec(id);
  if (!r.dd) r.dd = [];
  if (!valid) return null;
  const t = today();
  if (!r.dd.includes(t)) r.dd.push(t);
  if (isCollege(id) || !CO[id].qs.length || hasKey(id) || r.dd.length < KEY_DAYS) return null;
  S.keys.push(id);
  return rewardFor(S.keys.length, id);
}
function hashCode(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; } return x.toString(36).toUpperCase().padStart(6, '0').slice(-6); }
function rewardFor(k, id) {
  const nc = chestCount() * 5;
  let rw;
  if (k <= nc) {
    const chest = Math.ceil(k / 5), slot = (k - 1) % 5 + 1, open = slot === 5;
    rw = { k, id, chest, slot, open, prize: open ? CHEST_PRIZES[chest - 1] || 0 : 0, final: false };
    if (open) rw.notions = S.keys.slice(k - 5, k);
  } else rw = { k, id, final: true, open: true, prize: FINAL_PRIZES[k - nc - 1] || 0, notions: [id] };
  if (rw.prize) {
    rw.date = today();
    rw.code = hashCode(rw.k + '|' + rw.prize + '|' + rw.notions.join(',') + '|' + rw.date);
    S.rw.won.push({ k: rw.k, chest: rw.chest || null, final: rw.final, prize: rw.prize, date: rw.date, notions: rw.notions, code: rw.code });
  }
  return rw;
}
function waText(w) {
  const titles = w.notions.map(id => CO[id] ? CO[id].title : id);
  return w.final
    ? `🏆 Déclic: he dominat la noció ${w.k} de ${nEligible()}!\nPremi: ${w.prize} €\nNoció: ${titles[0]}\nCodi: ${w.code}`
    : `🎁 Déclic: he obert el cofre ${w.chest} de ${chestCount()}!\nPremi: ${w.prize} €\nNocions: ${titles.join(' · ')}\nCodi: ${w.code}`;
}
const waLink = w => 'https://wa.me/?text=' + encodeURIComponent(waText(w));
const totalWon = () => S.rw.won.reduce((s, w) => s + w.prize, 0);

/* ---------- dessin du coffre ---------- */
function chestSvg(filled, open, big) {
  const s = svgRoot(220, 170);
  s.classList.add('rw-chest'); if (big) s.classList.add('big');
  sv('rect', { x: 18, y: 78, width: 184, height: 84, rx: 10, fill: '#9a5a2a' }, s);
  sv('rect', { x: 18, y: 78, width: 184, height: 12, fill: '#7a4320' }, s);
  [40, 180].forEach(x => sv('rect', { x: x - 6, y: 78, width: 12, height: 84, fill: '#d9a54a' }, s));
  if (open) {
    sv('ellipse', { cx: 110, cy: 82, rx: 80, ry: 12, fill: '#ffd34d' }, s);
    for (let i = 0; i < 7; i++) sv('circle', { cx: 60 + i * 17, cy: 76 - (i % 2) * 6, r: 9, fill: '#f5b700', stroke: '#c98a00', 'stroke-width': 2 }, s);
  }
  const lid = sv('g', { class: 'rw-lid' + (open ? ' open' : '') }, s);
  sv('path', { d: 'M18 80 L18 52 Q110 14 202 52 L202 80 Z', fill: '#b06a33' }, lid);
  [40, 180].forEach(x => sv('rect', { x: x - 6, y: 34, width: 12, height: 46, fill: '#d9a54a' }, lid));
  for (let i = 0; i < 5; i++) {
    const x = 50 + i * 30, y = 122, on = i < filled;
    const g = sv('g', { class: 'rw-lock' + (on ? ' on' : '') + (i === filled - 1 ? ' new' : '') }, s);
    sv('path', { d: `M${x - 7} ${y - 6} v-6 a7 7 0 0 1 14 0 v6`, fill: 'none', stroke: on ? '#ffd34d' : '#555', 'stroke-width': 3 }, g);
    sv('rect', { x: x - 10, y: y - 6, width: 20, height: 18, rx: 4, fill: on ? '#ffd34d' : '#3a3a3a' }, g);
    sv('text', { x, y: y + 8, 'text-anchor': 'middle', 'font-size': 11, fill: on ? '#7a4320' : '#999', text: on ? '✓' : '•' }, g);
  }
  return s;
}

/* ---------- feu d'artifice ---------- */
function fireworks(cv, ms) {
  const ctx = cv.getContext('2d'); let alive = true, P = [], last = 0;
  const resize = () => { cv.width = innerWidth; cv.height = innerHeight; }; resize();
  const cols = ['#ff5a5a', '#ffd34d', '#4fd1c5', '#7aa2ff', '#ff8ad8', '#8ef58e', '#ffffff'];
  const burst = () => { const x = cv.width * (.15 + .7 * Math.random()), y = cv.height * (.12 + .4 * Math.random()), c = pick(cols); for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, v = 1.5 + Math.random() * 4.5; P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, c: Math.random() < .25 ? pick(cols) : c }); } };
  const t0 = performance.now();
  const loop = t => {
    if (!alive) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (t - t0 < ms && t - last > 380) { burst(); last = t; }
    P.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .06; p.vx *= .985; p.l -= .012; ctx.globalAlpha = Math.max(0, p.l); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, 6.283); ctx.fill(); });
    P = P.filter(p => p.l > 0);
    if (t - t0 < ms + 2500 || P.length) requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return () => { alive = false; };
}

/* ---------- écran de récompense ---------- */
function showReward(rw, onClose) {
  const ov = h('div', { class: 'rw-ov' }), cv = h('canvas', { class: 'rw-cv' }), box = h('div', { class: 'rw-box' });
  ov.append(cv, box); document.body.append(ov);
  let stop = fireworks(cv, rw.open ? 6000 : 2600);
  const close = () => { stop(); ov.remove(); if (onClose) onClose(); };
  const t = CO[rw.id] ? CO[rw.id].title : '';
  const waBtn = () => h('a', { class: 'btn rw-wa', href: waLink(rw), target: '_blank', rel: 'noopener' }, '📲 Envoyer à papa');
  if (rw.final) {
    box.append(h('div', { class: 'rw-trophy' }, '🏆'), h('h1', null, `Notion ${rw.k} / ${nEligible()} maîtrisée !`), h('p', { class: 'rw-notion' }, '« ' + t + ' »'),
      h('div', { class: 'rw-prize' }, `+ ${rw.prize} €`), h('p', null, rw.k === nEligible() ? 'Tu as tout maîtrisé. Incroyable !' : `Plus que ${nEligible() - rw.k} notion${nEligible() - rw.k > 1 ? 's' : ''} pour finir le programme !`),
      waBtn(), h('button', { class: 'btn rw-next', onclick: close }, 'Continuer'));
    return;
  }
  box.append(h('div', { class: 'rw-key' }, '🗝️'), h('h1', null, rw.welcome ? 'Clé de bienvenue !' : 'Nouvelle clé !'), h('p', { class: 'rw-notion' }, '« ' + t + ' »'));
  const chestBox = h('div', { class: 'rw-chestbox' }, chestSvg(rw.slot, false, true));
  const info = h('p', null, `Coffre ${rw.chest} : ${rw.slot} clé${rw.slot > 1 ? 's' : ''} sur 5`);
  box.append(chestBox, info);
  if (!rw.open) {
    box.append(h('p', { class: 'small', style: 'opacity:.8' }, `Encore ${5 - rw.slot} clé${5 - rw.slot > 1 ? 's' : ''} et le coffre s’ouvre 🎁`), h('button', { class: 'btn rw-next', onclick: close }, 'Continuer'));
    return;
  }
  setTimeout(() => {
    stop(); stop = fireworks(cv, 5000);
    chestBox.innerHTML = ''; chestBox.append(chestSvg(5, true, true));
    info.replaceWith(h('div', null, h('h1', null, `Coffre ${rw.chest} ouvert !`), h('div', { class: 'rw-prize' }, `Tu gagnes ${rw.prize} €`)));
    box.querySelector('.rw-key').remove();
    box.append(waBtn(), h('button', { class: 'btn rw-next', onclick: close }, 'Continuer'));
  }, 2200);
}

/* ---------- carte « coffre » de l’accueil ---------- */
function treasureCard() {
  const N = S.keys.length, nc = chestCount() * 5;
  const card = h('button', { class: 'card rw-card', onclick: treasures });
  const near = eligibleIds().filter(id => !hasKey(id) && keyDays(id) === KEY_DAYS - 1).length;
  if (N < nc) {
    const chest = Math.floor(N / 5) + 1, have = N % 5;
    card.append(chestSvg(have, false), h('div', null,
      h('b', null, `🗝️ Coffre ${chest} sur ${chestCount()} : ${have}/5 clés`),
      h('div', { class: 'small' }, near ? `${near} notion${near > 1 ? 's' : ''} à un seul jour d’une nouvelle clé !` : `Réussis une notion ${KEY_DAYS} jours différents pour gagner une clé.`),
      h('div', { class: 'small muted' }, `Gagné jusqu’ici : ${totalWon()} €`)));
  } else card.append(h('div', { class: 'rw-trophy small' }, '🏆'), h('div', null, h('b', null, `Dernières notions : ${N - nc}/${FINAL_PRIZES.length}`), h('div', { class: 'small' }, 'Chaque notion maîtrisée = un prix direct !'), h('div', { class: 'small muted' }, `Gagné jusqu’ici : ${totalWon()} €`)));
  return card;
}

/* ---------- écran « Mes trésors » ---------- */
function treasures() {
  const N = S.keys.length;
  const rules = h('div', { class: 'card', html: `<h2>Comment gagner ?</h2>
    <p>🗝️ Réussis une notion <b>${KEY_DAYS} jours différents</b> : tu gagnes une clé.</p>
    <p>🎁 <b>5 clés</b> ouvrent un coffre, avec un cadeau en euros. Certains coffres cachent un gros prix !</p>
    <p>🏆 Les <b>${FINAL_PRIZES.length} dernières notions</b> donnent chacune un prix direct, jusqu’à ${Math.max(...FINAL_PRIZES)} € pour la toute dernière.</p>
    <p class="small muted">Si tu quittes Déclic pendant une question, cette réponse ne compte pas pour les clés.</p>` });
  const prog = h('div', { class: 'card' }, h('h2', null, `Tes clés : ${N} / ${nEligible()}`));
  const near = eligibleIds().filter(id => !hasKey(id) && keyDays(id) > 0).sort((a, b) => keyDays(b) - keyDays(a));
  if (near.length) {
    prog.append(h('p', { class: 'small muted' }, 'Notions en route vers une clé (touche pour t’entraîner) :'));
    prog.append(h('div', { class: 'cpills' }, near.slice(0, 24).map(id => h('button', { class: 'cpill s-learn', onclick: () => sheet(id, treasures) }, `${CO[id].title} · ${keyDays(id)}/${KEY_DAYS}`))));
  } else prog.append(h('p', { class: 'small muted' }, 'Commence une séance : chaque bonne réponse un nouveau jour te rapproche d’une clé.'));
  const won = h('div', { class: 'card' }, h('h2', null, `Tes trésors : ${totalWon()} €`));
  if (!S.rw.won.length) won.append(h('p', { class: 'small muted' }, 'Pas encore de coffre ouvert. Le premier n’est pas loin !'));
  S.rw.won.slice().reverse().forEach(w => won.append(h('div', { class: 'rw-row' },
    h('div', null, h('b', null, w.final ? `🏆 Notion ${w.k}` : `🎁 Coffre ${w.chest}`), h('span', { class: 'small muted' }, ' · ' + w.date.split('-').reverse().join('/'))),
    h('b', null, w.prize + ' €'),
    h('a', { class: 'btn small ghost', href: waLink(w), target: '_blank', rel: 'noopener' }, '📲 Renvoyer'))));
  screen(h('div', { class: 'topbar' }, h('button', { class: 'iconbtn', onclick: home }, '⌂'), h('h1', null, 'Mes trésors')), treasureCard(), rules, prog, won);
}

/* ---------- présentation (une seule fois) ---------- */
function introRewards() {
  const ov = h('div', { class: 'rw-ov' }), cv = h('canvas', { class: 'rw-cv' }), box = h('div', { class: 'rw-box' });
  ov.append(cv, box); document.body.append(ov);
  const stop = fireworks(cv, 2500);
  const go = () => { stop(); ov.remove(); S.rw.intro = true; save(); if (S.rw.welcome) showReward({ k: 1, id: S.rw.welcome, chest: 1, slot: 1, open: false, welcome: true }, home); else home(); };
  box.append(h('div', { class: 'rw-key' }, '🎁'), h('h1', null, 'Nouveau : les coffres !'),
    h('div', { class: 'rw-rules' },
      h('p', null, `🗝️ Réussis une notion ${KEY_DAYS} jours différents → une clé`),
      h('p', null, '🎁 5 clés → un coffre s’ouvre, avec un cadeau en euros'),
      h('p', null, `🏆 Les ${FINAL_PRIZES.length} dernières notions → un prix direct, jusqu’à ${Math.max(...FINAL_PRIZES)} €`)),
    h('p', { class: 'small', style: 'opacity:.8' }, 'Si tu quittes Déclic pendant une question, la réponse ne compte pas pour les clés.'),
    h('button', { class: 'btn rw-next', onclick: go }, 'C’est parti !'));
}

/* ---------- surveillance : sortir de l’application pendant une question ---------- */
document.addEventListener('visibilitychange', () => { if (document.hidden && CUR && !CUR.done) CUR.left = true; });
window.addEventListener('blur', () => { if (CUR && !CUR.done) CUR.left = true; });
