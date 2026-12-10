# Algonote

Algonote est un cahier d'algorithmes. On y écrit un algorithme en pseudo-code français, comme sur papier, puis on le fait tourner pour voir ce qu'il fait, ligne par ligne.

## Installer sur les PC d'une salle

`Installer-Algonote-1.0.exe` installe Algonote comme un logiciel : raccourci sur le Bureau et dans le menu Démarrer, désinstallation par « Ajouter ou supprimer des programmes ». Internet n'est pas nécessaire, ni pour l'installation ni pour l'utilisation.

Le raccourci ouvre Algonote dans sa propre fenêtre, sans barre d'adresse, grâce à Edge (présent sur Windows 10 et 11) ou à Chrome. S'il ne trouve aucun des deux, il ouvre le navigateur par défaut.

Sans installation : dézipper `Algonote-portable.zip` et double-cliquer sur `index.html`.

Pour fabriquer ces deux fichiers : `sh installateur/construire.sh` (il faut NSIS et zip).

Idée et conception : R-MOSLEH.

## Ce qu'on peut faire

- **Exécuter** lance l'algorithme. La vitesse peut être réduite pour suivre la ligne surlignée.
- **Pas à pas** avance d'une instruction à chaque clic. Les variables changent sous vos yeux, à droite.
- Un clic sur un numéro de ligne pose un point d'arrêt : l'exécution s'arrête avant cette ligne.
- Quand l'algorithme fait `Lire(x)`, il attend qu'on tape la valeur sous l'écran. Si on tape `abc` pour un Entier, il redemande.
- L'onglet **Tableau de suivi** reprend le tableau qu'on fait à la main : une ligne par instruction, avec la valeur de chaque variable.
- En cas d'erreur, la ligne fautive est soulignée en rouge, sans long message : l'élève relit et cherche seul. S'il bloque, le bouton **Voir un indice** explique la faute, par exemple : « Mot mal écrit : « Débu ». Vouliez-vous écrire « Début » ? »
- L'onglet **Mémoire** montre chaque variable comme une boîte qui porte son nom. En Pas à pas, une phrase raconte ce que la ligne vient de faire : « On lit a (5). Calcul : a - 7 = 5 - 7 = -2. On range -2 dans la boîte a. L'ancienne valeur, 5, est effacée. » La nouvelle valeur tombe dans sa boîte et l'ancienne reste barrée un instant. Une boîte lue s'allume en bleu et garde sa valeur. Un tableau est une rangée de casiers numérotés.
- Pour aller plus loin, le bouton **Octets** montre la même mémoire case par case : un Entier prend 4 octets, un Réel 8, un Caractère 1, chaque case a son adresse, en hexadécimal, en binaire ou en décimal.
- A+ agrandit le texte pour le vidéoprojecteur. Partager copie un lien qui contient l'algorithme.

## Les exemples

Le menu **Exemples** propose 15 algorithmes, du plus simple au plus long. Le dernier contient trois erreurs à corriger.

Le travail reste enregistré dans le navigateur d'un jour à l'autre. Le bouton Enregistrer télécharge un fichier `.algo`.

## Le langage

Majuscules et accents au choix : `si`, `Si` et `SI` sont lus pareil, comme `Debut` et `Début`. `Fin Si` ou `FinSi`, `Tant Que` ou `TantQue`, `Jusqu'à` ou `Jusqua` : tout passe. Pour l'affectation : `←`, `<-` ou `:=`.

```text
Algorithme Moyenne
Constantes
    N = 5
Variables
    a, b : Entier
    moy : Réel
    T : Tableau[1..N] de Entier
Début
    Lire(a, b)
    moy ← (a + b) / 2
    Si moy >= 10 Alors
        Écrire("Admis : ", moy)
    SinonSi moy >= 8 Alors
        Écrire("Rattrapage")
    Sinon
        Écrire("Ajourné")
    FinSi
Fin
```

Types : Entier, Réel, Chaîne, Caractère, Booléen, Tableau. Le type est contrôlé : on ne range pas 3.5 dans un Entier.

Boucles : `Pour i de 1 à n [pas p] Faire ... FinPour`, `TantQue ... Faire ... FinTantQue`, `Répéter ... Jusqu'à ...`. Choix multiple : `Selon x Faire ... FinSelon`.

Opérateurs : `+ - * /`, `div` et `mod`, `^`, `= <> < <= > >=`, `ET OU NON`. Fonctions : Abs, Racine, Carre, Puissance, Arrondi, Ent, Alea, Max, Min, Longueur, Majuscule, Minuscule, SousChaine, Car, Position, Chaine, Nombre.

Le bouton Mémo résume tout ça dans l'application.

## Les fichiers

- `js/lexer.js` découpe le texte en mots.
- `js/parser.js` construit l'arbre du programme et trouve les erreurs d'écriture.
- `js/interpreter.js` exécute l'arbre. C'est un générateur JavaScript (`function*`), ce qui permet le pas à pas et l'attente sur `Lire()`.
- `js/memoire.js` dessine la vue Mémoire (boîtes et octets).
- `js/ui.js` gère la page.
- `installateur/` contient le script de l'installateur Windows (NSIS) et l'icône.
- `js/examples.js` contient les exemples. On peut en ajouter facilement.

Ce sont des scripts ordinaires, pas des modules `import`/`export` : avec des modules, la page ne s'ouvrirait plus par un simple double-clic.

Polices : Atkinson Hyperlegible (Braille Institute) et Courier Prime, sous licence SIL Open Font License, rangées dans `fonts/`. Sous Windows, l'interface utilise Segoe UI, la police du système.

Pour vérifier le langage après une modification : `node algonote/tests/run-tests.js`
