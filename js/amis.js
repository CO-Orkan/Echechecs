/* Amis Lichess : liste, présence en direct, ajout et défi. */
'use strict';
let amis = null, suiviAmis = null;
async function afficherAmis() {
  clearInterval(suiviAmis); amis = null; $('liste-amis').innerHTML = ''; $('b-ajouter-ami').hidden = true; $('b-autoriser').hidden = true;
  const dire = (t, bouton) => { $('etat-amis').textContent = t; if (bouton) { $('b-autoriser').textContent = bouton; $('b-autoriser').hidden = false; } };
  if (!lichess.jeton) return dire('Connecte-toi à Lichess pour retrouver tes amis et les défier.', 'Se connecter à Lichess');
  dire('On cherche tes amis…');
  try { const l = await lichess.listerAmis(); if ($('amis').hidden) return; amis = l; }
  catch (e) {
    if (e.statut === 401) lichess.oublier();
    if (e.statut === 401 || e.statut === 403) return dire("Il manque une autorisation : Lichess doit t'accorder l'accès à ta liste d'amis. C'est à faire une seule fois.", 'Autoriser');
    return dire('Lichess ne répond pas. Vérifie ta connexion Internet.', 'Réessayer');
  }
  $('b-ajouter-ami').hidden = false; dessinerAmis(); await actualiserPresence();
  clearInterval(suiviAmis); if (!$('amis').hidden) suiviAmis = setInterval(() => { if ($('amis').hidden) clearInterval(suiviAmis); else if (!document.hidden) actualiserPresence(); }, 15000);
}
async function actualiserPresence() {
  if (!amis?.length) return;
  try { const s = await lichess.presence(amis.map(a => a.id)); for (const a of amis) { const x = s.get(a.id); a.enLigne = !!x?.online; a.joue = !!x?.playing; } } catch { return; }
  if (!$('amis').hidden) dessinerAmis();
}
function dessinerAmis() {
  const n = amis.filter(a => a.enLigne).length, z = $('liste-amis'), focus = document.activeElement?.dataset.ami;
  $('etat-amis').textContent = !amis.length ? "Tu n'as pas encore d'ami sur Lichess. Ajoute-en un avec son pseudo." : n ? `${n} ami${n > 1 ? 's' : ''} en ligne.` : "Personne n'est en ligne pour l'instant.";
  z.innerHTML = '';
  for (const a of [...amis].sort((x, y) => (y.enLigne || 0) - (x.enLigne || 0) || x.nom.localeCompare(y.nom))) {
    const l = document.createElement('div'); l.className = 'ligne ami' + (a.enLigne ? ' present' : '');
    l.innerHTML = '<i></i><span><b></b><small></small></span><button>Défier</button>';
    l.querySelector('i').textContent = a.joue ? 'En partie' : a.enLigne ? 'En ligne' : 'Absent';
    l.querySelector('b').textContent = a.nom; const s = l.querySelector('small'); s.className = 'elo'; s.textContent = a.elo ? `${a.elo} en Rapide` : 'Pas encore classé en Rapide';
    const b = l.querySelector('button'); b.dataset.ami = a.id; b.setAttribute('aria-label', 'Défier ' + a.nom); b.disabled = !a.enLigne || a.joue; b.onclick = () => nouvellePartie(a.nom);
    z.append(l); if (focus === a.id) b.focus({preventScroll: true});
  }
}
$('b-autoriser').onclick = () => { if ($('b-autoriser').textContent === 'Réessayer') return afficherAmis(); lichess.jeton ? lichess.connecter('amis') : connexion('amis'); };
$('b-ajouter-ami').onclick = async () => {
  $('nouvel-ami').value = ''; if (await demander('d-ami') !== 'ok') return;
  const nom = $('nouvel-ami').value.trim(); if (!nom) return;
  if (nom.toLowerCase() === lichess.compte?.id) return informer("C'est toi !", "Écris le pseudo d'un autre joueur.");
  try { await lichess.suivre(nom); }
  catch (e) { return informer('Ami non ajouté', e.statut === 404 || e.statut === 400 ? `Aucun joueur Lichess ne s'appelle ${nom}.` : `Lichess n'a pas pu l'ajouter. Réessaie plus tard. (Détail : ${e.statut || ''} ${e.message})`); }
  await afficherAmis();
  if (amis && !amis.some(a => a.id === nom.toLowerCase())) informer('Ami non trouvé', `${nom} n'apparaît pas dans ta liste. Vérifie l'orthographe de son pseudo.`);
};
