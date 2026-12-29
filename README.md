<img src="icones/logo.svg" width="120" alt="">

# Gambit

Jouer aux échecs et comprendre ses parties, en français, gratuitement et sans publicité. Sur PC et sur Android.

- **Jouer en ligne** contre de vrais joueurs, avec un compte [Lichess](https://lichess.org) gratuit.
- **Jouer contre l'ordinateur**, à cinq niveaux, avec ou sans pendule, même sans Internet.
- **Revoir ses parties** : les siennes, celles de Chess.com (avec le pseudo) ou n'importe quel PGN.
- **Comprendre** : un bilan expliqué avec des phrases, et des exercices tirés de ses propres erreurs.
- **Un problème par jour**, fourni par Lichess, et une page de progrès calculée sur l'appareil.
- **Des émotes** pendant la partie, sans chat libre.
- **Du confort** : grands textes, contraste renforcé, coups annoncés à voix haute, validation de chaque coup.

## Installer

Ouvre l'adresse de l'application dans Chrome ou Edge, puis touche « Installer ». Elle marche ensuite hors ligne.

Pour l'essayer depuis les sources, sous Windows, avec Python 3 : double-clique sur `lancer.bat`. Sur un autre système : `python3 outils/serveur.py`, puis ouvre http://localhost:8137/.

## Vie privée

Pas de serveur, pas de pistage. Les parties et les réglages restent sur l'appareil. L'application ne contacte que Lichess (jeu en ligne, problème du jour) et Chess.com (import), et seulement si on s'en sert.

## Jeu loyal

Stockfish est arrêté pendant les parties en ligne : toute aide y est interdite.

## Comment c'est fait

Du HTML, du CSS et du JavaScript, sans étape de construction. L'analyse est faite sur l'appareil par Stockfish, compilé en WebAssembly.

| Fichier | Rôle |
|---|---|
| `js/partie.js` | La partie en cours, contre l'ordinateur ou en ligne |
| `js/lichess.js` | Connexion et échanges avec Lichess |
| `js/moteur.js` | Stockfish et les niveaux de l'ordinateur |
| `js/relecture.js` | Bilan, exercices, import |
| `js/explications.js` | Les explications en français |
| `js/amis.js` | Les amis Lichess |
| `js/theme.js`, `themes.css` | Les trois thèmes graphiques |
| `js/plateau.js` | L'échiquier |
| `js/app.js` | Les écrans |
| `sw.js` | Le mode hors ligne |

## Licence

GPLv3 (voir `LICENSE`). Les éléments repris d'autres projets sont listés dans `LICENCES.txt`. Ce projet n'est affilié ni à Lichess, ni à Chess.com.
