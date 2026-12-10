/* Algonote, parser : construit l'arbre du programme et repère les erreurs
   (bloc pas fermé, variable pas déclarée, constante modifiée...).
   Les messages sont écrits pour quelqu'un qui débute.

   Ordre des priorités, du plus faible au plus fort :
   OU, ET, NON, comparaisons, + - &, * / div mod, signe -, ^ */
(function (root, factory) {
  'use strict';
  const lexer = (typeof module === 'object' && module.exports && typeof require === 'function')
    ? require('./lexer.js') : root.Algonote;
  const api = factory(lexer);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Algonote = Object.assign(root.Algonote || {}, api);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (lexer) {
  'use strict';
  const { AlgoError, normalize, tokenize } = lexer;

  // Données du langage

  const TYPES = {
    entier: 'entier', entiers: 'entier',
    reel: 'reel', reels: 'reel',
    chaine: 'chaine', chaines: 'chaine', texte: 'chaine',
    caractere: 'caractere', caracteres: 'caractere',
    booleen: 'booleen', booleens: 'booleen', logique: 'booleen'
  };
  const TYPE_LABEL = { entier: 'Entier', reel: 'Réel', chaine: 'Chaîne', caractere: 'Caractère', booleen: 'Booléen' };

  /** Fonctions prédéfinies : alias -> { name (canonique), min, max (nb d'arguments) }. */
  const FUNCTIONS = {};
  const defFn = (name, min, max, aliases, doc) => {
    for (const a of [name, ...aliases]) FUNCTIONS[a.replace(/_/g, '')] = { name, min, max, doc };
  };
  defFn('abs', 1, 1, ['valabs', 'valeurabsolue'], 'Abs(x) : valeur absolue');
  defFn('racine', 1, 1, ['rac', 'racinecarree', 'sqrt'], 'Racine(x) : racine carrée');
  defFn('carre', 1, 1, [], 'Carre(x) : x au carré');
  defFn('puissance', 2, 2, ['pow'], 'Puissance(x, n) : x exposant n (comme x ^ n)');
  defFn('arrondi', 1, 1, ['arrondir'], 'Arrondi(x) : entier le plus proche');
  defFn('ent', 1, 1, ['partieentiere', 'entier_de'], 'Ent(x) : partie entière (plus grand entier ≤ x)');
  defFn('alea', 0, 2, ['aleatoire', 'hasard', 'random'], 'Alea(a, b) : entier au hasard entre a et b');
  defFn('max', 1, Infinity, ['maximum'], 'Max(a, b, …) : le plus grand');
  defFn('min', 1, Infinity, ['minimum'], 'Min(a, b, …) : le plus petit');
  defFn('longueur', 1, 1, ['long', 'taille'], 'Longueur(ch) : nombre de caractères');
  defFn('majuscule', 1, 1, ['majuscules', 'maj'], 'Majuscule(ch) : texte en MAJUSCULES');
  defFn('minuscule', 1, 1, ['minuscules'], 'Minuscule(ch) : texte en minuscules');
  defFn('souschaine', 3, 3, ['sous_chaine', 'extraire'], 'SousChaine(ch, début, n) : n caractères à partir de la position début (1 = premier)');
  defFn('caractere_a', 2, 2, ['car', 'caracterea'], 'Car(ch, i) : le i-ème caractère de ch (1 = premier)');
  defFn('position', 2, 2, ['pos'], 'Position(ch, morceau) : position de morceau dans ch (0 si absent)');
  defFn('chaine', 1, 1, ['enchaine', 'convch'], 'Chaine(x) : convertit un nombre en texte');
  defFn('nombre', 1, 1, ['valeur', 'convnum'], 'Nombre(ch) : convertit un texte en nombre');

  const PRETTY = {
    algorithme: 'Algorithme', variables: 'Variables', constantes: 'Constantes', debut: 'Début', fin: 'Fin',
    si: 'Si', alors: 'Alors', sinon: 'Sinon', sinonsi: 'SinonSi', finsi: 'FinSi',
    pour: 'Pour', faire: 'Faire', finpour: 'FinPour', tantque: 'TantQue', fintantque: 'FinTantQue',
    repeter: 'Répéter', jusqua: "Jusqu'à", ecrire: 'Écrire', lire: 'Lire', et: 'ET', ou: 'OU',
    non: 'NON', div: 'div', mod: 'mod', vrai: 'Vrai', faux: 'Faux', selon: 'Selon',
    finselon: 'FinSelon', tableau: 'Tableau'
  };
  const CLOSERS = new Set(['fin', 'finsi', 'sinon', 'sinonsi', 'finpour', 'fintantque', 'jusqua', 'finselon']);
  const CLOSER_OF = { si: 'finsi', pour: 'finpour', tantque: 'fintantque', repeter: 'jusqua', selon: 'finselon' };
  const OPENER_OF = { finsi: 'si', sinon: 'si', sinonsi: 'si', finpour: 'pour', fintantque: 'tantque', jusqua: 'repeter', finselon: 'selon' };
  const STATEMENT_KW = new Set(['ecrire', 'lire', 'si', 'pour', 'tantque', 'repeter', 'selon']);
  const COMPARISONS = new Set(['=', '<>', '<', '<=', '>', '>=']);

  // Outils

  function levenshtein(a, b) {
    const m = a.length, n = b.length;
    const d = Array.from({ length: m + 1 }, (_, i) => [i]);
    for (let j = 1; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
    }
    return d[m][n];
  }

  /** Le mot le plus proche (fautes de frappe), ou null. */
  function closest(word, candidates) {
    const w = normalize(word);
    if (w.length < 3) return null;
    let best = null, bestD = Infinity;
    for (const c of candidates) {
      const d = levenshtein(w, normalize(c));
      if (d < bestD) { bestD = d; best = c; }
    }
    const limit = w.length <= 3 ? 1 : 2;
    return bestD <= limit ? best : null;
  }

  /** Comme closest, mais accepte aussi « Fi » ou « Fn » pour « Fin ». */
  function closestShort(word, candidates) {
    const w = normalize(word);
    if (w.length >= 3) return closest(word, candidates);
    for (const c of candidates) {
      const n = normalize(c);
      if (n.length === 3 && levenshtein(w, n) === 1) return c;
    }
    return null;
  }

  /** Description d'un jeton pour les messages : « Alors », le nombre 5… */
  function describe(t) {
    switch (t.type) {
      case 'nl': return t.value === ';' ? '« ; »' : 'la fin de la ligne';
      case 'eof': return 'la fin du programme';
      case 'num': return `le nombre ${t.text}`;
      case 'str': return `le texte "${t.value}"`;
      case 'op': return t.value === 'assign' ? '« ← »' : `« ${t.text} »`;
      default: return `« ${t.value} »`;
    }
  }

  // Analyseur

  class Parser {
    constructor(tokens, lines = []) {
      this.tokens = tokens;
      this.lines = lines;
      this.pos = 0;
      this.warnings = [];
      this.blocks = [];            // blocs ouverts (pour certains messages)
      this.declared = new Set();   // noms déclarés, connus avant Début
    }

    lineText(line) { return this.lines[line - 1] || ''; }

    peek(k = 0) { return this.tokens[Math.min(this.pos + k, this.tokens.length - 1)]; }
    next() { const t = this.peek(); if (t.type !== 'eof') this.pos++; return t; }
    prev() { return this.tokens[Math.max(0, this.pos - 1)]; }
    isKw(k, t = this.peek()) { return t.type === 'word' && t.kw === k; }

    /** Un mot seul sur sa ligne, proche d'un mot du langage : c'est une faute de frappe. */
    misspelled(t, words, wholeLine = true) {
      if (!this.isIdent(t) || this.declared.has(normalize(t.value))) return;
      const after = this.peek(1);
      if (wholeLine && after.type !== 'nl' && after.type !== 'eof') return;
      const guess = closestShort(t.value, words);
      if (guess) {
        throw this.error(`Mot mal écrit : « ${t.value} ». Vouliez-vous écrire « ${guess} » ?`, t,
          'Vérifiez l\'orthographe du mot.');
      }
    }
    isOp(v, t = this.peek()) { return t.type === 'op' && t.value === v; }
    isWord(norm, t = this.peek()) { return t.type === 'word' && t.norm === norm; }
    isIdent(t = this.peek()) { return t.type === 'word' && !t.kw; }
    atLineEnd(t = this.peek()) { return t.type === 'nl' || t.type === 'eof'; }
    skipNewlines() { while (this.peek().type === 'nl') this.next(); }
    warn(message, line) { this.warnings.push({ message, line }); }

    error(message, tok = this.peek(), hint) {
      return new AlgoError(message, tok.line, { col: tok.col, hint });
    }

    expectOp(v, message, hint) {
      if (!this.isOp(v)) throw this.error(message, this.peek(), hint);
      return this.next();
    }

    expectIdent(what) {
      const t = this.peek();
      if (this.isIdent(t)) return this.next();
      if (t.type === 'word') {
        throw this.error(`« ${t.value} » est un mot réservé du langage : il ne peut pas servir de ${what}.`, t,
          'Choisissez un autre nom, par exemple en ajoutant un chiffre ou un mot : ' + t.value + '1.');
      }
      throw this.error(`Il manque un ${what} ici (trouvé : ${describe(t)}).`, t);
    }

    /** Après une instruction : fin de ligne, ou mot qui ferme un bloc. */
    endStatement() {
      const t = this.peek();
      if (t.type === 'nl') { this.next(); return; }
      if (t.type === 'eof' || (t.type === 'word' && CLOSERS.has(t.kw))) return;
      const before = this.prev();
      if (this.isOp(')')) {
        throw this.error('Parenthèse « ) » en trop.', t, 'Comptez les parenthèses : chaque « ( » a une seule « ) ».');
      }
      if (this.isOp(',') && before.type === 'num' && this.peek(1).type === 'num') {
        throw this.error(`Dans un algorithme, un nombre à virgule s'écrit avec un point : ${before.text}.${this.peek(1).text}`, t,
          'La virgule sert à séparer les éléments, par exemple dans Écrire(a, b).');
      }
      throw this.error(`Il y a quelque chose en trop sur cette ligne : ${describe(t)}.`, t,
        'Écrivez une seule instruction par ligne (ou séparez-les par « ; »). ' +
        'Vérifiez aussi qu\'il ne manque pas un opérateur (+, *, ET…) ou une virgule.');
    }

    // Programme

    parseProgram() {
      this.skipNewlines();
      const prog = { type: 'Program', name: null, consts: [], vars: [], body: [], line: this.peek().line, endLine: null };

      if (this.isKw('algorithme')) {
        this.next();
        const t = this.peek();
        if (t.type === 'word' || t.type === 'str') { prog.name = String(this.next().value); }
        else this.warn('Donnez un nom à votre algorithme, par exemple : Algorithme Somme', t.line);
        while (!this.atLineEnd()) this.next();                 // le reste de la ligne est ignoré
      } else {
        this.misspelled(this.peek(), ['Algorithme'], false);
        this.warn('L\'algorithme devrait commencer par « Algorithme NomDeLAlgorithme ».', this.peek().line);
      }

      for (;;) {
        this.skipNewlines();
        if (this.isKw('variables')) this.parseVariables(prog);
        else if (this.isKw('constantes')) this.parseConstants(prog);
        else { this.misspelled(this.peek(), ['Variables', 'Constantes', 'Début']); break; }
      }

      this.skipNewlines();
      const t = this.peek();
      if (!this.isKw('debut')) {
        this.misspelled(t, ['Début', 'Variables', 'Constantes']);
        if (this.isIdent(t) && this.isOp(':', this.peek(1))) {
          throw this.error(`La déclaration de « ${t.value} » doit être placée sous le mot « Variables ».`, t,
            'Écrivez « Variables » sur la ligne au-dessus des déclarations.');
        }
        if (t.type === 'eof') throw this.error('Le programme est vide ou il manque « Début ».', t);
        throw this.error(`Il manque le mot « Début » avant les instructions (trouvé : ${describe(t)}).`, t,
          'Structure attendue : Algorithme Nom / Variables … / Début … / Fin');
      }
      this.next();
      prog.body = this.parseBlock();

      const end = this.peek();
      if (this.isKw('fin')) {
        prog.endLine = end.line;
        this.next();
        while (!this.atLineEnd()) this.next();                 // « Fin Somme » ou « Fin. »
        this.skipNewlines();
        if (this.peek().type !== 'eof') {
          this.warn('Les lignes écrites après « Fin » sont ignorées.', this.peek().line);
        }
      } else if (end.type === 'eof') {
        throw this.error('Il manque « Fin » à la fin de l\'algorithme.', end,
          'Ajoutez une dernière ligne : Fin');
      } else {
        throw this.unexpectedCloser(end, null);
      }
      return prog;
    }

    parseVariables(prog) {
      this.next();                                               // Variables
      for (;;) {
        this.skipNewlines();
        const t = this.peek();
        if (t.type === 'word' && t.kw && (this.isOp(':', this.peek(1)) || this.isOp(',', this.peek(1)))) {
          throw this.error(`« ${t.value} » est un mot réservé du langage : il ne peut pas servir de nom de variable.`, t,
            'Choisissez un autre nom, par exemple : ' + t.value + '1 ou mon_' + t.value + '.');
        }
        if (!this.isIdent()) break;
        // « x ← 1 » ici : c'est une instruction, le mot « Début » a été oublié.
        if (this.isOp('assign', this.peek(1)) || (this.isOp('(', this.peek(1)))) break;
        this.misspelled(t, ['Début', 'Constantes']);
        this.parseDeclarationLine(prog);
        this.endStatement();
      }
    }

    parseDeclarationLine(prog) {
      const names = [this.expectIdent('nom de variable')];
      while (this.isOp(',')) { this.next(); names.push(this.expectIdent('nom de variable')); }
      if (!this.isOp(':')) {
        const t = this.peek();
        const last = names[names.length - 1].value;
        if (this.isIdent(t)) {
          throw this.error(`Un nom de variable ne peut pas contenir d'espace (« ${last} ${t.value} »).`, t,
            `Collez les mots ou reliez-les par « _ » : ${last}_${t.value}`);
        }
        if (this.isOp('-') && this.isIdent(this.peek(1))) {
          throw this.error(`Un nom de variable ne peut pas contenir de tiret « - » (« ${last}-${this.peek(1).value} »).`, t,
            `Le tiret veut dire « moins ». Utilisez « _ » à la place : ${last}_${this.peek(1).value}`);
        }
        if (this.isOp('assign') || this.isOp('=')) {
          throw this.error('On ne donne pas de valeur dans la section Variables : on indique seulement le type.', t,
            `Écrivez « ${names[0].value} : Entier », puis donnez la valeur après « Début » : ${names[0].value} ← …`);
        }
        throw this.error(`Il manque « : » et le type après ${names.map(n => n.value).join(', ')}.`, t,
          `Exemple : ${names.map(n => n.value).join(', ')} : Entier`);
      }
      this.next();
      const typeInfo = this.parseType();
      for (const n of names) {
        this.declared.add(normalize(n.value));
        prog.vars.push({ name: n.value, type: typeInfo.type, array: typeInfo.array, line: n.line });
      }
    }

    parseType() {
      const t = this.peek();
      if (this.isKw('tableau')) {
        this.next();
        this.expectOp('[', 'Après « Tableau », indiquez la taille entre crochets.', 'Exemple : T : Tableau[1..10] de Entier');
        const first = this.parseExpression();
        let lo, hi;
        if (this.isOp('..')) { this.next(); lo = first; hi = this.parseExpression(); }
        else { lo = { type: 'Num', value: 1, line: t.line }; hi = first; }
        this.expectOp(']', 'Il manque le crochet fermant « ] » après la taille du tableau.');
        if (this.isWord('de') || this.isOp(':')) this.next();
        else throw this.error('Après la taille du tableau, écrivez « de » puis le type des cases.', this.peek(),
          'Exemple : T : Tableau[1..10] de Entier');
        const elem = this.parseType();
        if (elem.array) throw this.error('Les tableaux de tableaux ne sont pas pris en charge.', t);
        return { type: elem.type, array: { loExpr: lo, hiExpr: hi } };
      }
      if (t.type !== 'word') {
        throw this.error(`Il manque le type après « : » (trouvé : ${describe(t)}).`, t,
          'Types possibles : Entier, Réel, Chaîne, Caractère, Booléen.');
      }
      const norm = normalize(t.value);
      const type = TYPES[norm];
      if (!type) {
        const guess = closest(t.value, Object.values(TYPE_LABEL));
        throw this.error(`Type inconnu « ${t.value} ».`, t,
          (guess ? `Vouliez-vous dire « ${guess} » ? ` : '') + 'Types possibles : Entier, Réel, Chaîne, Caractère, Booléen.');
      }
      this.next();
      // « Chaîne de caractères »
      if (type === 'chaine' && this.isWord('de') && this.peek(1).type === 'word' &&
          normalize(this.peek(1).value).startsWith('caractere')) { this.next(); this.next(); }
      return { type, array: null };
    }

    parseConstants(prog) {
      this.next();                                               // Constantes
      for (;;) {
        this.skipNewlines();
        if (!this.isIdent()) break;
        const name = this.next();
        let declaredType = null;
        if (this.isOp(':')) { this.next(); declaredType = this.parseType().type; }
        if (!this.isOp('=') && !this.isOp('assign')) {
          throw this.error(`Il manque « = » et la valeur de la constante « ${name.value} ».`, this.peek(),
            `Exemple : ${name.value} = 3.14`);
        }
        this.next();
        const expr = this.parseExpression();
        prog.consts.push({ name: name.value, expr, declaredType, line: name.line });
        this.endStatement();
      }
    }

    // Blocs

    /** Lit des instructions jusqu'à un mot qui ferme un bloc (non consommé). */
    parseBlock() {
      const stmts = [];
      for (;;) {
        this.skipNewlines();
        const t = this.peek();
        if (t.type === 'eof' || (t.type === 'word' && CLOSERS.has(t.kw))) return stmts;
        stmts.push(this.parseStatement());
        this.endStatement();
      }
    }

    /** Erreur claire quand un bloc n'est pas fermé correctement. */
    unexpectedCloser(t, open) {
      const found = t.type === 'word' && t.kw ? PRETTY[t.kw] : null;
      if (open) {
        const need = PRETTY[CLOSER_OF[open.kw]];
        if (t.type === 'eof') {
          return this.error(`Le « ${PRETTY[open.kw]} » de la ligne ${open.line} n'est jamais fermé : il manque « ${need} ».`, t,
            `Ajoutez « ${need} » à la fin du bloc commencé ligne ${open.line}.`);
        }
        return this.error(`« ${found || t.value} » trouvé, mais le « ${PRETTY[open.kw]} » de la ligne ${open.line} n'est pas encore fermé.`, t,
          `Ajoutez « ${need} » avant cette ligne. Chaque bloc doit être fermé avant le bloc qui l'entoure.`);
      }
      const opener = OPENER_OF[t.kw];
      if (opener) {
        return this.error(`« ${found} » sans « ${PRETTY[opener]} » correspondant.`, t,
          `Vérifiez qu'un « ${PRETTY[opener]} » ouvre bien ce bloc plus haut, ou supprimez cette ligne.`);
      }
      return this.error(`${describe(t)} inattendu ici.`, t);
    }

    // Instructions

    parseStatement() {
      const t = this.peek();
      if (t.type === 'word' && t.kw) {
        switch (t.kw) {
          case 'ecrire': return this.parseWrite();
          case 'lire': return this.parseRead();
          case 'si': return this.parseIf();
          case 'pour': return this.parsePour();
          case 'tantque': return this.parseWhile();
          case 'repeter': return this.parseRepeat();
          case 'selon': return this.parseSwitch();
          case 'variables': case 'constantes':
            throw this.error(`« ${t.value} » doit être placé avant « Début », pas parmi les instructions.`, t);
          case 'debut':
            throw this.error('« Début » ne doit apparaître qu\'une seule fois, avant les instructions.', t);
          case 'alors':
            throw this.error('« Alors » inattendu : il doit suivre la condition d\'un « Si », sur la même ligne.', t);
          case 'faire':
            throw this.error('« Faire » inattendu : il doit suivre un « Pour » ou un « TantQue », sur la même ligne.', t);
          default:
            throw this.error(`« ${t.value} » ne peut pas commencer une instruction.`, t,
              'Une instruction commence par : un nom de variable (affectation), Écrire, Lire, Si, Pour, TantQue, Répéter ou Selon.');
        }
      }
      if (this.isIdent(t)) return this.parseAssignment();
      if ((t.type === 'num' || t.type === 'str') && this.isOp('assign', this.peek(1)) && this.isIdent(this.peek(2))) {
        throw this.error('L\'affectation est écrite à l\'envers.', t,
          `La variable se met à gauche de la flèche : ${this.peek(2).value} ← ${t.type === 'str' ? '"' + t.value + '"' : t.text}`);
      }
      if (t.type === 'str') {
        throw this.error(`Le texte "${t.value}" est seul sur la ligne.`, t, `Pour l'afficher : Écrire("${t.value}")`);
      }
      throw this.error(`Instruction incompréhensible : la ligne commence par ${describe(t)}.`, t);
    }

    parseTarget() {
      const name = this.expectIdent('nom de variable');
      const target = { type: 'Target', name: name.value, index: null, line: name.line, col: name.col };
      if (this.isOp('[')) {
        this.next();
        target.index = this.parseExpression();
        this.expectOp(']', 'Il manque le crochet fermant « ] ».');
      }
      return target;
    }

    parseAssignment() {
      const t = this.peek();
      // Instruction mal orthographiée : Ecrir("…"), Afficer(…)
      if (this.isOp('(', this.peek(1))) {
        const guess = closest(t.value, ['Écrire', 'Lire', 'Afficher', 'Saisir']);
        throw this.error(`Instruction inconnue « ${t.value} ».`, t,
          guess ? `Vouliez-vous dire « ${guess} » ?` : 'Les instructions sont : Écrire(…), Lire(…), et l\'affectation x ← valeur.');
      }
      const target = this.parseTarget();
      const op = this.peek();
      if (this.isOp('assign')) {
        this.next();
      } else if (this.isOp('=')) {
        this.next();
        this.warn(`Ligne ${op.line} : pour donner une valeur, utilisez « ← » (ou « <- ») ; « = » sert à comparer.`, op.line);
      } else {
        const known = this.declared.has(normalize(t.value));
        const guess = known ? null : closestShort(t.value, ['Écrire', 'Lire', 'Si', 'Pour', 'TantQue', 'Répéter', 'Selon', 'Fin', 'Sinon', 'SinonSi', 'FinSi', 'FinPour', 'FinTantQue', 'FinSelon', "Jusqu'à", 'Alors', 'Faire']);
        if (guess) {
          throw this.error(`Mot mal écrit : « ${t.value} ». Vouliez-vous écrire « ${guess} » ?`, t,
            'Vérifiez l\'orthographe du mot.');
        }
        if (this.isOp('-') && this.isOp('>', this.peek(1))) {
          throw this.error('La flèche d\'affectation est dans le mauvais sens.', op,
            `Elle pointe vers la variable : ${t.value} ← … (ou ${t.value} <- …)`);
        }
        if (this.isIdent(op) && (this.isOp('assign', this.peek(1)) || this.isOp('=', this.peek(1)))) {
          throw this.error(`Un nom de variable ne peut pas contenir d'espace (« ${t.value} ${op.value} »).`, op,
            `Utilisez le nom déclaré dans la section Variables, par exemple ${t.value}_${op.value}.`);
        }
        if (!known) {
          throw this.error(`« ${t.value} » n'est ni une instruction connue ni une variable déclarée.`, t,
            'Une instruction commence par : Écrire, Lire, Si, Pour, TantQue, Répéter, Selon, ou par une variable suivie de ←.');
        }
        throw this.error(`Après « ${t.value} », il manque la flèche « ← » pour lui donner une valeur.`, op,
          `Exemple : ${t.value} ← 0`);
      }
      if (this.atLineEnd()) {
        throw this.error(`Il manque la valeur à donner à « ${target.name} » après « ← ».`, this.peek(), `Exemple : ${target.name} ← 0`);
      }
      const expr = this.parseExpression();
      return { type: 'Assign', target, expr, line: t.line };
    }

    parseArgs(kind) {
      const start = this.next();                                 // Écrire / Lire
      const items = [];
      const parseItem = kind === 'write' ? () => this.parseExpression() : () => this.parseTarget();
      if (this.isOp('(')) {
        this.next();
        if (!this.isOp(')')) {
          items.push(parseItem());
          while (this.isOp(',')) { this.next(); items.push(parseItem()); }
        }
        if (!this.isOp(')')) {
          const t = this.peek();
          const before = this.prev();
          const isValue = t.type === 'str' || t.type === 'num' || t.type === 'word';
          if (kind === 'write' && isValue && before.type === 'word') {
            // Écrire(Bonjour tout le monde) : du texte sans guillemets
            throw this.error('Le texte à afficher doit être écrit entre guillemets " ".', before,
              'Écrivez : ' + this.quotedSuggestion(start));
          }
          if (kind === 'write' && isValue && (before.type === 'str' || before.type === 'num' || this.isOp(')', before))) {
            throw this.error(`Il manque une virgule avant ${describe(t)}.`, t,
              'Dans Écrire, les éléments sont séparés par des virgules : Écrire("Somme = ", s)');
          }
          if (kind === 'read' && isValue) {
            throw this.error(`Il manque une virgule avant ${describe(t)}.`, t, 'Pour lire plusieurs variables : Lire(a, b)');
          }
          throw this.error(`Il manque la parenthèse fermante « ) » de « ${start.value}( ».`, t,
            'Chaque « ( » doit avoir sa « ) » sur la même ligne.');
        }
        this.next();
      } else if (!this.atLineEnd()) {
        items.push(parseItem());
        while (this.isOp(',')) { this.next(); items.push(parseItem()); }
      }
      return { start, items };
    }

    /** Écrire(Bonjour tout le monde) -> Écrire("Bonjour tout le monde") */
    quotedSuggestion(start) {
      const text = this.lineText(start.line);
      const open = text.indexOf('(', start.col - 1);
      const close = text.lastIndexOf(')');
      const inside = text.slice(open + 1, close > open ? close : undefined).trim();
      const parts = inside.split(',').map(p => p.trim()).filter(Boolean).map(p => {
        if (/^".*"$/.test(p)) return p;
        if (this.declared.has(normalize(p)) || /^[\d.\s+\-*\/()]+$/.test(p)) return p;
        return '"' + p.replace(/"/g, '') + '"';
      });
      return `${start.value}(${parts.join(', ')})`;
    }

    parseWrite() {
      const { start, items } = this.parseArgs('write');
      return { type: 'Write', args: items, line: start.line };
    }

    parseRead() {
      const t = this.peek(1);
      if (this.isOp('(', t) && (this.peek(2).type === 'str' || this.peek(2).type === 'num')) {
        throw this.error('Lire attend un nom de variable, pas une valeur.', this.peek(2),
          'Pour afficher une question, utilisez d\'abord Écrire("…"), puis Lire(variable).');
      }
      const { start, items } = this.parseArgs('read');
      if (items.length === 0) {
        throw this.error('Lire a besoin d\'une variable entre parenthèses.', start, 'Exemple : Lire(x)');
      }
      return { type: 'Read', targets: items, line: start.line };
    }

    parseCondition(keyword) {
      if (this.atLineEnd()) throw this.error(`Il manque la condition après « ${keyword} ».`, this.peek(), `Exemple : ${keyword} x > 0 …`);
      const cond = this.parseExpression();
      if (this.isOp('assign')) {
        throw this.error('Dans une condition, on compare avec « = » et non avec « ← ».', this.peek(), 'Exemple : Si x = 0 Alors');
      }
      return cond;
    }

    parseIf() {
      const open = this.next();
      const node = { type: 'If', branches: [], elseBody: null, line: open.line, endLine: null, elseLine: null };
      let kw = open;
      for (;;) {
        const cond = this.parseCondition(PRETTY[kw.kw]);
        if (this.isKw('alors')) this.next();
        else if (this.isKw('faire')) throw this.error('Après la condition d\'un Si, on écrit « Alors » (pas « Faire »).', this.peek());
        else throw this.error(`Il manque « Alors » après la condition du « ${PRETTY[kw.kw]} ».`, this.peek(),
          `La ligne doit finir par Alors, par exemple : ${PRETTY[kw.kw]} x > 0 Alors`);
        const body = this.parseBlock();
        node.branches.push({ cond, body, line: kw.line });
        if (this.isKw('sinonsi')) { kw = this.next(); continue; }
        break;
      }
      if (this.isKw('sinon')) {
        node.elseLine = this.next().line;
        if (this.isOp(':')) this.next();
        node.elseBody = this.parseBlock();
        if (this.isKw('sinon') || this.isKw('sinonsi')) {
          throw this.error('Un « Si » ne peut avoir qu\'un seul « Sinon », placé en dernier.', this.peek(),
            'Pour enchaîner plusieurs cas, utilisez « SinonSi … Alors » avant le « Sinon ».');
        }
      }
      if (!this.isKw('finsi')) throw this.unexpectedCloser(this.peek(), open);
      node.endLine = this.next().line;
      return node;
    }

    parsePour() {
      const open = this.next();
      const varTok = this.peek();
      if (!this.isIdent(varTok)) throw this.error('Après « Pour », indiquez la variable compteur.', varTok, 'Exemple : Pour i de 1 à 10 Faire');
      this.next();
      if (this.isWord('allant')) this.next();
      if (this.isWord('de') || this.isOp('assign') || this.isOp('=')) this.next();
      else throw this.error(`Il manque « de » après « Pour ${varTok.value} ».`, this.peek(), `Exemple : Pour ${varTok.value} de 1 à 10 Faire`);
      const from = this.parseExpression();
      if (this.isWord('a') || this.isKw('jusqua')) this.next();
      else throw this.error('Il manque « à » et la valeur finale de la boucle Pour.', this.peek(), `Exemple : Pour ${varTok.value} de 1 à 10 Faire`);
      const to = this.parseExpression();
      let step = null;
      if (this.isWord('pas') || this.isWord('par')) {
        this.next();
        if (this.isWord('de')) this.next();
        step = this.parseExpression();
      }
      if (this.isKw('faire')) this.next();
      else if (this.isKw('alors')) throw this.error('Une boucle Pour se termine par « Faire » (pas « Alors »).', this.peek());
      const body = this.parseBlock();
      if (!this.isKw('finpour')) throw this.unexpectedCloser(this.peek(), open);
      const endLine = this.next().line;
      return { type: 'For', varName: varTok.value, varLine: varTok.line, from, to, step, body, line: open.line, endLine };
    }

    parseWhile() {
      const open = this.next();
      const cond = this.parseCondition('TantQue');
      const hasFaire = this.isKw('faire');
      if (hasFaire) this.next();
      else if (this.isKw('alors')) throw this.error('Une boucle TantQue se termine par « Faire » (pas « Alors »).', this.peek());
      this.blocks.push('tantque');
      const body = this.parseBlock();
      this.blocks.pop();
      if (!this.isKw('fintantque')) {
        if (!hasFaire && this.blocks[this.blocks.length - 1] === 'repeter') {
          throw this.error('Une boucle « Répéter » se termine par « Jusqu\'à condition », pas par « TantQue ».', open,
            'Attention, la condition s\'inverse : Répéter … TantQue a < 3 devient Répéter … Jusqu\'à a >= 3');
        }
        throw this.unexpectedCloser(this.peek(), open);
      }
      const endLine = this.next().line;
      return { type: 'While', cond, body, line: open.line, endLine };
    }

    parseRepeat() {
      const open = this.next();
      this.blocks.push('repeter');
      const body = this.parseBlock();
      this.blocks.pop();
      if (!this.isKw('jusqua')) throw this.unexpectedCloser(this.peek(), open);
      const until = this.next();
      const cond = this.parseCondition("Jusqu'à");
      return { type: 'Repeat', body, cond, line: open.line, condLine: until.line };
    }

    /** Une ligne « valeur(s) : … » de Selon ? (un « : » avant toute affectation) */
    isCaseLabelLine() {
      const first = this.peek();
      if (first.type === 'word' && first.kw && STATEMENT_KW.has(first.kw)) return false;
      let depth = 0;
      for (let k = 0; ; k++) {
        const t = this.peek(k);
        if (t.type === 'nl' || t.type === 'eof') return false;
        if (t.type === 'op') {
          if (t.value === '(' || t.value === '[') depth++;
          else if (t.value === ')' || t.value === ']') depth--;
          else if (t.value === 'assign') return false;
          else if (t.value === ':' && depth === 0) return true;
        }
      }
    }

    parseSwitch() {
      const open = this.next();
      const expr = this.parseCondition('Selon');
      if (this.isKw('faire') || this.isOp(':')) this.next();
      const node = { type: 'Switch', expr, cases: [], elseBody: null, line: open.line, elseLine: null, endLine: null };

      const parseCaseBody = () => {
        const stmts = [];
        for (;;) {
          this.skipNewlines();
          const t = this.peek();
          if (t.type === 'eof' || (t.type === 'word' && CLOSERS.has(t.kw))) return stmts;
          if (this.isCaseLabelLine()) return stmts;
          stmts.push(this.parseStatement());
          this.endStatement();
        }
      };

      for (;;) {
        this.skipNewlines();
        const t = this.peek();
        if (this.isKw('finselon')) { node.endLine = this.next().line; break; }
        if (this.isKw('sinon')) {
          node.elseLine = this.next().line;
          if (this.isOp(':')) this.next();
          node.elseBody = parseCaseBody();
          if (!this.isKw('finselon')) throw this.unexpectedCloser(this.peek(), open);
          continue;
        }
        if (t.type === 'eof' || (t.type === 'word' && CLOSERS.has(t.kw))) throw this.unexpectedCloser(t, open);
        if (!this.isCaseLabelLine()) {
          throw this.error('Dans « Selon », chaque cas commence par une valeur suivie de « : ».', t,
            'Exemple :  1 : Écrire("Lundi")');
        }
        const values = [this.parseExpression()];
        while (this.isOp(',')) { this.next(); values.push(this.parseExpression()); }
        this.expectOp(':', 'Il manque « : » après la valeur du cas.', 'Exemple :  1 : Écrire("Lundi")');
        node.cases.push({ values, body: parseCaseBody(), line: t.line });
      }
      return node;
    }

    // Expressions

    parseExpression() { return this.parseOr(); }

    parseOr() {
      let left = this.parseAnd();
      while (this.isKw('ou')) {
        const op = this.next();
        left = { type: 'Bin', op: 'ou', left, right: this.parseAnd(), line: op.line };
      }
      return left;
    }

    parseAnd() {
      let left = this.parseNot();
      while (this.isKw('et')) {
        const op = this.next();
        left = { type: 'Bin', op: 'et', left, right: this.parseNot(), line: op.line };
      }
      return left;
    }

    parseNot() {
      if (this.isKw('non')) {
        const op = this.next();
        return { type: 'Un', op: 'non', expr: this.parseNot(), line: op.line };
      }
      return this.parseComparison();
    }

    parseComparison() {
      const left = this.parseAdditive();
      const t = this.peek();
      if (t.type === 'op' && COMPARISONS.has(t.value)) {
        this.next();
        const right = this.parseAdditive();
        const node = { type: 'Bin', op: t.value, left, right, line: t.line };
        const t2 = this.peek();
        if (t2.type === 'op' && COMPARISONS.has(t2.value)) {
          throw this.error('Une double comparaison comme « 1 < x < 5 » ne s\'écrit pas ainsi.', t2,
            'Écrivez deux comparaisons reliées par ET : (x > 1) ET (x < 5)');
        }
        return node;
      }
      return left;
    }

    parseAdditive() {
      let left = this.parseMultiplicative();
      for (;;) {
        const t = this.peek();
        if (t.type === 'op' && (t.value === '+' || t.value === '-' || t.value === '&')) {
          this.next();
          left = { type: 'Bin', op: t.value, left, right: this.parseMultiplicative(), line: t.line };
        } else return left;
      }
    }

    parseMultiplicative() {
      let left = this.parseUnary();
      for (;;) {
        const t = this.peek();
        let op = null;
        if (t.type === 'op' && (t.value === '*' || t.value === '/' || t.value === 'mod')) op = t.value;
        else if (this.isKw('div') || this.isKw('mod')) op = t.kw;
        if (!op) return left;
        this.next();
        left = { type: 'Bin', op, left, right: this.parseUnary(), line: t.line };
      }
    }

    parseUnary() {
      const t = this.peek();
      if (this.isOp('-') || this.isOp('+')) {
        this.next();
        const expr = this.parseUnary();
        return t.value === '-' ? { type: 'Un', op: '-', expr, line: t.line } : expr;
      }
      return this.parsePower();
    }

    parsePower() {
      const base = this.parsePrimary();
      if (this.isOp('^')) {
        const t = this.next();
        return { type: 'Bin', op: '^', left: base, right: this.parseUnary(), line: t.line };
      }
      return base;
    }

    parsePrimary() {
      const t = this.peek();
      if (t.type === 'num') { this.next(); return { type: 'Num', value: t.value, line: t.line }; }
      if (t.type === 'str') { this.next(); return { type: 'Str', value: t.value, line: t.line }; }
      if (this.isKw('vrai') || this.isKw('faux')) { this.next(); return { type: 'Bool', value: t.kw === 'vrai', line: t.line }; }
      if (this.isOp('(')) {
        this.next();
        if (this.isOp(')')) throw this.error('Parenthèses vides : il manque une valeur entre « ( » et « ) ».', this.peek());
        const e = this.parseExpression();
        if (!this.isOp(')')) throw this.error(`Il manque la parenthèse fermante « ) » (trouvé : ${describe(this.peek())}).`, this.peek(),
          'Chaque « ( » doit avoir son « ) ».');
        this.next();
        return e;
      }
      if (this.isIdent(t)) {
        this.next();
        if (this.isOp('(')) return this.parseCall(t);
        if (this.isOp('[')) {
          this.next();
          const index = this.parseExpression();
          this.expectOp(']', 'Il manque le crochet fermant « ] ».');
          return { type: 'Index', name: t.value, index, line: t.line, col: t.col };
        }
        return { type: 'Var', name: t.value, line: t.line, col: t.col };
      }
      // Erreurs fréquentes
      const before = this.prev();
      const after = before && before.type === 'op' ? ` après ${describe(before)}` : '';
      if (this.atLineEnd(t)) throw this.error(`Expression incomplète : il manque une valeur${after}.`, t);
      if (t.type === 'word' && t.kw) {
        throw this.error(`« ${t.value} » est un mot réservé : il ne peut pas être utilisé comme valeur${after}.`, t);
      }
      throw this.error(`Valeur attendue${after}, mais trouvé : ${describe(t)}.`, t);
    }

    parseCall(nameTok) {
      const key = normalize(nameTok.value).replace(/_/g, '');
      const fn = FUNCTIONS[key];
      if (!fn) {
        const all = [...new Set(Object.values(FUNCTIONS).map(f => f.name))];
        const guess = closest(nameTok.value, [...all, 'Ecrire', 'Lire']);
        throw this.error(`Fonction inconnue « ${nameTok.value}(…) ».`, nameTok,
          guess ? `Vouliez-vous dire « ${guess} » ?` : 'Consultez l\'aide pour la liste des fonctions disponibles.');
      }
      this.next();                                               // (
      const args = [];
      if (!this.isOp(')')) {
        args.push(this.parseExpression());
        while (this.isOp(',')) { this.next(); args.push(this.parseExpression()); }
      }
      this.expectOp(')', `Il manque la parenthèse fermante « ) » de « ${nameTok.value}( ».`);
      if (args.length < fn.min || args.length > fn.max) {
        const n = fn.min === fn.max ? `${fn.min} valeur${fn.min > 1 ? 's' : ''}` : `entre ${fn.min} et ${fn.max === Infinity ? 'plusieurs' : fn.max} valeurs`;
        throw this.error(`La fonction « ${nameTok.value} » attend ${n}, mais en a reçu ${args.length}.`, nameTok, fn.doc);
      }
      return { type: 'Call', name: fn.name, display: nameTok.value, args, line: nameTok.line };
    }
  }

  // Vérifications après analyse (sémantique)

  /** Évalue une expression constante (tailles de tableaux, constantes). */
  function staticValue(expr, consts) {
    switch (expr.type) {
      case 'Num': case 'Str': case 'Bool': return expr.value;
      case 'Var': {
        const c = consts.get(normalize(expr.name));
        if (c === undefined) throw new AlgoError(`« ${expr.name} » doit être un nombre ou une constante déjà déclarée.`, expr.line);
        return c;
      }
      case 'Un':
        if (expr.op === '-') return -staticValue(expr.expr, consts);
        break;
      case 'Bin': {
        const a = staticValue(expr.left, consts), b = staticValue(expr.right, consts);
        switch (expr.op) {
          case '+': return a + b; case '-': return a - b; case '*': return a * b;
          case '/': return a / b; case 'div': return Math.trunc(a / b); case 'mod': return a % b;
          case '^': return Math.pow(a, b); case '&': return String(a) + String(b);
        }
      }
    }
    throw new AlgoError('Cette valeur doit pouvoir être calculée avant l\'exécution (nombres et constantes seulement).', expr.line);
  }

  function check(prog, warnings) {
    const symbols = new Map();             // nom normalisé -> info
    const constValues = new Map();

    for (const c of prog.consts) {
      const key = normalize(c.name);
      if (symbols.has(key)) throw new AlgoError(`« ${c.name} » est déclaré deux fois.`, c.line);
      c.value = staticValue(c.expr, constValues);
      constValues.set(key, c.value);
      symbols.set(key, { name: c.name, kind: 'const', type: inferType(c.value), line: c.line });
    }
    for (const v of prog.vars) {
      const key = normalize(v.name);
      if (symbols.has(key)) {
        const other = symbols.get(key);
        throw new AlgoError(`« ${v.name} » est déclaré deux fois (déjà déclaré ligne ${other.line}).`, v.line,
          { hint: 'Chaque variable ne se déclare qu\'une seule fois. Les noms ne tiennent pas compte des majuscules ni des accents.' });
      }
      if (v.array) {
        const lo = staticValue(v.array.loExpr, constValues), hi = staticValue(v.array.hiExpr, constValues);
        if (!Number.isInteger(lo) || !Number.isInteger(hi)) throw new AlgoError('Les bornes d\'un tableau doivent être des nombres entiers.', v.line);
        if (hi < lo) throw new AlgoError(`Tableau « ${v.name} » : la borne de fin (${hi}) est plus petite que celle du début (${lo}).`, v.line);
        if (hi - lo + 1 > 100000) throw new AlgoError(`Tableau « ${v.name} » trop grand (maximum 100 000 cases).`, v.line);
        v.array.lo = lo; v.array.hi = hi;
      }
      symbols.set(key, { name: v.name, kind: 'var', type: v.type, array: v.array, line: v.line });
    }

    const names = [...symbols.values()].map(s => s.name);

    const lookup = (name, line) => {
      const s = symbols.get(normalize(name));
      if (s) return s;
      const guess = closest(name, names);
      throw new AlgoError(`La variable « ${name} » n'est pas déclarée.`, line, {
        hint: (guess ? `Vouliez-vous dire « ${guess} » ? Sinon, ajoutez` : 'Ajoutez') +
          ` « ${name} : Entier » (ou le bon type) dans la section Variables.`
      });
    };

    const visitExpr = (e) => {
      switch (e.type) {
        case 'Var': {
          const s = lookup(e.name, e.line);
          if (s.array) throw new AlgoError(`« ${e.name} » est un tableau : indiquez la case voulue, par exemple ${e.name}[1].`, e.line);
          break;
        }
        case 'Index': {
          const s = lookup(e.name, e.line);
          if (!s.array) throw new AlgoError(`« ${e.name} » n'est pas un tableau : on ne peut pas écrire ${e.name}[…].`, e.line);
          visitExpr(e.index);
          break;
        }
        case 'Bin': visitExpr(e.left); visitExpr(e.right); break;
        case 'Un': visitExpr(e.expr); break;
        case 'Call': e.args.forEach(visitExpr); break;
      }
    };

    const visitTarget = (t, action) => {
      const s = lookup(t.name, t.line);
      if (s.kind === 'const') {
        throw new AlgoError(`« ${t.name} » est une constante : sa valeur ne peut pas être modifiée (${action}).`, t.line,
          { hint: 'Si la valeur doit changer, déclarez-la dans la section Variables.' });
      }
      if (s.array && !t.index) throw new AlgoError(`« ${t.name} » est un tableau : indiquez la case, par exemple ${t.name}[i].`, t.line);
      if (!s.array && t.index) throw new AlgoError(`« ${t.name} » n'est pas un tableau : on ne peut pas écrire ${t.name}[…].`, t.line);
      if (t.index) visitExpr(t.index);
    };

    const visitBlock = (stmts) => stmts.forEach(visitStmt);
    function visitStmt(s) {
      switch (s.type) {
        case 'Assign': visitTarget(s.target, 'affectation'); visitExpr(s.expr); break;
        case 'Write':
          for (const a of s.args) {
            if (a.type === 'Var' && !symbols.has(normalize(a.name))) {
              const guess = closest(a.name, names);
              throw new AlgoError(`« ${a.name} » n'est pas une variable déclarée.`, a.line, {
                hint: (guess ? `Vouliez-vous dire « ${guess} » ? ` : '') +
                  `Si c'est un texte à afficher, mettez-le entre guillemets : Écrire("${a.name}")`
              });
            }
            if (a.type === 'Var' && symbols.get(normalize(a.name))?.array) { a.wholeArray = true; continue; }
            visitExpr(a);
          }
          break;
        case 'Read': s.targets.forEach(t => visitTarget(t, 'lecture')); break;
        case 'If':
          s.branches.forEach(b => { visitExpr(b.cond); visitBlock(b.body); });
          if (s.elseBody) visitBlock(s.elseBody);
          break;
        case 'For': {
          const v = lookup(s.varName, s.varLine);
          if (v.kind === 'const') throw new AlgoError(`« ${s.varName} » est une constante : elle ne peut pas servir de compteur.`, s.varLine);
          if (v.array) throw new AlgoError(`Le compteur de la boucle Pour ne peut pas être un tableau.`, s.varLine);
          if (v.type !== 'entier' && v.type !== 'reel') {
            throw new AlgoError(`Le compteur « ${s.varName} » d'une boucle Pour doit être un nombre (Entier).`, s.varLine,
              { hint: `Déclarez-le ainsi : ${s.varName} : Entier` });
          }
          visitExpr(s.from); visitExpr(s.to); if (s.step) visitExpr(s.step);
          checkCounterNotAssigned(s.body, normalize(s.varName), s.varName);
          visitBlock(s.body);
          break;
        }
        case 'While': visitExpr(s.cond); visitBlock(s.body); break;
        case 'Repeat': visitBlock(s.body); visitExpr(s.cond); break;
        case 'Switch':
          visitExpr(s.expr);
          s.cases.forEach(c => { c.values.forEach(visitExpr); visitBlock(c.body); });
          if (s.elseBody) visitBlock(s.elseBody);
          break;
      }
    }

    function checkCounterNotAssigned(stmts, key, name) {
      const walk = (list) => list.forEach(st => {
        if ((st.type === 'Assign' && !st.target.index && normalize(st.target.name) === key) ||
            (st.type === 'Read' && st.targets.some(t => !t.index && normalize(t.name) === key))) {
          warnings.push({ message: `Ligne ${st.line} : le compteur « ${name} » est modifié à l'intérieur de sa boucle Pour. C'est déconseillé.`, line: st.line });
        }
        if (st.type === 'If') { st.branches.forEach(b => walk(b.body)); if (st.elseBody) walk(st.elseBody); }
        if (st.type === 'For' || st.type === 'While' || st.type === 'Repeat') walk(st.body);
        if (st.type === 'Switch') { st.cases.forEach(c => walk(c.body)); if (st.elseBody) walk(st.elseBody); }
      });
      walk(stmts);
    }

    visitBlock(prog.body);
    prog.symbols = symbols;
  }

  function inferType(v) {
    if (typeof v === 'boolean') return 'booleen';
    if (typeof v === 'string') return v.length === 1 ? 'caractere' : 'chaine';
    return Number.isInteger(v) ? 'entier' : 'reel';
  }

  /**
   * Analyse un texte complet.
   * @returns {{ program: object, warnings: {message, line}[] }}
   * @throws {AlgoError}
   */
  function parse(source) {
    const tokens = tokenize(source);
    const parser = new Parser(tokens, String(source).replace(/\r\n?/g, '\n').split('\n'));
    const program = parser.parseProgram();
    check(program, parser.warnings);
    return { program, warnings: parser.warnings };
  }

  return { parse, Parser, FUNCTIONS, TYPE_LABEL, PRETTY, closest, inferType };
});
