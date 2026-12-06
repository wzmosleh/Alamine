/**
 * RelatiX – Suivi des élèves par le professeur
 * ---------------------------------------------
 * Ce script crée, dans VOTRE compte Google :
 *   1. le formulaire « RelatiX – Résultats des élèves » (rempli automatiquement par RelatiX) ;
 *   2. le tableau « RelatiX – Résultats des élèves » avec :
 *        - l'onglet des réponses (un résultat par ligne) ;
 *        - l'onglet « Élèves » : votre liste de classe et le code personnel de chaque élève ;
 *   3. à chaque envoi : le vrai nom de l'élève (retrouvé grâce à son code) et la vérification du code.
 *
 * Utilisation (voir outils/LISEZ-MOI-suivi.md) :
 *   - creerRelatiX()  : une seule fois, pour tout créer ;
 *   - genererCodes()  : après avoir collé vos élèves dans l'onglet « Élèves » (à relancer si vous en ajoutez).
 */

// Doit être identique à SETTINGS.codeKey dans index.html
const CLE_RELATIX = 'RelatiX-1APIC';
const TITRES = ['Code élève', 'Classe', 'Activité', 'Score', 'Détail', 'Badges', 'Code'];
const REPERES = ['P', 'C', 'A', 'S', 'D', 'B', 'K'];
const ONGLET_ELEVES = 'Élèves';
// lettres et chiffres faciles à lire (sans 0/O, 1/I/L)
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function creerRelatiX() {
  // 1) Le formulaire
  const form = FormApp.create('RelatiX – Résultats des élèves');
  form.setDescription('Formulaire rempli automatiquement par l\'application RelatiX. Ne modifiez pas les questions.');
  form.setCollectEmail(false);
  form.setLimitOneResponsePerUser(false);
  form.setAllowResponseEdits(false);
  try { form.setRequireLogin(false); } catch (e) { /* option réservée aux comptes d'établissement */ }
  const questions = TITRES.map(t => form.addTextItem().setTitle(t));

  // 2) Le tableau des résultats + l'onglet « Élèves »
  const tableau = SpreadsheetApp.create('RelatiX – Résultats des élèves');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, tableau.getId());
  const eleves = tableau.getSheetByName('Feuille 1') || tableau.getSheetByName('Sheet1') || tableau.insertSheet();
  eleves.setName(ONGLET_ELEVES);
  eleves.getRange('A1:C1').setValues([['Classe', 'Nom de l\'élève', 'Code élève']]).setFontWeight('bold').setBackground('#fff27a');
  eleves.getRange('E1').setValue('Mode d\'emploi : écrivez le numéro du groupe (colonne A : 1, 2, 3…) et le nom (colonne B) de vos élèves, puis lancez genererCodes() dans le script. Distribuez ensuite à chaque élève son code (colonne C).');
  eleves.setColumnWidth(2, 220);
  eleves.setFrozenRows(1);
  PropertiesService.getScriptProperties().setProperty('TABLEAU_ID', tableau.getId());

  // 3) À chaque envoi : nom de l'élève + vérification
  ScriptApp.newTrigger('verifierEnvoi').forSpreadsheet(tableau).onFormSubmit().create();

  // 4) Le lien prérempli à donner à RelatiX
  const reponse = form.createResponse();
  questions.forEach((q, i) => reponse.withItemResponse(q.createResponse(REPERES[i])));
  const lien = reponse.toPrefilledUrl();

  Logger.log('===== 1) LIEN À COPIER DANS RelatiX (ou à envoyer à Claude) =====');
  Logger.log(lien);
  Logger.log('===== 2) VOTRE TABLEAU DES RÉSULTATS (à garder dans vos favoris) =====');
  Logger.log(tableau.getUrl());
}

// Donne un code personnel unique à chaque élève de l'onglet « Élèves » qui n'en a pas encore
function genererCodes() {
  const tableau = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('TABLEAU_ID'));
  const feuille = tableau.getSheetByName(ONGLET_ELEVES);
  const n = feuille.getLastRow() - 1;
  if (n < 1) { Logger.log('Aucun élève : collez d\'abord la classe et le nom de vos élèves dans l\'onglet « Élèves ».'); return; }
  const lignes = feuille.getRange(2, 1, n, 3).getValues();
  const pris = new Set(lignes.map(l => String(l[2]).trim().toUpperCase()).filter(Boolean));
  let crees = 0;
  lignes.forEach(l => {
    if (String(l[1]).trim() && !String(l[2]).trim()) {
      let c;
      do { c = Array.from({ length: 4 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join(''); } while (pris.has(c));
      pris.add(c);
      l[2] = c;
      crees++;
    }
  });
  feuille.getRange(2, 1, n, 3).setValues(lignes);
  feuille.getRange(2, 3, n, 1).setFontFamily('Courier New').setFontWeight('bold');
  Logger.log(crees + ' code(s) créé(s). Vous pouvez imprimer l\'onglet « Élèves » et distribuer les codes.');
}

// Même calcul que la fonction verifyCode() de RelatiX
function codeRelatiX(valeurs) {
  const txt = valeurs.join('|') + '|' + CLE_RELATIX;
  let h = 0x811c9dc5;
  for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return 'RX-' + h.toString(36).toUpperCase();
}

// Appelée automatiquement à chaque nouvel envoi d'un élève
function verifierEnvoi(e) {
  const feuille = e.range.getSheet();
  const ligne = e.range.getRow();
  const lire = t => String(e.namedValues[t] ? e.namedValues[t][0] : '').trim();
  const valeurs = TITRES.slice(0, 6).map(lire);
  const codeOk = codeRelatiX(valeurs) === lire('Code');

  // retrouver le nom grâce au code personnel
  const codeEleve = lire('Code élève').toUpperCase();
  let nom = 'CODE INCONNU';
  const eleves = e.source.getSheetByName(ONGLET_ELEVES);
  if (eleves && eleves.getLastRow() > 1) {
    const liste = eleves.getRange(2, 1, eleves.getLastRow() - 1, 3).getDisplayValues();
    const trouve = liste.find(l => l[2].trim().toUpperCase() === codeEleve);
    if (trouve) nom = trouve[1] + (trouve[0] && trouve[0].trim().toUpperCase() !== lire('Classe').toUpperCase() ? ' (classe différente : ' + trouve[0] + ')' : '');
  }

  // colonnes « Nom de l'élève » et « Vérification » (créées au premier envoi)
  const colonne = titre => {
    const nb = feuille.getLastColumn();
    const entetes = feuille.getRange(1, 1, 1, nb).getDisplayValues()[0];
    let c = entetes.indexOf(titre) + 1;
    if (!c) { c = nb + 1; feuille.getRange(1, c).setValue(titre).setFontWeight('bold'); }
    return c;
  };
  const cNom = colonne('Nom de l\'élève');
  const cVerif = colonne('Vérification');
  feuille.getRange(ligne, cNom).setValue(nom);
  feuille.getRange(ligne, cVerif).setValue(codeOk ? 'OK' : 'CODE FAUX');
  const bon = codeOk && nom !== 'CODE INCONNU';
  feuille.getRange(ligne, 1, 1, Math.max(cNom, cVerif)).setBackground(bon ? '#e3f6dc' : '#ffd9de');
}
