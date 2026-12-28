/* Stockfish, exécuté sur l'appareil dans un fil séparé. Les évaluations sont rendues du point de vue des Blancs. */
'use strict';
class Moteur {
  constructor(url) { this.url = url; this.file = Promise.resolve(); }
  demarrer() {
    return this.pret ??= new Promise((ok, ko) => {
      this.refuser = ko; this.w = new Worker(this.url);
      this.w.onerror = e => { this.arreter(new Error('moteur')); };
      this.w.onmessage = e => String(e.data).split('\n').forEach(l => l === 'uciok' ? ok() : this.ligne?.(l));
      this.w.postMessage('uci');
    });
  }
  /* Arrêt net : indispensable avant une partie en ligne, où toute aide est interdite. */
  arreter(err = new Error('arret')) {
    this.w?.terminate(); this.w = this.pret = this.ligne = null;
    this.refuser?.(err); this.refuser = null; this.file = Promise.resolve();
  }
  chercher(fen, o) { const p = this.file.then(() => this.go(fen, o)); this.file = p.catch(() => {}); return p; }
  async go(fen, {profondeur, temps, lignes = 1}) {
    await this.demarrer();
    return new Promise((ok, ko) => {
      const s = fen.split(' ')[1] === 'w' ? 1 : -1, res = [];
      this.refuser = ko;
      this.ligne = l => {
        const m = l.match(/ multipv (\d+) score (cp|mate) (-?\d+) (?!lower|upper).*? pv (.+)/);
        if (m) res[m[1] - 1] = {c: m[2] === 'cp' ? s * m[3] : null, m: m[2] === 'mate' ? s * m[3] : null, p: m[4].trim().split(' ')};
        else if (l.startsWith('bestmove')) { this.ligne = null; const b = l.split(' ')[1]; ok({coup: b === '(none)' ? null : b, lignes: res.filter(Boolean)}); }
      };
      const dire = t => this.w.postMessage(t);
      dire('setoption name MultiPV value ' + lignes);
      dire('position fen ' + fen);
      dire('go' + (profondeur ? ' depth ' + profondeur : '') + (temps ? ' movetime ' + temps : ''));
    });
  }
}
const moteur = new Moteur('moteur/stockfish-17.1-lite-single-03e3232.js');

/* Chances de gain des Blancs, en %. Formule publiée par Lichess. */
const gain = l => l.m != null ? (l.m > 0 ? 100 : 0) : 100 / (1 + Math.exp(-.00368208 * l.c));

/* « hasard » règle la fréquence des erreurs : plus il est grand, plus l'adversaire se trompe. */
const NIVEAUX = {
  debutant: {nom: 'Le Débutant', elo: 700, lignes: 14, profondeur: 2, hasard: 16},
  flaneur: {nom: 'Le Flâneur', elo: 1130, lignes: 10, profondeur: 3, hasard: 9},
  club: {nom: 'Le Joueur de club', elo: 1550, lignes: 8, profondeur: 5, hasard: 6},
  competiteur: {nom: 'Le Compétiteur', elo: 1900, lignes: 6, profondeur: 7, hasard: 3.5},
  maitre: {nom: 'Le Maître', elo: 2300, lignes: 4, profondeur: 10, hasard: 1.8},
};
async function coupOrdinateur(fen, cle) {
  const n = NIVEAUX[cle];
  const r = await moteur.chercher(fen, {profondeur: n.profondeur, lignes: n.lignes}), s = fen.split(' ')[1] === 'w' ? 1 : -1;
  const notes = r.lignes.map(l => s * gain(l)), top = Math.max(...notes), poids = notes.map(g => Math.exp((g - top) / n.hasard));
  let x = Math.random() * poids.reduce((a, b) => a + b, 0);
  for (let i = 0; i < poids.length; i++) if ((x -= poids[i]) <= 0) return r.lignes[i].p[0];
  return r.coup;
}
