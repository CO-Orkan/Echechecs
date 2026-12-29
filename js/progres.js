/* Mes progrès : ce qui va bien, calculé sur l'appareil à partir des parties enregistrées. */
'use strict';
const pluriel = (n, un, des) => `${n} ${n > 1 ? des || un + 's' : un}`;
function debutSemaine() { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); }
const partiesSemaine = () => { const s = debutSemaine(); return parties.filter(p => p.date >= s); };
function phraseSemaine() {
  const l = partiesSemaine(), v = l.filter(p => resultat(p) > 0).length;
  return v ? `${pluriel(v, 'victoire')} cette semaine` : l.length ? `${pluriel(l.length, 'partie')} cette semaine` : '';
}
function calculerProgres() {
  const c = [], mois = Date.now() - 30 * JOUR, ajout = (titre, valeur, texte, o = {}) => c.push({titre, valeur, texte, ...o});
  const s = partiesSemaine(), v = s.filter(p => resultat(p) > 0).length, trouves = problemes.length;
  if (s.length) ajout('Cette semaine', pluriel(v || s.length, v ? 'victoire' : 'partie'), v ? `Sur ${pluriel(s.length, 'partie jouée', 'parties jouées')}.` : 'Chaque partie jouée fait progresser.');
  /* Le classement : on compare au plus ancien des 30 derniers jours. */
  const blitz = p => !!p.suite?.adv && estBlitz(p.suite.limite, p.suite.inc);
  for (const [source, nom, court] of [['Lichess', 'En ligne, en Rapide', false], ['Lichess', 'En ligne, en Blitz', true], ['Ordinateur', "Contre l'ordinateur", false]]) {
    const l = parties.filter(p => p.source === source && blitz(p) === court && p.elo && p.date >= mois); if (l.length < 2) continue;
    const d = l[0].elo[1] - l.at(-1).elo[0]; ajout(nom, d > 0 ? `+${d} points` : String(l[0].elo[1]), d > 0 ? 'En un mois. Continue comme ça !' : 'Un classement monte et descend : ce qui compte, c\'est de comprendre ses parties.', {elo: 1});
  }
  const a = parties.filter(p => p.precision?.moi != null), moy = l => Math.round(l.reduce((t, p) => t + p.precision.moi, 0) / l.length);
  if (a.length >= 3) { const r = moy(a.slice(0, 10)), avant = a.length >= 16 ? moy(a.slice(10, 20)) : null; ajout('Ta précision', r + ' %', avant != null && r > avant ? `En hausse : tu étais à ${avant} % avant.` : `En moyenne sur ${a.length < 10 ? 'tes' : 'tes 10'} dernières parties analysées.`); }
  const belle = parties.filter(p => p.date >= mois && resultat(p) > 0 && p.precision?.moi != null && p.coups.length >= 20).sort((x, y) => y.precision.moi - x.precision.moi)[0];
  if (belle) ajout('Ta plus belle partie du mois', belle.precision.moi + ' %', `de précision, contre ${nomme(adversaire(belle))}.`, {partie: belle});
  const prise = parties.filter(p => resultat(p) > 0 && (p.moi === 'w' ? p.eloN : p.eloB)).sort((x, y) => (y.moi === 'w' ? y.eloN : y.eloB) - (x.moi === 'w' ? x.eloN : x.eloB))[0];
  if (prise) ajout('Ta plus belle victoire', String(prise.moi === 'w' ? prise.eloN : prise.eloB), `C'était le classement ${de(adversaire(prise))}.`, {partie: prise, elo: 1});
  const m = new Map();
  for (const p of parties) { const n = p.ouv && familleOuverture(p.ouv); if (!n) continue; const o = m.get(n) || {n, t: 0, g: 0}; o.t++; o.g += resultat(p) > 0 ? 1 : resultat(p) ? 0 : .5; m.set(n, o); }
  const ouv = [...m.values()].filter(o => o.t >= 2 && o.g / o.t >= .5).sort((x, y) => (y.g + 1) / (y.t + 2) - (x.g + 1) / (x.t + 2))[0];
  if (ouv) ajout('Ton ouverture fétiche', ouv.n, `${ouv.g === ouv.t ? 'Que des victoires' : `${Math.round(ouv.g / ouv.t * 100)} % de réussite`} en ${pluriel(ouv.t, 'partie')}.`, {long: 1});
  const su = exos.filter(e => e.boite >= 3).length; if (su) ajout('Erreurs corrigées', String(su), su > 1 ? 'Des positions que tu maîtrises maintenant.' : 'Une position que tu maîtrises maintenant.');
  if (trouves) { const seuls = problemes.filter(x => x.seul).length; ajout('Problèmes du jour', pluriel(trouves, 'trouvé'), seuls ? `Dont ${seuls} du premier coup.` : 'De mieux en mieux !'); }
  return c;
}
async function afficherProgres() {
  const dessiner = () => {
    const z = $('liste-progres'), l = calculerProgres(); z.innerHTML = '';
    $('pg-sous').textContent = l.length ? 'Ce que tes parties disent de toi.' : 'Joue quelques parties : tes progrès apparaîtront ici.';
    for (const c of l) {
      const d = document.createElement('section'); d.className = 'carte' + (c.elo ? ' elo' : '') + (c.long ? ' longue' : ''); d.innerHTML = '<h2></h2><strong></strong><p></p>';
      d.querySelector('h2').textContent = c.titre; d.querySelector('strong').textContent = c.valeur; d.querySelector('p').textContent = c.texte;
      if (c.partie) { const b = document.createElement('button'); b.textContent = 'La revoir'; b.onclick = () => ouvrirBilan(c.partie); d.append(b); }
      z.append(d);
    }
  };
  dessiner(); if (await nommerOuvertures() && !$('progres').hidden) dessiner();
}
/* Donne leur nom d'ouverture aux parties enregistrées avant cette nouveauté, par petits paquets. */
let nommage = null;
const nommerOuvertures = () => nommage ??= nommerTout().finally(() => nommage = null);
async function nommerTout() {
  let n = 0; for (const p of [...parties]) if (p.ouv == null) { ouvertureDe(p); if (++n % 5 === 0) await pause(0); }
  if (n) sauverParties(); return n;
}
