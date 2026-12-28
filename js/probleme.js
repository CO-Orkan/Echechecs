/* Le problème du jour, fourni par Lichess. Gardé sur l'appareil une fois chargé. */
'use strict';
let pb = null, pbEtape = 0, pbAide = false;
const jourLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
let problemes = stock.lire('problemes', []); /* [{id, jour, seul}] : les problèmes trouvés */
const THEMES_PB = {mateIn1: 'Mat en 1', mateIn2: 'Mat en 2', mateIn3: 'Mat en 3', mateIn4: 'Mat en 4', fork: 'Fourchette', pin: 'Clouage', skewer: 'Enfilade', discoveredAttack: 'Attaque à la découverte', doubleCheck: 'Échec double', sacrifice: 'Sacrifice', deflection: 'Déviation', attraction: 'Attraction', trappedPiece: 'Pièce enfermée', hangingPiece: 'Pièce sans défense', backRankMate: 'Mat du couloir', smotheredMate: "Mat à l'étouffée", promotion: 'Promotion', advancedPawn: 'Pion avancé', zugzwang: 'Zugzwang', quietMove: 'Coup tranquille', defensiveMove: 'Coup défensif', intermezzo: 'Coup intermédiaire', interference: 'Interception', clearance: 'Dégagement', capturingDefender: 'Élimination du défenseur', exposedKing: 'Roi exposé', kingsideAttack: "Attaque sur l'aile roi", queensideAttack: "Attaque sur l'aile dame", endgame: 'Finale'};
const themeProbleme = p => (Object.keys(THEMES_PB).find(k => p.themes.includes(k)) || '') && THEMES_PB[Object.keys(THEMES_PB).find(k => p.themes.includes(k))];
const pPb = new Plateau($('p-pb'), (de, vers, promo) => {
  const p = pb, attendu = p.solution[pbEtape], j = new Chess(pPb.fen); pPb.jeu = null;
  const m = j.move({from: de, to: vers, promotion: promo ? attendu.slice(0, 4) === de + vers && attendu[4] || 'q' : undefined}); toc(m.captured);
  pPb.afficher(j.fen(), {trace: [m.from, m.to]});
  if (uci(m) !== attendu && !j.in_checkmate()) { /* Plusieurs mats peuvent se valoir ; sinon, un seul coup est bon. */
    pbAide = true; direPb('Pas encore', `${fr(m.san)} ne suffit pas. Cherche un coup plus fort.`);
    const e = pbEtape; return setTimeout(() => { if (pb === p && pbEtape === e && !$('probleme').hidden && $('pb-solution').hidden === false) poserPb(); }, 900);
  }
  pbEtape++;
  if (pbEtape >= p.solution.length || j.in_checkmate()) return finirPb(true);
  direPb('Bien vu !', 'Continue, ce n\'est pas fini.');
  setTimeout(() => { if (pb === p && !$('probleme').hidden && $('pb-solution').hidden === false) { pbEtape++; poserPb(true); } }, 700);
});
function direPb(t, x) { $('pb-titre').textContent = t; $('pb-texte').textContent = x; }
function posPb(n) { const j = new Chess(pb.fen); let m = null; for (const u of pb.solution.slice(0, n)) m = jouerUci(j, u); return {j, m}; }
function poserPb(bruit) {
  const {j, m} = posPb(pbEtape); if (bruit) toc(m?.captured);
  pPb.orienter(pb.fen.split(' ')[1]); pPb.jeu = j; pPb.afficher(j.fen(), {trace: m ? [m.from, m.to] : pb.dernier ? [pb.dernier.slice(0, 2), pb.dernier.slice(2, 4)] : []});
}
function finirPb(trouve) {
  pPb.jeu = null; $('pb-indice').hidden = $('pb-solution').hidden = true; $('pb-refaire').hidden = false;
  if (trouve && !problemes.some(x => x.id === pb.id)) { problemes.push({id: pb.id, jour: jourLocal(), seul: !pbAide}); stock.ecrire('problemes', problemes.slice(-400)); }
  const t = themeProbleme(pb), j = new Chess(pb.fen), suite = pb.solution.map(u => fr(jouerUci(j, u).san)).join(', ');
  direPb(trouve ? (pbAide ? 'Trouvé !' : 'Bravo, du premier coup !') : 'La solution', `${t ? t + '. ' : ''}${pb.solution.length > 1 ? 'La suite' : 'Le coup'} : ${suite}. ${trouve ? 'À demain pour le prochain !' : 'Un nouveau problème arrive demain.'}`);
}
const lireProbleme = d => {
  const p = d.puzzle; let fen = p.fen;
  if (!fen) { const j = new Chess(); d.game.pgn.split(' ').slice(0, p.initialPly + 1).forEach(s => j.move(s)); fen = j.fen(); }
  if (!new Chess().load(fen) || !jouerUci(new Chess(fen), p.solution[0])) throw new Error('illisible');
  return {id: p.id, elo: p.rating, solution: p.solution, themes: p.themes || [], fen, dernier: p.lastMove};
};
async function afficherProbleme() {
  let g = stock.lire('probleme', null); pb = null; pPb.jeu = null;
  $('pb-indice').hidden = $('pb-solution').hidden = $('pb-refaire').hidden = true; $('pb-sous').textContent = '';
  if (g?.jour !== jourLocal()) {
    direPb('On va chercher le problème…', '');
    try { const r = await fetch(LICHESS + '/api/puzzle/daily', {signal: AbortSignal.timeout(12000), headers: {Accept: 'application/json'}}); if (!r.ok) throw new Error(r.status); g = {jour: jourLocal(), p: lireProbleme(await r.json())}; stock.ecrire('probleme', g); }
    catch (e) { noter('Problème du jour : ' + e.message); if (!g) { if ($('probleme').hidden) return; pPb.afficher(new Chess().fen()); $('pb-refaire').hidden = true; return direPb('Pas de problème pour le moment', 'Il faut Internet pour aller le chercher. Reviens un peu plus tard.'); } }
    if ($('probleme').hidden) return;
  }
  pb = g.p; $('pb-sous').textContent = `${pb.elo < 1300 ? 'Plutôt facile' : pb.elo < 1800 ? 'Difficulté moyenne' : 'Plutôt corsé'}${g.jour !== jourLocal() ? ', le dernier reçu' : ''}`;
  const fait = problemes.some(x => x.id === pb.id); recommencerPb();
  if (fait) { pbEtape = pb.solution.length; const {j, m} = posPb(pbEtape); pPb.afficher(j.fen(), {trace: [m.from, m.to]}); finirPb(true); $('pb-titre').textContent = "Déjà trouvé aujourd'hui !"; }
}
function recommencerPb() {
  pbEtape = 0; pbAide = false; $('pb-indice').hidden = $('pb-solution').hidden = false; $('pb-refaire').hidden = true; pPb.fen = null; poserPb();
  direPb('À toi de trouver !', `Tu as les ${pb.fen.split(' ')[1] === 'w' ? 'Blancs' : 'Noirs'}. Quel est le meilleur coup ?`);
}
$('pb-refaire').onclick = recommencerPb;
$('pb-indice').onclick = () => { if (!pb || !pPb.jeu) return; pbAide = true; pPb.sel = pb.solution[pbEtape].slice(0, 2); pPb.marquer(); direPb('Un indice', 'La bonne pièce est en surbrillance. Où doit-elle aller ?'); };
$('pb-solution').onclick = () => { if (!pb) return; const u = pb.solution[0]; pbEtape = pb.solution.length; finirPb(false); pPb.fen = null; pPb.afficher(pb.fen, {fleches: [[u.slice(0, 2), u.slice(2, 4), 'mieux']]}); };
