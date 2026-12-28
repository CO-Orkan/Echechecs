/* Analyse d'une partie par Stockfish, puis bilan : précision, moments forts, exercices. */
'use strict';
const positions = p => { const j = new Chess(p.depart), l = [{fen: j.fen()}]; for (const s of p.coups) { const m = j.move(s); if (!m) break; l.push({fen: j.fen(), m}); } return l; };

async function analyser(p, {profondeur = 13, temps = 1500} = {}, progres = () => {}) {
  const pos = positions(p), a = [];
  for (let i = 0; i < pos.length; i++) {
    const j = new Chess(pos[i].fen);
    if (j.in_checkmate()) a.push({m: j.turn() === 'w' ? -1 : 1, fin: 1});
    else if (!j.moves().length || j.insufficient_material()) a.push({c: 0, fin: 1});
    else {
      const {lignes: [x, y]} = await moteur.chercher(pos[i].fen, {profondeur, temps, lignes: 2});
      a.push({c: x.c, m: x.m, p: x.p.slice(0, 4), s: y ? {c: y.c, m: y.m, p: y.p.slice(0, 1)} : undefined});
    }
    progres((i + 1) / pos.length);
  }
  p.analyse = a; p.profondeur = profondeur;
  p.precision = bilan(p).precision;
  sauverParties(); creerExos(p);
  return p;
}

function bilan(p) {
  const pos = positions(p), a = p.analyse, adv = nomme(p.moi === 'w' ? p.noir : p.blanc);
  const pts = pos.map(({fen, m}, i) => {
    const g = gain(a[i]), pt = {fen, m, g, i};
    if (!m) return pt;
    const s = m.color === 'w' ? 1 : -1, A = a[i - 1], moi = m.color === p.moi, meilleur = A.p?.[0] === uci(m);
    pt.perte = meilleur ? 0 : Math.max(0, s * (gain(A) - g));
    Object.assign(pt, {moi, meilleur, avant: pos[i - 1].fen, trace: [m.from, m.to]});
    const seul = meilleur && A.s && s * (gain(A) - gain(A.s)) >= 15 && !(pts1(pos, i)?.to === m.to);
    const x = {avant: pt.avant, apres: fen, m, A, B: a[i], moi, adv, perte: pt.perte, seul};
    pt.sacrifice = estSacrifice(x); pt.seul = seul; pt.fourche = pt.perte < 4 && !!fourchette(lire(fen), m.to);
    Object.assign(pt, pt.perte >= 8 ? expliquerErreur(x) : expliquerBon(x));
    if (pt.perte >= 8 && A.p) pt.fleches = [[m.from, m.to, 'joue'], [A.p[0].slice(0, 2), A.p[0].slice(2, 4), 'mieux']];
    return pt;
  });
  const note = pt => Math.min(100, Math.max(0, 103.1668 * Math.exp(-.04354 * pt.perte) - 3.1669));
  const moyenne = l => l.length ? Math.round(l.reduce((s, pt) => s + note(pt), 0) / l.length) : null;
  const coups = pts.slice(1), miens = coups.filter(q => q.moi), moments = [];
  /* Le plus beau coup d'abord : on commence toujours par du positif. */
  const eclat = q => (q.sacrifice ? 6 : 0) + (q.seul ? 3 : 0) + (q.fourche ? 2 : 0) + (q.m.san.endsWith('#') ? 4 : 0) + (q.meilleur ? 1 : 0) + (q.i > 8 ? .5 : 0) - q.perte / 4;
  const beau = miens.filter(q => q.perte < 5).sort((x, y) => eclat(y) - eclat(x))[0];
  if (beau) moments.push({i: beau.i, nom: 'Ton plus beau coup'});
  const pire = [...miens].sort((x, y) => y.perte - x.perte)[0];
  if (pire?.perte >= 8) moments.push({i: pire.i, nom: 'Le moment à revoir', alerte: 1});
  const tournant = coups.filter(q => !moments.some(m => m.i === q.i)).sort((x, y) => y.perte - x.perte)[0];
  if (tournant?.perte >= 8) moments.push({i: tournant.i, nom: tournant.moi ? 'Un autre moment à revoir' : `L'erreur ${de(adv)}`, alerte: tournant.moi});
  return {pts, moments, precision: {moi: moyenne(miens), adv: moyenne(coups.filter(q => !q.moi))}};
}
const pts1 = (pos, i) => pos[i - 1].m?.captured ? pos[i - 1].m : null; /* reprise évidente ? */

/* ---------- Rejoue tes erreurs ---------- */
const DELAIS = [0, 1, 3, 7, 16, 35, 90];
function creerExos(p) {
  const {pts} = bilan(p);
  pts.filter(q => q.m && q.moi && q.perte >= 12 && (p.moi === 'w' ? pts[q.i - 1].g : 100 - pts[q.i - 1].g) > 15)
    .sort((x, y) => y.perte - x.perte).slice(0, 4).forEach(q => {
      const id = q.avant.split(' ').slice(0, 4).join(' ');
      if (exos.some(e => e.id === id)) return;
      const A = p.analyse[q.i - 1], g = l => p.moi === 'w' ? gain(l) : 100 - gain(l);
      exos.push({id, fen: q.avant, rate: q.m.san, uci: uci(q.m), g: g(A), bons: [A.p[0], ...(A.s && g(A) - g(A.s) < 4 ? A.s.p : [])], texte: q.texte, contre: nomme(p.moi === 'w' ? p.noir : p.blanc), date: p.date, boite: 0, quand: 0});
    });
  if (exos.length > 300) exos = exos.slice(-300);
  sauverExos();
}
const exosDus = () => exos.filter(e => e.quand <= Date.now()).sort((a, b) => a.quand - b.quand);
function noterExo(e, reussi) {
  e.boite = reussi ? Math.min(e.boite + 1, DELAIS.length - 1) : 1;
  e.quand = new Date().setHours(4, 0, 0, 0) + DELAIS[e.boite] * JOUR; sauverExos();
}

/* ---------- Import ---------- */
const FINS = {checkmated: 'mat', resigned: 'abandon', timeout: 'temps', abandoned: 'abandon', agreed: 'accord', repetition: 'répétition', stalemate: 'pat', insufficient: 'matériel insuffisant', '50move': '50 coups', timevsinsufficient: 'temps'};
function lirePgn(pgn) {
  const j = new Chess();
  if (!j.load_pgn(pgn.trim().replace(/\r/g, ''), {sloppy: true}) || !j.history().length) return null;
  const h = j.header(); return {coups: j.history(), h, depart: h.FEN};
}
async function importerChesscom(pseudo) {
  const obtenir = async u => {
    const r = await fetch(u); if (r.status === 404) throw new Error('inconnu'); if (!r.ok) throw new Error('refus'); return r.json();
  };
  const {archives} = await obtenir(`https://api.chess.com/pub/player/${encodeURIComponent(pseudo.toLowerCase())}/games/archives`);
  let l = [];
  for (const u of archives.slice(-6).reverse()) { l = l.concat((await obtenir(u)).games.filter(g => g.rules === 'chess' && g.pgn).reverse()); if (l.length >= 30) break; }
  let n = 0;
  for (const g of l.slice(0, 30)) {
    if (parties.some(p => p.id === g.url)) continue;
    const r = lirePgn(g.pgn); if (!r || r.coups.length < 4) continue;
    const moi = g.white.username.toLowerCase() === pseudo.toLowerCase() ? 'w' : 'b';
    parties.push({id: g.url, date: g.end_time * 1000, source: 'Chess.com', blanc: g.white.username, noir: g.black.username, eloB: g.white.rating, eloN: g.black.rating, moi,
      res: g.white.result === 'win' ? '1-0' : g.black.result === 'win' ? '0-1' : '1/2-1/2', fin: FINS[g.white.result === 'win' ? g.black.result : g.white.result], coups: r.coups, depart: r.depart});
    n++; await pause(0);
  }
  sauverParties(); return n;
}
