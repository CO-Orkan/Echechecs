/* Thème graphique, appliqué avant l'affichage de la page pour éviter un changement de couleur visible. */
'use strict';
const THEMES = {moderne: {barre: '#2c4a3b', pieces: 'pieces/'}, unlock: {barre: '#05050a', pieces: 'pieces/unlock/'}, contemporain: {barre: '#eceff2', pieces: 'pieces/contemporain/'}};
let theme = 'moderne';
const imagePiece = type => `${THEMES[theme].pieces}${type}.svg`;
function appliquerTheme(nom) {
  theme = THEMES[nom] ? nom : 'moderne';
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name=theme-color]').content = THEMES[theme].barre;
  document.querySelectorAll('img[src*="pieces/"]').forEach(i => i.src = imagePiece(i.src.slice(-6, -4)));
  document.querySelectorAll('.piece').forEach(p => p.style.backgroundImage = `url(${imagePiece(p.dataset.type)})`);
}
/* Options de confort : texte, contraste, animations. */
function appliquerConfort(c) {
  const d = document.documentElement.dataset; d.texte = c?.texte || 'normal';
  for (const k of ['contraste', 'calme']) c?.[k] ? d[k] = '' : delete d[k];
}
try { appliquerConfort(JSON.parse(localStorage.getItem('el-reglages'))?.confort); } catch {}
try { appliquerTheme(JSON.parse(localStorage.getItem('el-reglages'))?.theme); } catch { appliquerTheme(); }
document.addEventListener('DOMContentLoaded', () => appliquerTheme(theme));
