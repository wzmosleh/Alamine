/* Algonote, interpréteur.
   run() est un générateur : il s'arrête avant chaque instruction ('step'),
   envoie ce qu'il faut afficher ('output') et attend ce que l'utilisateur tape
   sur Lire() ('input', on reprend avec gen.next(texte)). C'est ce qui permet
   le pas à pas sans bloquer la page. */
(function (root, factory) {
  'use strict';
  const isNode = typeof module === 'object' && module.exports && typeof require === 'function';
  const deps = isNode ? Object.assign({}, require('./lexer.js'), require('./parser.js')) : root.Algonote;
  const api = factory(deps);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Algonote = Object.assign(root.Algonote || {}, api);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (deps) {
  'use strict';
  const { AlgoError, normalize, TYPE_LABEL } = deps;

  const DEFAULT_MAX_STEPS = 2000000;

  /** Une valeur telle qu'on l'affiche à l'écran. */
  function formatValue(v) {
    if (v === undefined || v === null) return '?';
    if (typeof v === 'boolean') return v ? 'Vrai' : 'Faux';
    if (typeof v === 'number') {
      if (Number.isNaN(v)) return 'NaN';
      if (!Number.isFinite(v)) return v > 0 ? 'Infini' : '-Infini';
      if (Number.isInteger(v)) return String(v);
      return String(Number(v.toPrecision(12)));
    }
    return String(v);
  }

  function kindOf(v) {
    if (typeof v === 'number') return 'nombre';
    if (typeof v === 'string') return 'texte';
    if (typeof v === 'boolean') return 'booléen (Vrai/Faux)';
    return 'valeur inconnue';
  }

  function show(v) {
    return typeof v === 'string' ? `"${v}"` : formatValue(v);
  }

  /** Interprète une saisie selon le type attendu. Renvoie { ok, value, message }. */
  function parseInput(raw, type) {
    const text = String(raw);
    const t = text.trim();
    if (t === '' && type !== 'chaine') return { ok: false, message: 'Rien n\'a été tapé.' };
    switch (type) {
      case 'entier':
        if (/^[+-]?\d+$/.test(t)) return { ok: true, value: parseInt(t, 10) };
        if (/^[+-]?\d*[.,]\d+$/.test(t)) return { ok: false, message: `« ${t} » est un nombre à virgule : un nombre Entier est attendu (exemple : 12).` };
        return { ok: false, message: `« ${t} » n'est pas un nombre Entier (exemple : 12 ou -5).` };
      case 'reel': {
        const n = t.replace(',', '.');
        if (/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(n)) return { ok: true, value: parseFloat(n) };
        return { ok: false, message: `« ${t} » n'est pas un nombre (exemple : 3.5 ou 3,5).` };
      }
      case 'caractere':
        if ([...text].length === 1) return { ok: true, value: text };
        return { ok: false, message: 'Un seul caractère est attendu (exemple : A).' };
      case 'booleen': {
        const b = normalize(t);
        if (['vrai', 'v', 'oui', '1', 'true'].includes(b)) return { ok: true, value: true };
        if (['faux', 'f', 'non', '0', 'false'].includes(b)) return { ok: true, value: false };
        return { ok: false, message: 'Tapez Vrai ou Faux.' };
      }
      default:
        return { ok: true, value: text };
    }
  }

  class Interpreter {
    /**
     * @param {object} program AST produit par parse()
     * @param {{maxSteps?: number, random?: () => number}} options
     */
    constructor(program, options = {}) {
      this.program = program;
      this.maxSteps = options.maxSteps || DEFAULT_MAX_STEPS;
      this.random = options.random || Math.random;
      this.steps = 0;
      this.env = new Map();
      this.changed = new Set();        // variables modifiées par la dernière instruction
      this.reads = new Set();          // cases lues par la dernière instruction : « a » ou « t[3] »
      this.writes = new Set();         // cases écrites par la dernière instruction
      this.currentLine = null;

      for (const c of program.consts) {
        this.env.set(normalize(c.name), {
          name: c.name, kind: 'const', type: c.declaredType || deps.inferType(c.value),
          value: c.value, init: true, array: null
        });
      }
      for (const v of program.vars) {
        const entry = { name: v.name, kind: 'var', type: v.type, value: undefined, init: false, array: null };
        if (v.array) {
          entry.array = { lo: v.array.lo, hi: v.array.hi };
          entry.value = new Array(v.array.hi - v.array.lo + 1).fill(undefined);
        }
        this.env.set(normalize(v.name), entry);
      }
    }

    /** État des variables pour l'affichage (tableau des variables). */
    getVariables() {
      return [...this.env.values()].map(e => ({
        name: e.name,
        kind: e.kind,
        type: e.type,
        typeLabel: (e.array ? `Tableau[${e.array.lo}..${e.array.hi}] de ` : '') + (TYPE_LABEL[e.type] || e.type),
        init: e.array ? e.value.some(x => x !== undefined) : e.init,
        value: e.array ? e.value.slice() : e.value,
        lo: e.array ? e.array.lo : null,
        display: e.array
          ? '[' + e.value.map(x => (x === undefined ? '?' : show(x))).join(', ') + ']'
          : (e.init ? show(e.value) : '?'),
        changed: this.changed.has(normalize(e.name))
      }));
    }

    err(message, line, hint) {
      return new AlgoError(message, line, { kind: 'exécution', hint });
    }

    // Générateur

    *run() {
      yield* this.execBlock(this.program.body);
      this.changed.clear();
      yield { type: 'end', line: this.program.endLine };
    }

    *step(line) {
      this.steps++;
      if (this.steps > this.maxSteps) {
        throw this.err('L\'algorithme semble ne jamais s\'arrêter (boucle infinie ?).', line,
          'Vérifiez que la condition de la boucle finit par changer : la variable testée doit être modifiée dans la boucle.');
      }
      this.currentLine = line;
      yield { type: 'step', line };
      // Après la pause : on repart à zéro pour l'instruction qui va s'exécuter.
      this.changed.clear();
      this.reads.clear();
      this.writes.clear();
    }

    *execBlock(stmts) {
      for (const s of stmts) yield* this.exec(s);
    }

    *exec(s) {
      switch (s.type) {
        case 'Assign': {
          yield* this.step(s.line);
          const value = this.eval(s.expr);
          this.assign(s.target, value, s.line);
          return;
        }
        case 'Write': {
          yield* this.step(s.line);
          const parts = s.args.map(a => {
            if (a.wholeArray) {
              const e = this.env.get(normalize(a.name));
              return { text: '[' + e.value.map(x => formatValue(x)).join(', ') + ']', isText: false };
            }
            const v = this.eval(a);
            return { text: formatValue(v), isText: typeof v === 'string' };
          });
          // Deux valeurs non textuelles côte à côte sont séparées par un espace.
          let text = '';
          parts.forEach((p, i) => {
            if (i > 0 && !p.isText && !parts[i - 1].isText) text += ' ';
            text += p.text;
          });
          yield { type: 'output', text, line: s.line };
          return;
        }
        case 'Read': {
          yield* this.step(s.line);
          for (const t of s.targets) {
            const entry = this.env.get(normalize(t.name));
            let index = null;
            if (t.index) index = this.checkIndex(entry, this.eval(t.index), t.line);
            const label = t.index ? `${entry.name}[${index}]` : entry.name;
            for (;;) {
              const raw = yield { type: 'input', name: label, varType: entry.type, typeLabel: TYPE_LABEL[entry.type], line: s.line };
              if (raw === undefined || raw === null) throw this.err('Exécution arrêtée pendant la saisie.', s.line);
              const r = parseInput(raw, entry.type);
              if (r.ok) {
                this.store(entry, index, r.value);
                break;
              }
              yield { type: 'notice', text: r.message + ' Recommencez.', line: s.line };
            }
          }
          return;
        }
        case 'If': {
          for (let k = 0; k < s.branches.length; k++) {
            const b = s.branches[k];
            yield* this.step(b.line);
            if (this.condition(b.cond, k === 0 ? 'Si' : 'SinonSi', b.line)) {
              yield* this.execBlock(b.body);
              return;
            }
          }
          if (s.elseBody) yield* this.execBlock(s.elseBody);
          return;
        }
        case 'For': {
          yield* this.step(s.line);
          const from = this.number(this.eval(s.from), 'La valeur de départ de la boucle Pour', s.line);
          const to = this.number(this.eval(s.to), 'La valeur de fin de la boucle Pour', s.line);
          const stepV = s.step ? this.number(this.eval(s.step), 'Le pas de la boucle Pour', s.line) : 1;
          if (stepV === 0) throw this.err('Le pas d\'une boucle Pour ne peut pas être 0 : la boucle ne finirait jamais.', s.line);
          const target = { name: s.varName, index: null, line: s.line };
          let i = from;
          let first = true;
          for (;;) {
            if (!first) yield* this.step(s.line);
            first = false;
            if (stepV > 0 ? i > to : i < to) break;
            this.assign(target, i, s.line);
            yield* this.execBlock(s.body);
            // On repart de la valeur actuelle du compteur (comme dans la plupart des langages).
            const cur = this.env.get(normalize(s.varName)).value;
            i = cur + stepV;
          }
          return;
        }
        case 'While': {
          for (;;) {
            yield* this.step(s.line);
            if (!this.condition(s.cond, 'TantQue', s.line)) return;
            yield* this.execBlock(s.body);
          }
        }
        case 'Repeat': {
          yield* this.step(s.line);
          for (;;) {
            yield* this.execBlock(s.body);
            yield* this.step(s.condLine);
            if (this.condition(s.cond, "Jusqu'à", s.condLine)) return;
          }
        }
        case 'Switch': {
          yield* this.step(s.line);
          const v = this.eval(s.expr);
          for (const c of s.cases) {
            for (const valExpr of c.values) {
              const cv = this.eval(valExpr);
              if (this.compare('=', v, cv, c.line)) {
                yield* this.execBlock(c.body);
                return;
              }
            }
          }
          if (s.elseBody) yield* this.execBlock(s.elseBody);
          return;
        }
        default:
          throw this.err(`Instruction inconnue (${s.type}).`, s.line);
      }
    }

    // Variables

    checkIndex(entry, idx, line) {
      if (typeof idx !== 'number' || !Number.isInteger(idx)) {
        throw this.err(`L'indice du tableau « ${entry.name} » doit être un nombre entier (reçu : ${show(idx)}).`, line);
      }
      const { lo, hi } = entry.array;
      if (idx < lo || idx > hi) {
        throw this.err(`Case ${entry.name}[${idx}] inexistante : les indices vont de ${lo} à ${hi}.`, line,
          'Vérifiez les bornes de votre boucle Pour et la taille déclarée du tableau.');
      }
      return idx;
    }

    /** Vérifie que la valeur convient au type de la variable. */
    coerce(entry, value, line, label) {
      const T = TYPE_LABEL[entry.type];
      switch (entry.type) {
        case 'entier':
          if (typeof value === 'number' && Number.isInteger(value)) return value;
          if (typeof value === 'number' && Number.isFinite(value)) {
            throw this.err(`« ${label} » est de type Entier : impossible d'y ranger ${formatValue(value)} (nombre à virgule).`, line,
              `Déclarez « ${entry.name} » en Réel, ou utilisez Ent(…), Arrondi(…) ou « div » pour obtenir un entier.`);
          }
          break;
        case 'reel':
          if (typeof value === 'number') return value;
          break;
        case 'chaine':
          if (typeof value === 'string') return value;
          break;
        case 'caractere':
          if (typeof value === 'string' && [...value].length === 1) return value;
          if (typeof value === 'string') {
            throw this.err(`« ${label} » est de type Caractère : il ne peut contenir qu'un seul caractère (reçu : "${value}").`, line,
              `Déclarez « ${entry.name} » en Chaîne pour ranger un texte.`);
          }
          break;
        case 'booleen':
          if (typeof value === 'boolean') return value;
          break;
      }
      if (typeof value === 'number' && !Number.isFinite(value)) {
        throw this.err(`Le résultat du calcul n'est pas un nombre valide (${formatValue(value)}).`, line);
      }
      const hint = entry.type === 'chaine' && typeof value === 'number'
        ? 'Un texte s\'écrit entre guillemets, ou utilisez Chaine(x) pour convertir un nombre.'
        : (entry.type === 'entier' || entry.type === 'reel') && typeof value === 'string'
          ? 'Utilisez Nombre(texte) pour convertir un texte en nombre.' : null;
      throw this.err(`« ${label} » est de type ${T} : impossible d'y ranger ${show(value)} (${kindOf(value)}).`, line, hint);
    }

    /** Cases lues et écrites par la dernière instruction (pour la vue Mémoire). */
    getAccess() {
      return { reads: new Set(this.reads), writes: new Set(this.writes) };
    }

    store(entry, index, value) {
      this.writes.add(entry.array ? `${normalize(entry.name)}[${index}]` : normalize(entry.name));
      if (entry.array) entry.value[index - entry.array.lo] = value;
      else { entry.value = value; entry.init = true; }
      this.changed.add(normalize(entry.name));
    }

    assign(target, value, line) {
      const entry = this.env.get(normalize(target.name));
      let index = null;
      if (target.index) index = this.checkIndex(entry, this.eval(target.index), line);
      const label = target.index ? `${entry.name}[${index}]` : entry.name;
      this.store(entry, index, this.coerce(entry, value, line, label));
    }

    // Expressions

    condition(expr, keyword, line) {
      const v = this.eval(expr);
      if (typeof v !== 'boolean') {
        throw this.err(`La condition du « ${keyword} » doit être Vrai ou Faux, mais elle vaut ${show(v)}.`, line,
          'Une condition est une comparaison, par exemple : x > 0, n = 10, rep <> "oui".');
      }
      return v;
    }

    number(v, what, line) {
      if (typeof v !== 'number') throw this.err(`${what} doit être un nombre (reçu : ${show(v)}).`, line);
      return v;
    }

    eval(e) {
      switch (e.type) {
        case 'Num': case 'Str': case 'Bool': return e.value;
        case 'Var': {
          const entry = this.env.get(normalize(e.name));
          this.reads.add(normalize(e.name));
          if (!entry.init) {
            throw this.err(`La variable « ${entry.name} » est utilisée avant d'avoir reçu une valeur.`, e.line,
              `Donnez-lui d'abord une valeur (${entry.name} ← …) ou lisez-la (Lire(${entry.name})).`);
          }
          return entry.value;
        }
        case 'Index': {
          const entry = this.env.get(normalize(e.name));
          const idx = this.checkIndex(entry, this.eval(e.index), e.line);
          this.reads.add(`${normalize(e.name)}[${idx}]`);
          const v = entry.value[idx - entry.array.lo];
          if (v === undefined) {
            throw this.err(`La case ${entry.name}[${idx}] est utilisée avant d'avoir reçu une valeur.`, e.line,
              'Remplissez le tableau (par une boucle Pour) avant de lire ses cases.');
          }
          return v;
        }
        case 'Un': {
          const v = this.eval(e.expr);
          if (e.op === '-') {
            if (typeof v !== 'number') throw this.err(`Le signe « - » s'applique à un nombre, pas à ${show(v)}.`, e.line);
            return -v;
          }
          if (typeof v !== 'boolean') throw this.err(`NON s'applique à une condition (Vrai/Faux), pas à ${show(v)}.`, e.line);
          return !v;
        }
        case 'Bin': return this.binary(e);
        case 'Call': return this.call(e);
      }
      throw this.err(`Expression inconnue (${e.type}).`, e.line);
    }

    binary(e) {
      const op = e.op, line = e.line;
      if (op === 'et' || op === 'ou') {
        const word = op === 'et' ? 'ET' : 'OU';
        const a = this.eval(e.left);
        if (typeof a !== 'boolean') throw this.err(`${word} relie deux conditions (Vrai/Faux), mais la partie gauche vaut ${show(a)}.`, line,
          'Exemple : (x > 0) ET (x < 10)');
        if (op === 'et' && !a) return false;
        if (op === 'ou' && a) return true;
        const b = this.eval(e.right);
        if (typeof b !== 'boolean') throw this.err(`${word} relie deux conditions (Vrai/Faux), mais la partie droite vaut ${show(b)}.`, line,
          'Exemple : (x > 0) ET (x < 10)');
        return b;
      }
      const a = this.eval(e.left), b = this.eval(e.right);
      if (['=', '<>', '<', '<=', '>', '>='].includes(op)) return this.compare(op, a, b, line);

      if (op === '&' || (op === '+' && (typeof a === 'string' || typeof b === 'string'))) {
        if (typeof a === 'boolean' || typeof b === 'boolean') {
          throw this.err('On ne peut pas coller un booléen (Vrai/Faux) à un texte avec « + ».', line);
        }
        return formatValue(a) + formatValue(b);
      }
      const sym = { '+': '+', '-': '-', '*': '*', '/': '/', '^': '^', div: 'div', mod: 'mod' }[op];
      if (typeof a !== 'number' || typeof b !== 'number') {
        const bad = typeof a !== 'number' ? a : b;
        throw this.err(`L'opération « ${sym} » s'applique à des nombres, pas à ${show(bad)} (${kindOf(bad)}).`, line);
      }
      switch (op) {
        case '+': return a + b;
        case '-': return a - b;
        case '*': return a * b;
        case '/':
          if (b === 0) throw this.err('Division par zéro impossible.', line, 'Vérifiez avec un Si que le diviseur n\'est pas égal à 0.');
          return a / b;
        case '^': {
          const r = Math.pow(a, b);
          if (Number.isNaN(r)) throw this.err(`Calcul impossible : ${formatValue(a)} ^ ${formatValue(b)}.`, line);
          return r;
        }
        case 'div': case 'mod':
          if (!Number.isInteger(a) || !Number.isInteger(b)) {
            throw this.err(`« ${op} » s'utilise avec deux nombres entiers (reçu : ${formatValue(a)} et ${formatValue(b)}).`, line);
          }
          if (b === 0) throw this.err(`« ${op} » par zéro impossible.`, line, 'Vérifiez avec un Si que le diviseur n\'est pas égal à 0.');
          return op === 'div' ? Math.trunc(a / b) : a % b;
      }
      throw this.err(`Opérateur inconnu « ${op} ».`, line);
    }

    compare(op, a, b, line) {
      if (typeof a !== typeof b) {
        throw this.err(`Comparaison impossible entre ${show(a)} (${kindOf(a)}) et ${show(b)} (${kindOf(b)}).`, line,
          typeof a === 'string' || typeof b === 'string' ? 'Un texte se compare à un texte : mettez les guillemets, par exemple rep = "oui".' : null);
      }
      if (typeof a === 'boolean' && !(op === '=' || op === '<>')) {
        throw this.err('Les booléens (Vrai/Faux) se comparent seulement avec = ou <>.', line);
      }
      // Tolérance aux erreurs d'arrondi : 0.1 + 0.2 = 0.3 est Vrai.
      const eq = typeof a === 'number' ? Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)) : a === b;
      switch (op) {
        case '=': return eq;
        case '<>': return !eq;
        case '<': return !eq && a < b;
        case '<=': return eq || a < b;
        case '>': return !eq && a > b;
        case '>=': return eq || a > b;
      }
      return false;
    }

    call(e) {
      const args = e.args.map(a => this.eval(a));
      const line = e.line, name = e.display;
      const num = (v, i = 0) => {
        if (typeof v !== 'number') throw this.err(`${name}(…) attend un nombre en position ${i + 1}, pas ${show(v)}.`, line);
        return v;
      };
      const int = (v, i = 0) => {
        num(v, i);
        if (!Number.isInteger(v)) throw this.err(`${name}(…) attend un nombre entier en position ${i + 1}, pas ${formatValue(v)}.`, line);
        return v;
      };
      const str = (v, i = 0) => {
        if (typeof v !== 'string') throw this.err(`${name}(…) attend un texte en position ${i + 1}, pas ${show(v)}.`, line);
        return v;
      };
      switch (e.name) {
        case 'abs': return Math.abs(num(args[0]));
        case 'racine': {
          const x = num(args[0]);
          if (x < 0) throw this.err(`Racine d'un nombre négatif (${formatValue(x)}) impossible.`, line);
          return Math.sqrt(x);
        }
        case 'carre': return num(args[0]) * args[0];
        case 'puissance': return Math.pow(num(args[0]), num(args[1], 1));
        case 'arrondi': return Math.round(num(args[0]));
        case 'ent': return Math.floor(num(args[0]));
        case 'alea': {
          if (args.length === 0) return this.random();
          if (args.length === 1) return Math.floor(this.random() * int(args[0]));
          const a = int(args[0]), b = int(args[1], 1);
          if (b < a) throw this.err(`Alea(${a}, ${b}) : le premier nombre doit être le plus petit.`, line);
          return a + Math.floor(this.random() * (b - a + 1));
        }
        case 'max': case 'min': {
          args.forEach((v, i) => num(v, i));
          return e.name === 'max' ? Math.max(...args) : Math.min(...args);
        }
        case 'longueur': return [...str(args[0])].length;
        case 'majuscule': return str(args[0]).toUpperCase();
        case 'minuscule': return str(args[0]).toLowerCase();
        case 'souschaine': {
          const s = [...str(args[0])], p = int(args[1], 1), n = int(args[2], 2);
          if (p < 1) throw this.err(`${name} : la position commence à 1.`, line);
          return s.slice(p - 1, p - 1 + Math.max(0, n)).join('');
        }
        case 'caractere_a': {
          const s = [...str(args[0])], i = int(args[1], 1);
          if (i < 1 || i > s.length) throw this.err(`${name} : position ${i} inexistante (le texte a ${s.length} caractère(s)).`, line);
          return s[i - 1];
        }
        case 'position': {
          const i = str(args[0]).indexOf(str(args[1], 1));
          return i < 0 ? 0 : [...args[0].slice(0, i)].length + 1;
        }
        case 'chaine': return formatValue(args[0]);
        case 'nombre': {
          const t = str(args[0]).trim().replace(',', '.');
          if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t)) throw this.err(`Nombre("${args[0]}") : ce texte ne représente pas un nombre.`, line);
          return Number(t);
        }
      }
      throw this.err(`Fonction inconnue « ${name} ».`, line);
    }
  }

  /**
   * Exécute un programme d'un seul coup (sans pause), avec des saisies fournies
   * à l'avance. Pratique pour les tests et la correction automatique.
   */
  function runAll(program, inputs = [], options = {}) {
    const interp = new Interpreter(program, options);
    const gen = interp.run();
    const output = [];
    const queue = inputs.slice();
    let r = gen.next();
    while (!r.done) {
      const ev = r.value;
      if (ev.type === 'output' || ev.type === 'notice') output.push(ev.text);
      if (ev.type === 'input') {
        if (queue.length === 0) throw new AlgoError('Plus de valeurs à lire (saisies insuffisantes).', ev.line, { kind: 'exécution' });
        r = gen.next(String(queue.shift()));
      } else {
        r = gen.next();
      }
    }
    return { output, variables: interp.getVariables(), steps: interp.steps };
  }

  return { Interpreter, runAll, formatValue, parseInput };
});
