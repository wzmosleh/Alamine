# Suivre ses élèves dans RelatiX

Avec ce suivi, le professeur voit dans un tableau Google Sheets :

- les élèves qui **ont rejoint** RelatiX (ligne « Inscription ») ;
- le résultat de chaque **entraînement**, **défi** et **course** : date, groupe, score, détail, badges ;
- le **vrai nom de l'élève**, retrouvé grâce à son **code personnel** (pas de faux noms possibles) ;
- une colonne **Vérification** : `OK`, ou `CODE FAUX` si le résultat a été modifié.

Ligne **verte** : tout est bon. Ligne **rouge** : code personnel inconnu ou résultat modifié.

**Données envoyées** : numéro du groupe, code personnel et résultats. Le prénom de l'élève reste sur son appareil. La liste des noms reste uniquement dans le tableau du professeur.

## 1. Créer le formulaire et le tableau (une seule fois)

1. Sur un ordinateur, connectez-vous à Google, puis ouvrez **https://script.google.com** → **Nouveau projet**.
2. Effacez le texte présent et collez **tout** le contenu de `outils/creer-formulaire-relatix.gs`.
3. **Enregistrer**, choisissez la fonction **creerRelatiX**, puis **Exécuter**.
4. Autorisez le script. Si un message « Google n'a pas validé cette application » apparaît : **Paramètres avancés** → **Accéder au projet** → **Autoriser**. C'est votre propre script.
5. Le **Journal d'exécution** affiche deux liens :
   - **1) LIEN À COPIER DANS RelatiX** ;
   - **2) VOTRE TABLEAU DES RÉSULTATS**, à garder dans vos favoris.

## 2. Créer les codes personnels

1. Ouvrez le tableau (lien 2), onglet **Élèves**.
2. Collez vos élèves : **numéro du groupe** en colonne A (seulement le chiffre : `1`, `2`, `3`…), **nom** en colonne B. Laissez la colonne C vide.
3. Revenez au script, choisissez la fonction **genererCodes**, puis **Exécuter**. Chaque élève reçoit un code de 4 caractères (par exemple `K7P3`).
4. Imprimez l'onglet **Élèves**, découpez, et donnez à chaque élève **son** code. Il le garde dans son cahier.

Un nouvel élève ? Ajoutez-le dans l'onglet **Élèves**, puis relancez **genererCodes** : les codes existants ne changent pas.

## 3. Relier RelatiX au formulaire

Envoyez le **lien 1** à Claude, qui l'ajoutera à RelatiX.

Ou faites-le vous-même : dans `index.html`, cherchez la ligne `teacherForm: '',` et collez le lien entre les apostrophes. Enregistrez le fichier sur GitHub : le site se met à jour en une ou deux minutes.

## 4. En classe

- Les élèves ouvrent RelatiX avec le lien **GitHub Pages** : https://wzmosleh.github.io/Alamine/ (le lien claude.ai bloque l'envoi vers Google).
- Sur l'accueil, chacun choisit son **groupe** (1, 2, 3…) et écrit son **code personnel**. Une ligne « Inscription » arrive dans votre tableau, avec son nom.
- À la fin de chaque entraînement, défi ou course, le résultat est envoyé automatiquement. L'élève voit « Ton résultat est envoyé à ton professeur ».

## Conseils

- Dans le tableau : **Données → Créer un filtre**, puis filtrez par groupe, par nom ou par activité.
- Ne comptez que les lignes **vertes**.
- La clé du code de vérification (`RelatiX-1APIC`) doit être la même dans `index.html` (`codeKey`) et dans le script (`CLE_RELATIX`).
