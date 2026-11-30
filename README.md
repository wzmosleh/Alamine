# 🚀 Mission Relatifs

Application pédagogique interactive en **un seul fichier** (`index.html`) sur **les nombres relatifs**, pour des élèves de **1ère année collège**, dans un univers spatial.

Ouvrez simplement `index.html` dans un navigateur : aucune installation, aucune connexion requise.

## Les 5 modules

| Module | Contenu |
|---|---|
| 🔭 **Découverte** | 7 étapes avec simulations : thermomètre, droite graduée avec mini-défi, opposés et distance à zéro, comparaison, fusée qui additionne et soustrait, synthèse des règles |
| 🎯 **Entraînement** | 12 questions progressives (★ à ★★★), bouton **Indice**, correction détaillée pas à pas |
| 🛰️ **Mission** | 10 questions variées (choix multiple, saisie, nombre manquant, problèmes), 3 vies, points, énergie de la station, chronomètre optionnel avec bonus |
| ⚡ **Sprint** | 60 s de questions rapides, score, série 🔥 avec bonus |
| 🏅 **Badges** | Niveau / XP, statistiques, 13 badges, réinitialisation — sauvegarde dans `localStorage` |

Le bouton 🔍 agrandit le texte pour la projection en classe, et 🌓 bascule entre thème sombre et thème clair.

## Adapter rapidement

- **Textes, titre, public, messages d'encouragement, XP** : objet `CONFIG` en haut du script.
- **Questions** : objet `GEN` (un générateur par type de question), puis `TRAINING_PLAN`, `MISSION_PLAN` et `SPRINT_GENS`.
- **Étapes de la découverte** : tableau `STEPS`.
- **Badges** : tableau `BADGES` (chaque badge a une condition `test(state)`).
- **Couleurs** : variables CSS dans `:root` (thème sombre) et `:root[data-theme="light"]` (thème clair).
