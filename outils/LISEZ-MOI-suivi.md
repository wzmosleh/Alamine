# Suivre ses élèves dans RelatiX

Avec ce suivi, le professeur voit dans un tableau Google Sheets :

- les élèves qui **ont rejoint** RelatiX (ligne « Inscription ») ;
- le résultat de chaque **entraînement**, **défi** et **course** : date, prénom, classe, score, détail, badges ;
- une colonne **Vérification** : `OK` (ligne verte) ou `CODE FAUX` (ligne rouge, le résultat a été modifié).

Données envoyées : prénom, classe et résultats. Aucun e-mail, aucun nom de famille, aucune photo. L'élève est prévenu sous l'étiquette de son cahier.

## 1. Créer le formulaire et le tableau (une seule fois, 5 minutes)

1. Sur un ordinateur, connectez-vous à votre compte Google, puis ouvrez **https://script.google.com**.
2. Cliquez sur **Nouveau projet**.
3. Effacez le texte présent, puis collez **tout le contenu** du fichier `outils/creer-formulaire-relatix.gs`.
4. Cliquez sur l'icône **Enregistrer** (disquette).
5. En haut, vérifiez que la fonction choisie est **creerRelatiX**, puis cliquez sur **Exécuter**.
6. Google demande une autorisation : **Examiner les autorisations** → choisissez votre compte.
   Si un message « Google n'a pas validé cette application » apparaît : **Paramètres avancés** → **Accéder au projet (non sécurisé)** → **Autoriser**.
   (C'est votre propre script : il crée seulement le formulaire et le tableau dans votre compte.)
7. En bas, dans le **Journal d'exécution**, deux liens s'affichent :
   - **1) LIEN À COPIER DANS RelatiX** : le lien prérempli du formulaire ;
   - **2) VOTRE TABLEAU DES RÉSULTATS** : gardez-le dans vos favoris.

## 2. Relier RelatiX au formulaire

Envoyez le **lien 1** à Claude, qui l'ajoutera à RelatiX.

Ou faites-le vous-même : dans `index.html`, cherchez la ligne `teacherForm: '',` et collez le lien entre les apostrophes :

```
teacherForm: 'https://docs.google.com/forms/d/e/.../viewform?usp=pp_url&entry...',
```

Enregistrez le fichier sur GitHub. Le site https://wzmosleh.github.io/Alamine/ se met à jour en une ou deux minutes.

## 3. En classe

- Les élèves ouvrent RelatiX avec le lien **GitHub Pages** (le lien claude.ai bloque l'envoi vers Google).
- Sur l'accueil, chacun écrit son **prénom** et sa **classe** (par exemple `1APIC-3`) → une ligne « Inscription » arrive dans votre tableau.
- À la fin de chaque entraînement, défi ou course, le résultat est envoyé automatiquement. L'élève voit « Ton résultat est envoyé à ton professeur ».
- Sans connexion, l'élève voit un message et un bouton **Réessayer**.

## Conseils

- Dans le tableau : **Données → Créer un filtre**, puis filtrez par classe ou par activité.
- Ne comptez que les lignes **OK** dans la colonne Vérification.
- La clé du code (`RelatiX-1APIC`) doit être la même dans `index.html` (`codeKey`) et dans le script (`CLE_RELATIX`).
