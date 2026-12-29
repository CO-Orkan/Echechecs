/* Écrans : accueil, mes parties, bilan, exercices, réglages. */
'use strict';
const fermerFenetres = () => document.querySelectorAll('dialog[open]').forEach(d => d.close(''));
const pAccueil = new Plateau($('p-accueil')), pBilan = new Plateau($('p-bilan'));

/* ---------- Navigation ---------- */
function aller(nom) {
  if (nom !== 'partie') quitterPartie();
  if (nom !== 'bilan') { if (analyseEnCours) { analyseEnCours = null; moteur.arreter(); } }
  document.querySelectorAll('.ecran').forEach(e => e.hidden = e.id !== nom);
  ({accueil, 'mes-parties': listerParties, exercices: exoSuivant, reglages: afficherReglages, amis: afficherAmis, probleme: afficherProbleme, progres: afficherProgres})[nom]?.();
  scrollTo(0, 0);
}
document.querySelectorAll('[data-aller]').forEach(b => b.onclick = async () => {
  if (enLigne()) { /* On ne quitte pas une partie en ligne par mégarde. */
    const p = P; if (await demander('d-abandon') !== 'ok' || P !== p) return;
    if (!p.finie) { try { await lichess.action(p.id, p.jeu.history().length < 2 ? 'abort' : 'resign'); } catch { etat("Ça n'a pas marché, réessaie."); } }
    return;
  }
  aller(b.dataset.aller);
});

/* ---------- Accueil ---------- */
const resultat = p => p.res === '1/2-1/2' ? 0 : (p.res === '1-0') === (p.moi === 'w') ? 1 : -1;
const adversaire = p => p.moi === 'w' ? p.noir : p.blanc;
function accueil() {
  if (manque) return;
  $('bonjour').textContent = reglages.prenom ? 'Bonjour ' + reglages.prenom : 'Bonjour';
  document.body.classList.toggle('sans-elo', !reglages.elo);
  $('s-jouer').textContent = lichess.jeton ? `En ligne, connecté${lichess.compte ? ' : ' + lichess.compte.nom : ''}` : 'Contre un vrai joueur, en ligne';
  $('s-ordi').textContent = stock.lire('encours', null) ? 'Tu as une partie à reprendre' : 'À ton rythme, sans pendule';
  const n = exosDus().length; $('s-exos').textContent = n ? `${n} position${n > 1 ? 's' : ''} à retravailler` : exos.length ? "Tout est fait pour aujourd'hui" : 'Ils naîtront de tes parties analysées';
  const c = lichess.compte, l = c ? c.courbe : [];
  $('mon-elo').hidden = !c && !reglages.niveau.n;
  $('elo-n').textContent = c ? c.elo + (c.incertain ? ' ?' : '') : Math.round(reglages.niveau.elo);
  $('elo-t').textContent = c ? (!c.parties ? 'Classement de départ en Rapide' : c.incertain ? 'en Rapide, encore provisoire' : c.elo >= c.record ? 'en Rapide, ton record' : `en Rapide, record ${c.record}`) + (c.blitz ? `. En Blitz : ${c.blitz.elo}${c.blitz.incertain ? ' ?' : ''}` : '') : "Niveau estimé contre l'ordinateur";
  if (l.length > 1) { const a = Math.min(...l), z = Math.max(...l, a + 20), pt = l.map((v, i) => [6 + i * 208 / (l.length - 1), 52 - (v - a) / (z - a) * 44]);
    $('progression').innerHTML = `<path d="M${pt.map(p => p.join(' ')).join('L')}" fill="none" style="stroke:var(--actif)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${pt.at(-1)[0]}" cy="${pt.at(-1)[1]}" r="5" style="fill:var(--laiton)"/>`; } else $('progression').innerHTML = '';
  const jour = stock.lire('probleme', null); $('s-pb').textContent = jour?.jour === jourLocal() && problemes.some(x => x.id === jour.p.id) ? "Trouvé ! À demain pour le prochain" : 'Une position à résoudre';
  $('t-semaine').textContent = phraseSemaine(); $('a-progres').hidden = !parties.length && !problemes.length;
  const d = parties.find(p => resultat(p) > 0) || parties[0]; $('revoir').hidden = !d;
  if (d) {
    const pos = positions(d), f = pos.at(-1); pAccueil.orienter(d.moi); pAccueil.afficher(f.fen, {trace: f.m ? [f.m.from, f.m.to] : []});
    $('t-derniere').textContent = (resultat(d) > 0 ? 'Ta dernière victoire, contre ' : 'Ta dernière partie, contre ') + nomme(adversaire(d)) + '.'; $('revoir').onclick = () => ouvrirBilan(d);
  } else { pAccueil.orienter('w'); pAccueil.afficher(new Chess().fen()); $('t-derniere').textContent = "L'échiquier t'attend."; }
}

$('b-ordi').onclick = async () => {
  const e = stock.lire('encours', null);
  if (e) { $('rp-texte').textContent = `Contre ${nomme(NIVEAUX[e.niv].nom)}, après ${Math.ceil(e.coups.length / 2)} coup${e.coups.length > 2 ? 's' : ''}.`;
    const r = await demander('d-reprendre'); if (r === 'ok') return jouerOrdi(e.niv, e.moi, e.coups, e.aide, e.cadence); if (r !== 'neuve') return; }
  if (await demander('d-ordi') === 'ok') { const c = choisi('camp'), [min, inc] = choisi('pendule').split('+').map(Number); jouerOrdi(choisi('niv'), c === 'x' ? 'wb'[Math.random() * 2 | 0] : c, [], false, min ? {limite: min * 60, inc} : null); }
};
document.querySelectorAll('input[name=qui]').forEach(i => i.onchange = () => { reglerCadences(); if (choisi('qui') === 'ami') $('ami').focus(); });
/* Lichess réserve le blitz aux défis entre amis quand on joue depuis une autre application que la sienne. */
function reglerCadences() {
  const ami = choisi('qui') === 'ami'; $('c-ami').hidden = !ami; document.querySelectorAll('.c-court').forEach(l => l.hidden = !ami);
  if (!ami && document.querySelector('.c-court :checked')) document.querySelector('input[name=temps][value="10+0"]').checked = true;
  const [min, inc] = choisi('temps').split('+').map(Number);
  $('n-cadence').textContent = !ami ? 'Pour des parties encore plus courtes, défie un ami : Lichess ne les permet pas contre un inconnu.' : estBlitz(min * 60, inc) ? 'Compte pour le classement Blitz.' : 'Compte pour le classement Rapide.';
}
document.querySelectorAll('input[name=temps]').forEach(i => i.onchange = reglerCadences);

/* ---------- Jouer en ligne ---------- */
async function connexion(apres) {
  if (!crypto.subtle) return informer('Connexion impossible ici', "L'application doit être ouverte depuis une adresse sécurisée (https) pour se connecter à Lichess.");
  const r = await demander('d-lichess');
  if (r === 'creer') { open('https://lichess.org/signup', '_blank', 'noopener'); return connexion(apres); }
  if (r === 'ok') await lichess.connecter(apres);
}
$('b-jouer').onclick = () => nouvellePartie();
async function nouvellePartie(nom) {
  if (!lichess.jeton) return connexion();
  document.querySelector(`input[name=qui][value=${nom ? 'ami' : 'hasard'}]`).checked = true; if (nom) $('ami').value = nom; reglerCadences();
  if (await demander('d-jouer') !== 'ok') return;
  const ami = choisi('qui') === 'ami' && $('ami').value.trim(), [min, inc] = choisi('temps').split('+').map(Number), classee = choisi('type') === 'classee';
  if (choisi('qui') === 'ami' && !ami) return informer('Il manque le pseudo', "Écris le pseudo Lichess de ton ami pour lui envoyer un défi.");
  return chercherPartie({ami, limite: min * 60, inc, classee});
}
/* La revanche attendue : si l'adversaire la propose en même temps que nous, on accepte la sienne. */
let revancheAvec = null;
async function chercherPartie({ami, nom = ami, limite, inc, classee, couleur, revanche}) {
  const min = limite / 60;
  if (!lichess.compte) try { await lichess.actualiser(); } catch { return informer('Lichess ne répond pas', 'Vérifie ta connexion Internet et réessaie.'); }
  const a = new AbortController(); let echec = null;
  $('a-titre').textContent = revanche ? `Revanche proposée à ${nom}` : ami ? `Défi envoyé à ${nom}` : 'On te cherche un adversaire'; $('a-texte').textContent = ami ? "La partie commencera dès qu'il l'acceptera." : 'La partie commencera toute seule.';
  const attente = demander('d-attente'); revancheAvec = revanche ? ami : null; attente.then(() => { a.abort(); revancheAvec = null; });
  const rater = (t, x) => { noter('Recherche : ' + t); if (!a.signal.aborted) { echec = [t, x]; $('d-attente').close(''); } };
  (async () => {
    try {
      if (ami) await lichess.defier(ami, limite, inc, classee, couleur, a.signal, o => { if (o.done === 'declined') rater(revanche ? 'Ce sera pour une autre fois' : 'Défi refusé', `${nom} ne peut pas jouer maintenant.`); });
      else while (!a.signal.aborted) { const t = performance.now(); await lichess.chercher(min, inc, classee, a.signal); await pause(Math.max(3000, 10000 - (performance.now() - t))); }
    } catch (e) {
      if (a.signal.aborted) return;
      if (e.statut === 401) { lichess.oublier(); rater('Connexion expirée', 'Reconnecte-toi à Lichess pour jouer.'); }
      else if (e.statut === 429) rater('Trop de demandes', 'Lichess demande une petite pause. Réessaie dans une minute.');
      else if (e.statut === 404) rater('Joueur introuvable', `Aucun joueur Lichess ne s'appelle ${ami}.`);
      else rater('Recherche interrompue', ami && e.statut ? `Lichess a refusé ce défi${e.message ? ' : ' + e.message : ''}.` : 'Vérifie ta connexion Internet et réessaie.');
    }
  })();
  await attente; if (echec) informer(...echec);
}
const defis = new Set();
async function evenement(e) {
  noter('Événement ' + e.type + (e.game ? ` ${e.game.speed}, compatible : ${e.game.compat?.board ?? '?'}` : ''));
  if (e.type === 'gameStart') { const g = e.game; if (g.speed !== 'correspondence' && !enLigne() && g.compat?.board !== false && !parties.some(p => p.id === (g.gameId || g.id))) rejoindre(g.gameId || g.id); }
  else if (e.type === 'challenge') {
    const c = e.challenge, qui = c.challenger?.id;
    if (qui && P?.finie && P.mode === 'ligne' && qui === P.advId && c.variant.key === 'standard') { P.revanche = c.id; return annoncerRevanche(); }
    if (qui && qui === revancheAvec && c.variant.key === 'standard') { try { await lichess.repondreDefi(c.id, true); } catch {} return; }
    if (c.challenger?.id === lichess.compte?.id || c.direction === 'out' || defis.has(c.id) || enLigne() || document.querySelector('dialog[open]')) return;
    if (c.variant.key !== 'standard' || !c.timeControl.limit || c.compat?.board === false || c.timeControl.limit + 40 * (c.timeControl.increment || 0) < 180) return;
    defis.add(c.id); $('df-titre').textContent = `${c.challenger?.name || 'Un joueur'} te défie !`;
    $('df-texte').textContent = `${Math.round(c.timeControl.limit / 6) / 10} min par joueur${c.timeControl.increment ? ` + ${c.timeControl.increment} s par coup` : ''}, partie ${c.rated ? 'classée' : 'amicale'}.`; $('d-defi').dataset.id = c.id;
    const r = await demander('d-defi'); if (r === 'annule') return;
    try { await lichess.repondreDefi(c.id, r === 'ok'); } catch { if (r === 'ok') informer('Défi expiré', "Ce défi n'est plus disponible."); }
  } else if (['challengeCanceled', 'challengeDeclined'].includes(e.type) && P?.revanche === e.challenge.id) { P.revanche = null; annoncerRevanche(); }
  else if (e.type === 'challengeCanceled' && $('d-defi').open && $('d-defi').dataset.id === e.challenge.id) $('d-defi').close('annule');
  else if (e.type === 'deconnecte') accueil();
}

/* ---------- Mes parties ---------- */
function listerParties() {
  if (parties.some(p => p.ouv == null)) nommerOuvertures().then(n => { if (n && !$('mes-parties').hidden) listerParties(); });
  const z = $('liste'); z.innerHTML = '';
  if (!parties.length) { const p = document.createElement('p'); p.className = 'vide'; p.textContent = 'Tes parties apparaîtront ici. Joues-en une, ou récupère celles de Chess.com.'; z.append(p); }
  for (const p of parties) {
    const b = document.createElement('button'), r = resultat(p); b.className = 'ligne';
    b.innerHTML = `<i class="r${r}"></i><span><b></b><small></small></span><em></em>`;
    b.querySelector('i').textContent = r > 0 ? 'Gagné' : r < 0 ? 'Perdu' : 'Nulle'; b.querySelector('b').textContent = adversaire(p);
    b.querySelector('small').textContent = `${new Date(p.date).toLocaleDateString('fr', {day: 'numeric', month: 'long', year: 'numeric'})}, ${p.source}, ${Math.ceil(p.coups.length / 2)} coups`; if (p.ouv) { const o = document.createElement('small'); o.className = 'ouv'; o.textContent = p.ouv; b.querySelector('span').append(o); }
    b.querySelector('em').textContent = p.precision?.moi != null ? p.precision.moi + ' %' : 'À analyser';
    b.onclick = () => ouvrirBilan(p); z.append(b);
  }
}
$('b-chesscom').onclick = async () => {
  $('pseudo').value = reglages.chesscom; if (await demander('d-chesscom') !== 'ok') return;
  const nom = $('pseudo').value.trim(); if (!nom) return;
  $('etat-import').textContent = 'On récupère tes parties…'; $('b-chesscom').disabled = true;
  try { const n = await importerChesscom(nom); reglages.chesscom = nom; sauverReglages(); $('etat-import').textContent = n ? `${n} partie${n > 1 ? 's ajoutées' : ' ajoutée'}.` : 'Rien de nouveau depuis la dernière fois.'; }
  catch (e) { $('etat-import').textContent = e.message === 'inconnu' ? `Aucun joueur Chess.com ne s'appelle « ${nom} ».` : "Chess.com n'a pas répondu. Réessaie plus tard, ou colle une partie."; }
  $('b-chesscom').disabled = false; if (!$('mes-parties').hidden) listerParties();
};
$('b-pgn').onclick = async () => {
  $('pgn').value = ''; if (await demander('d-pgn') !== 'ok') return;
  const r = lirePgn($('pgn').value); if (!r) return informer('Partie illisible', 'Vérifie que tu as copié tout le texte PGN de la partie.');
  const d = (r.h.UTCDate || r.h.Date || '').match(/^(\d{4})\.(\d\d)\.(\d\d)$/), res = ['1-0', '0-1'].includes(r.h.Result) ? r.h.Result : '1/2-1/2';
  ouvrirBilan(ajouterPartie({id: 'pgn-' + r.coups.join(' '), date: d ? new Date(d[1], d[2] - 1, d[3], 12).getTime() : Date.now(), source: 'PGN', blanc: r.h.White || 'Blancs', noir: r.h.Black || 'Noirs', eloB: +r.h.WhiteElo || undefined, eloN: +r.h.BlackElo || undefined, moi: choisi('pgn-camp'), res, coups: r.coups, depart: r.depart}));
};

/* ---------- Bilan ---------- */
let analyseEnCours = null, B = null, ici = 0;
async function ouvrirBilan(p, options) {
  aller('bilan'); const r = resultat(p), n = Math.ceil(p.coups.length / 2);
  if (analyseEnCours) moteur.arreter();
  B = {p, pts: positions(p).map(({fen, m}, i) => ({fen, m, i, trace: m && [m.from, m.to]})), moments: []};
  $('b-h1').textContent = r > 0 ? 'Belle victoire !' : r < 0 ? 'Une partie pour progresser' : 'Partie nulle, joli combat';
  $('b-sous').textContent = `Contre ${nomme(adversaire(p))}, ${p.coups.at(-1).endsWith('#') ? `mat en ${n} coups` : `${n} coups`}`; $('b-elo').textContent = p.elo ? `${p.elo[0]} → ${p.elo[1]} (${p.elo[1] < p.elo[0] ? '−' : '+'}${Math.abs(p.elo[1] - p.elo[0])})` : '';
  $('b-ouv').textContent = ouvertureDe(p); const s = p.suite; $('b-rejouer').hidden = !s || (s.adv && Date.now() - p.date > JOUR / 2); if (s) $('b-rejouer').textContent = s.niv ? `Rejouer contre ${nomme(adversaire(p))}` : `Proposer une revanche à ${s.nom}`;
  $('moments').innerHTML = ''; pBilan.orienter(p.moi); $('b-detail').hidden = true; $('approfondir').hidden = true; montrer(B.pts.length - 1);
  if (!p.analyse || options) {
    const cle = analyseEnCours = {}; $('avance').hidden = false; $('avance').value = 0; $('c-titre').textContent = 'On regarde ta partie…'; $('c-texte').textContent = options ? "L'analyse détaillée prend un peu plus de temps." : 'Quelques secondes, le temps que Stockfish relise chaque coup.';
    try { await analyser(p, options, v => { if (analyseEnCours === cle) $('avance').value = v; }); }
    catch (e) { if (analyseEnCours === cle) { analyseEnCours = null; $('avance').hidden = true; $('c-titre').textContent = "L'analyse n'a pas abouti"; $('c-texte').textContent = "Recharge la page pour réessayer. La partie reste consultable coup par coup."; } return; }
    if (analyseEnCours !== cle) return; analyseEnCours = null;
  }
  $('avance').hidden = true; B = {p, ...bilan(p)}; $('b-detail').hidden = false; $('approfondir').hidden = p.profondeur > 13;
  $('moments').innerHTML = '';
  B.moments.forEach(m => { const b = document.createElement('button'), t = document.createElement('b'); t.textContent = numero(m.i) + fr(B.pts[m.i].m.san); b.append(m.nom, t); b.onclick = () => montrer(m.i); $('moments').append(b); });
  if (!B.moments.some(m => m.alerte)) { const t = document.createElement('p'); t.textContent = 'Aucune grosse erreur de ta part. Très propre !'; $('moments').append(t); }
  const moiHaut = p.moi === 'w', y = g => 142 - g * 1.34;
  $('courbe').innerHTML = `<path style="fill:var(--courbe-b)" d="M${X(0)} 150${B.pts.map(q => `L${X(q.i)} ${y(q.g)}`).join('')}V150Z"/><path d="M0 75H600" style="stroke:var(--courbe-axe)" stroke-dasharray="4 5"/>` +
    B.moments.map(m => `<circle cx="${X(m.i)}" cy="${y(B.pts[m.i].g)}" r="6" style="fill:var(--${m.alerte ? 'joue' : 'mieux'});stroke:var(--courbe-pt)" stroke-width="2"/>`).join('') + `<g id="curseur"><path d="M0 0V150" style="stroke:var(--laiton)" stroke-width="2"/><circle id="point" r="5" fill="#fff" stroke="#111" stroke-width="2"/></g>`;
  $('precision').textContent = `En clair, les Blancs${moiHaut ? ' (toi)' : ''} ; en sombre, les Noirs${moiHaut ? '' : ' (toi)'}. Précision : ${B.precision.moi ?? '–'} % pour toi, ${B.precision.adv ?? '–'} % pour ${nomme(adversaire(p))}.`;
  montrer(B.moments[0]?.i ?? 0);
}
const X = i => 8 + i / Math.max(1, B.pts.length - 1) * 584;
function montrer(i) {
  ici = i = Math.max(0, Math.min(B.pts.length - 1, i)); const q = B.pts[i];
  /* Pour une erreur, on montre la position d'avant, avec le coup joué et le meilleur. */
  pBilan.afficher(q.fleches ? q.avant : q.fen, {trace: q.fleches ? [] : q.trace, fleches: q.fleches});
  if (!analyseEnCours) {
    $('c-titre').textContent = i ? numero(i) + fr(q.m.san) + (q.titre && !q.titre.startsWith(fr(q.m.san)) ? ' : ' + q.titre[0].toLowerCase() + q.titre.slice(1) : q.titre ? q.titre.slice(fr(q.m.san).length) : '') : 'La position de départ';
    $('c-texte').textContent = i ? (q.texte || '') + (q.fleches ? ` (${theme === 'unlock' ? 'Rose' : 'Orange'} : le coup joué. Vert : le meilleur.)` : '') : 'Avance coup par coup, ou choisis un moment fort.';
  }
  [...$('moments').querySelectorAll('button')].forEach((b, k) => b.setAttribute('aria-pressed', B.moments[k].i === i));
  $('debut').disabled = $('prec').disabled = !i; $('fin').disabled = $('suiv').disabled = i === B.pts.length - 1;
  if (q.g != null && $('curseur')) { $('curseur').setAttribute('transform', `translate(${X(i)} 0)`); $('point').setAttribute('cy', 142 - q.g * 1.34); }
}
const pas = d => { const a = ici; montrer(ici + d); if (ici !== a) toc(B.pts[ici].m?.captured); };
$('debut').onclick = () => montrer(0); $('fin').onclick = () => montrer(B.pts.length - 1); $('prec').onclick = () => pas(-1); $('suiv').onclick = () => pas(1);
$('courbe').onclick = e => { const r = $('courbe').getBoundingClientRect(); montrer(Math.round(((e.clientX - r.left) / r.width * 600 - 8) / 584 * (B.pts.length - 1))); };
addEventListener('keydown', e => { if ($('bilan').hidden || document.querySelector('dialog[open]')) return; if (e.key === 'ArrowLeft') pas(-1); if (e.key === 'ArrowRight') pas(1); });
$('approfondir').onclick = () => ouvrirBilan(B.p, {profondeur: 18, temps: 4000});
$('b-rejouer').onclick = () => revanche(B.p);
$('supprimer').onclick = async () => { const p = B.p; if (await demander('d-supprimer') !== 'ok') return; parties = parties.filter(q => q !== p); sauverParties(); aller('mes-parties'); };

/* ---------- Exercices ---------- */
let exo = null, essaye = false;
const pExo = new Plateau($('p-exo'), async (de, vers, promo) => {
  const e = exo, j = new Chess(e.fen); pExo.jeu = null;
  const m = j.move({from: de, to: vers, promotion: promo ? 'q' : undefined}); toc(m.captured); pExo.afficher(j.fen(), {trace: [m.from, m.to]});
  let bon = e.bons.includes(uci(m)) || j.in_checkmate();
  if (!bon && uci(m) !== e.uci && !j.game_over()) { /* Un autre bon coup est accepté : Stockfish vérifie. */
    $('x-titre').textContent = 'Voyons ça…';
    try { const g = gain((await moteur.chercher(j.fen(), {profondeur: 13, temps: 1500})).lignes[0]); bon = e.g - (m.color === 'w' ? g : 100 - g) < 5; } catch {}
  }
  if (exo !== e || $('exercices').hidden) return;
  if (!essaye) { essaye = true; noterExo(e, bon); }
  if (bon) { $('x-titre').textContent = 'Bravo !'; $('x-texte').textContent = `${fr(m.san)} est un très bon coup. ${DELAIS[e.boite] > 1 ? `On se revoit sur cette position dans ${DELAIS[e.boite]} jours.` : 'On la reverra demain, pour bien la retenir.'}`; $('x-suite').hidden = false; $('x-solution').hidden = true; }
  else { $('x-titre').textContent = 'Pas encore'; $('x-texte').textContent = uci(m) === e.uci ? "C'est le coup que tu avais joué. Cherche autre chose !" : `${fr(m.san)} ne suffit pas. Essaie encore.`; await pause(900); if (exo === e && !$('exercices').hidden && $('x-suite').hidden) poserExo(); }
});
function poserExo() { const j = new Chess(exo.fen); pExo.orienter(j.turn()); pExo.jeu = j; pExo.fen = null; pExo.afficher(exo.fen); }
function exoSuivant() {
  const l = exosDus(); exo = l[0]; essaye = false; $('x-suite').hidden = true; $('x-solution').hidden = !exo;
  $('x-sous').textContent = l.length ? `${l.length} position${l.length > 1 ? 's' : ''} à retravailler aujourd'hui` : '';
  if (!exo) { pExo.jeu = null; pExo.orienter('w'); pExo.afficher(new Chess().fen());
    $('x-titre').textContent = exos.length ? "C'est tout pour aujourd'hui" : 'Pas encore d\'exercice'; $('x-texte').textContent = exos.length ? 'Reviens demain : les positions reviennent au bon moment pour que tu les retiennes.' : 'Fais analyser une partie dans « Mes parties ». Tes erreurs deviendront des exercices.'; return; }
  poserExo(); $('x-titre').textContent = 'Trouve mieux !';
  $('x-texte').textContent = `Contre ${exo.contre}, tu avais joué ${fr(exo.rate)}. Tu as les ${exo.fen.split(' ')[1] === 'w' ? 'Blancs' : 'Noirs'} : quel était le bon coup ?`;
}
$('x-suite').onclick = exoSuivant;
$('x-solution').onclick = () => {
  if (!essaye) { essaye = true; noterExo(exo, false); } pExo.jeu = null; const u = exo.bons[0], m = essayer(exo.fen, u);
  pExo.fen = null; pExo.afficher(exo.fen, {fleches: [[m.from, m.to, 'mieux']]}); $('x-titre').textContent = `Il fallait jouer ${fr(m.san)}`; $('x-texte').textContent = exo.texte; $('x-suite').hidden = false; $('x-solution').hidden = true;
};

/* ---------- Réglages ---------- */
function afficherReglages() {
  $('r-journal').textContent = stock.lire('journal', []).join('\n') || 'Rien pour le moment.';
  document.querySelector(`input[name=theme][value=${theme}]`).checked = true;
  $('r-prenom').value = reglages.prenom; $('r-elo').checked = reglages.elo; $('r-son').checked = reglages.son; $('r-alerte').checked = reglages.alerte;
  document.querySelector(`input[name=texte][value=${reglages.confort.texte || 'normal'}]`).checked = true; for (const k of CONFORT) $('r-' + k).checked = !!reglages.confort[k]; $('r-voix').disabled = !window.speechSynthesis;
  $('r-lichess').textContent = lichess.jeton ? `Connecté à Lichess sous le nom ${lichess.compte?.nom || '…'}.` : 'Connecte un compte Lichess gratuit pour affronter de vrais joueurs.'; $('r-connexion').textContent = lichess.jeton ? 'Se déconnecter' : 'Se connecter à Lichess';
}
$('r-prenom').onchange = e => { reglages.prenom = e.target.value.trim(); sauverReglages(); };
$('r-elo').onchange = e => { reglages.elo = e.target.checked; sauverReglages(); document.body.classList.toggle('sans-elo', !reglages.elo); };
document.querySelectorAll('input[name=theme]').forEach(i => i.onchange = () => { reglages.theme = i.value; sauverReglages(); appliquerTheme(i.value); });
const CONFORT = ['contraste', 'calme', 'voix', 'valider'];
const reglerConfort = (k, v) => { reglages.confort[k] = v; sauverReglages(); appliquerConfort(reglages.confort); };
document.querySelectorAll('input[name=texte]').forEach(i => i.onchange = () => reglerConfort('texte', i.value));
for (const k of CONFORT) $('r-' + k).onchange = e => { reglerConfort(k, e.target.checked); if (k === 'voix' && e.target.checked) parler('Cavalier en F 3'); };
$('r-alerte').onchange = e => { reglages.alerte = e.target.checked; sauverReglages(); if (reglages.alerte) note([660, 660]); };
$('r-son').onchange = e => { reglages.son = e.target.checked; sauverReglages(); toc(); };
$('r-connexion').onclick = async () => { if (lichess.jeton) { await lichess.deconnecter(); afficherReglages(); } else connexion(); };
$('r-exporter').onclick = () => {
  const {prenom, elo, son, chesscom, niveau} = reglages, a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({application: 'gambit', version: 1, reglages: {prenom, elo, son, chesscom, niveau}, parties, exos, problemes})], {type: 'application/json'}));
  a.download = `gambit-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
};
$('r-importer').onclick = () => $('r-fichier').click();
$('r-fichier').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const d = JSON.parse(await f.text()); if (!['gambit', 'echec-et-libre'].includes(d.application) || !Array.isArray(d.parties) || !Array.isArray(d.exos)) throw 0;
    const p = d.parties.filter(p => Array.isArray(p.coups) && 'wb'.includes(p.moi) && !parties.some(q => q.id === p.id && (q.analyse || !p.analyse)));
    parties = parties.filter(q => !p.some(x => x.id === q.id)).concat(p); sauverParties();
    for (const x of d.exos) { const k = exos.findIndex(y => y.id === x.id); if (k < 0) exos.push(x); else if (x.quand > exos[k].quand) exos[k] = x; } sauverExos();
    for (const x of Array.isArray(d.problemes) ? d.problemes : []) if (x?.id && !problemes.some(y => y.id === x.id)) problemes.push({id: String(x.id), jour: String(x.jour), seul: !!x.seul}); stock.ecrire('problemes', problemes);
    if (!reglages.prenom) reglages.prenom = String(d.reglages?.prenom || ''); if ((d.reglages?.niveau?.n || 0) > reglages.niveau.n) reglages.niveau = d.reglages.niveau; sauverReglages(); afficherReglages();
    informer('Copie ouverte', `${p.length} partie${p.length > 1 ? 's' : ''} récupérée${p.length > 1 ? 's' : ''}. Rien n'a été effacé ici.`);
  } catch { informer('Fichier non reconnu', "Ce fichier n'est pas une copie de Gambit."); }
};

/* ---------- Démarrage ---------- */
addEventListener('beforeinstallprompt', e => { e.preventDefault(); $('installer').hidden = false; $('installer').onclick = () => { e.prompt(); $('installer').hidden = true; }; });
(async () => {
  accueil(); noter(`Ouverture v${VERSION}, ${matchMedia('(display-mode: standalone)').matches ? 'installée' : 'navigateur'}, ${lichess.jeton ? 'connecté' : 'pas connecté'}${new URLSearchParams(location.search).has('state') ? ', retour de Lichess' : ''}`);
  if (location.protocol === 'file:') return informer('Presque !', "Pour que tout fonctionne, ouvre l'application avec « lancer.bat ».");
  navigator.serviceWorker?.register('sw.js').catch(() => {}); navigator.storage?.persist?.();
  let neuf = false;
  if (new URLSearchParams(location.search).has('state')) { $('s-jouer').textContent = 'Connexion à Lichess en cours…'; try { neuf = await lichess.finirConnexion(); if (!neuf) informer('Connexion annulée', lichess.jeton ? "Rien n'a changé : tu restes connecté comme avant." : "Tu n'es pas connecté à Lichess. Tu peux réessayer quand tu veux."); } catch (e) { informer('Connexion impossible', `Lichess n'a pas répondu comme prévu. Réessaie dans un instant. (Détail : ${e.statut || ''} ${e.message})`); } accueil(); }
  if (!reglages.prenom && !neuf && !document.querySelector('dialog[open]') && !stock.lire('vu', 0)) { await demander('d-prenom'); reglages.prenom = $('prenom').value.trim(); sauverReglages(); stock.ecrire('vu', 1); accueil(); }
  if (lichess.jeton) { try { await lichess.actualiser(); if (!$('accueil').hidden) accueil(); } catch (e) { if (e.statut === 401) { lichess.oublier(); accueil(); } } if (lichess.jeton) lichess.ecouter(evenement); }
  if (neuf === 'amis') aller('amis');
  else if (neuf) { await informer('Connexion réussie !', `Tu es connecté à Lichess${lichess.compte ? ' sous le nom ' + lichess.compte.nom : ''}. Choisis maintenant ta partie.`); $('b-jouer').click(); }
})();
