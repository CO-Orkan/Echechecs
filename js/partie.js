/* La partie en cours, contre l'ordinateur ou en ligne. */
'use strict';
let P = null; /* {mode, jeu, moi, adv, id, temps, ...} */
const pPartie = new Plateau($('p-partie'), async (de, vers, promo) => {
  const cette = P, fen = P?.jeu.fen(); let p;
  if (promo) {
    $('d-promotion').querySelectorAll('button').forEach(b => b.firstChild.src = imagePiece(P.moi + b.value.toUpperCase()));
    if (!(p = await demander('d-promotion'))) return pPartie.afficher(fen, {trace: pPartie.trace});
  }
  const encore = () => P === cette && P && !P.finie && P.jeu.fen() === fen;
  if (encore() && reglages.confort.valider && !await confirmerCoup(de, vers, p)) return;
  if (encore()) monCoup({from: de, to: vers, promotion: p});
});
/* Confort : montrer le coup et attendre qu'il soit validé, pour éviter les coups joués par mégarde. */
function confirmerCoup(de, vers, promotion) {
  const j = new Chess(P.jeu.fen()), m = j.move({from: de, to: vers, promotion}); if (!m) return Promise.resolve(false);
  pPartie.jeu = null; pPartie.afficher(j.fen(), {trace: [de, vers]}); etat(`Tu joues ${fr(m.san)} ?`); $('valider').hidden = false; $('v-oui').focus({preventScroll: true});
  return new Promise(r => P.validation = r);
}
function repondreCoup(oui) { const r = P?.validation; $('valider').hidden = true; if (!r) return; P.validation = null; r(oui); if (!oui) dessiner(); }
$('v-oui').onclick = () => repondreCoup(true); $('v-non').onclick = () => repondreCoup(false);
const etat = t => $('etat').textContent = t;
const enLigne = () => P?.mode === 'ligne' && !P.finie;

function installerPartie(p) {
  quitterPartie(); P = p; $('valider').hidden = true; rangerEmotes(); $('b-emote').disabled = false;
  if (p.mode === 'ligne') { moteur.arreter(); garderEcran(); }
  pPartie.orienter(p.moi); pPartie.jeu = p.jeu; pPartie.fen = null;
  document.querySelector('.adv img').src = imagePiece(autre(p.moi) + 'K'); document.querySelector('.moi img').src = imagePiece(p.moi + 'K');
  $('adv-nom').textContent = p.adv; $('adv-info').textContent = p.mode === 'ordi' ? 'Ordinateur' : p.advElo; $('adv-info').classList.toggle('elo', p.mode === 'ligne');
  $('moi-nom').textContent = reglages.prenom || 'Toi'; $('moi-info').textContent = p.moiElo || '';
  $('h-adv').hidden = $('h-moi').hidden = !p.temps; $('offre').hidden = true;
  $('nulle').textContent = p.mode === 'ordi' ? 'Reprendre mon coup' : 'Proposer nulle';
  aller('partie'); dessiner();
  if (p.temps) p.tic = setInterval(pendules, 200);
}
function quitterPartie() { if (P) { if (P.mode === 'ordi' && P.temps && !P.finie) sauverOrdi(); clearInterval(P.tic); P.flux?.abort(); } P = null; pPartie.jeu = null; verrou?.release?.().catch(() => {}); verrou = null; }
let verrou = null;
async function garderEcran() { try { verrou = await navigator.wakeLock.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && enLigne()) garderEcran(); });

function dessiner() {
  if (P.validation) { const r = P.validation; P.validation = null; $('valider').hidden = true; r(false); }
  const h = P.jeu.history({verbose: true}), l = $('coups');
  /* P.vue : nombre de coups affichés quand on regarde en arrière, null en direct. Un nouveau coup ramène au direct. */
  if (P.nb !== h.length || P.finie) P.vue = null;
  P.nb = h.length;
  const passe = P.vue != null, n = passe ? P.vue : h.length, d = h[n - 1];
  let fen = P.jeu.fen(); if (passe) { const j = new Chess(); h.slice(0, n).forEach(m => j.move(m)); fen = j.fen(); }
  pPartie.jeu = passe || P.finie ? null : P.jeu;
  pPartie.afficher(fen, {trace: d ? [d.from, d.to] : []}); pPartie.el.classList.toggle('passe', passe);
  const c = i => h[i] ? `<button class="coup" data-n="${i + 1}"${i + 1 === n ? ' aria-current="true"' : ''}>${fr(h[i].san)}</button>` : '';
  let t = ''; for (let i = 0; i < h.length; i += 2) t += `<li><i>${i / 2 + 1}.</i>${c(i)}${c(i + 1)}</li>`;
  l.innerHTML = t;
  const vu = l.querySelector('[aria-current]');
  if (vu) { const a = vu.getBoundingClientRect(), b = l.getBoundingClientRect(); l.scrollTop += a.top - b.top - (b.height - a.height) / 2; l.scrollLeft += a.left - b.left - (b.width - a.width) / 2; }
  afficherPrises(h.slice(0, n), fen);
  $('j-prec').disabled = !n; $('j-suiv').disabled = n === h.length;
  const aMoi = P.jeu.turn() === P.moi && !P.finie;
  document.querySelector('.moi').classList.toggle('trait', aMoi); document.querySelector('.adv').classList.toggle('trait', !aMoi && !P.finie);
  $('etat').classList.toggle('revue', passe);
  if (passe) etat(`${n ? 'Tu revois ' + numero(n) + fr(d.san) : 'Tu revois le début'}. Touche l'échiquier pour revenir.`);
  else if (!P.finie) etat((P.jeu.in_check() ? 'Échec ! ' : '') + (aMoi ? (h.length ? 'À toi de jouer.' : `À toi de jouer, avec les ${P.moi === 'w' ? 'Blancs' : 'Noirs'}.`) : `${P.adv} réfléchit…`));
  if (P.mode === 'ordi') $('nulle').disabled = !h.some(m => m.color === P.moi);
  pendules();
}
/* Les pièces prises par chaque joueur, et l'avance de celui qui a le plus de matériel sur l'échiquier. */
const VALEUR = {p: 1, n: 3, b: 3, r: 5, q: 9}, NOMS_PRISES = {p: 'pion', n: 'cavalier', b: 'fou', r: 'tour', q: 'dame'};
function afficherPrises(coups, fen) {
  let avance = 0; for (const c of fen.split(' ')[0]) { const v = VALEUR[c.toLowerCase()]; if (v) avance += c < 'a' ? v : -v; }
  for (const [id, camp] of [['moi-prises', P.moi], ['adv-prises', autre(P.moi)]]) {
    const prises = coups.filter(m => m.color === camp && m.captured).map(m => m.captured), a = camp === 'w' ? avance : -avance, dit = [];
    for (const k in VALEUR) { const nb = prises.filter(x => x === k).length; if (nb) dit.push(`${nb} ${NOMS_PRISES[k]}${nb > 1 ? 's' : ''}`); }
    /* Dans l'ordre où elles ont été prises. */
    const t = prises.map(k => `<span class="prise"><img src="${imagePiece(autre(camp) + k.toUpperCase())}" alt=""></span>`).join('');
    $(id).innerHTML = (dit.length ? `<span class="invisible">Pièces prises : ${dit.join(', ')}.</span>` : '') + t + (a > 0 ? `<b title="Avance en points">+${a}</b>` : '');
  }
}
/* Regarder en arrière sans rien changer à la partie : les pendules continuent. */
function revoir(n) {
  if (!P || P.finie) return; const max = P.jeu.history().length; n = Math.max(0, Math.min(max, n));
  const avant = P.vue ?? max; if (n === avant) return;
  P.vue = n === max ? null : n; dessiner(); if (n > avant) toc();
}
const revoirPas = d => revoir((P?.vue ?? P?.jeu.history().length) + d);
$('j-prec').onclick = () => revoirPas(-1); $('j-suiv').onclick = () => revoirPas(1);
$('coups').onclick = e => { const b = e.target.closest('.coup'); if (b) revoir(+b.dataset.n); };
$('p-partie').addEventListener('pointerdown', () => { if (P?.vue != null) revoir(Infinity); });
addEventListener('keydown', e => { if ($('partie').hidden || document.querySelector('dialog[open]')) return; if (e.key === 'ArrowLeft') revoirPas(-1); if (e.key === 'ArrowRight') revoirPas(1); });
const mmss = s => { s = Math.max(0, s); return s < 10 ? s.toFixed(1).replace('.', ',') : Math.floor(Math.ceil(s) / 60) + ':' + String(Math.ceil(s) % 60).padStart(2, '0'); };
function pendules() {
  if (!P?.temps) return;
  const t = tempsActuels(P);
  for (const [id, k] of [['h-moi', P.moi], ['h-adv', autre(P.moi)]]) { $(id).textContent = mmss(t[k]); $(id).classList.toggle('urgent', t[k] < 30); }
  alerterTemps(t[P.moi]);
  if (P.mode === 'ordi' && !P.finie) for (const c of 'wb') if (t[c] <= 0) return tempsEcoule(c);
}
/* Comme sur Lichess, les pendules partent après le premier coup de chacun. */
function tempsActuels(p) {
  const t = {...p.temps}; if (p.jeu.history().length > 1 && !p.finie) t[p.jeu.turn()] -= (performance.now() - p.depuis) / 1000;
  return t;
}
/* Contre l'ordinateur, c'est Gambit qui tient la pendule. À appeler juste après un coup. */
function appuyer(p, camp) {
  if (!p.temps) return; if (p.jeu.history().length > 2) p.temps[camp] += p.inc - (performance.now() - p.depuis) / 1000;
  p.depuis = performance.now();
}
function tempsEcoule(camp) {
  P.temps = tempsActuels(P); P.temps[camp] = 0; moteur.arreter();
  /* Pas de victoire au temps sans de quoi mater : roi seul, ou roi et une pièce mineure. */
  const g = autre(camp), reste = P.jeu.fen().split(' ')[0].replace(g === 'w' ? /[^A-Z]/g : /[^a-z]/g, '').toUpperCase();
  terminer(/^(K|[KBN]{2})$/.test(reste) ? null : g, 'temps');
}

/* Prévient à une minute, trente puis dix secondes. Chaque seuil ne sonne qu'une fois par partie. */
const SEUILS = [60, 30, 10];
function alerterTemps(s) {
  if (!(s > 0)) return;
  const n = SEUILS.filter(x => s <= x && (P.limite || 600) > x * 3).length; if (P.alerte == null || P.finie) { P.alerte = n; return; }
  if (n <= P.alerte) return; P.alerte = n; if (!reglages.alerte) return;
  note([[660, 660], [740, 740, 740], [880, 880, 880, 880]][n - 1]); navigator.vibrate?.(Array(n + 1).fill([90, 90]).flat());
  $('h-moi').classList.remove('sonne'); void $('h-moi').offsetWidth; $('h-moi').classList.add('sonne');
  const t = ['Il te reste une minute', 'Il te reste trente secondes', 'Plus que dix secondes'][n - 1]; $('emote-dit').textContent = t; parler(t);
}

/* ---------- Mon coup ---------- */
function monCoup(c) {
  const m = P.jeu.move(c); if (!m) return;
  toc(m.captured);
  if (P.mode === 'ordi') { appuyer(P, P.moi); dessiner(); sauverOrdi(); if (!finOrdi()) { if (m.captured === 'q') emoteOrdi('snif', .7); else if (m.captured === 'r') emoteOrdi('oups', .4); else if (m.san.endsWith('+')) emoteOrdi('hmm', .3); repondre(); } return; }
  const p = P, u = uci(m);
  if (p.jeu.history().length > 2) p.temps[p.moi] += p.inc - (performance.now() - p.depuis) / 1000;
  p.depuis = performance.now(); p.envoi = p.jeu.history().length; $('offre').hidden = true; dessiner();
  (async () => {
    for (let essai = 0; essai < 4 && P === p && !p.finie; essai++) {
      try { await lichess.action(p.id, 'move/' + u); return; }
      catch (e) { if (e.statut === 400) break; etat('Connexion difficile, nouvel essai…'); await pause(1500); }
    }
    if (P !== p || p.finie || !p.envoi) return;
    p.envoi = 0; if (p.dernier) appliquer(p.dernier); etat("Ton coup n'est pas passé. Essaie encore.");
  })();
}

/* ---------- Contre l'ordinateur ---------- */
const sauverOrdi = () => stock.ecrire('encours', {niv: P.niv, moi: P.moi, coups: P.jeu.history(), aide: P.aide, cadence: P.temps && {limite: P.limite, inc: P.inc, temps: tempsActuels(P)}});
/* La pendule s'arrête quand on ferme l'application : le temps restant est gardé. */
addEventListener('pagehide', () => { if (P?.mode === 'ordi' && P.temps && !P.finie) sauverOrdi(); });
/* cadence : {limite, inc} en secondes, avec « temps » si on reprend une partie. */
function jouerOrdi(niv, moi, coups = [], aide = false, cadence = null) {
  const jeu = new Chess(); coups.forEach(s => jeu.move(s));
  installerPartie({mode: 'ordi', jeu, niv, moi, aide, adv: NIVEAUX[niv].nom, ...(cadence && {limite: cadence.limite, inc: cadence.inc, temps: {...(cadence.temps || {w: cadence.limite, b: cadence.limite})}, depuis: performance.now()})});
  sauverOrdi(); if (!coups.length) emoteOrdi('salut', 1, 700); if (jeu.turn() !== moi) repondre();
}
async function repondre() {
  const p = P, debut = performance.now(), fen = p.jeu.fen();
  try {
    const u = await coupOrdinateur(fen, p.niv);
    const vite = p.temps && p.temps[autre(p.moi)] < 25; /* quand son temps baisse, l'ordinateur joue plus vite */
    await pause(Math.max(0, (vite ? 150 : 600 + Math.random() * 700) - (performance.now() - debut)));
    if (P !== p || p.finie || p.jeu.fen() !== fen) return;
    const m = jouerUci(p.jeu, u); appuyer(p, m.color); toc(m.captured); parler(direCoup(m)); dessiner(); sauverOrdi(); finOrdi();
  } catch (e) { if (e.message !== 'arret' && P === p) etat("L'ordinateur n'a pas pu démarrer. Recharge la page pour réessayer."); }
}
function finOrdi() {
  const j = P.jeu; if (!j.game_over()) return false;
  if (j.in_checkmate()) terminer(autre(j.turn()), 'mat');
  else terminer(null, j.in_stalemate() ? 'pat' : j.insufficient_material() ? 'matériel insuffisant' : j.in_threefold_repetition() ? 'répétition' : '50 coups');
  return true;
}
function terminerOrdi(p, gagnant) {
  stock.effacer('encours');
  if (p.aide) return null;
  const n = reglages.niveau, avant = Math.round(n.elo), s = gagnant ? +(gagnant === p.moi) : .5;
  n.elo = Math.max(100, n.elo + (n.n < 10 ? 60 : 24) * (s - 1 / (1 + 10 ** ((NIVEAUX[p.niv].elo - n.elo) / 400)))); n.n++; sauverReglages();
  return [avant, Math.round(n.elo)];
}

/* ---------- En ligne ---------- */
async function rejoindre(id) {
  if (P?.id === id) return;
  const flux = new AbortController(); let p = null, complet = false; rejoindre.id = id;
  for (let attente = 1000; !flux.signal.aborted && !p?.finie && rejoindre.id === id;) {
    try {
      if (!lichess.compte) await lichess.actualiser();
      await lichess.flux('/api/board/game/stream/' + id, o => {
        attente = 1000;
        if (o.type === 'gameFull') {
          if (!p) {
            const moi = o.white.id === lichess.compte.id ? 'w' : 'b', J = c => c === 'w' ? o.white : o.black, a = J(autre(moi));
            const e = j => j.rating ? j.rating + (j.provisional ? ' ?' : '') : '';
            p = {mode: 'ligne', id, jeu: new Chess(), moi, adv: a.name || (a.aiLevel ? 'Ordinateur' : 'Anonyme'), advId: a.id, limite: (o.clock?.initial || 0) / 1000, advElo: e(a), moiElo: e(J(moi)), classee: o.rated, temps: {w: 0, b: 0}, inc: (o.clock?.increment || 0) / 1000, depuis: performance.now()};
            fermerFenetres(); installerPartie(p); p.flux = flux; toc(true);
          }
          appliquer(o.state);
        } else if (o.type === 'gameState') appliquer(o);
        else if (o.type === 'chatLine') recevoirEmote(p, o);
        else if (o.type === 'opponentGone' && P === p) proposerVictoire(p, o);
      }, {signal: flux.signal});
    } catch (e) { if (flux.signal.aborted) return; if (e.statut === 404 || e.statut === 401) break; if (e.statut === 429) attente = 60000; }
    if (p && (P !== p || p.finie)) return;
    if (p) etat('Connexion perdue, on se reconnecte…');
    await pause(attente); attente = Math.min(attente * 2, 15000);
  }
  if (rejoindre.id === id) rejoindre.id = null;
}
function appliquer(s) {
  const p = P; if (!p || p.mode !== 'ligne' || p.finie) return;
  const l = s.moves ? s.moves.split(' ') : [], miens = p.jeu.history({verbose: true}).map(uci); p.dernier = s;
  /* Un état envoyé juste avant la réception de mon coup ne doit pas l'effacer. */
  const enRetard = p.envoi && l.length < p.envoi && l.every((u, i) => u === miens[i]);
  if (!enRetard) {
    p.envoi = 0; p.temps = {w: s.wtime / 1000, b: s.btime / 1000}; p.depuis = performance.now();
    if (l.join() !== miens.join()) {
      const suite = l.length === miens.length + 1 && miens.every((u, i) => u === l[i]);
      let m; if (suite) m = jouerUci(p.jeu, l[l.length - 1]); else { p.jeu.reset(); l.forEach(u => m = jouerUci(p.jeu, u)); }
      if (m) { toc(m.captured); if (m.color !== p.moi && s.status === 'started') parler(direCoup(m)); }
    }
    clearInterval(p.gone); dessiner();
  }
  const offre = p.moi === 'w' ? s.bdraw : s.wdraw;
  if (offre && !p.offre) offrir(`${p.adv} propose la nulle.`, 'Accepter', oui => lichess.action(p.id, 'draw/' + (oui ? 'yes' : 'no')));
  else if (!offre && p.offre) $('offre').hidden = true;
  p.offre = offre;
  if (!['created', 'started'].includes(s.status)) {
    const g = s.winner ? s.winner[0] : null;
    terminer(g, {mate: 'mat', resign: 'abandon', outoftime: 'temps', timeout: 'départ', draw: 'accord', stalemate: 'pat', aborted: 'annulée', noStart: 'annulée', cheat: 'triche'}[s.status] || 'fin');
  }
}
function offrir(texte, oui, action) {
  etat(texte); $('offre').hidden = false; $('offre-oui').textContent = oui;
  const f = r => async () => { $('offre').hidden = true; try { await action(r); } catch { etat("Ça n'a pas marché, réessaie."); } };
  $('offre-oui').onclick = f(true); $('offre-non').onclick = f(false);
}
function proposerVictoire(p, o) {
  clearInterval(p.gone);
  if (!o.gone) { $('offre').hidden = true; return dessiner(); }
  let n = o.claimWinInSeconds ?? 0;
  const f = () => { if (P !== p || p.finie) return clearInterval(p.gone);
    if (n > 0) etat(`${p.adv} est parti. Victoire possible dans ${n--} s.`);
    else { clearInterval(p.gone); offrir(`${p.adv} est parti.`, 'Prendre la victoire', oui => oui && lichess.action(p.id, 'claim-victory')); } };
  p.gone = setInterval(f, 1000); f();
}

/* ---------- Fin de partie ---------- */
const POURQUOI = {mat: 'Échec et mat', abandon: 'par abandon', temps: 'au temps', 'départ': "l'adversaire est parti", pat: 'pat', accord: "d'un commun accord", 'répétition': 'position répétée trois fois', 'matériel insuffisant': 'plus assez de pièces pour mater'};
async function terminer(gagnant, fin) {
  const p = P; if (!p || p.finie) return;
  p.finie = true; clearInterval(p.tic); clearInterval(p.gone); pPartie.jeu = null; $('offre').hidden = true; rangerEmotes(); fermerFenetres(); dessiner();
  const coups = p.jeu.history(), moi = p.mode === 'ligne' ? lichess.compte?.nom || 'Toi' : reglages.prenom || 'Toi';
  if (fin === 'annulée' || coups.length < 2) {
    if (p.mode === 'ordi') stock.effacer('encours');
    etat('Partie annulée.'); await informer('Partie annulée', "Elle s'est arrêtée avant de vraiment commencer. Elle ne compte pas."); if (P === p) aller('accueil'); return;
  }
  const res = !gagnant ? 0 : gagnant === p.moi ? 1 : -1;
  const titre = res > 0 ? (fin === 'mat' ? 'Échec et mat, bravo !' : `Victoire ${fin === 'départ' ? '!' : (POURQUOI[fin] || '') + ' !'}`) : res < 0 ? (fin === 'mat' ? 'Échec et mat' : `Partie perdue ${POURQUOI[fin] || ''}`) : 'Partie nulle';
  etat(titre);
  let elo = p.mode === 'ordi' ? terminerOrdi(p, gagnant) : null;
  const e = {id: p.id || 'ordi-' + Date.now(), date: Date.now(), source: p.mode === 'ordi' ? 'Ordinateur' : 'Lichess', blanc: p.moi === 'w' ? moi : p.adv, noir: p.moi === 'b' ? moi : p.adv,
    eloB: parseInt(p.moi === 'w' ? p.moiElo : p.advElo) || undefined, eloN: parseInt(p.moi === 'b' ? p.moiElo : p.advElo) || undefined, moi: p.moi, suite: p.mode === 'ordi' ? {niv: p.niv, cadence: p.temps ? {limite: p.limite, inc: p.inc} : null} : p.advId ? {adv: p.advId, nom: p.adv, limite: p.limite, inc: p.inc, classee: p.classee} : undefined, res: res === 0 ? '1/2-1/2' : gagnant === 'w' ? '1-0' : '0-1', fin, coups, elo};
  ouvertureDe(e); const g = ajouterPartie(e);
  $('f-titre').textContent = titre;
  $('f-texte').textContent = res > 0 ? 'Tu peux être fier de cette partie.' : res < 0 ? 'Il y a sûrement de bons coups à toi là-dedans. On regarde ensemble ?' : `${maj(POURQUOI[fin] || 'match nul')}. Joli combat.`;
  const montrerElo = () => $('f-elo').textContent = g.elo ? `${p.mode === 'ordi' ? 'Niveau estimé : ' : ''}${g.elo[0]} → ${g.elo[1]} (${g.elo[1] < g.elo[0] ? '−' : '+'}${Math.abs(g.elo[1] - g.elo[0])})` : '';
  montrerElo();
  if (p.mode === 'ligne') (async () => {
    for (let i = 0; i < 3 && p.classee; i++) { /* Lichess calcule le classement juste après la fin. */
      await pause(1000 + i * 1500);
      try { const j = (await lichess.bilanElo(p.id))[p.moi === 'w' ? 'white' : 'black']; if (j.ratingDiff != null) { g.elo = [j.rating, j.rating + j.ratingDiff]; sauverParties(); montrerElo(); break; } } catch {}
    }
    try { await lichess.actualiser(); } catch {} if (!$('accueil').hidden) accueil();
  })();
  $('f-ouv').textContent = g.ouv || ''; $('f-revanche').textContent = p.mode === 'ordi' ? 'Rejouer' : 'Revanche'; $('f-revanche').hidden = !g.suite; $('f-autre').hidden = p.mode !== 'ligne'; p.fini = g; annoncerRevanche();
  await pause(fin === 'mat' ? 1300 : 400);
  if (P !== p) return;
  const r = await demander('d-fin');
  if (P !== p) return; /* une nouvelle partie a commencé entre-temps */
  if (r === 'revanche') return revanche(g, p.revanche);
  if (r === 'autre') { aller('accueil'); return !estBlitz(p.limite, p.inc) && p.limite % 60 === 0 ? chercherPartie({limite: p.limite, inc: p.inc, classee: p.classee}) : nouvellePartie(); }
  r === 'bilan' ? ouvrirBilan(g) : aller('accueil');
}

/* ---------- Rejouer, revanche ---------- */
/* Les couleurs s'inversent. defi : la revanche déjà proposée par l'adversaire. */
async function revanche(g, defi) {
  const s = g.suite;
  if (s.niv) { if (stock.lire('encours', null)) return $('b-ordi').click(); return jouerOrdi(s.niv, autre(g.moi), [], false, s.cadence); }
  if (!lichess.jeton) return connexion();
  aller('accueil');
  if (defi) { try { await lichess.repondreDefi(defi, true); return; } catch { /* expirée : on en propose une */ } }
  return chercherPartie({ami: s.adv, nom: s.nom, limite: s.limite, inc: s.inc, classee: s.classee, couleur: g.moi === 'w' ? 'black' : 'white', revanche: true});
}
/* L'adversaire propose une revanche pendant que la fenêtre de fin est affichée, ou juste avant. */
function annoncerRevanche() {
  if (!P?.fini || P.mode !== 'ligne') return;
  $('f-propose').textContent = P.revanche ? `${P.adv} te propose une revanche !` : ''; $('f-revanche').textContent = P.revanche ? 'Accepter la revanche' : 'Revanche';
}

$('abandon').onclick = async () => {
  const p = P; if (!p || p.finie || await demander('d-abandon') !== 'ok' || P !== p || p.finie) return;
  if (p.mode === 'ordi') return terminer(autre(p.moi), 'abandon');
  try { await lichess.action(p.id, p.jeu.history().length < 2 ? 'abort' : 'resign'); } catch { etat("Ça n'a pas marché, réessaie."); }
};
$('nulle').onclick = async () => {
  const p = P; if (!p || p.finie) return;
  if (p.mode === 'ordi') {
    moteur.arreter(); p.aide = true; if (p.temps) { p.temps = tempsActuels(p); p.depuis = performance.now(); }
    if (p.jeu.turn() === p.moi) p.jeu.undo(); p.jeu.undo();
    dessiner(); sauverOrdi(); if (p.jeu.turn() !== p.moi) repondre(); return;
  }
  try { await lichess.action(p.id, 'draw/yes'); etat('Nulle proposée. Tu peux continuer à jouer.'); } catch { etat("Ça n'a pas marché, réessaie."); }
};
