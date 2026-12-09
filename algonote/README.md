# Algonote

Algonote est un cahier d'algorithmes. On y écrit un algorithme en pseudo-code français, comme sur papier, puis on le fait tourner pour voir ce qu'il fait, ligne par ligne.

Il suffit d'ouvrir `index.html` dans un navigateur. Pas d'installation, pas besoin d'internet. Le dossier peut aussi être mis en ligne tel quel (GitHub Pages ou n'importe quel hébergement de pages).

Idée et conception : R-MOSLEH.

## Ce qu'on peut faire

- **Exécuter** lance l'algorithme. La vitesse peut être réduite pour suivre la ligne surlignée.
- **Pas à pas** avance d'une instruction à chaque clic. Les variables changent sous vos yeux, à droite.
- Un clic sur un numéro de ligne pose un point d'arrêt : l'exécution s'arrête avant cette ligne.
- Quand l'algorithme fait `Lire(x)`, il attend qu'on tape la valeur sous l'écran. Si on tape `abc` pour un Entier, il redemande.
- L'onglet **Tableau de suivi** reprend le tableau qu'on fait à la main : une ligne par instruction, avec la valeur de chaque variable.
- En cas d'erreur, la ligne passe en rose et le message dit quoi corriger, par exemple : « Il manque « Alors » après la condition du « Si » ».
- A+ agrandit le texte pour le vidéoprojecteur. Partager copie un lien qui contient l'algorithme.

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
- `js/ui.js` gère la page.
- `js/examples.js` contient les exemples. On peut en ajouter facilement.

Ce sont des scripts ordinaires, pas des modules `import`/`export` : avec des modules, la page ne s'ouvrirait plus par un simple double-clic.

Polices : Atkinson Hyperlegible (Braille Institute) et Courier Prime, sous licence SIL Open Font License, rangées dans `fonts/`. Sous Windows, l'interface utilise Segoe UI, la police du système.

Pour vérifier le langage après une modification : `node algonote/tests/run-tests.js`
