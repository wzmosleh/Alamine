# Relatix

Relatix est une application pour maîtriser les **nombres relatifs** en 1ère année de collège (élèves de 11-12 ans).

Tout est dans un seul fichier : `index.html`. Il suffit de l'ouvrir dans un navigateur, même sans internet.

## Les activités

1. **J'apprends** : la leçon en 11 étapes, avec un thermomètre, une droite graduée et des curseurs pour essayer. Elle couvre : nombres négatifs, droite graduée et abscisse (A(−1) ou x<sub>A</sub> = −1), opposé, comparaison et rangement, addition, soustraction, suppression des parenthèses et des crochets, distance entre deux points, multiplication et division.
2. **Je m'entraîne** : 18 questions, de facile à difficile, dont des rangements dans l'ordre croissant ou décroissant. Un bouton « Aide » donne une piste, puis une explication s'affiche après chaque réponse.
3. **Le défi** : 10 questions et 3 cœurs. Un chrono peut être ajouté.
4. **La course** : 1 minute pour répondre au plus de questions possible.
5. **Mes récompenses** : le niveau, les étoiles et 13 badges. Les résultats sont gardés sur l'appareil.

Le bouton « Agrandir » grossit le texte pour l'afficher au tableau. Le bouton « Mode nuit » change les couleurs.

## Modifier l'application

- Réglages (étoiles, nombre de cœurs, durée de la course, messages) : objet `SETTINGS` au début du script.
- Questions : objet `MAKE`, puis les listes `PRACTICE`, `CHALLENGE` et `RACE`.
- Étapes de la leçon : liste `STEPS`.
- Badges : liste `BADGES`.
- Couleurs : variables au début du CSS (`:root`).
