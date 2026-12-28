/* Émotes : la dame de Gambit réagit pendant la partie.
   En ligne, elles passent par le chat Lichess : l'adversaire lit une courte phrase, en français et en anglais.
   Du chat reçu, on ne montre que ce qui correspond à une émote : aucun message libre ne s'affiche. */
'use strict';
const EMOTES = {
  salut: {fr: 'Bonne partie\u00a0!', en: 'Good luck, have fun!', lire: /^(hi|hello|hey|salut|bonjour|hola|gl|hf|gl ?hf|good luck|have fun|good luck,? (and )?have fun|bonne partie|bonne chance)$/},
  bravo: {fr: 'Bien joué\u00a0!', en: 'Well played!', lire: /^(wp|gg|gg ?wp|well played|good game|nice( move| game)?|good move|bien joué|bravo|joli|bonne partie à toi)$/},
  merci: {fr: 'Merci\u00a0!', en: 'Thank you!', lire: /^(ty|thx|thanks|thank you|merci|gracias|danke)$/},
  rire: {fr: 'Ha ha\u00a0!', en: 'Haha!', lire: /^((ha ?){2,}|(he ?){2,}|lol|mdr|xd)$/},
  oups: {fr: 'Oups…', en: 'Oops!', lire: /^(oups|oops|sorry|désolé|pardon|my bad)$/},
  grr: {fr: 'Grrr\u00a0!', en: 'Grrr!', lire: /^(gr+|arg+h*)$/},
  snif: {fr: 'Snif…', en: 'Sniff...', lire: /^(snif+|sob|ouch|aïe)$/},
  hmm: {fr: 'Hmm…', en: 'Hmm...', lire: /^(h+m+|euh+)$/},
};
const phraseEmote = k => `${EMOTES[k].fr.replace('\u00a0', ' ')} (${EMOTES[k].en})`;
function lireEmote(texte) {
  const t = String(texte).trim(); for (const k in EMOTES) if (t === phraseEmote(k)) return k;
  const net = t.toLowerCase().replace(/[\s.!…?)(:]+$/, ''); for (const k in EMOTES) if (EMOTES[k].lire.test(net)) return k;
  return null;
}

/* Le visage est dessiné ici : f = couleur du visage, t = couleur des traits. */
function visageEmote(k, camp) {
  const f = camp === 'w' ? '#fdf6e6' : '#2a1d17', t = camp === 'w' ? '#1d1410' : '#fdf6e6', bleu = '#5bb8dc', bord = camp === 'w' ? '#1d1410' : '#e9dcc2';
  const trait = d => `<path d="${d}" fill="none" stroke="${t}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>`, plein = (d, c = t) => `<path d="${d}" fill="${c}"/>`;
  const oeil = (x, y = 298) => `<ellipse cx="${x}" cy="${y}" rx="15" ry="20" fill="${t}"/>`, joues = '<circle cx="164" cy="342" r="20" fill="#e2725b" opacity=".45"/><circle cx="348" cy="342" r="20" fill="#e2725b" opacity=".45"/>';
  const goutte = (x, y, e = 1) => `<path transform="translate(${x} ${y}) scale(${e})" d="M0 -34C18 -8 26 4 26 18a26 26 0 0 1-52 0C-26 4-18-8 0-34z" fill="${bleu}"/>`;
  const traits = {
    salut: joues + trait('M170 300q30-34 60 0') + oeil(312) + trait('M192 356q64 62 128 0'),
    bravo: joues + trait('M170 304q30-36 60 0M282 304q30-36 60 0') + plein('M186 346H326C322 404 292 420 256 420S190 404 186 346z') + plein('M216 398q40-26 80 0q-40 34-80 0z', '#e2725b'),
    merci: joues + ['200', '312'].map(x => `<path transform="translate(${x} 300)" d="M0 30C-44 2-34-32-14-30-4-29 0-20 0-16 0-20 4-29 14-30 34-32 44 2 0 30z" fill="#d8344f"/>`).join('') + trait('M204 362q52 44 104 0'),
    rire: joues + trait('M172 284l48 18-48 18M340 284l-48 18 48 18') + plein('M180 344H332C330 412 298 430 256 430S182 412 180 344z') + plein('M196 344H316V362H196z', camp === 'w' ? '#fff' : '#2a1d17') + goutte(136, 330, .7) + goutte(376, 330, .7),
    oups: oeil(200) + oeil(312) + trait('M172 262q24-18 50-8M340 262q-24-18-50-8') + plein('M190 356h132q12 0 12 14v20q0 14-12 14H190q-12 0-12-14v-20q0-14 12-14z') + `<path d="M190 380h132M222 360v42M256 360v42M290 360v42" stroke="${f}" stroke-width="7"/>` + goutte(384, 262, .9),
    grr: '<ellipse cx="256" cy="330" rx="118" ry="86" fill="#d8344f" opacity=".32"/>' + oeil(204, 308) + oeil(308, 308) + trait('M164 262l68 28M348 262l-68 28') + trait('M196 392l24-22 24 22 24-22 24 22 24-22'),
    snif: trait('M168 300q32 30 62 0M282 300q30 30 62 0M174 262q20-22 52-20M338 262q-20-22-52-20') + trait('M204 398q52-52 104 0') + goutte(190, 356, .85) + goutte(322, 356, .85),
    hmm: oeil(204, 304) + oeil(316, 304) + trait('M172 270h58M284 252q30-20 62-2') + trait('M216 384q44-16 84 6') + `<g fill="${bord}"><circle cx="410" cy="196" r="11"/><circle cx="442" cy="164" r="15"/><circle cx="480" cy="122" r="20"/></g>`,
  }[k];
  return `<svg viewBox="40 20 460 440" aria-hidden="true"><g stroke="${bord}" stroke-width="12" stroke-linejoin="round"><path fill="#e3aa35" d="M118 214 L72 112 A23 23 0 1 1 95 101 L152 160 L160 70 A24 24 0 1 1 187 68 L222 150 L244 62 A25 25 0 1 1 268 62 L290 150 L325 68 A24 24 0 1 1 352 70 L360 160 L417 101 A23 23 0 1 1 440 112 L394 214 Q256 190 118 214 Z"/><path fill="${f}" d="M118 226Q256 200 394 226C402 326 370 392 318 426 276 450 236 450 194 426 142 392 110 326 118 226Z"/></g>${traits}</svg>`;
}

const finEmote = {};
function montrerEmote(k, deMoi) {
  if (!P || (!deMoi && !reglages.emotes)) return;
  const b = $(deMoi ? 'emote-moi' : 'emote-adv'), camp = deMoi ? P.moi : autre(P.moi);
  b.innerHTML = visageEmote(k, camp) + `<b>${EMOTES[k].fr}</b>`; b.hidden = false; b.classList.remove('jaillit'); void b.offsetWidth; b.className = 'emote jaillit ' + k;
  if (!deMoi) { $('emote-dit').textContent = `${P.adv} : ${EMOTES[k].fr}`; note([k === 'snif' ? 330 : 520, k === 'snif' ? 260 : 700], .1); }
  clearTimeout(finEmote[b.id]); finEmote[b.id] = setTimeout(() => b.hidden = true, 3000);
}
function rangerEmotes() { for (const i of ['emote-moi', 'emote-adv', 'palette']) $(i).hidden = true; $('b-emote').setAttribute('aria-expanded', 'false'); }

/* L'ordinateur joue le jeu lui aussi, sans jamais se moquer d'une erreur. */
const REPLIQUES = {salut: ['salut'], bravo: ['merci'], merci: ['salut', 'bravo'], rire: ['rire', 'grr'], oups: ['hmm', 'salut'], grr: ['oups', 'rire'], snif: ['bravo', 'salut'], hmm: ['hmm', 'rire']};
function emoteOrdi(k, chance = 1, delai = 900) {
  const p = P; if (!p || p.mode !== 'ordi' || p.finie || Math.random() > chance || Date.now() - (p.derniereEmote || 0) < 12000) return;
  p.derniereEmote = Date.now(); setTimeout(() => { if (P === p && !p.finie) montrerEmote(k, false); }, delai);
}
async function envoyerEmote(k) {
  const p = P; if (!p || p.finie || $('b-emote').disabled) return;
  $('palette').hidden = true; $('b-emote').setAttribute('aria-expanded', 'false'); montrerEmote(k, true);
  $('b-emote').disabled = true; setTimeout(() => $('b-emote').disabled = false, 4000);
  if (p.mode === 'ordi') { const l = REPLIQUES[k]; p.derniereEmote = 0; return emoteOrdi(l[Math.random() * l.length | 0], .8, 1300); }
  try { await lichess.ecrire(p.id, phraseEmote(k)); } catch { if (P === p && !p.finie) { $('emote-moi').hidden = true; etat("L'émote n'est pas partie. Lichess limite parfois les messages."); } }
}
function recevoirEmote(p, o) { if (P !== p || o.room !== 'player' || String(o.username).toLowerCase() !== p.advId) return; const k = lireEmote(o.text); if (k) montrerEmote(k, false); }

$('b-emote').onclick = () => {
  const z = $('palette'), ouvrir = z.hidden; z.hidden = !ouvrir; $('b-emote').setAttribute('aria-expanded', ouvrir); if (!ouvrir || !P) return;
  $('p-emotes').innerHTML = Object.keys(EMOTES).map(k => `<button type="button" data-emote="${k}">${visageEmote(k, P.moi)}<span>${EMOTES[k].fr}</span></button>`).join('');
  $('r-emotes').checked = reglages.emotes;
};
$('p-emotes').onclick = e => { const b = e.target.closest('[data-emote]'); if (b) envoyerEmote(b.dataset.emote); };
$('r-emotes').onchange = e => { reglages.emotes = e.target.checked; sauverReglages(); if (!reglages.emotes) $('emote-adv').hidden = true; };
document.addEventListener('pointerdown', e => { if (!$('palette').hidden && !e.target.closest('#palette,#b-emote')) { $('palette').hidden = true; $('b-emote').setAttribute('aria-expanded', 'false'); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('palette').hidden) { $('palette').hidden = true; $('b-emote').setAttribute('aria-expanded', 'false'); $('b-emote').focus(); } });
