/* Algonote, lexer : découpe le texte en mots.
   On accepte les majuscules et les accents comme on veut (si, Si, SI ; Debut,
   Début), les mots en deux morceaux (Fin Si, Tant Que, Sinon Si, Jusqu'à) et
   trois façons d'écrire l'affectation (←, <-, :=).
   Commentaires : // sur une ligne, ou un bloc entre barre-étoile et étoile-barre.
   Marche dans le navigateur (window.Algonote) et dans Node (require). */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Algonote = Object.assign(root.Algonote || {}, api);
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /** Erreur « pédagogique » : un message en français clair + la ligne concernée. */
  class AlgoError extends Error {
    constructor(message, line, options = {}) {
      super(message);
      this.name = 'AlgoError';
      this.line = line == null ? null : line;
      this.col = options.col == null ? null : options.col;
      this.hint = options.hint || null;            // conseil pour corriger
      this.kind = options.kind || 'syntaxe';       // 'syntaxe' | 'exécution'
    }
  }

  /** Minuscules, sans accents : « Début » -> « debut ». */
  function normalize(s) {
    return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }

  /** Mots-clés (forme normalisée sans « _ ») -> forme canonique. */
  const KEYWORDS = {
    algorithme: 'algorithme',
    variables: 'variables', variable: 'variables', var: 'variables',
    constantes: 'constantes', constante: 'constantes', const: 'constantes',
    debut: 'debut', fin: 'fin',
    si: 'si', alors: 'alors', sinon: 'sinon', sinonsi: 'sinonsi', finsi: 'finsi', fsi: 'finsi',
    pour: 'pour', faire: 'faire', finpour: 'finpour', fpour: 'finpour',
    tantque: 'tantque', tq: 'tantque',
    fintantque: 'fintantque', fintq: 'fintantque', ftantque: 'fintantque', ftq: 'fintantque',
    repeter: 'repeter', jusqua: 'jusqua',
    ecrire: 'ecrire', afficher: 'ecrire',
    lire: 'lire', saisir: 'lire',
    et: 'et', ou: 'ou', non: 'non', div: 'div', mod: 'mod',
    vrai: 'vrai', faux: 'faux',
    selon: 'selon', finselon: 'finselon',
    tableau: 'tableau'
  };

  /** Suites de mots (sur la même ligne) fusionnées en un seul mot-clé. */
  const MERGES = [
    [['fin', 'tant', 'que'], 'fintantque'],
    [['fin', 'tantque'], 'fintantque'],
    [['fin', 'si'], 'finsi'],
    [['fin', 'pour'], 'finpour'],
    [['fin', 'selon'], 'finselon'],
    [['tant', 'que'], 'tantque'],
    [['sinon', 'si'], 'sinonsi'],
    [['jusqu', 'a'], 'jusqua'],
    [['jusque', 'a'], 'jusqua']
  ];

  /** Symboles, du plus long au plus court. */
  const SYMBOLS = [
    ['<-', 'assign'], ['←', 'assign'], [':=', 'assign'],
    ['<=', '<='], ['≤', '<='], ['>=', '>='], ['≥', '>='],
    ['<>', '<>'], ['!=', '<>'], ['≠', '<>'], ['==', '='], ['=<', '<='], ['=>', '>='],
    ['..', '..'],
    ['=', '='], ['<', '<'], ['>', '>'],
    ['+', '+'], ['-', '-'], ['−', '-'], ['*', '*'], ['×', '*'], ['/', '/'], ['÷', '/'],
    ['^', '^'], ['%', 'mod'], ['&', '&'],
    ['(', '('], [')', ')'], ['[', '['], [']', ']'], [',', ','], [':', ':']
  ];

  const QUOTES = { '"': '"', '“': '”', '«': '»', "'": "'" };
  const APOSTROPHES = "'’`";
  const WORD_START = /[\p{L}_]/u;
  const WORD_CHAR = /[\p{L}\p{N}_]/u;

  /** Propose la ligne avec le texte entre guillemets : Écrire(C'est fini) -> Écrire("C'est fini") */
  function quoteSuggestion(lineText) {
    const t = lineText.trim();
    const open = t.indexOf('(');
    const close = t.lastIndexOf(')');
    const inside = t.slice(open + 1, close > open ? close : undefined).replace(/["“”«»]/g, '').trim();
    if (open < 0) return 'Écrire("' + t.replace(/["“”«»]/g, '').trim() + '")';
    return t.slice(0, open).trim() + '("' + inside + '")';
  }

  function keywordOf(word) {
    const k = normalize(word).replace(/_/g, '');
    return Object.prototype.hasOwnProperty.call(KEYWORDS, k) ? KEYWORDS[k] : null;
  }

  /**
   * Découpe le texte en jetons.
   * Jeton : { type, value, line, col, norm?, kw? }
   *   type = 'num' | 'str' | 'word' | 'op' | 'nl' | 'eof'
   *   Pour 'word' : norm = forme normalisée, kw = mot-clé canonique ou null.
   *   Pour 'op'   : value = symbole canonique ('assign', '<=', '+', ...).
   */
  function tokenize(source) {
    const src = String(source).replace(/\r\n?/g, '\n');
    const tokens = [];
    let i = 0, line = 1, lineStart = 0;

    const col = (pos) => pos - lineStart + 1;
    const push = (tok) => tokens.push(tok);

    while (i < src.length) {
      const c = src[i];

      // Fin de ligne : séparateur d'instructions.
      if (c === '\n') {
        push({ type: 'nl', value: '\n', line, col: col(i) });
        i++; line++; lineStart = i;
        continue;
      }
      if (c === ';') {                                     // « ; » = fin d'instruction
        push({ type: 'nl', value: ';', line, col: col(i) });
        i++;
        continue;
      }
      if (/\s/.test(c)) { i++; continue; }

      // Commentaires.
      if (c === '/' && src[i + 1] === '/') {
        while (i < src.length && src[i] !== '\n') i++;
        continue;
      }
      if (c === '/' && src[i + 1] === '*') {
        const startLine = line;
        i += 2;
        while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) {
          if (src[i] === '\n') { line++; lineStart = i + 1; }
          i++;
        }
        if (i >= src.length) {
          throw new AlgoError('Commentaire jamais fermé : il manque « */ ».', startLine,
            { hint: 'Fermez le commentaire avec */ ou utilisez // pour un commentaire sur une ligne.' });
        }
        i += 2;
        continue;
      }

      // Nombres : 12   3.5
      if (/[0-9]/.test(c)) {
        const start = i;
        while (i < src.length && /[0-9]/.test(src[i])) i++;
        if (src[i] === '.' && /[0-9]/.test(src[i + 1] || '')) {
          i++;
          while (i < src.length && /[0-9]/.test(src[i])) i++;
        }
        const text = src.slice(start, i);
        if (i < src.length && WORD_START.test(src[i])) {
          let j = i;
          while (j < src.length && WORD_CHAR.test(src[j])) j++;
          const w = src.slice(i, j);
          throw new AlgoError(`« ${text}${w} » n'est pas compris.`, line, {
            col: col(start),
            hint: `Pour multiplier, écrivez le signe * : ${text} * ${w}. ` +
              'Un nom de variable ne peut pas commencer par un chiffre.'
          });
        }
        push({ type: 'num', value: Number(text), text, line, col: col(start) });
        continue;
      }

      // Textes (chaînes de caractères).
      if (QUOTES[c]) {
        const close = QUOTES[c];
        const start = i;
        i++;
        let text = '';
        while (i < src.length && src[i] !== close && src[i] !== '\n') { text += src[i]; i++; }
        if (src[i] !== close) {
          const lineText = src.slice(lineStart, src.indexOf('\n', lineStart) === -1 ? src.length : src.indexOf('\n', lineStart));
          const prevChar = src[start - 1] || '';
          // C'est fini : une apostrophe au milieu d'un texte sans guillemets
          if (c === "'" && WORD_CHAR.test(prevChar)) {
            throw new AlgoError('Ce texte n\'est pas entre guillemets.', line, {
              col: col(start), hint: 'Écrivez : ' + quoteSuggestion(lineText)
            });
          }
          // Écrire(Bonjour") : il ne reste rien à droite du guillemet, c'est celui du début qui manque
          if (!/[\p{L}\p{N}]/u.test(text)) {
            throw new AlgoError(`Il manque le guillemet ${c} au début du texte.`, line, {
              col: col(start), hint: 'Un texte commence et finit par un guillemet. Écrivez : ' + quoteSuggestion(lineText)
            });
          }
          throw new AlgoError(`Il manque le guillemet ${close} à la fin du texte.`, line, {
            col: col(start),
            hint: `Un texte commence et finit par un guillemet, sur la même ligne. Exemple : Écrire(${c}Bonjour${close})`
          });
        }
        i++;
        push({ type: 'str', value: text, line, col: col(start) });
        continue;
      }

      // Mots : mots-clés et noms de variables.
      if (WORD_START.test(c)) {
        const start = i;
        while (i < src.length && WORD_CHAR.test(src[i])) i++;
        let raw = src.slice(start, i);
        let norm = normalize(raw);
        // Apostrophes : Jusqu'à, d'Entier
        if (APOSTROPHES.includes(src[i] || '') && (norm === 'jusqu' || norm === 'jusque' || norm === 'd')) {
          raw += src[i];
          i++;
          if (norm === 'd') norm = 'de';
        }
        push({ type: 'word', value: raw, norm, kw: keywordOf(norm), line, col: col(start) });
        continue;
      }

      // Symboles.
      const sym = SYMBOLS.find(([s]) => src.startsWith(s, i));
      if (sym) {
        push({ type: 'op', value: sym[1], text: sym[0], line, col: col(i) });
        i += sym[0].length;
        continue;
      }

      const lineEnd = src.indexOf('\n', lineStart);
      const lineText = src.slice(lineStart, lineEnd === -1 ? src.length : lineEnd);
      // Écrire(Ton nom ?) : un texte sans guillemets qui contient de la ponctuation
      if (/^\s*(ecrire|afficher)\s*\(/i.test(normalize(lineText)) && !/["“«']/.test(lineText)) {
        throw new AlgoError('Le texte à afficher doit être écrit entre guillemets " ".', line, {
          col: col(i), hint: 'Écrivez : ' + quoteSuggestion(lineText)
        });
      }
      throw new AlgoError(`Caractère inattendu « ${c} ».`, line, {
        col: col(i),
        hint: 'Supprimez ce caractère, ou mettez-le entre guillemets s\'il fait partie d\'un texte.'
      });
    }

    push({ type: 'nl', value: '\n', line, col: col(i) });
    push({ type: 'eof', value: '', line, col: col(i) });
    return mergeKeywords(tokens);
  }

  /** Fusionne « Fin Si », « Tant Que », « Sinon Si », « Jusqu à »… (même ligne). */
  function mergeKeywords(tokens) {
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      let merged = false;
      for (const [parts, kw] of MERGES) {
        let ok = true;
        for (let k = 0; k < parts.length; k++) {
          const t = tokens[i + k];
          if (!t || t.type !== 'word' || t.norm.replace(/_/g, '') !== parts[k] ||
              (k > 0 && t.line !== tokens[i].line)) { ok = false; break; }
        }
        if (ok) {
          const first = tokens[i];
          const value = tokens.slice(i, i + parts.length).map(t => t.value).join(' ');
          out.push({ type: 'word', value, norm: kw, kw, line: first.line, col: first.col });
          i += parts.length - 1;
          merged = true;
          break;
        }
      }
      if (!merged) out.push(tokens[i]);
    }
    return out;
  }

  return { AlgoError, normalize, tokenize, KEYWORDS, keywordOf };
});
