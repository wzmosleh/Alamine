/* Algonote, exemples. Pour en ajouter un : copier un bloc { titre, code }. */
(function (root) {
  'use strict';
  const EXAMPLES = [
    {
      titre: '1. Bonjour',
      code: `Algorithme Bonjour
Variables
    prenom : Chaîne
Début
    Écrire("Quel est ton prénom ?")
    Lire(prenom)
    Écrire("Bonjour ", prenom, " !")
Fin`
    },
    {
      titre: '2. Somme de deux nombres',
      code: `Algorithme Somme
Variables
    a, b, s : Entier
Début
    Écrire("Entrez le premier nombre :")
    Lire(a)
    Écrire("Entrez le deuxième nombre :")
    Lire(b)
    s ← a + b
    Écrire("La somme est : ", s)
Fin`
    },
    {
      titre: '3. Échanger deux variables',
      code: `Algorithme Echange
Variables
    a, b, temp : Entier
Début
    a ← 5
    b ← 9
    Écrire("Avant : a = ", a, " et b = ", b)
    // On utilise une variable temporaire
    temp ← a
    a ← b
    b ← temp
    Écrire("Après : a = ", a, " et b = ", b)
Fin`
    },
    {
      titre: '4. Pair ou impair (Si)',
      code: `Algorithme PairImpair
Variables
    n : Entier
Début
    Écrire("Entrez un nombre entier :")
    Lire(n)
    Si n mod 2 = 0 Alors
        Écrire(n, " est pair")
    Sinon
        Écrire(n, " est impair")
    FinSi
Fin`
    },
    {
      titre: '5. Mention au bac (SinonSi)',
      code: `Algorithme Mention
Variables
    note : Réel
Début
    Écrire("Entrez la moyenne (sur 20) :")
    Lire(note)
    Si (note < 0) OU (note > 20) Alors
        Écrire("Note invalide")
    SinonSi note >= 16 Alors
        Écrire("Mention Très bien")
    SinonSi note >= 14 Alors
        Écrire("Mention Bien")
    SinonSi note >= 12 Alors
        Écrire("Mention Assez bien")
    SinonSi note >= 10 Alors
        Écrire("Admis")
    Sinon
        Écrire("Non admis")
    FinSi
Fin`
    },
    {
      titre: '6. Table de multiplication (Pour)',
      code: `Algorithme TableMultiplication
Variables
    n, i : Entier
Début
    Écrire("Quelle table ?")
    Lire(n)
    Pour i de 1 à 10 Faire
        Écrire(n, " x ", i, " = ", n * i)
    FinPour
Fin`
    },
    {
      titre: '7. Factorielle (Pour)',
      code: `Algorithme Factorielle
Variables
    n, i, f : Entier
Début
    Écrire("Entrez n :")
    Lire(n)
    f ← 1
    Pour i de 2 à n Faire
        f ← f * i
    FinPour
    Écrire(n, "! = ", f)
Fin`
    },
    {
      titre: '8. Moyenne de notes (TantQue)',
      code: `Algorithme MoyenneNotes
// On lit des notes jusqu'à ce que l'utilisateur tape -1
Variables
    note, somme : Réel
    nb : Entier
Début
    somme ← 0
    nb ← 0
    Écrire("Note (-1 pour terminer) :")
    Lire(note)
    TantQue note <> -1 Faire
        somme ← somme + note
        nb ← nb + 1
        Écrire("Note (-1 pour terminer) :")
        Lire(note)
    FinTantQue
    Si nb > 0 Alors
        Écrire("Moyenne de ", nb, " notes : ", somme / nb)
    Sinon
        Écrire("Aucune note saisie.")
    FinSi
Fin`
    },
    {
      titre: '9. Deviner un nombre (Répéter)',
      code: `Algorithme Devinette
Variables
    secret, essai, coups : Entier
Début
    secret ← Alea(1, 100)
    coups ← 0
    Écrire("J'ai choisi un nombre entre 1 et 100.")
    Répéter
        Écrire("Ta proposition :")
        Lire(essai)
        coups ← coups + 1
        Si essai < secret Alors
            Écrire("C'est plus !")
        SinonSi essai > secret Alors
            Écrire("C'est moins !")
        FinSi
    Jusqu'à essai = secret
    Écrire("Bravo ! Trouvé en ", coups, " coups.")
Fin`
    },
    {
      titre: '10. PGCD (algorithme d\'Euclide)',
      code: `Algorithme PGCD
Variables
    a, b, r : Entier
Début
    Écrire("Entrez deux entiers positifs :")
    Lire(a, b)
    TantQue b <> 0 Faire
        r ← a mod b
        a ← b
        b ← r
    FinTantQue
    Écrire("Le PGCD est ", a)
Fin`
    },
    {
      titre: '11. Jour de la semaine (Selon)',
      code: `Algorithme JourSemaine
Variables
    j : Entier
Début
    Écrire("Numéro du jour (1 à 7) :")
    Lire(j)
    Selon j Faire
        1 : Écrire("Lundi")
        2 : Écrire("Mardi")
        3 : Écrire("Mercredi")
        4 : Écrire("Jeudi")
        5 : Écrire("Vendredi")
        6, 7 : Écrire("Week-end !")
        Sinon : Écrire("Numéro invalide")
    FinSelon
Fin`
    },
    {
      titre: '12. Maximum d\'un tableau',
      code: `Algorithme MaximumTableau
Constantes
    N = 5
Variables
    T : Tableau[1..N] de Entier
    i, max : Entier
Début
    Pour i de 1 à N Faire
        Écrire("Valeur ", i, " :")
        Lire(T[i])
    FinPour
    max ← T[1]
    Pour i de 2 à N Faire
        Si T[i] > max Alors
            max ← T[i]
        FinSi
    FinPour
    Écrire("Tableau : ", T)
    Écrire("Le maximum est ", max)
Fin`
    },
    {
      titre: '13. Nombre premier (booléen)',
      code: `Algorithme Premier
Variables
    n, d : Entier
    premier : Booléen
Début
    Écrire("Entrez un entier supérieur à 1 :")
    Lire(n)
    premier ← Vrai
    d ← 2
    TantQue (d * d <= n) ET premier Faire
        Si n mod d = 0 Alors
            premier ← Faux
        FinSi
        d ← d + 1
    FinTantQue
    Si premier Alors
        Écrire(n, " est premier")
    Sinon
        Écrire(n, " n'est pas premier")
    FinSi
Fin`
    },
    {
      titre: '14. Tri à bulles',
      code: `Algorithme TriBulles
Constantes
    N = 6
Variables
    T : Tableau[1..N] de Entier
    i, j, temp : Entier
Début
    Pour i de 1 à N Faire
        T[i] ← Alea(1, 50)
    FinPour
    Écrire("Avant : ", T)
    Pour i de N à 2 pas -1 Faire
        Pour j de 1 à i - 1 Faire
            Si T[j] > T[j + 1] Alors
                temp ← T[j]
                T[j] ← T[j + 1]
                T[j + 1] ← temp
            FinSi
        FinPour
    FinPour
    Écrire("Après : ", T)
Fin`
    },
    {
      titre: '15. À corriger (3 erreurs)',
      code: `Algorithme AvecErreurs
// Trois erreurs se cachent ici. Cliquez sur Exécuter,
// lisez le message, corrigez, et recommencez.
Variables
    a, b : Entier
Début
    Lire(a)
    somme ← a + b
    Si somme > 10
        Ecrire("Grand")
    FinSi
Fin`
    }
  ];
  root.Algonote = Object.assign(root.Algonote || {}, { EXAMPLES });
})(typeof globalThis !== 'undefined' ? globalThis : this);
