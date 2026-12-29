/* Lichess : connexion (OAuth + PKCE), recherche d'adversaire, défis, partie en direct.
   Documentation : https://lichess.org/api (Board API). Aucune aide du moteur pendant ces parties. */
'use strict';
const LICHESS = 'https://lichess.org';
const lichess = {
  jeton: stock.lire('jeton', null), compte: stock.lire('compte', null),
  async appel(chemin, {corps, ...o} = {}) {
    const r = await fetch(LICHESS + chemin, {signal: AbortSignal.timeout(15000), ...o, method: o.method || (corps ? 'POST' : 'GET'), body: corps && new URLSearchParams(corps), headers: {Accept: 'application/json', ...(this.jeton && {Authorization: 'Bearer ' + this.jeton}), ...o.headers}});
    if (!/^\/api\/(stream\/event|users\/status)/.test(chemin) || !r.ok) noter(`${o.method || (corps ? 'POST' : 'GET')} ${chemin.split('?')[0]} : ${r.status}`);
    if (r.ok) return r;
    let detail = ''; try { const j = await r.json(); detail = typeof j.error === 'string' ? j.error : ''; } catch {}
    throw Object.assign(new Error(detail || 'Lichess ' + r.status), {statut: r.status});
  },
  /* apres : écran à rouvrir au retour. */
  async connecter(apres) {
    const b64 = t => btoa(String.fromCharCode(...new Uint8Array(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const secret = b64(crypto.getRandomValues(new Uint8Array(48))), etat = b64(crypto.getRandomValues(new Uint8Array(16)));
    noter(`Départ vers Lichess, clé gardée : ${stock.ecrire('oauth', {secret, etat, apres}) ? 'oui' : 'NON'}`);
    const defi = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret)));
    location.href = LICHESS + '/oauth?' + new URLSearchParams({response_type: 'code', client_id: 'gambit', redirect_uri: this.retour(), code_challenge_method: 'S256', code_challenge: defi, scope: 'board:play challenge:read challenge:write follow:read follow:write', state: etat});
  },
  retour: () => location.origin + location.pathname,
  /* Au retour de Lichess. Rend true si on vient de se connecter. */
  async finirConnexion() {
    const q = new URLSearchParams(location.search); if (!q.has('state')) return false;
    const o = stock.lire('oauth', null); stock.effacer('oauth'); history.replaceState(null, '', location.pathname);
    noter(`Retour de Lichess : code ${q.has('code') ? 'reçu' : 'absent'}, clé ${o ? 'retrouvée' : 'PERDUE'}, état ${o && q.get('state') === o.etat ? 'valide' : 'DIFFÉRENT'}${q.has('error') ? ', erreur ' + q.get('error') : ''}`);
    if (q.has('error') && q.get('error') !== 'access_denied') throw new Error(q.get('error_description') || q.get('error'));
    if (!q.has('code') || !o || q.get('state') !== o.etat) return false;
    const ancien = this.jeton; this.jeton = null; let r;
    try { r = await (await this.appel('/api/token', {corps: {grant_type: 'authorization_code', code: q.get('code'), code_verifier: o.secret, redirect_uri: this.retour(), client_id: 'gambit'}})).json(); } catch (e) { this.jeton = ancien; throw e; }
    if (ancien) this.appel('/api/token', {method: 'DELETE', headers: {Authorization: 'Bearer ' + ancien}}).catch(() => {});
    this.jeton = r.access_token; stock.ecrire('jeton', this.jeton);
    /* La connexion est acquise : si le profil tarde, on le redemandera plus tard. */
    try { await this.actualiser(); } catch {}
    return o.apres || 'jouer';
  },
  oublier() { this.jeton = this.compte = null; stock.effacer('jeton'); stock.effacer('compte'); this.ecoute?.abort(); },
  async deconnecter() { try { await this.appel('/api/token', {method: 'DELETE'}); } catch {} this.oublier(); },
  async actualiser() {
    const c = await (await this.appel('/api/account')).json(), r = c.perfs?.rapid || {}, z = c.perfs?.blitz;
    let courbe = [];
    try { const h = await (await this.appel(`/api/user/${c.id}/rating-history`)).json(); courbe = (h.find(x => x.name === 'Rapid')?.points || []).map(p => p[3]); } catch {}
    this.compte = {id: c.id, nom: c.username, elo: r.rating ?? 1500, incertain: r.prov ?? !r.games, parties: r.games || 0, blitz: z?.games ? {elo: z.rating, incertain: !!z.prov} : null, courbe: courbe.slice(-40), record: Math.max(r.rating || 0, ...courbe)};
    stock.ecrire('compte', this.compte);
  },
  /* Lit un flux Lichess : un objet JSON par ligne, des lignes vides pour garder la connexion. */
  async flux(chemin, surObjet, o = {}) {
    const lecteur = (await this.appel(chemin, {signal: null, ...o, headers: {Accept: 'application/x-ndjson'}})).body.getReader(), d = new TextDecoder();
    for (let reste = ''; ;) {
      const {done, value} = await lecteur.read(); if (done) return;
      const l = (reste + d.decode(value, {stream: true})).split('\n'); reste = l.pop();
      for (const x of l) if (x.trim()) surObjet(JSON.parse(x));
    }
  },
  /* Écoute permanente : parties qui commencent, défis reçus. Se reconnecte toute seule. */
  async ecouter(surEvenement) {
    this.ecoute?.abort(); const a = this.ecoute = new AbortController();
    for (let attente = 2000; this.jeton && !a.signal.aborted;) {
      try { await this.flux('/api/stream/event', e => { attente = 2000; surEvenement(e); }, {signal: a.signal}); }
      catch (e) { if (a.signal.aborted) return; noter('Écoute coupée : ' + e.message); if (e.statut === 401) { this.oublier(); surEvenement({type: 'deconnecte'}); return; } if (e.statut === 429) attente = 60000; }
      await pause(attente); attente = Math.min(attente * 2, 30000);
    }
  },
  chercher: (min, inc, classee, signal) => lichess.flux('/api/board/seek', () => {}, {signal, corps: {rated: classee, time: min, increment: inc}}),
  /* limite : en secondes. couleur : la mienne. */
  defier: (nom, limite, inc, classee, couleur, signal, surObjet) => lichess.flux('/api/challenge/' + encodeURIComponent(nom), surObjet, {signal, corps: {rated: classee, 'clock.limit': limite, 'clock.increment': inc, color: couleur || 'random', keepAliveStream: true}}),
  async listerAmis() {
    const l = []; await this.flux('/api/rel/following', u => { if (!u.disabled) l.push({id: u.id, nom: u.username, elo: u.perfs?.rapid?.games ? u.perfs.rapid.rating : null}); }, {signal: AbortSignal.timeout(20000)});
    return l;
  },
  async presence(ids) {
    const m = new Map(); for (let i = 0; i < ids.length; i += 100) for (const u of await (await this.appel('/api/users/status?ids=' + ids.slice(i, i + 100).join(','))).json()) m.set(u.id, u);
    return m;
  },
  suivre: nom => lichess.appel('/api/rel/follow/' + encodeURIComponent(nom), {method: 'POST'}),
  repondreDefi: (id, oui) => lichess.appel(`/api/challenge/${id}/${oui ? 'accept' : 'decline'}`, {method: 'POST'}),
  action: (id, quoi) => lichess.appel(`/api/board/game/${id}/${quoi}`, {method: 'POST'}),
  ecrire: (id, text) => lichess.appel(`/api/board/game/${id}/chat`, {corps: {room: 'player', text}}),
  async bilanElo(id) { return (await (await lichess.appel(`/game/export/${id}?moves=false`)).json()).players; },
};
