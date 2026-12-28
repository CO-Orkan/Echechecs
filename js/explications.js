/* Explique un coup en français, à partir de la position et de l'analyse de Stockfish.
   Règle : ne dire que ce qui est vérifié sur l'échiquier. Sans raison claire, on reste sobre. */
'use strict';
const VAL = {P: 1, N: 3, B: 3, R: 5, Q: 9, K: 100};
const NOM = {P: 'pion', N: 'cavalier', B: 'fou', R: 'tour', Q: 'dame', K: 'roi'};
const FEM = {R: 1, Q: 1};
const le = t => (FEM[t] ? 'la ' : 'le ') + NOM[t];
const pron = t => FEM[t] ? 'la' : 'le';
/* « ta tour » si elle est à moi, « la tour adverse » sinon. */
const piece = (t, aMoi) => aMoi ? (FEM[t] ? 'ta ' : 'ton ') + NOM[t] : le(t) + ' adverse';
const maj = s => s[0].toUpperCase() + s.slice(1);

function lire(fen) {
  const b = {};
  fen.split(' ')[0].split('/').forEach((r, y) => { let x = 0; for (const c of r) if (+c) x += +c; else b['abcdefgh'[x++] + (8 - y)] = (c < 'a' ? 'w' : 'b') + c.toUpperCase(); });
  return b;
}
function voit(b, de, vers) {
  const [c, t] = b[de], dx = vers.charCodeAt(0) - de.charCodeAt(0), dy = vers[1] - de[1], ax = Math.abs(dx), ay = Math.abs(dy);
  if (!ax && !ay) return false;
  if (t === 'P') return ax === 1 && dy === (c === 'w' ? 1 : -1);
  if (t === 'N') return ax * ay === 2;
  if (t === 'K') return ax < 2 && ay < 2;
  if (!(((t === 'R' || t === 'Q') && (!ax || !ay)) || ((t === 'B' || t === 'Q') && ax === ay))) return false;
  for (let i = 1; i < Math.max(ax, ay); i++) if (b[String.fromCharCode(de.charCodeAt(0) + Math.sign(dx) * i) + (+de[1] + Math.sign(dy) * i)]) return false;
  return true;
}
const attaquants = (b, c, coul) => Object.keys(b).filter(d => b[d][0] === coul && voit(b, d, c));
/* Matériel que « coul » gagne en prenant sur la case c, une fois toutes les reprises comptées. */
function prise(b, c, coul) {
  if (!b[c] || b[c][0] === coul) return 0;
  const a = attaquants(b, c, coul).sort((x, y) => VAL[b[x][1]] - VAL[b[y][1]])[0];
  if (!a) return 0;
  const n = {...b, [c]: b[a]}; delete n[a];
  if (b[a][1] === 'K' && attaquants(n, c, autre(coul)).length) return 0;
  return Math.max(0, VAL[b[c][1]] - prise(n, c, autre(coul)));
}
/* Cibles d'une fourchette posée depuis la case c, ou null. */
function fourchette(b, c) {
  const [coul, t] = b[c], e = autre(coul);
  if (t === 'K' || prise(b, c, e)) return null;
  const v = Object.keys(b).filter(d => b[d][0] === e && voit(b, c, d) && (VAL[b[d][1]] > VAL[t] || (VAL[b[d][1]] >= 3 && !attaquants(b, d, e).length)));
  return v.length > 1 ? v.sort((x, y) => VAL[b[y][1]] - VAL[b[x][1]]).slice(0, 2) : null;
}
function essayer(fen, u) { if (!u) return null; const j = new Chess(fen), m = jouerUci(j, u); return m && {...m, fen: j.fen(), b: lire(j.fen())}; }
const T = m => m.promotion ? m.promotion.toUpperCase() : m.piece.toUpperCase();
const liste = (b, cs, aMoi) => cs.map(c => piece(b[c][1], aMoi) + (b[c][1] === 'K' ? '' : ' en ' + c)).join(' et ');

/* À quoi sert ce coup ? Rend un bout de phrase, ou null. « moi » : c'est mon coup. */
function idee(fen, m, moi) {
  const b = lire(fen), e = autre(m.color), f = fourchette(m.b, m.to), t = T(m);
  if (m.san.endsWith('#')) return "c'était mat";
  if (m.promotion) return `le pion devient ${NOM[t]}`;
  if (m.captured && prise(b, m.to, m.color) >= 1) return `ce coup gagne ${piece(m.captured.toUpperCase(), !moi)}`;
  if (f) return `${le(t)} attaque à la fois ${liste(m.b, f, !moi)}`;
  if (/^O/.test(m.san)) return "le roi se met à l'abri";
  if (m.san.endsWith('+')) return 'cet échec force une réponse';
  if (t !== 'P' && t !== 'K' && prise(b, m.from, e) && !prise(m.b, m.to, e)) return `${piece(t, moi)} se met en sécurité`;
  const cible = !prise(m.b, m.to, e) && Object.keys(m.b).find(d => m.b[d][0] === e && VAL[m.b[d][1]] > VAL[t] && m.b[d][1] !== 'K' && voit(m.b, m.to, d) && !(b[m.from] && voit(b, m.from, d)));
  if (cible) return `ce coup attaque ${piece(m.b[cible][1], !moi)}`;
  if ('NB'.includes(t) && m.from[1] === (m.color === 'w' ? '1' : '8')) return `${moi ? 'tu sors' : 'il sort'} une pièce qui dormait encore`;
  if (t === 'P' && 'de'.includes(m.to[0]) && '45'.includes(m.to[1])) return 'ce pion prend de la place au centre';
  return null;
}

/* x : {avant, apres (fen), m (coup), A, B (analyses avant et après), moi, adv, perte} */
function expliquerErreur(x) {
  const {m, moi, adv} = x, c = m.color, e = autre(c), s = c === 'w' ? 1 : -1, bA = lire(x.avant), bP = lire(x.apres);
  const rep = essayer(x.apres, x.B.p?.[0]), mieux = essayer(x.avant, x.A.p?.[0]);
  const matA = x.A.m != null ? x.A.m * s : null, matB = x.B.m != null ? x.B.m * s : null;
  const peut = moi ? `${adv} peut` : 'tu peux';
  let titre, texte, f;
  if (matB < 0) {
    titre = 'Le roi se retrouve en danger de mat';
    texte = `Après ce coup, ${peut} forcer le mat${matB === -1 ? ' tout de suite' : ` en ${-matB} coups`}${rep ? `, en commençant par ${fr(rep.san)}` : ''}.`;
  } else if (matA > 0 && !(matB > 0)) {
    titre = 'Un mat est passé inaperçu';
    texte = `${moi ? 'Tu avais' : maj(adv) + ' avait'} un mat en ${matA} coup${matA > 1 ? 's' : ''}, avec ${fr(mieux.san)}.`;
    return {titre, texte};
  } else if (rep && (f = fourchette(rep.b, rep.to))) {
    titre = 'Attention à la fourchette';
    texte = `Avec ${fr(rep.san)}, ${le(T(rep))} attaque à la fois ${liste(rep.b, f, moi)}.`;
  } else if (rep?.captured && prise(bP, rep.to, e) >= 1) {
    const t = rep.captured.toUpperCase(), p = piece(t, moi);
    if (rep.to === m.to) { titre = `${maj(le(t))} se fait prendre`; texte = `${maj(p)} arrive sur une case attaquée : ${peut} ${pron(t)} prendre avec ${fr(rep.san)}.`; }
    else if (!prise(bA, rep.to, e)) { titre = `${maj(le(t))} en ${rep.to} perd sa protection`; texte = `Ce coup laisse ${p} en ${rep.to} sans défense suffisante : ${peut} ${pron(t)} prendre avec ${fr(rep.san)}.`; }
    else { titre = `${maj(le(t))} en ${rep.to} était en danger`; texte = `${maj(p)} en ${rep.to} était déjà attaqué${FEM[t] ? 'e' : ''}, et ce coup ne ${pron(t)} sauve pas : ${peut} ${pron(t)} prendre avec ${fr(rep.san)}.`; }
  } else if (mieux?.captured && prise(bA, mieux.to, c) >= 1) {
    const t = mieux.captured.toUpperCase();
    return {titre: 'Une prise était possible', texte: `${moi ? 'Tu pouvais' : maj(adv) + ' pouvait'} gagner ${piece(t, !moi)} en ${mieux.to}, avec ${fr(mieux.san)}.`};
  } else if (rep?.san.endsWith('+')) {
    titre = 'Le roi va être bousculé';
    texte = `${maj(peut)} répondre ${fr(rep.san)}, un échec gênant.`;
  } else {
    titre = x.perte >= 20 ? 'La partie bascule' : 'Un coup un peu trop tendre';
    texte = rep ? `Après ce coup, ${fr(rep.san)} est une réponse forte.` : 'Ce coup rend une partie de l\'avantage.';
  }
  if (mieux && mieux.san !== m.san) { const i = idee(x.avant, mieux, moi); texte += ` ${fr(mieux.san)} était plus fort${i ? ' : ' + i : ''}.`; }
  return {titre, texte};
}

function estSacrifice(x) {
  const e = autre(x.m.color), s = x.m.color === 'w' ? 1 : -1;
  return x.perte < 4 && s * (gain(x.B) - 50) > 0 && prise(lire(x.apres), x.m.to, e) - (x.m.captured ? VAL[x.m.captured.toUpperCase()] : 0) >= 2;
}
function expliquerBon(x) {
  const {m, moi, adv} = x, mb = essayer(x.avant, uci(m)), qui = moi ? 'Tu' : maj(adv);
  if (m.san.endsWith('#')) return {titre: null, texte: moi ? 'La plus belle façon de finir. Bravo !' : `${maj(adv)} conclut la partie.`};
  if (estSacrifice(x)) return {titre: `${fr(m.san)}, un vrai sacrifice`, texte: `${qui} ${moi ? 'offres' : 'offre'} ${le(T(m))} pour obtenir mieux en échange, et Stockfish confirme : c'est justifié.`};
  if (x.seul) return {titre: `${fr(m.san)}, le coup à trouver`, texte: `C'était de loin le meilleur coup : tous les autres étaient nettement moins bons.`};
  const i = idee(x.avant, mb, moi);
  return {titre: null, texte: (i ? maj(i.replace("c'était", "c'est")) + '. ' : '') + (x.perte < 2 ? 'Un très bon coup.' : x.perte < 5 ? 'Un bon coup.' : 'Un coup correct, sans plus.')};
}
if (typeof module !== 'undefined') module.exports = {lire, voit, prise, fourchette, idee, expliquerErreur, expliquerBon, estSacrifice};
