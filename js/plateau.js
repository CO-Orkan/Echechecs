/* L'échiquier : affichage, animations, toucher et glisser. */
'use strict';
const xy = c => [c.charCodeAt(0) - 97, 8 - c[1]];

class Plateau {
  constructor(el, jouer) {
    this.el = el; this.jouer = jouer; this.pieces = new Map(); this.marques = []; this.sel = null; this.jeu = null;
    el.classList.toggle('fixe', !jouer);
    this.orienter('w');
    if (jouer) this.ecouter();
  }
  /* camp : la couleur affichée en bas, et la seule que l'on peut jouer. */
  orienter(camp) {
    if (this.camp === camp) return;
    this.camp = camp; this.el.querySelectorAll('.coord').forEach(e => e.remove());
    for (let i = 0; i < 8; i++) {
      const k = camp === 'w' ? i : 7 - i;
      this.coord('abcdefgh'[k], `left:${i*12.5 + 10}%;top:97.4%`, i % 2);
      this.coord(8 - k, `left:.6%;top:${i*12.5 + .7}%`, i % 2 === 0);
    }
    for (const [c, p] of this.pieces) this.placer(p.el, c);
  }
  xy(c) { const [x, y] = xy(c); return this.camp === 'w' ? [x, y] : [7 - x, 7 - y]; }
  placer(el, c) { const [x, y] = this.xy(c); el.style.transform = `translate(${x*100}%,${y*100}%)`; }
  coord(t, style, clair) { const s = document.createElement('span'); s.className = 'coord' + (clair ? ' surclair' : ''); s.textContent = t; s.style.cssText = style; this.el.append(s); }
  /* Affiche une position ; les pièces qui changent de case glissent vers la nouvelle. */
  afficher(fen, {trace = [], fleches = []} = {}) {
    const voulu = new Map();
    fen.split(' ')[0].split('/').forEach((r, y) => { let x = 0; for (const c of r) { if (+c) x += +c; else voulu.set('abcdefgh'[x++] + (8 - y), (c < 'a' ? 'w' : 'b') + c.toUpperCase()); } });
    const libres = [], neuf = new Map();
    for (const [c, p] of this.pieces) voulu.get(c) === p.type ? neuf.set(c, p) : libres.push([c, p]);
    for (const [c, type] of voulu) {
      if (neuf.has(c)) continue;
      const i = libres.findIndex(([, p]) => p.type === type);
      let p;
      if (i >= 0) p = libres.splice(i, 1)[0][1];
      else { p = {type, el: document.createElement('div')}; p.el.className = 'piece ' + (type[0] === 'w' ? 'blanc' : 'noir'); p.el.dataset.type = type; p.el.style.backgroundImage = `url(${imagePiece(type)})`; this.el.append(p.el); }
      this.placer(p.el, c); neuf.set(c, p);
    }
    libres.forEach(([, p]) => p.el.remove());
    this.pieces = neuf; if (this.fen !== fen) this.sel = null; this.trace = trace; this.fen = fen;
    this.marquer(); this.flecher(fleches);
    this.el.setAttribute('role', 'img'); this.el.setAttribute('aria-label', 'Échiquier' + (trace[1] ? `, dernier coup vers ${trace[1]}` : ''));
  }
  marque(c, cl) { const d = document.createElement('div'); d.className = cl; this.placer(d, c); this.el.prepend(d); this.marques.push(d); }
  marquer() {
    this.marques.forEach(d => d.remove()); this.marques = [];
    if (!this.jeu) this.sel = null;
    if (this.sel) for (const m of this.jeu.moves({square: this.sel, verbose: true})) this.marque(m.to, 'cible' + (m.captured ? ' pleine' : ''));
    if (this.sel) this.marque(this.sel, 'choisie');
    const g = new Chess(this.fen);
    if (g.in_check()) for (const [c, p] of this.pieces) if (p.type === g.turn() + 'K') this.marque(c, 'echec');
    (this.trace || []).forEach(c => this.marque(c, 'trace'));
  }
  flecher(liste) {
    this.el.querySelector('.fleches')?.remove();
    if (!liste.length) return;
    const t = liste.map(([a, b, genre]) => {
      const coul = `var(--${genre === 'mieux' ? 'mieux' : 'joue'})`;
      const [x1, y1] = this.xy(a).map(v => v + .5), [x2, y2] = this.xy(b).map(v => v + .5), l = Math.hypot(x2-x1, y2-y1), u = (x2-x1)/l, v = (y2-y1)/l, bx = x2 - u*.38, by = y2 - v*.38;
      return `<g style="fill:${coul};stroke:${coul}" opacity=".88"><path d="M${x1} ${y1}L${bx} ${by}" stroke-width=".17" stroke-linecap="round"/><path stroke="none" d="M${x2} ${y2}L${bx - v*.25} ${by + u*.25}L${bx + v*.25} ${by - u*.25}Z"/></g>`;
    }).join('');
    this.el.insertAdjacentHTML('beforeend', `<svg class="fleches" viewBox="0 0 8 8">${t}</svg>`);
  }
  /* Toucher puis toucher, ou glisser-déposer. */
  ecouter() {
    const caseDe = e => { const r = this.el.getBoundingClientRect(); let x = Math.floor((e.clientX - r.left)/r.width*8), y = Math.floor((e.clientY - r.top)/r.height*8); if (this.camp === 'b') { x = 7 - x; y = 7 - y; } return x < 0 || y < 0 || x > 7 || y > 7 ? null : 'abcdefgh'[x] + (8 - y); };
    let glisse = null;
    const lacher = () => { if (glisse) { glisse.p.el.classList.remove('prise'); this.placer(glisse.p.el, glisse.c); glisse = null; } };
    this.el.addEventListener('pointerdown', e => {
      if (!this.jeu || this.jeu.turn() !== this.camp || !e.isPrimary || e.button) return;
      const c = caseDe(e), p = this.pieces.get(c);
      if (this.sel && this.tenter(this.sel, c)) return;
      if (p && p.type[0] === this.camp) { const deja = this.sel === c; this.sel = c; this.marquer(); glisse = {c, p, deja, x: e.clientX, y: e.clientY}; this.el.setPointerCapture(e.pointerId); }
      else { this.sel = null; this.marquer(); }
    });
    this.el.addEventListener('pointermove', e => {
      if (!glisse || (!glisse.bouge && Math.hypot(e.clientX - glisse.x, e.clientY - glisse.y) < 5)) return;
      glisse.bouge = true; const r = this.el.getBoundingClientRect(), t = r.width/8;
      glisse.p.el.classList.add('prise');
      glisse.p.el.style.transform = `translate(${e.clientX - r.left - t/2}px,${e.clientY - r.top - t/2}px) scale(1.12)`;
    });
    this.el.addEventListener('pointerup', e => {
      if (!glisse) return;
      const {c, bouge, deja} = glisse, vers = caseDe(e); lacher();
      if (bouge) { if (vers && vers !== c) this.tenter(c, vers); } else if (deja) { this.sel = null; this.marquer(); }
    });
    this.el.addEventListener('pointercancel', lacher);
  }
  tenter(de, vers) {
    if (!vers || !this.jeu.moves({square: de, verbose: true}).some(m => m.to === vers)) return false;
    this.jouer(de, vers, this.jeu.moves({square: de, verbose: true}).some(m => m.to === vers && m.promotion)); return true;
  }
}

