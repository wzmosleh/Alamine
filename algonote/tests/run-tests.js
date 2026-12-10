/* Tests du langage. Lancer avec :  node algonote/tests/run-tests.js */
'use strict';
const path = require('path');
const { parse } = require(path.join(__dirname, '../js/parser.js'));
const { runAll } = require(path.join(__dirname, '../js/interpreter.js'));
const { AlgoError } = require(path.join(__dirname, '../js/lexer.js'));
require(path.join(__dirname, '../js/examples.js'));
const { EXAMPLES } = globalThis.Algonote;

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok    ' + name); }
  catch (e) { failed++; console.log('  ÉCHEC ' + name + '\n      ' + (e.stack || e).toString().split('\n').slice(0, 3).join('\n      ')); }
}
function eq(a, b) {
  const sa = JSON.stringify(a), sb = JSON.stringify(b);
  if (sa !== sb) throw new Error(`attendu ${sb}\n      obtenu  ${sa}`);
}
const run = (src, inputs = [], opts) => runAll(parse(src).program, inputs, opts).output;
const wrap = (decl, body) => `Algorithme T\nVariables\n${decl}\nDébut\n${body}\nFin`;
function fails(src, re, { line, inputs = [] } = {}) {
  try { run(src, inputs); } catch (e) {
    if (!(e instanceof AlgoError)) throw e;
    if (!re.test(e.message)) throw new Error('message inattendu : ' + e.message);
    if (line !== undefined && e.line !== line) throw new Error(`ligne ${e.line} au lieu de ${line} (${e.message})`);
    return e;
  }
  throw new Error('aucune erreur alors qu\'une erreur était attendue');
}

console.log('Tolérance (casse, accents, variantes)');
test('casse et accents', () => {
  eq(run(`ALGORITHME t\nVARIABLES\n x : ENTIER\n y : reel\nDEBUT\n x <- 2\n y := 1.5\n ECRIRE(x + y)\nfin`), ['3.5']);
  eq(run(`algorithme t\nvariables\n x : entier\ndébut\n x ← 2\n écrire(x)\nFin`), ['2']);
});
test('Fin Si / FinSi / Fin_Si / Sinon Si / SinonSi', () => {
  const src = (a, b) => wrap(' n : Entier', ` n ← 5\n Si n < 0 Alors\n  Écrire("neg")\n ${a} n = 5 Alors\n  Écrire("cinq")\n Sinon\n  Écrire("autre")\n ${b}`);
  eq(run(src('Sinon Si', 'Fin Si')), ['cinq']);
  eq(run(src('SinonSi', 'FinSi')), ['cinq']);
  eq(run(src('sinonsi', 'fin_si')), ['cinq']);
});
test("Tant Que / Jusqu'à / Jusqua / Fin Tant Que", () => {
  eq(run(wrap(' i : Entier', ' i ← 0\n Tant Que i < 3 Faire\n  i ← i + 1\n Fin Tant Que\n Écrire(i)')), ['3']);
  eq(run(wrap(' i : Entier', " i ← 0\n Repeter\n  i ← i + 2\n Jusqu'à i >= 5\n Ecrire(i)")), ['6']);
  eq(run(wrap(' i : Entier', ' i ← 0\n Répéter\n  i ← i + 2\n jusqua i >= 5\n Ecrire(i)')), ['6']);
});
test('variables insensibles à la casse', () => {
  eq(run(wrap(' Somme : Entier', ' somme ← 1\n SOMME ← SoMmE + 1\n Écrire(Somme)')), ['2']);
});
test('une instruction sur une ligne avec Alors / Faire', () => {
  eq(run(wrap(' i, s : Entier', ' s ← 0\n Pour i de 1 à 4 Faire s ← s + i FinPour\n Si s = 10 Alors Écrire("ok") Sinon Écrire("non") FinSi')), ['ok']);
});
test('sans en-tête Algorithme : simple avertissement', () => {
  const { warnings, program } = parse('Variables\n x : Entier\nDébut\n x ← 1\nFin');
  eq(warnings.length, 1);
  eq(runAll(program).output, []);
});

console.log('Calculs et types');
test('div, mod, /, ^, priorités', () => {
  eq(run(wrap(' a : Entier', ' Écrire(17 div 5, 17 mod 5, 7 / 2, 2 ^ 3, 2 + 3 * 4, (2 + 3) * 4, -2 ^ 2)')), ['3 2 3.5 8 14 20 -4']);
});
test('concaténation de textes et affichage', () => {
  eq(run(wrap(' n : Chaîne', ' n ← "Ali"\n Écrire("Bonjour " + n, " !")\n Écrire("x = ", 3, " ; ", Vrai)')), ['Bonjour Ali !', 'x = 3 ; Vrai']);
});
test('0.1 + 0.2 = 0.3 et affichage des réels', () => {
  eq(run(wrap(' x : Réel', ' x ← 0.1 + 0.2\n Écrire(x, x = 0.3)')), ['0.3 Vrai']);
});
test('ET / OU / NON', () => {
  eq(run(wrap(' x : Entier', ' x ← 5\n Écrire((x > 0) ET (x < 10), x > 0 ET x < 3, NON (x = 5) OU x = 5)')), ['Vrai Faux Vrai']);
});
test('fonctions prédéfinies', () => {
  eq(run(wrap(' x : Réel', ' Écrire(Abs(-3), Racine(16), Arrondi(2.6), Ent(-2.5), Max(3, 9, 4), Longueur("abc"), Majuscule("é"), SousChaine("bonjour", 4, 4))')),
    ['3 4 3 -3 9 3É' + 'jour']);
});
test('Alea reste dans les bornes', () => {
  const out = run(wrap(' i, x : Entier', ' Pour i de 1 à 200 Faire\n  x ← Alea(1, 6)\n  Si (x < 1) OU (x > 6) Alors Écrire("KO") FinSi\n FinPour'));
  eq(out, []);
});
test('constantes et tableaux', () => {
  eq(run(`Algorithme T\nConstantes\n N = 4\nVariables\n T : Tableau[1..N] de Entier\n i : Entier\nDébut\n Pour i de 1 à N Faire\n  T[i] ← i * 10\n FinPour\n Écrire(T)\n Écrire(T[2] + T[N])\nFin`),
    ['[10, 20, 30, 40]', '60']);
  eq(run(wrap(" T : Tableau[3] d'Entier\n i : Entier", ' Pour i de 1 à 3 Faire T[i] ← i FinPour\n Écrire(T)')), ['[1, 2, 3]']);
});
test('Pour avec pas négatif', () => {
  eq(run(wrap(' i : Entier', ' Pour i de 5 à 1 pas -2 Faire\n  Écrire(i)\n FinPour')), ['5', '3', '1']);
  eq(run(wrap(' i : Entier', ' Pour i de 1 à 0 Faire\n  Écrire(i)\n FinPour\n Écrire("fin")')), ['fin']);
});
test('Selon avec plusieurs valeurs et Sinon', () => {
  const src = (v) => wrap(' j : Entier', ` j ← ${v}\n Selon j Faire\n  1 : Écrire("un")\n  2, 3 : Écrire("deux-trois")\n       Écrire("suite")\n  Sinon : Écrire("autre")\n FinSelon`);
  eq(run(src(1)), ['un']);
  eq(run(src(3)), ['deux-trois', 'suite']);
  eq(run(src(9)), ['autre']);
});

console.log('Lire()');
test('lecture typée', () => {
  eq(run(wrap(' a : Entier\n r : Réel\n s : Chaîne\n b : Booléen', ' Lire(a, r)\n Lire(s)\n Lire(b)\n Écrire(a, r, s, b)'), ['4', '2,5', 'salut toi', 'vrai']),
    ['4 2.5salut toiVrai']);
});
test('saisie invalide : on redemande', () => {
  eq(run(wrap(' a : Entier', ' Lire(a)\n Écrire(a * 2)'), ['abc', '2.5', '7']).length, 3);
});

console.log('Erreurs pédagogiques (syntaxe)');
test('variable non déclarée + suggestion', () => {
  const e = fails(wrap(' somme : Entier', ' some ← 1'), /« some » n'est pas déclarée/, { line: 5 });
  if (!/somme/.test(e.hint)) throw new Error('pas de suggestion : ' + e.hint);
});
test('Alors manquant', () => fails(wrap(' x : Entier', ' x ← 1\n Si x > 0\n  Écrire(x)\n FinSi'), /Il manque « Alors »/, { line: 6 }));
test('FinSi manquant', () => fails(wrap(' x : Entier', ' x ← 1\n Si x > 0 Alors\n  Écrire(x)'), /Si.*ligne 6.*n'est pas encore fermé|jamais fermé/));
test('FinPour à la place de FinSi', () => fails(wrap(' i : Entier', ' Pour i de 1 à 3 Faire\n  Si i > 1 Alors\n   Écrire(i)\n FinPour'), /FinPour.*Si.*pas encore fermé/, { line: 8 }));
test('Fin manquant', () => fails('Algorithme T\nVariables\n x : Entier\nDébut\n x ← 1', /Il manque « Fin »/));
test('Début manquant', () => fails('Algorithme T\nVariables\n x : Entier\n x ← 1\nFin', /Début/));
test('instruction mal écrite', () => {
  const e = fails(wrap(' x : Entier', ' Ecrir("bonjour")'), /Instruction inconnue/);
  if (!/Écrire/.test(e.hint)) throw new Error(e.hint);
});
test('type inconnu', () => fails('Algorithme T\nVariables\n x : Entire\nDébut\nFin', /Type inconnu/));
test('2x au lieu de 2 * x', () => fails(wrap(' x : Entier', ' x ← 2x'), /n'est pas compris/));
test('texte non fermé', () => fails(wrap(' x : Chaîne', ' x ← "abc'), /guillemet " à la fin/));
test('double comparaison', () => fails(wrap(' x : Entier', ' x ← 2\n Si 1 < x < 5 Alors\n FinSi'), /double comparaison/));
test('constante modifiée', () => fails('Algorithme T\nConstantes\n PI = 3.14\nDébut\n PI ← 3\nFin', /constante/));
test('= utilisé pour affecter : avertissement seulement', () => {
  const { warnings, program } = parse(wrap(' x : Entier', ' x = 3\n Écrire(x)'));
  eq(warnings.length, 1);
  eq(runAll(program).output, ['3']);
});
test('mot réservé comme nom de variable', () => fails('Algorithme T\nVariables\n si : Entier\nDébut\nFin', /mot réservé/));


console.log('Fautes d\'élève');
const hintOf = (src) => { try { run(src); } catch (e) { return e.message + ' | ' + (e.hint || ''); } return 'aucune erreur'; };
const must = (src, re) => { const m = hintOf(src); if (!re.test(m)) throw new Error(m); };
test('texte sans guillemets', () => must(wrap(' n : Entier', ' Écrire(Bonjour tout le monde)'), /entre guillemets.*Écrire\("Bonjour tout le monde"\)/));
test('texte sans guillemets avec une variable', () => must(wrap(' n : Entier', ' n ← 1\n Écrire(La valeur est, n)'), /Écrire\("La valeur est", n\)/));
test('un seul mot sans guillemets', () => must(wrap(' n : Entier', ' Écrire(Bonjour)'), /Écrire\("Bonjour"\)/));
test('guillemet du début oublié', () => must(wrap(' n : Entier', ' Écrire(Bonjour")'), /au début du texte/));
test('apostrophe sans guillemets', () => must(wrap(' n : Entier', " Écrire(C'est fini)"), /Écrire\("C'est fini"\)/));
test('virgule oubliée dans Écrire', () => must(wrap(' n : Entier', ' n ← 1\n Écrire("n vaut" n)'), /manque une virgule/));
const P = 'Algorithme t\nVariables\n  a : Entier\nDébut\n  a ← 5\nFin';
test('« Débu » au lieu de Début', () => fails(P.replace('Début', 'Débu'), /Débu.*Début/, { line: 4 }));
test('« Fi » au lieu de Fin', () => fails(P.replace(/Fin$/, 'Fi'), /Fi.*Fin/, { line: 6 }));
test('« Algoritme » mal écrit', () => fails(P.replace('Algorithme', 'Algoritme'), /Algorithme/, { line: 1 }));
test('« Varables » mal écrit', () => fails(P.replace('Variables', 'Varables'), /Variables/, { line: 2 }));
test('mot-clé mal écrit', () => { must(wrap(' n : Entier', ' n ← 1\n Si n > 0 Alors\n  n ← 2\n FinSii'), /FinSi/); must(wrap(' n : Entier', ' Ecrir "x"'), /Écrire/); });
test('affectation à l\'envers', () => must(wrap(' a : Entier', ' 5 ← a'), /envers/));
test('virgule décimale', () => must(wrap(' a : Réel', ' a ← 2,5'), /2\.5/));
test('espace dans un nom', () => must(wrap(' ma note : Réel', ' ma note ← 1'), /espace.*ma_note/));
test('tiret dans un nom', () => must(wrap(' ma-note : Réel', ' x ← 1'), /tiret/));
test('parenthèse en trop', () => must(wrap(' a : Entier', ' a ← (2 + 3))'), /en trop/));
test('Répéter fermé par TantQue', () => must(wrap(' a : Entier', ' a ← 0\n Répéter\n  a ← a + 1\n TantQue a < 3'), /Jusqu'à/));
test('=< et => acceptés', () => eq(run(wrap(' a : Entier', ' a ← 5\n Écrire(a =< 5, a => 6)')), ['Vrai Faux']));

console.log('Erreurs pédagogiques (exécution)');
test('variable utilisée sans valeur', () => fails(wrap(' a, b : Entier', ' a ← b + 1'), /avant d'avoir reçu une valeur/, { line: 5 }));
test('réel rangé dans un Entier', () => fails(wrap(' a : Entier', ' a ← 7 / 2'), /Entier.*3.5/));
test('division par zéro', () => fails(wrap(' a : Entier', ' a ← 0\n Écrire(5 div a)'), /par zéro/));
test('indice hors du tableau', () => fails(wrap(' T : Tableau[1..3] de Entier\n i : Entier', ' Pour i de 1 à 4 Faire\n  T[i] ← 0\n FinPour'), /T\[4\] inexistante/));
test('boucle infinie détectée', () => {
  try { runAll(parse(wrap(' i : Entier', ' i ← 0\n TantQue i < 10 Faire\n  Écrire("x")\n FinTantQue')).program, [], { maxSteps: 5000 }); }
  catch (e) { if (/boucle infinie/.test(e.message)) return; throw e; }
  throw new Error('non détectée');
});
test('comparaison nombre / texte', () => fails(wrap(' a : Entier', ' a ← 1\n Si a = "1" Alors\n FinSi'), /Comparaison impossible/));
test('texte rangé dans un Entier', () => fails(wrap(' a : Entier', ' a ← "12"'), /Entier/));

console.log('Pas à pas (générateur)');
test('événements step / input / output dans l\'ordre', () => {
  const { Interpreter } = require(path.join(__dirname, '../js/interpreter.js'));
  const { program } = parse(wrap(' a : Entier', ' Lire(a)\n a ← a + 1\n Écrire(a)'));
  const it = new Interpreter(program).run();
  const seen = [];
  let r = it.next();
  while (!r.done) {
    const ev = r.value;
    seen.push(ev.type + (ev.line ? ':' + ev.line : ''));
    r = ev.type === 'input' ? it.next('41') : it.next();
  }
  eq(seen, ['step:5', 'input:5', 'step:6', 'step:7', 'output:7', 'end:8']);
});

console.log('Exemples fournis');
for (const ex of EXAMPLES) {
  if (ex.titre.includes('À corriger')) {
    test(ex.titre, () => { try { parse(ex.code); } catch (e) { return; } throw new Error('devrait contenir une erreur'); });
    continue;
  }
  test(ex.titre, () => {
    const inputs = ['Ali', '5', '7', '12', '3', '-1', ...Array.from({ length: 200 }, (_, i) => String(1 + (i % 100)))];
    runAll(parse(ex.code).program, inputs);
  });
}

console.log(`\n${passed} réussis, ${failed} échoués`);
process.exit(failed ? 1 : 0);
