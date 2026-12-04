/**
 * RelatiX – Création automatique du suivi des élèves
 * ---------------------------------------------------
 * Ce script crée, dans VOTRE compte Google :
 *   1. le formulaire « RelatiX – Résultats des élèves » (7 questions) ;
 *   2. le tableau Google Sheets où arrivent les résultats ;
 *   3. la vérification automatique des codes (colonne « Vérification » : OK ou CODE FAUX).
 *
 * Mode d'emploi : voir outils/LISEZ-MOI-suivi.md
 * Il suffit de lancer la fonction creerRelatiX() une seule fois.
 */

// Doit être identique à SETTINGS.codeKey dans index.html
const CLE_RELATIX = 'RelatiX-1APIC';
const TITRES = ['Prénom', 'Classe', 'Activité', 'Score', 'Détail', 'Badges', 'Code'];
const REPERES = ['P', 'C', 'A', 'S', 'D', 'B', 'K'];

function creerRelatiX() {
  // 1) Le formulaire
  const form = FormApp.create('RelatiX – Résultats des élèves');
  form.setDescription('Formulaire rempli automatiquement par l\'application RelatiX. Ne modifiez pas les questions.');
  form.setCollectEmail(false);
  form.setLimitOneResponsePerUser(false);
  form.setAllowResponseEdits(false);
  try { form.setRequireLogin(false); } catch (e) { /* option réservée aux comptes d'établissement */ }
  const questions = TITRES.map(t => form.addTextItem().setTitle(t));

  // 2) Le tableau des résultats
  const tableau = SpreadsheetApp.create('RelatiX – Résultats des élèves');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, tableau.getId());

  // 3) La vérification automatique à chaque envoi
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
  const nbCol = feuille.getLastColumn();
  const entetes = feuille.getRange(1, 1, 1, nbCol).getDisplayValues()[0];
  // valeurs telles que l'élève les a envoyées (dans l'ordre des titres)
  const valeurs = TITRES.slice(0, 6).map(t => String(e.namedValues[t] ? e.namedValues[t][0] : '').trim());
  const code = String(e.namedValues['Code'] ? e.namedValues['Code'][0] : '').trim();
  const ok = codeRelatiX(valeurs) === code;

  let col = entetes.indexOf('Vérification') + 1;
  if (!col) { col = nbCol + 1; feuille.getRange(1, col).setValue('Vérification').setFontWeight('bold'); }
  feuille.getRange(ligne, col).setValue(ok ? 'OK' : 'CODE FAUX');
  feuille.getRange(ligne, 1, 1, col).setBackground(ok ? '#e3f6dc' : '#ffd9de');
}
