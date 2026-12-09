# RelatiX

RelatiX est un jeu pour apprendre les **nombres relatifs** en 1APIC (élèves de 11-12 ans).

Idée et conception : R-MOSLEH · Direction Laâyoune.

Tout est dans un seul fichier : `index.html`. Il suffit de l'ouvrir dans un navigateur, même sans internet.

## Les activités

1. **J'apprends** : la leçon en 11 étapes, avec un thermomètre, une droite graduée et des curseurs pour essayer. Elle couvre : nombres négatifs, droite graduée (origine, unité de longueur, sens) et abscisse (A(−1) ou x<sub>A</sub> = −1), opposé, comparaison et rangement, addition, soustraction, suppression des parenthèses et des crochets (les signes qui changent sont surlignés), distance entre deux points, multiplication et division.
2. **Je m'entraîne** : 18 questions, de facile à difficile, avec **2 essais** par question avant la correction, dont des rangements dans l'ordre croissant ou décroissant. Un bouton « Aide » donne une piste, puis une explication s'affiche après chaque réponse.
3. **Le défi** : 10 questions et 3 cœurs. Un chrono peut être ajouté.
4. **La course** : 1 minute pour répondre au plus de questions possible.
5. **Mes trésors** : le niveau, les étoiles et 13 badges. Les résultats sont gardés sur l'appareil.

Signo, la mascotte, guide l'élève : il donne un conseil à chaque étape et réagit à chaque réponse. Chaque monde rapporte jusqu'à 3 étoiles. Le bouton « Son » active ou coupe les petits sons du jeu.

## Le design : le cahier de l'élève

L'application ressemble à un cahier de maths : papier à grands carreaux (Seyès) avec la marge rouge, texte à l'encre bleue, corrections au stylo rouge et vert, signes qui changent passés au surligneur, mondes en post-it, droite graduée posée sur une règle transparente. L'élève écrit son prénom sur l'étiquette du cahier.

Le bouton « Tableau » transforme la page en tableau vert à la craie, pour la projection en classe. Le bouton « Agrandir » grossit le texte.

Polices : Lexend (conçue pour faciliter la lecture) et Kalam (écriture à la main), chargées depuis Google Fonts. Sans internet, le navigateur utilise des polices de remplacement.

## Modifier l'application

- Réglages (étoiles, nombre de cœurs, durée de la course, messages) : objet `SETTINGS` au début du script.
- Questions : objet `MAKE`, puis les listes `PRACTICE`, `CHALLENGE` et `RACE`.
- Étapes de la leçon : liste `STEPS`.
- Badges : liste `BADGES`.
- Couleurs : variables au début du CSS (`:root`).

## Suivi des élèves par le professeur

RelatiX peut envoyer la classe, le code personnel et les résultats de chaque élève dans un tableau Google Sheets du professeur, avec un code de vérification contre les faux scores. Mode d'emploi : `outils/LISEZ-MOI-suivi.md` (script prêt à l'emploi : `outils/creer-formulaire-relatix.gs`).

## Algonote

Le dossier `algonote/` contient un autre outil, Algonote : un cahier où l'on écrit des algorithmes en pseudo-code et où on les exécute ligne par ligne. Il s'ouvre avec `algonote/index.html`. Mode d'emploi : `algonote/README.md`.
