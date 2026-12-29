/* Outils communs : réglages, stockage local, notation, sons, fenêtres. */
'use strict';
const $ = id => document.getElementById(id);
const pause = ms => new Promise(r => setTimeout(r, ms));
const JOUR = 864e5;

const stock = {
  lire(cle, defaut) { try { return JSON.parse(localStorage.getItem('el-' + cle)) ?? defaut; } catch { return defaut; } },
  ecrire(cle, v) { try { localStorage.setItem('el-' + cle, JSON.stringify(v)); return true; } catch { return false; } },
  effacer(cle) { try { localStorage.removeItem('el-' + cle); } catch {} },
};

/* Journal de connexion, gardé sur l'appareil : aide à comprendre une panne. Ne jamais y écrire de jeton ni de code. */
const VERSION = '12';
function noter(t) { stock.ecrire('journal', [...stock.lire('journal', []), new Date().toLocaleTimeString('fr') + ' ' + t].slice(-60)); }
addEventListener('error', e => noter('Erreur : ' + e.message));
addEventListener('unhandledrejection', e => noter('Erreur : ' + (e.reason?.message || e.reason)));

const reglages = Object.assign({prenom: '', elo: true, son: true, theme: 'moderne', emotes: true, alerte: true, confort: {}, niveau: {elo: 1000, n: 0}}, stock.lire('reglages', {}));
for (const k of Object.keys(reglages)) if (!['prenom', 'elo', 'son', 'theme', 'emotes', 'alerte', 'confort', 'niveau'].includes(k)) delete reglages[k]; /* anciens réglages */
const sauverReglages = () => stock.ecrire('reglages', reglages);

/* Parties enregistrées, la plus récente en premier. Si la place manque, les plus anciennes partent. */
let parties = stock.lire('parties', []);
function sauverParties() {
  parties.sort((a, b) => b.date - a.date); parties.length = Math.min(parties.length, 300);
  while (!stock.ecrire('parties', parties) && parties.length > 1) parties.pop();
}
function ajouterPartie(p) { if (!parties.some(q => q.id === p.id)) parties.push(p); sauverParties(); return parties.find(q => q.id === p.id) || p; }
let exos = stock.lire('exos', []);
const sauverExos = () => stock.ecrire('exos', exos);

/* Notation française : Roi, Dame, Tour, Fou, Cavalier. */
const fr = san => san.replace(/[KQRBN]/g, c => ({K: 'R', Q: 'D', R: 'T', B: 'F', N: 'C'}[c])).replace('#', ' mat');
const autre = c => c === 'w' ? 'b' : 'w';
/* Le classement concerné, calculé comme Lichess : en dessous de 8 minutes estimées, c'est du blitz. */
const estBlitz = (limite, inc) => limite + 40 * inc < 480;
const uci = m => m.from + m.to + (m.promotion || '');
const jouerUci = (jeu, u) => jeu.move({from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4]});
const numero = (i, debut = 0) => Math.ceil((i + debut) / 2) + ((i + debut) % 2 ? '. ' : '… ');

/* « le Flâneur », « du Flâneur », « d'Oscar », « de Marie ». */
const nomme = n => n.replace(/^Le /, 'le ');
const de = n => /^Le /.test(n) ? n.replace(/^Le /, 'du ') : (/^[aeiouyhéèê]/i.test(n) ? "d'" : 'de ') + n;

let audio;
function toc(fort) {
  if (!reglages.son) return;
  try {
    audio ??= new AudioContext();
    const n = audio.sampleRate * .09, b = audio.createBuffer(1, n, audio.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * .12));
    const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = fort ? 420 : 620; f.Q.value = 2.5; g.gain.value = fort ? .9 : .55;
    s.connect(f).connect(g).connect(audio.destination); s.start();
  } catch {}
}

/* Une ou plusieurs notes douces : alerte de temps, émote. */
function note(frequences, volume = .22) {
  if (!reglages.son) return;
  try {
    audio ??= new AudioContext();
    frequences.forEach((f, i) => { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .16; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .32); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .34); });
  } catch {}
}

/* Annonce vocale, si elle est activée dans les réglages de confort. */
function parler(texte) {
  if (!reglages.confort.voix || !window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(texte); u.lang = 'fr-FR'; const v = speechSynthesis.getVoices().find(v => v.lang.startsWith('fr')); if (v) u.voice = v;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
const NOMS_PIECES = {p: 'Pion', n: 'Cavalier', b: 'Fou', r: 'Tour', q: 'Dame', k: 'Roi'};
function direCoup(m) {
  const fin = m.san.endsWith('#') ? ', échec et mat' : m.san.endsWith('+') ? ', échec' : '', c = m.to[0].toUpperCase() + ' ' + m.to[1];
  return (m.san.startsWith('O-O-O') ? 'Grand roque' : m.san.startsWith('O-O') ? 'Petit roque' : `${NOMS_PIECES[m.piece]} ${m.captured ? 'prend' : 'en'} ${c}${m.promotion ? ', promotion en ' + NOMS_PIECES[m.promotion] : ''}`) + fin;
}

/* Ouvre une fenêtre et attend la réponse (la valeur du bouton, ou '' si on ferme). */
const demander = id => new Promise(r => { const d = $(id); d.returnValue = ''; d.addEventListener('close', () => r(d.returnValue), {once: true}); d.showModal(); });
function informer(titre, texte) { $('i-titre').textContent = titre; $('i-texte').textContent = texte; return demander('d-info'); }
const choisi = n => document.querySelector(`input[name=${n}]:checked`).value;

/* Un bloqueur de publicités peut écarter un fichier par erreur, à cause de son nom : on le dit au lieu de rester muet. */
let manque = false;
addEventListener('error', e => {
  if (e.target?.tagName !== 'SCRIPT') return;
  manque = true;
  const f = e.target.src.split('/').pop(); noter('Fichier bloqué : ' + f);
  $('bonjour').textContent = 'Il manque un morceau';
  document.querySelector('.intro').textContent = `Le fichier ${f} n'a pas pu être chargé. Si tu utilises un bloqueur de publicités, autorise cette page puis recharge-la.`;
}, true);

/* Entrée dans un champ valide le bouton principal (sinon le navigateur choisit le premier, « Retour »). */
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing || !e.target.matches?.('dialog input')) return;
  const b = e.target.closest('dialog').querySelector('.principal'); if (b) { e.preventDefault(); b.click(); }
});
